import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import { Category } from '../models/Category';
import { Product } from '../models/Product';
import { ProductVariant } from '../models/ProductVariant';
import { calculateEgglessSurcharge } from '../services/pricing';
import { getSettings } from '../services/settingsService';
import { AppError } from '../utils/errors';

const router = Router();

router.get('/categories', async (_req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 });
    res.json({ data: categories });
  } catch (err) {
    next(err);
  }
});

const productsQuerySchema = z.object({
  category: z.string().optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  eggless: z.enum(['true', 'false']).optional(),
  branch: z.string().optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(['price_asc', 'price_desc', 'new', 'popular']).optional().default('popular'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(48).optional().default(24)
});

router.get('/products', validate({ query: productsQuerySchema }), async (req, res, next) => {
  try {
    const { category, minPrice, maxPrice, eggless, branch, q, sort, page, limit } =
      req.query as unknown as z.infer<typeof productsQuerySchema>;

    const filter: Record<string, unknown> = { status: 'published' };

    if (category) {
      if (Types.ObjectId.isValid(category)) {
        filter.categoryId = new Types.ObjectId(category);
      } else {
        const cat = await Category.findOne({ slug: category.toLowerCase(), isActive: true });
        if (!cat) {
          return res.json({
            data: [],
            meta: { page, limit, total: 0, totalPages: 0 }
          });
        }
        filter.categoryId = cat._id;
      }
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.basePrice = {};
      if (minPrice !== undefined) (filter.basePrice as Record<string, number>).$gte = minPrice;
      if (maxPrice !== undefined) (filter.basePrice as Record<string, number>).$lte = maxPrice;
    }

    if (eggless === 'true') {
      filter.hasEggless = true;
    }

    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { description: regex }, { tags: regex }];
    }

    let sortObj: Record<string, 1 | -1> = { createdAt: -1 };
    if (sort === 'price_asc') sortObj = { basePrice: 1 };
    else if (sort === 'price_desc') sortObj = { basePrice: -1 };
    else if (sort === 'new') sortObj = { createdAt: -1 };
    else if (sort === 'popular') sortObj = { tags: -1, createdAt: -1 };

    const skip = (page - 1) * limit;
    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('categoryId', 'name slug type')
        .sort(sortObj)
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter)
    ]);

    const productIds = products.map((p) => p._id);
    const variants = await ProductVariant.find({
      productId: { $in: productIds },
      isActive: true
    })
      .sort({ sortOrder: 1, price: 1 })
      .lean();

    const variantMap = new Map<string, typeof variants>();
    for (const v of variants) {
      const key = String(v.productId);
      const list = variantMap.get(key) || [];
      list.push(v);
      variantMap.set(key, list);
    }

    const enriched = products.map((p) => {
      const pVariants = variantMap.get(String(p._id)) || [];
      let branchAvailability = null;
      if (branch && Types.ObjectId.isValid(branch)) {
        const entry = p.availability?.find((a) => String(a.branchId) === branch);
        branchAvailability = entry
          ? {
              isAvailable: entry.isAvailable && (entry.stock === null || entry.stock > 0),
              stock: entry.stock
            }
          : { isAvailable: false, stock: 0 };
      }
      return {
        ...p,
        variants: pVariants,
        ...(branchAvailability ? { branchAvailability } : {})
      };
    });

    res.json({
      data: enriched,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/products/:slug', async (req, res, next) => {
  try {
    const product = await Product.findOne({
      slug: req.params.slug.toLowerCase(),
      status: 'published'
    })
      .populate('categoryId', 'name slug type')
      .lean();

    if (!product) {
      throw new AppError(404, 'NOT_FOUND', 'Product not found');
    }

    const [variants, settings] = await Promise.all([
      ProductVariant.find({ productId: product._id, isActive: true })
        .sort({ sortOrder: 1, price: 1 })
        .lean(),
      getSettings()
    ]);

    res.json({
      data: {
        ...product,
        variants,
        gstPercent: settings.gstPercent,
        defaultEgglessSurchargePerKg: settings.egglessSurchargePerKg
      }
    });
  } catch (err) {
    next(err);
  }
});

const priceQuoteSchema = z
  .object({
    variantId: z.string().min(1),
    quantity: z.number().int().min(1).max(50),
    eggless: z.boolean().default(false)
  })
  .strict();

router.post(
  '/products/price-quote',
  validate({ body: priceQuoteSchema }),
  async (req, res, next) => {
    try {
      const { variantId, quantity, eggless } = req.body;
      if (!Types.ObjectId.isValid(variantId)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid variantId');
      }

      const variant = await ProductVariant.findOne({ _id: variantId, isActive: true });
      if (!variant) {
        throw new AppError(404, 'NOT_FOUND', 'Variant not found');
      }

      const product = await Product.findOne({ _id: variant.productId, status: 'published' });
      if (!product) {
        throw new AppError(404, 'NOT_FOUND', 'Product not found');
      }

      const settings = await getSettings();
      const unitPrice = variant.price;
      const egglessSurcharge = calculateEgglessSurcharge(
        product,
        variant,
        eggless,
        settings.egglessSurchargePerKg
      );
      const subtotal = (unitPrice + egglessSurcharge) * quantity;
      const gst = product.gstApplicable
        ? Math.round((subtotal * settings.gstPercent) / 100)
        : 0;
      const total = subtotal + gst;

      res.json({
        data: {
          unitPrice,
          egglessSurcharge,
          subtotal,
          gst,
          total
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;

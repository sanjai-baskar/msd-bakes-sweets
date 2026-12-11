import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth';
import { uploadProductImages } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { Branch } from '../models/Branch';
import { Category } from '../models/Category';
import { Order, OrderStatus } from '../models/Order';
import { PaymentProof } from '../models/PaymentProof';
import { Product } from '../models/Product';
import { ProductVariant } from '../models/ProductVariant';
import { Settings } from '../models/Settings';
import { User } from '../models/User';
import { writeAuditLog } from '../services/auditService';
import { cancelOrder, updateOrderStatus } from '../services/orderService';
import { getAllowedNextStatuses } from '../services/orderStateMachine';
import { reviewPaymentProof } from '../services/proofService';
import { getSettings } from '../services/settingsService';
import {
  createSignedProofToken,
  readProofImage,
  saveProductImage,
  verifySignedProofToken
} from '../services/storageService';
import { AppError } from '../utils/errors';

const router = Router();

function resolveBranchFilter(req: any, requestedBranchId?: string): Types.ObjectId | undefined {
  if (req.user.role === 'staff') {
    return new Types.ObjectId(req.user.branchId);
  }
  if (requestedBranchId && Types.ObjectId.isValid(requestedBranchId)) {
    return new Types.ObjectId(requestedBranchId);
  }
  return undefined;
}

// Signed or authenticated private proof image endpoint
router.get('/payment-proofs/:id/image', optionalAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid proof ID');
    }

    const exp = typeof req.query.exp === 'string' ? req.query.exp : '';
    const sig = typeof req.query.sig === 'string' ? req.query.sig : '';
    const hasValidSig = Boolean(exp && sig && verifySignedProofToken(id, exp, sig));

    if (!hasValidSig) {
      if (!req.user || !['admin', 'staff'].includes(req.user.role)) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Authentication or signed URL required');
      }
    }

    const proof = await PaymentProof.findById(id).lean();
    if (!proof) {
      throw new AppError(404, 'NOT_FOUND', 'Payment proof not found');
    }

    if (!hasValidSig && req.user?.role === 'staff') {
      if (String(proof.branchId) !== req.user.branchId) {
        throw new AppError(403, 'FORBIDDEN', 'Access denied for another branch');
      }
    }

    const buffer = await readProofImage(proof.imageUrl);
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

// All remaining /admin routes require admin or staff auth
router.use(requireAuth, requireRole('admin', 'staff'));

// Dashboard
router.get('/dashboard', async (req, res, next) => {
  try {
    const branchObjId = resolveBranchFilter(
      req,
      typeof req.query.branchId === 'string' ? req.query.branchId : undefined
    );
    const branchMatch = branchObjId ? { branchId: branchObjId } : {};

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfWeek.getDate() - 6);

    const [ordersToday, pendingVerifications, revenueTodayAgg, revenueWeekAgg, byStatusAgg] =
      await Promise.all([
        Order.countDocuments({
          ...branchMatch,
          createdAt: { $gte: startOfToday }
        }),
        PaymentProof.countDocuments({
          ...branchMatch,
          status: 'pending'
        }),
        Order.aggregate([
          {
            $match: {
              ...branchMatch,
              createdAt: { $gte: startOfToday },
              orderStatus: { $ne: 'cancelled' },
              $or: [
                { paymentMethod: 'upi', paymentStatus: 'verified' },
                { paymentMethod: 'cod', paymentStatus: 'cod_collected' }
              ]
            }
          },
          { $group: { _id: null, total: { $sum: '$pricing.total' } } }
        ]),
        Order.aggregate([
          {
            $match: {
              ...branchMatch,
              createdAt: { $gte: startOfWeek },
              orderStatus: { $ne: 'cancelled' },
              $or: [
                { paymentMethod: 'upi', paymentStatus: 'verified' },
                { paymentMethod: 'cod', paymentStatus: 'cod_collected' }
              ]
            }
          },
          { $group: { _id: null, total: { $sum: '$pricing.total' } } }
        ]),
        Order.aggregate([
          { $match: { ...branchMatch } },
          { $group: { _id: '$orderStatus', count: { $sum: 1 } } }
        ])
      ]);

    const byStatus: Record<string, number> = {};
    for (const row of byStatusAgg) {
      byStatus[row._id] = row.count;
    }

    res.json({
      data: {
        ordersToday,
        pendingVerifications,
        revenueToday: revenueTodayAgg[0]?.total || 0,
        revenueWeek: revenueWeekAgg[0]?.total || 0,
        byStatus
      }
    });
  } catch (err) {
    next(err);
  }
});

// Payment verification queue
router.get('/payment-proofs', async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : 'pending';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const branchObjId = resolveBranchFilter(
      req,
      typeof req.query.branchId === 'string' ? req.query.branchId : undefined
    );

    const filter: Record<string, unknown> = {};
    if (['pending', 'approved', 'rejected'].includes(status)) {
      filter.status = status;
    }
    if (branchObjId) {
      filter.branchId = branchObjId;
    }

    const sortDir = status === 'pending' ? 1 : -1;
    const [proofs, total] = await Promise.all([
      PaymentProof.find(filter)
        .populate('orderId', 'orderNumber guest pricing orderStatus paymentStatus createdAt')
        .populate('branchId', 'name')
        .sort({ createdAt: sortDir })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      PaymentProof.countDocuments(filter)
    ]);

    const items = proofs.map((p) => {
      const { exp, sig } = createSignedProofToken(String(p._id), 300);
      return {
        ...p,
        thumbnailUrl: `/api/v1/admin/payment-proofs/${p._id}/image?exp=${exp}&sig=${sig}`
      };
    });

    res.json({
      data: items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/payment-proofs/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid proof ID');
    }

    const proof = await PaymentProof.findById(id)
      .populate('reviewedBy', 'name email')
      .populate('branchId', 'name')
      .lean();
    if (!proof) {
      throw new AppError(404, 'NOT_FOUND', 'Payment proof not found');
    }

    const proofBranchId =
      typeof proof.branchId === 'object' && proof.branchId !== null && '_id' in proof.branchId
        ? String((proof.branchId as { _id: Types.ObjectId })._id)
        : String(proof.branchId);

    if (req.user!.role === 'staff' && proofBranchId !== req.user!.branchId) {
      throw new AppError(403, 'FORBIDDEN', 'You cannot access proofs from another branch');
    }

    const [order, previousAttempts] = await Promise.all([
      Order.findById(proof.orderId).lean(),
      PaymentProof.find({ orderId: proof.orderId, _id: { $ne: proof._id } })
        .sort({ attempt: -1 })
        .select('attempt status utr adminNote createdAt reviewedAt')
        .lean()
    ]);

    const { exp, sig } = createSignedProofToken(String(proof._id), 300);
    res.json({
      data: {
        proof: {
          ...proof,
          signedImageUrl: `/api/v1/admin/payment-proofs/${proof._id}/image?exp=${exp}&sig=${sig}`
        },
        order,
        previousAttempts
      }
    });
  } catch (err) {
    next(err);
  }
});

const verifyProofSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    note: z.string().trim().max(300).optional(),
    bankMatched: z.boolean().optional(),
    confirmAmountMismatch: z.boolean().optional()
  })
  .strict();

router.patch(
  '/payment-proofs/:id/verify',
  validate({ body: verifyProofSchema }),
  async (req, res, next) => {
    try {
      const result = await reviewPaymentProof({
        proofId: req.params.id,
        decision: req.body.decision,
        note: req.body.note,
        bankMatched: req.body.bankMatched,
        confirmAmountMismatch: req.body.confirmAmountMismatch,
        staffId: req.user!.id,
        staffRole: req.user!.role as 'admin' | 'staff',
        staffBranchId: req.user!.branchId
      });

      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

// Orders management (staff + admin)
router.get('/orders', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const branchObjId = resolveBranchFilter(
      req,
      typeof req.query.branchId === 'string' ? req.query.branchId : undefined
    );

    const filter: Record<string, unknown> = {};
    if (branchObjId) filter.branchId = branchObjId;
    if (typeof req.query.orderStatus === 'string' && req.query.orderStatus) {
      filter.orderStatus = req.query.orderStatus;
    }
    if (typeof req.query.paymentStatus === 'string' && req.query.paymentStatus) {
      filter.paymentStatus = req.query.paymentStatus;
    }
    if (typeof req.query.fulfilment === 'string' && req.query.fulfilment) {
      filter.fulfilment = req.query.fulfilment;
    }
    if (typeof req.query.from === 'string' || typeof req.query.to === 'string') {
      const dateFilter: Record<string, Date> = {};
      if (typeof req.query.from === 'string' && req.query.from) {
        dateFilter.$gte = new Date(req.query.from);
      }
      if (typeof req.query.to === 'string' && req.query.to) {
        const toDate = new Date(req.query.to);
        toDate.setHours(23, 59, 59, 999);
        dateFilter.$lte = toDate;
      }
      filter.createdAt = dateFilter;
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const regex = new RegExp(
        req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      );
      filter.$or = [{ orderNumber: regex }, { 'guest.phone': regex }, { 'guest.name': regex }];
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('branchId', 'name')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter)
    ]);

    res.json({
      data: orders,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/orders/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid order ID');
    }

    const order = await Order.findById(id).populate('branchId', 'name address phone').lean();
    if (!order) {
      throw new AppError(404, 'NOT_FOUND', 'Order not found');
    }

    const orderBranchId =
      typeof order.branchId === 'object' && order.branchId !== null && '_id' in order.branchId
        ? String((order.branchId as { _id: Types.ObjectId })._id)
        : String(order.branchId);

    if (req.user!.role === 'staff' && orderBranchId !== req.user!.branchId) {
      throw new AppError(403, 'FORBIDDEN', 'You cannot view orders from another branch');
    }

    const proofs = await PaymentProof.find({ orderId: order._id })
      .sort({ attempt: -1 })
      .lean();

    const proofsWithUrls = proofs.map((p) => {
      const { exp, sig } = createSignedProofToken(String(p._id), 300);
      return {
        ...p,
        signedImageUrl: `/api/v1/admin/payment-proofs/${p._id}/image?exp=${exp}&sig=${sig}`
      };
    });

    const allowedNextStatuses = getAllowedNextStatuses({
      currentStatus: order.orderStatus,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      fulfilment: order.fulfilment
    });

    res.json({
      data: {
        order,
        proofs: proofsWithUrls,
        allowedNextStatuses
      }
    });
  } catch (err) {
    next(err);
  }
});

const statusUpdateSchema = z
  .object({
    status: z.enum([
      'placed',
      'payment_verified',
      'preparing',
      'ready',
      'out_for_delivery',
      'delivered',
      'cancelled'
    ]),
    note: z.string().trim().max(250).optional()
  })
  .strict();

router.patch(
  '/orders/:id/status',
  validate({ body: statusUpdateSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!Types.ObjectId.isValid(id)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid order ID');
      }

      const order = await Order.findById(id);
      if (!order) {
        throw new AppError(404, 'NOT_FOUND', 'Order not found');
      }

      if (req.user!.role === 'staff' && String(order.branchId) !== req.user!.branchId) {
        throw new AppError(403, 'FORBIDDEN', 'You cannot modify orders from another branch');
      }

      const updated = await updateOrderStatus({
        order,
        nextStatus: req.body.status as OrderStatus,
        actorId: req.user!.id,
        note: req.body.note
      });

      res.json({ data: { order: updated } });
    } catch (err) {
      next(err);
    }
  }
);

const codCollectedSchema = z
  .object({
    amount: z.number().int().min(0)
  })
  .strict();

router.patch(
  '/orders/:id/cod-collected',
  validate({ body: codCollectedSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!Types.ObjectId.isValid(id)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid order ID');
      }

      const order = await Order.findById(id);
      if (!order) {
        throw new AppError(404, 'NOT_FOUND', 'Order not found');
      }

      if (req.user!.role === 'staff' && String(order.branchId) !== req.user!.branchId) {
        throw new AppError(403, 'FORBIDDEN', 'You cannot modify orders from another branch');
      }

      if (order.paymentMethod !== 'cod') {
        throw new AppError(409, 'INVALID_TRANSITION', 'Order is not Cash on Delivery');
      }

      if (order.orderStatus !== 'delivered') {
        throw new AppError(
          409,
          'INVALID_TRANSITION',
          'COD can only be marked collected after the order is delivered'
        );
      }

      if (order.paymentStatus === 'cod_collected') {
        throw new AppError(409, 'CONFLICT', 'COD has already been marked collected');
      }

      order.paymentStatus = 'cod_collected';
      order.codCollectedAmount = req.body.amount;
      order.codCollectedAt = new Date();
      await order.save();

      await writeAuditLog({
        actorId: req.user!.id,
        action: 'cod_collected',
        entity: 'Order',
        entityId: order._id,
        meta: { orderNumber: order.orderNumber, amount: req.body.amount }
      });

      res.json({ data: { order } });
    } catch (err) {
      next(err);
    }
  }
);

const adminCancelSchema = z
  .object({
    reason: z.string().trim().min(2).max(250)
  })
  .strict();

router.post(
  '/orders/:id/cancel',
  validate({ body: adminCancelSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!Types.ObjectId.isValid(id)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid order ID');
      }
      const order = await Order.findById(id);
      if (!order) {
        throw new AppError(404, 'NOT_FOUND', 'Order not found');
      }
      if (req.user!.role === 'staff' && String(order.branchId) !== req.user!.branchId) {
        throw new AppError(403, 'FORBIDDEN', 'You cannot cancel orders from another branch');
      }

      const updated = await cancelOrder({
        order,
        actorId: req.user!.id,
        actorRole: req.user!.role as 'admin' | 'staff',
        reason: req.body.reason
      });

      res.json({ data: { order: updated } });
    } catch (err) {
      next(err);
    }
  }
);

// Staff branch stock management
const stockUpdateSchema = z
  .array(
    z
      .object({
        productId: z.string().min(1),
        branchId: z.string().min(1),
        stock: z.number().int().min(0).nullable(),
        isAvailable: z.boolean()
      })
      .strict()
  )
  .min(1);

router.patch('/stock', validate({ body: stockUpdateSchema }), async (req, res, next) => {
  try {
    const updates = req.body as Array<{
      productId: string;
      branchId: string;
      stock: number | null;
      isAvailable: boolean;
    }>;

    for (const item of updates) {
      if (req.user!.role === 'staff' && item.branchId !== req.user!.branchId) {
        throw new AppError(403, 'FORBIDDEN', 'Staff can only update stock for their own branch');
      }
      if (!Types.ObjectId.isValid(item.productId) || !Types.ObjectId.isValid(item.branchId)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid productId or branchId');
      }

      const product = await Product.findById(item.productId);
      if (!product) {
        throw new AppError(404, 'NOT_FOUND', 'Product not found');
      }

      const existingIdx = product.availability.findIndex(
        (a) => String(a.branchId) === item.branchId
      );
      if (existingIdx >= 0) {
        product.availability[existingIdx].isAvailable = item.isAvailable;
        product.availability[existingIdx].stock = item.stock;
      } else {
        product.availability.push({
          branchId: new Types.ObjectId(item.branchId),
          isAvailable: item.isAvailable,
          stock: item.stock
        });
      }
      await product.save();
    }

    res.json({ data: { ok: true } });
  } catch (err) {
    next(err);
  }
});

// Staff can view product list for stock screen
router.get('/stock-products', async (req, res, next) => {
  try {
    const branchId =
      req.user!.role === 'staff'
        ? req.user!.branchId!
        : (typeof req.query.branchId === 'string' && req.query.branchId) || '';

    const products = await Product.find({ status: { $ne: 'archived' } })
      .populate('categoryId', 'name')
      .sort({ name: 1 })
      .lean();

    const mapped = products.map((p) => {
      const avail = branchId
        ? p.availability.find((a) => String(a.branchId) === branchId)
        : undefined;
      return {
        _id: p._id,
        name: p.name,
        category: p.categoryId,
        status: p.status,
        availability: avail || { branchId, isAvailable: false, stock: 0 }
      };
    });

    res.json({ data: mapped });
  } catch (err) {
    next(err);
  }
});

// ==================== ADMIN ONLY ROUTES ====================
router.use(requireRole('admin'));

// Admin Products
const variantInputSchema = z
  .object({
    _id: z.string().optional(),
    label: z.string().trim().min(1).max(60),
    weightKg: z.number().positive().nullable().optional(),
    price: z.number().int().min(0),
    sku: z.string().trim().min(1).max(60),
    isActive: z.boolean().optional().default(true),
    sortOrder: z.number().int().optional().default(0)
  })
  .strict();

const productPayloadSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .transform((s) => s.toLowerCase()),
    categoryId: z.string().min(1),
    description: z.string().trim().max(2000).default(''),
    ingredients: z.string().trim().max(500).optional().default(''),
    allergens: z.string().trim().max(500).optional().default(''),
    images: z
      .array(z.object({ url: z.string().min(1), alt: z.string().default('') }).strict())
      .optional()
      .default([]),
    priceUnit: z.enum(['per_kg', 'per_piece', 'per_box']).default('per_kg'),
    hasEggless: z.boolean().default(true),
    egglessSurchargePerKg: z.number().int().min(0).nullable().optional(),
    egglessFlat: z.number().int().min(0).nullable().optional(),
    gstApplicable: z.boolean().default(true),
    tags: z.array(z.string().trim()).optional().default([]),
    availability: z
      .array(
        z
          .object({
            branchId: z.string().min(1),
            isAvailable: z.boolean(),
            stock: z.number().int().min(0).nullable()
          })
          .strict()
      )
      .optional()
      .default([]),
    status: z.enum(['draft', 'published', 'archived']).default('draft'),
    variants: z.array(variantInputSchema).min(1, 'At least one variant is required')
  })
  .strict();

router.get('/products', async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const filter: Record<string, unknown> = {};
    if (status && ['draft', 'published', 'archived'].includes(status)) {
      filter.status = status;
    }

    const products = await Product.find(filter)
      .populate('categoryId', 'name slug type')
      .sort({ createdAt: -1 })
      .lean();
    const productIds = products.map((p) => p._id);
    const variants = await ProductVariant.find({ productId: { $in: productIds } })
      .sort({ sortOrder: 1, price: 1 })
      .lean();

    const varMap = new Map<string, typeof variants>();
    for (const v of variants) {
      const list = varMap.get(String(v.productId)) || [];
      list.push(v);
      varMap.set(String(v.productId), list);
    }

    res.json({
      data: products.map((p) => ({ ...p, variants: varMap.get(String(p._id)) || [] }))
    });
  } catch (err) {
    next(err);
  }
});

router.get('/products/:id', async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid product ID');
    }
    const product = await Product.findById(req.params.id).lean();
    if (!product) throw new AppError(404, 'NOT_FOUND', 'Product not found');
    const variants = await ProductVariant.find({ productId: product._id })
      .sort({ sortOrder: 1, price: 1 })
      .lean();
    res.json({ data: { ...product, variants } });
  } catch (err) {
    next(err);
  }
});

router.post('/products', validate({ body: productPayloadSchema }), async (req, res, next) => {
  try {
    const { variants, ...productData } = req.body;
    const activePrices = variants
      .filter((v: any) => v.isActive !== false)
      .map((v: any) => v.price);
    const basePrice = activePrices.length > 0 ? Math.min(...activePrices) : variants[0].price;

    const product = await Product.create({
      ...productData,
      categoryId: new Types.ObjectId(productData.categoryId),
      egglessSurchargePerKg: productData.egglessSurchargePerKg ?? undefined,
      egglessFlat: productData.egglessFlat ?? undefined,
      availability: productData.availability.map((a: any) => ({
        branchId: new Types.ObjectId(a.branchId),
        isAvailable: a.isAvailable,
        stock: a.stock
      })),
      basePrice
    });

    const createdVariants = await ProductVariant.insertMany(
      variants.map((v: any, idx: number) => ({
        productId: product._id,
        label: v.label,
        weightKg: v.weightKg ?? null,
        price: v.price,
        sku: v.sku,
        isActive: v.isActive ?? true,
        sortOrder: v.sortOrder ?? idx
      }))
    );

    res.status(201).json({ data: { ...product.toObject(), variants: createdVariants } });
  } catch (err) {
    next(err);
  }
});

router.put('/products/:id', validate({ body: productPayloadSchema }), async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid product ID');
    }
    const product = await Product.findById(req.params.id);
    if (!product) throw new AppError(404, 'NOT_FOUND', 'Product not found');

    const { variants, ...productData } = req.body;
    const activePrices = variants
      .filter((v: any) => v.isActive !== false)
      .map((v: any) => v.price);
    const basePrice = activePrices.length > 0 ? Math.min(...activePrices) : variants[0].price;

    product.set({
      ...productData,
      categoryId: new Types.ObjectId(productData.categoryId),
      egglessSurchargePerKg: productData.egglessSurchargePerKg ?? undefined,
      egglessFlat: productData.egglessFlat ?? undefined,
      availability: productData.availability.map((a: any) => ({
        branchId: new Types.ObjectId(a.branchId),
        isAvailable: a.isAvailable,
        stock: a.stock
      })),
      basePrice
    });
    await product.save();

    const keptIds: Types.ObjectId[] = [];
    for (let idx = 0; idx < variants.length; idx++) {
      const v = variants[idx];
      if (v._id && Types.ObjectId.isValid(v._id)) {
        const updated = await ProductVariant.findOneAndUpdate(
          { _id: v._id, productId: product._id },
          {
            $set: {
              label: v.label,
              weightKg: v.weightKg ?? null,
              price: v.price,
              sku: v.sku,
              isActive: v.isActive ?? true,
              sortOrder: v.sortOrder ?? idx
            }
          },
          { new: true }
        );
        if (updated) keptIds.push(updated._id);
      } else {
        const created = await ProductVariant.create({
          productId: product._id,
          label: v.label,
          weightKg: v.weightKg ?? null,
          price: v.price,
          sku: v.sku,
          isActive: v.isActive ?? true,
          sortOrder: v.sortOrder ?? idx
        });
        keptIds.push(created._id);
      }
    }

    await ProductVariant.deleteMany({
      productId: product._id,
      _id: { $nin: keptIds }
    });

    const finalVariants = await ProductVariant.find({ productId: product._id })
      .sort({ sortOrder: 1, price: 1 })
      .lean();

    res.json({ data: { ...product.toObject(), variants: finalVariants } });
  } catch (err) {
    next(err);
  }
});

router.delete('/products/:id', async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid product ID');
    }
    const product = await Product.findById(req.params.id);
    if (!product) throw new AppError(404, 'NOT_FOUND', 'Product not found');

    const referenced = await Order.exists({ 'items.productId': product._id });
    if (referenced) {
      product.status = 'archived';
      await product.save();
      return res.json({ data: { archived: true, product } });
    }

    await ProductVariant.deleteMany({ productId: product._id });
    await product.deleteOne();
    res.json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

router.post('/products/:id/images', uploadProductImages, async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid product ID');
    }
    const product = await Product.findById(req.params.id);
    if (!product) throw new AppError(404, 'NOT_FOUND', 'Product not found');

    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'No images uploaded');
    }

    const uploaded: Array<{ url: string; alt: string }> = [];
    for (const file of files) {
      const { url } = await saveProductImage(file.buffer);
      uploaded.push({ url, alt: product.name });
    }

    product.images.push(...uploaded);
    await product.save();
    res.json({ data: { images: product.images } });
  } catch (err) {
    next(err);
  }
});

router.put('/products/:id/availability', async (req, res, next) => {
  try {
    if (!Types.ObjectId.isValid(req.params.id)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid product ID');
    }
    const schema = z.array(
      z
        .object({
          branchId: z.string().min(1),
          isAvailable: z.boolean(),
          stock: z.number().int().min(0).nullable()
        })
        .strict()
    );
    const parsed = schema.parse(req.body);
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          availability: parsed.map((a) => ({
            branchId: new Types.ObjectId(a.branchId),
            isAvailable: a.isAvailable,
            stock: a.stock
          }))
        }
      },
      { new: true }
    );
    if (!product) throw new AppError(404, 'NOT_FOUND', 'Product not found');
    res.json({ data: product });
  } catch (err) {
    next(err);
  }
});

router.patch('/products/:id/variants/:variantId', async (req, res, next) => {
  try {
    const schema = variantInputSchema.partial().strict();
    const parsed = schema.parse(req.body);
    const variant = await ProductVariant.findOneAndUpdate(
      { _id: req.params.variantId, productId: req.params.id },
      { $set: parsed },
      { new: true }
    );
    if (!variant) throw new AppError(404, 'NOT_FOUND', 'Variant not found');
    res.json({ data: variant });
  } catch (err) {
    next(err);
  }
});

// Categories CRUD
const categorySchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .transform((s) => s.toLowerCase()),
    description: z.string().trim().max(300).optional().default(''),
    image: z.string().trim().optional().default(''),
    sortOrder: z.number().int().default(0),
    isActive: z.boolean().default(true),
    type: z.enum(['cake', 'snack', 'hamper']).default('cake')
  })
  .strict();

router.get('/categories', async (_req, res, next) => {
  try {
    const categories = await Category.find().sort({ sortOrder: 1, name: 1 }).lean();
    res.json({ data: categories });
  } catch (err) {
    next(err);
  }
});

router.post('/categories', validate({ body: categorySchema }), async (req, res, next) => {
  try {
    const category = await Category.create(req.body);
    res.status(201).json({ data: category });
  } catch (err) {
    next(err);
  }
});

router.put('/categories/:id', validate({ body: categorySchema }), async (req, res, next) => {
  try {
    const category = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!category) throw new AppError(404, 'NOT_FOUND', 'Category not found');
    res.json({ data: category });
  } catch (err) {
    next(err);
  }
});

router.delete('/categories/:id', async (req, res, next) => {
  try {
    const inUse = await Product.exists({ categoryId: req.params.id });
    if (inUse) {
      throw new AppError(409, 'CONFLICT', 'Category has products and cannot be deleted');
    }
    const deleted = await Category.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError(404, 'NOT_FOUND', 'Category not found');
    res.json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Branches CRUD
const branchSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .transform((s) => s.toLowerCase()),
    address: z
      .object({
        line1: z.string().trim().min(2),
        city: z.string().trim().min(2),
        pincode: z.string().trim().regex(/^\d{6}$/),
        lat: z.number().optional(),
        lng: z.number().optional()
      })
      .strict(),
    phone: z.string().trim().min(8).max(20),
    timings: z
      .array(
        z
          .object({
            day: z.number().int().min(0).max(6),
            open: z.string().regex(/^\d{2}:\d{2}$/),
            close: z.string().regex(/^\d{2}:\d{2}$/),
            closed: z.boolean()
          })
          .strict()
      )
      .optional()
      .default([]),
    servicePincodes: z.array(z.string().trim()).default([]),
    deliveryFee: z.number().int().min(0).default(5000),
    freeDeliveryAbove: z.number().int().min(0).default(80000),
    isActive: z.boolean().default(true)
  })
  .strict();

router.get('/branches', async (_req, res, next) => {
  try {
    const branches = await Branch.find().sort({ name: 1 }).lean();
    res.json({ data: branches });
  } catch (err) {
    next(err);
  }
});

router.post('/branches', validate({ body: branchSchema }), async (req, res, next) => {
  try {
    const branch = await Branch.create(req.body);
    res.status(201).json({ data: branch });
  } catch (err) {
    next(err);
  }
});

router.put('/branches/:id', validate({ body: branchSchema }), async (req, res, next) => {
  try {
    const branch = await Branch.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!branch) throw new AppError(404, 'NOT_FOUND', 'Branch not found');
    res.json({ data: branch });
  } catch (err) {
    next(err);
  }
});

router.delete('/branches/:id', async (req, res, next) => {
  try {
    const hasOrders = await Order.exists({ branchId: req.params.id });
    if (hasOrders) {
      const updated = await Branch.findByIdAndUpdate(
        req.params.id,
        { isActive: false },
        { new: true }
      );
      return res.json({ data: { deactivated: true, branch: updated } });
    }
    await Branch.findByIdAndDelete(req.params.id);
    res.json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Staff management
const createStaffSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z
      .string()
      .email()
      .transform((s) => s.toLowerCase().trim()),
    password: z.string().min(8).max(100),
    role: z.enum(['staff', 'admin']).default('staff'),
    branchId: z.string().optional(),
    isActive: z.boolean().default(true)
  })
  .strict();

const updateStaffSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    role: z.enum(['staff', 'admin']),
    branchId: z.string().optional().nullable(),
    isActive: z.boolean()
  })
  .strict();

router.get('/staff', async (_req, res, next) => {
  try {
    const staff = await User.find({ role: { $in: ['staff', 'admin'] } })
      .select('-passwordHash -refreshTokens')
      .populate('branchId', 'name')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ data: staff });
  } catch (err) {
    next(err);
  }
});

router.post('/staff', validate({ body: createStaffSchema }), async (req, res, next) => {
  try {
    const { name, email, password, role, branchId, isActive } = req.body;
    if (role === 'staff' && (!branchId || !Types.ObjectId.isValid(branchId))) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Branch is required for staff accounts', {
        branchId: 'Select a branch'
      });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      branchId: branchId ? new Types.ObjectId(branchId) : undefined,
      isActive
    });

    res.status(201).json({
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        branchId: user.branchId,
        isActive: user.isActive
      }
    });
  } catch (err) {
    next(err);
  }
});

router.put('/staff/:id', validate({ body: updateStaffSchema }), async (req, res, next) => {
  try {
    const { name, role, branchId, isActive } = req.body;
    if (role === 'staff' && (!branchId || !Types.ObjectId.isValid(branchId))) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Branch is required for staff accounts');
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          name,
          role,
          branchId: branchId ? new Types.ObjectId(branchId) : null,
          isActive
        }
      },
      { new: true }
    ).select('-passwordHash -refreshTokens');
    if (!user) throw new AppError(404, 'NOT_FOUND', 'Staff user not found');
    res.json({ data: user });
  } catch (err) {
    next(err);
  }
});

router.post('/staff/:id/reset-password', async (req, res, next) => {
  try {
    const schema = z.object({ password: z.string().min(8).max(100) }).strict();
    const { password } = schema.parse(req.body);
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { passwordHash, failedLoginAttempts: 0, lockUntil: null } },
      { new: true }
    ).select('-passwordHash -refreshTokens');
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
    res.json({ data: { ok: true } });
  } catch (err) {
    next(err);
  }
});

router.delete('/staff/:id', async (req, res, next) => {
  try {
    if (req.params.id === req.user!.id) {
      throw new AppError(400, 'VALIDATION_ERROR', 'You cannot deactivate your own account');
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: false } },
      { new: true }
    ).select('-passwordHash -refreshTokens');
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
    res.json({ data: user });
  } catch (err) {
    next(err);
  }
});

// Settings
const settingsSchema = z
  .object({
    brandName: z.string().trim().min(1).max(80),
    gstPercent: z.number().min(0).max(50),
    egglessSurchargePerKg: z.number().int().min(0),
    minOrderAmount: z.number().int().min(0),
    upi: z
      .object({
        id: z.string().trim().min(3),
        payeeName: z.string().trim().min(2),
        qrImageUrl: z.string().trim().optional().default('')
      })
      .strict(),
    upiProofWindowMinutes: z.number().int().min(5).max(180),
    maxProofAttempts: z.number().int().min(1).max(10),
    codEnabled: z.boolean(),
    upiEnabled: z.boolean(),
    currency: z.string().default('INR'),
    leadTimeHours: z.number().int().min(0).max(168)
  })
  .strict();

router.get('/settings', async (_req, res, next) => {
  try {
    const settings = await getSettings();
    res.json({ data: settings });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', validate({ body: settingsSchema }), async (req, res, next) => {
  try {
    const settings = await Settings.findOneAndUpdate(
      { key: 'default' },
      { $set: req.body },
      { upsert: true, new: true }
    );
    await writeAuditLog({
      actorId: req.user!.id,
      action: 'settings_updated',
      entity: 'Settings',
      entityId: settings._id
    });
    res.json({ data: settings });
  } catch (err) {
    next(err);
  }
});

export default router;

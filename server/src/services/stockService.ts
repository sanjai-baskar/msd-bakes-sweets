import { Types } from 'mongoose';
import { Branch, IBranch } from '../models/Branch';
import { Product } from '../models/Product';
import { ProductVariant } from '../models/ProductVariant';
import { ISettings } from '../models/Settings';
import { AppError } from '../utils/errors';
import { calculateOrderPricing, OrderPricingSummary, PriceLineInput } from './pricing';

export interface CartItemRequest {
  variantId: string;
  quantity: number;
  eggless: boolean;
  messageOnCake?: string;
}

export interface ValidationIssue {
  variantId: string;
  productId?: string;
  productName?: string;
  reason: 'OUT_OF_STOCK' | 'UNAVAILABLE_AT_BRANCH' | 'NOT_FOUND';
  message: string;
}

export async function validateCartAndPrice(params: {
  branchId: string;
  items: CartItemRequest[];
  fulfilment?: 'delivery' | 'pickup';
  settings: Pick<ISettings, 'gstPercent' | 'egglessSurchargePerKg'>;
}): Promise<{
  valid: boolean;
  issues: ValidationIssue[];
  branch: IBranch;
  pricing: OrderPricingSummary;
  productTypes: string[];
}> {
  const { branchId, items, fulfilment = 'delivery', settings } = params;

  if (!Types.ObjectId.isValid(branchId)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid branchId');
  }
  const branch = await Branch.findOne({ _id: branchId, isActive: true });
  if (!branch) {
    throw new AppError(404, 'NOT_FOUND', 'Selected branch not found or inactive');
  }

  const variantIds = items
    .map((i) => i.variantId)
    .filter((id) => Types.ObjectId.isValid(id))
    .map((id) => new Types.ObjectId(id));

  const variants = await ProductVariant.find({ _id: { $in: variantIds }, isActive: true });
  const variantMap = new Map(variants.map((v) => [String(v._id), v]));

  const productIds = Array.from(new Set(variants.map((v) => v.productId)));
  const products = await Product.find({ _id: { $in: productIds }, status: 'published' }).populate(
    'categoryId',
    'type'
  );
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  const issues: ValidationIssue[] = [];
  const priceLines: PriceLineInput[] = [];
  const qtyByProduct = new Map<string, number>();
  const productTypes = new Set<string>();

  for (const item of items) {
    const variant = variantMap.get(item.variantId);
    if (!variant) {
      issues.push({
        variantId: item.variantId,
        reason: 'NOT_FOUND',
        message: 'Selected option is no longer available'
      });
      continue;
    }
    const product = productMap.get(String(variant.productId));
    if (!product) {
      issues.push({
        variantId: item.variantId,
        reason: 'NOT_FOUND',
        message: 'Product is no longer available'
      });
      continue;
    }

    const cat = product.categoryId as unknown as { type?: string } | undefined;
    if (cat?.type) productTypes.add(cat.type);

    const branchAvail = product.availability.find((a) => String(a.branchId) === String(branch._id));
    if (!branchAvail || !branchAvail.isAvailable) {
      issues.push({
        variantId: item.variantId,
        productId: String(product._id),
        productName: product.name,
        reason: 'UNAVAILABLE_AT_BRANCH',
        message: `${product.name} is not available at ${branch.name}`
      });
      continue;
    }

    const prevQty = qtyByProduct.get(String(product._id)) ?? 0;
    const totalQtyForProduct = prevQty + item.quantity;
    qtyByProduct.set(String(product._id), totalQtyForProduct);

    if (branchAvail.stock !== null && branchAvail.stock < totalQtyForProduct) {
      issues.push({
        variantId: item.variantId,
        productId: String(product._id),
        productName: product.name,
        reason: 'OUT_OF_STOCK',
        message:
          branchAvail.stock <= 0
            ? `${product.name} is out of stock at ${branch.name}`
            : `Only ${branchAvail.stock} left of ${product.name} at ${branch.name}`
      });
      continue;
    }

    priceLines.push({
      product,
      variant,
      quantity: item.quantity,
      eggless: item.eggless,
      messageOnCake: item.messageOnCake
    });
  }

  const pricing = calculateOrderPricing({
    lines: priceLines,
    settings,
    fulfilment,
    branch
  });

  return {
    valid: issues.length === 0,
    issues,
    branch,
    pricing,
    productTypes: Array.from(productTypes)
  };
}

export async function reserveStockForOrder(
  branchId: Types.ObjectId,
  items: Array<{ productId: Types.ObjectId; quantity: number }>
): Promise<Array<{ productId: Types.ObjectId; quantity: number }>> {
  const agg = new Map<string, number>();
  for (const item of items) {
    const key = String(item.productId);
    agg.set(key, (agg.get(key) ?? 0) + item.quantity);
  }

  const reserved: Array<{ productId: Types.ObjectId; quantity: number }> = [];

  try {
    for (const [productIdStr, qty] of agg.entries()) {
      const productId = new Types.ObjectId(productIdStr);
      const product = await Product.findOne({ _id: productId, status: 'published' });
      if (!product) {
        throw new AppError(409, 'OUT_OF_STOCK', 'Product unavailable');
      }
      const avail = product.availability.find((a) => String(a.branchId) === String(branchId));
      if (!avail || !avail.isAvailable) {
        throw new AppError(
          409,
          'UNAVAILABLE_AT_BRANCH',
          `${product.name} is unavailable at the selected branch`
        );
      }

      if (avail.stock === null) {
        // Made to order: no stock decrement needed
        continue;
      }

      const res = await Product.updateOne(
        {
          _id: productId,
          availability: {
            $elemMatch: {
              branchId,
              isAvailable: true,
              stock: { $gte: qty }
            }
          }
        },
        {
          $inc: { 'availability.$.stock': -qty }
        }
      );

      if (res.modifiedCount === 0) {
        throw new AppError(409, 'OUT_OF_STOCK', `${product.name} is out of stock`);
      }

      reserved.push({ productId, quantity: qty });
    }
    return reserved;
  } catch (err) {
    if (reserved.length > 0) {
      await releaseStockForOrder(branchId, reserved);
    }
    throw err;
  }
}

export async function releaseStockForOrder(
  branchId: Types.ObjectId,
  items: Array<{ productId: Types.ObjectId; quantity: number }>
): Promise<void> {
  const agg = new Map<string, number>();
  for (const item of items) {
    const key = String(item.productId);
    agg.set(key, (agg.get(key) ?? 0) + item.quantity);
  }

  for (const [productIdStr, qty] of agg.entries()) {
    await Product.updateOne(
      {
        _id: new Types.ObjectId(productIdStr),
        availability: {
          $elemMatch: {
            branchId,
            stock: { $ne: null }
          }
        }
      },
      {
        $inc: { 'availability.$.stock': qty }
      }
    );
  }
}

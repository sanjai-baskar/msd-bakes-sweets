import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { Cart } from '../models/Cart';
import { ProductVariant } from '../models/ProductVariant';
import { getSettings } from '../services/settingsService';
import { validateCartAndPrice } from '../services/stockService';

const router = Router();

const cartItemSchema = z
  .object({
    variantId: z.string().min(1),
    quantity: z.number().int().min(1).max(50),
    eggless: z.boolean().default(false),
    note: z.string().max(150).optional(),
    messageOnCake: z.string().max(100).optional()
  })
  .strict();

const cartPayloadSchema = z
  .object({
    branchId: z.string().min(1),
    fulfilment: z.enum(['delivery', 'pickup']).optional().default('delivery'),
    items: z.array(cartItemSchema).max(50)
  })
  .strict();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ userId: req.user!.id }).lean();
    if (!cart || !cart.branchId || cart.items.length === 0) {
      return res.json({ data: { branchId: cart?.branchId || null, items: [], pricing: null } });
    }
    const settings = await getSettings();
    const validation = await validateCartAndPrice({
      branchId: String(cart.branchId),
      items: cart.items.map((i) => ({
        variantId: String(i.variantId),
        quantity: i.quantity,
        eggless: i.eggless,
        messageOnCake: i.note
      })),
      settings
    });
    res.json({
      data: {
        branchId: String(cart.branchId),
        items: cart.items,
        valid: validation.valid,
        issues: validation.issues,
        pricing: validation.pricing
      }
    });
  } catch (err) {
    next(err);
  }
});

router.put('/', requireAuth, validate({ body: cartPayloadSchema }), async (req, res, next) => {
  try {
    const { branchId, items } = req.body;
    const variantIds = items
      .map((i: any) => i.variantId)
      .filter((id: string) => Types.ObjectId.isValid(id));
    const variants = await ProductVariant.find({ _id: { $in: variantIds } }).lean();
    const varMap = new Map(variants.map((v) => [String(v._id), v]));

    const mappedItems = items
      .filter((i: any) => varMap.has(i.variantId))
      .map((i: any) => ({
        productId: varMap.get(i.variantId)!.productId,
        variantId: new Types.ObjectId(i.variantId),
        quantity: i.quantity,
        eggless: i.eggless,
        note: i.note || i.messageOnCake
      }));

    const cart = await Cart.findOneAndUpdate(
      { userId: req.user!.id },
      {
        $set: {
          branchId: new Types.ObjectId(branchId),
          items: mappedItems
        }
      },
      { upsert: true, new: true }
    );

    const settings = await getSettings();
    const validation = await validateCartAndPrice({
      branchId,
      items: req.body.items,
      fulfilment: req.body.fulfilment,
      settings
    });

    res.json({
      data: {
        branchId: String(cart.branchId),
        items: cart.items,
        valid: validation.valid,
        issues: validation.issues,
        pricing: validation.pricing
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/validate', validate({ body: cartPayloadSchema }), async (req, res, next) => {
  try {
    const settings = await getSettings();
    const result = await validateCartAndPrice({
      branchId: req.body.branchId,
      items: req.body.items,
      fulfilment: req.body.fulfilment,
      settings
    });

    res.json({
      data: {
        valid: result.valid,
        issues: result.issues,
        pricing: result.pricing,
        minOrderAmount: settings.minOrderAmount
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;

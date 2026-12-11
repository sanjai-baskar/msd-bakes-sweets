import { Router } from 'express';
import { z } from 'zod';
import {
  normalizePhone,
  optionalAuth,
  requireAuth,
  requireOrderAccess
} from '../middleware/auth';
import { validate } from '../middleware/validate';
import { Branch } from '../models/Branch';
import { Order } from '../models/Order';
import { PaymentProof } from '../models/PaymentProof';
import { cancelOrder, createOrder } from '../services/orderService';
import { getSettings } from '../services/settingsService';

const router = Router();

const createOrderSchema = z
  .object({
    branchId: z.string().min(1),
    fulfilment: z.enum(['delivery', 'pickup']),
    guest: z
      .object({
        name: z.string().trim().min(2, 'Name is required').max(80),
        phone: z.string().trim().min(10, 'Valid phone number required').max(20)
      })
      .strict(),
    address: z
      .object({
        line1: z.string().trim().min(3).max(200),
        line2: z.string().trim().max(200).optional(),
        city: z.string().trim().min(2).max(80),
        pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit pincode'),
        landmark: z.string().trim().max(120).optional()
      })
      .strict()
      .optional(),
    scheduledFor: z.string().min(1),
    paymentMethod: z.enum(['cod', 'upi']),
    customerNote: z.string().trim().max(300).optional(),
    items: z
      .array(
        z
          .object({
            variantId: z.string().min(1),
            quantity: z.number().int().min(1).max(50),
            eggless: z.boolean().default(false),
            messageOnCake: z.string().trim().max(80).optional()
          })
          .strict()
      )
      .min(1, 'Cart cannot be empty')
  })
  .strict();

router.post('/', optionalAuth, validate({ body: createOrderSchema }), async (req, res, next) => {
  try {
    const body = req.body;
    const result = await createOrder({
      ...body,
      guest: {
        name: body.guest.name,
        phone: normalizePhone(body.guest.phone)
      },
      userId: req.user?.id || null
    });

    res.status(201).json({
      data: {
        order: result.order,
        trackingToken: result.trackingToken,
        next: result.next
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = 10;
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = req.user!.phone
      ? { $or: [{ userId: req.user!.id }, { 'guest.phone': req.user!.phone }] }
      : { userId: req.user!.id };

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('branchId', 'name address phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter)
    ]);

    res.json({
      data: orders,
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

router.get('/:orderNumber', requireOrderAccess, async (req, res, next) => {
  try {
    const order = req.orderDoc!;
    const [branch, latestProof, attemptsCount, settings] = await Promise.all([
      Branch.findById(order.branchId).select('name address phone timings').lean(),
      PaymentProof.findOne({ orderId: order._id })
        .sort({ attempt: -1 })
        .select('status adminNote attempt utr amountClaimed createdAt reviewedAt')
        .lean(),
      PaymentProof.countDocuments({ orderId: order._id }),
      getSettings()
    ]);

    res.json({
      data: {
        order: {
          ...order.toObject(),
          branch
        },
        latestProof: latestProof || null,
        attemptsUsed: attemptsCount,
        attemptsLeft: Math.max(0, settings.maxProofAttempts - attemptsCount)
      }
    });
  } catch (err) {
    next(err);
  }
});

const cancelSchema = z
  .object({
    reason: z.string().trim().min(2).max(200).optional().default('Cancelled by customer')
  })
  .strict();

router.post(
  '/:orderNumber/cancel',
  requireOrderAccess,
  validate({ body: cancelSchema }),
  async (req, res, next) => {
    try {
      const order = req.orderDoc!;
      const actorRole =
        req.user && (req.user.role === 'admin' || req.user.role === 'staff')
          ? req.user.role
          : 'customer';
      const updated = await cancelOrder({
        order,
        actorId: req.user?.id,
        actorRole,
        reason: req.body.reason
      });

      res.json({ data: { order: updated } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;

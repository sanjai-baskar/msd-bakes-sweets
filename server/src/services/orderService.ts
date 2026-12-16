import mongoose, { Schema, Types } from 'mongoose';
import { IBranch } from '../models/Branch';
import { IOrder, Order, OrderStatus } from '../models/Order';
import { User } from '../models/User';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { generateTrackingToken } from '../utils/tokens';
import { writeAuditLog } from './auditService';
import { assertValidOrderTransition } from './orderStateMachine';
import { getSettings } from './settingsService';
import {
  CartItemRequest,
  releaseStockForOrder,
  reserveStockForOrder,
  validateCartAndPrice
} from './stockService';

interface ICounter {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 }
});

const Counter = mongoose.models.Counter || mongoose.model<ICounter>('Counter', counterSchema);

async function generateOrderNumber(): Promise<string> {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const dateKey = `${y}${m}${d}`;

  const doc = await Counter.findOneAndUpdate(
    { _id: `order_${dateKey}` },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );
  return `BK-${dateKey}-${String(doc.seq).padStart(4, '0')}`;
}

function validateSchedule(branch: IBranch, scheduledFor: Date, hasCakes: boolean, leadTimeHours: number): void {
  if (Number.isNaN(scheduledFor.getTime())) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid scheduled date/time');
  }
  const now = Date.now();
  const minHours = hasCakes ? leadTimeHours : 2;
  const minMs = minHours * 60 * 60 * 1000;
  // Allow 5 minute clock skew tolerance
  if (scheduledFor.getTime() < now + minMs - 5 * 60 * 1000) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Please pick a slot at least ${minHours} hours from now`
    );
  }

  if (branch.timings && branch.timings.length > 0) {
    // Evaluate in IST (+05:30) so local bakery hours match scheduled slot strings
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(scheduledFor.getTime() + istOffsetMs);
    const day = istDate.getUTCDay();
    const timing = branch.timings.find((t) => t.day === day);
    if (timing) {
      if (timing.closed) {
        throw new AppError(400, 'VALIDATION_ERROR', `${branch.name} is closed on the selected day`);
      }
      const hh = String(istDate.getUTCHours()).padStart(2, '0');
      const mm = String(istDate.getUTCMinutes()).padStart(2, '0');
      const hhmm = `${hh}:${mm}`;
      if (hhmm < timing.open || hhmm > timing.close) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          `Selected time must be within branch hours (${timing.open}–${timing.close})`
        );
      }
    }
  }
}

export interface CreateOrderInput {
  userId?: string | null;
  branchId: string;
  fulfilment: 'delivery' | 'pickup';
  guest: { name: string; phone: string };
  address?: {
    line1: string;
    line2?: string;
    city: string;
    pincode: string;
    landmark?: string;
  };
  scheduledFor: string;
  paymentMethod: 'cod' | 'upi';
  customerNote?: string;
  items: CartItemRequest[];
}

export async function createOrder(input: CreateOrderInput): Promise<{
  order: IOrder;
  trackingToken: string;
  next: 'confirmation' | 'upi_payment';
}> {
  const settings = await getSettings();

  if (input.paymentMethod === 'cod' && !settings.codEnabled) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Cash on Delivery is currently disabled');
  }
  if (input.paymentMethod === 'upi' && !settings.upiEnabled) {
    throw new AppError(400, 'VALIDATION_ERROR', 'UPI payment is currently disabled');
  }

  const validation = await validateCartAndPrice({
    branchId: input.branchId,
    items: input.items,
    fulfilment: input.fulfilment,
    settings
  });

  if (!validation.valid) {
    const firstIssue = validation.issues[0];
    const code = firstIssue?.reason === 'UNAVAILABLE_AT_BRANCH' ? 'UNAVAILABLE_AT_BRANCH' : 'OUT_OF_STOCK';
    throw new AppError(409, code, firstIssue?.message || 'Some items are unavailable');
  }

  const { branch, pricing, productTypes } = validation;

  if (pricing.subtotal < settings.minOrderAmount) {
    const minRs = (settings.minOrderAmount / 100).toFixed(0);
    throw new AppError(422 as number, 'BELOW_MIN_ORDER', `Minimum order amount is ₹${minRs}`);
  }

  if (input.fulfilment === 'delivery') {
    if (!input.address || !input.address.line1 || !input.address.city || !input.address.pincode) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Delivery address is required');
    }
    if (
      branch.servicePincodes.length > 0 &&
      !branch.servicePincodes.includes(input.address.pincode.trim())
    ) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `Pincode ${input.address.pincode} is not served by ${branch.name}`,
        { 'address.pincode': 'Outside branch delivery area' }
      );
    }
  }

  const scheduledDate = new Date(input.scheduledFor);
  const hasCakes = productTypes.includes('cake');
  validateSchedule(branch, scheduledDate, hasCakes, settings.leadTimeHours);

  const reserved = await reserveStockForOrder(
    branch._id,
    pricing.items.map((i) => ({ productId: i.productId, quantity: i.quantity }))
  );

  try {
    const orderNumber = await generateOrderNumber();
    const trackingToken = generateTrackingToken();
    const isUpi = input.paymentMethod === 'upi';

    const order = await Order.create({
      orderNumber,
      userId: input.userId ? new Types.ObjectId(input.userId) : null,
      guest: input.guest,
      branchId: branch._id,
      fulfilment: input.fulfilment,
      address: input.fulfilment === 'delivery' ? input.address : undefined,
      scheduledFor: scheduledDate,
      items: pricing.items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        name: item.name,
        variantLabel: item.variantLabel,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        eggless: item.eggless,
        egglessSurcharge: item.egglessSurcharge,
        lineTotal: item.lineTotal,
        messageOnCake: item.messageOnCake
      })),
      pricing: {
        subtotal: pricing.subtotal,
        egglessTotal: pricing.egglessTotal,
        gst: pricing.gst,
        deliveryFee: pricing.deliveryFee,
        discount: pricing.discount,
        total: pricing.total
      },
      paymentMethod: input.paymentMethod,
      paymentStatus: isUpi ? 'awaiting_proof' : 'cod_pending',
      orderStatus: 'placed',
      statusHistory: [
        {
          status: 'placed',
          by: input.userId ? new Types.ObjectId(input.userId) : undefined,
          at: new Date(),
          note: isUpi ? 'Order placed, awaiting UPI payment' : 'Order placed with Cash on Delivery'
        }
      ],
      customerNote: input.customerNote,
      trackingToken,
      upiProofExpiresAt: isUpi
        ? new Date(Date.now() + settings.upiProofWindowMinutes * 60 * 1000)
        : undefined
    });

    // Persist the customer's personal details and delivery address on their
    // account so the next checkout is pre-filled and the profile stays current.
    if (input.userId) {
      try {
        const user = await User.findById(input.userId);
        if (user && user.role === 'customer') {
          if (input.guest.name) user.name = input.guest.name;
          if (input.fulfilment === 'delivery' && input.address) {
            const addr = input.address;
            const existing = user.addresses[0];
            if (existing) {
              existing.line1 = addr.line1;
              existing.line2 = addr.line2 || '';
              existing.city = addr.city;
              existing.pincode = addr.pincode;
              existing.landmark = addr.landmark || '';
              if (!existing.label) existing.label = 'Home';
            } else {
              user.addresses.push({
                label: 'Home',
                line1: addr.line1,
                line2: addr.line2,
                city: addr.city,
                pincode: addr.pincode,
                landmark: addr.landmark
              });
            }
          }
          await user.save();
        }
      } catch (profileErr) {
        logger.warn(
          { err: profileErr, userId: input.userId },
          'Could not sync order details to customer profile'
        );
      }
    }

    return {
      order,
      trackingToken,
      next: isUpi ? 'upi_payment' : 'confirmation'
    };
  } catch (err) {
    await releaseStockForOrder(branch._id, reserved);
    throw err;
  }
}

export async function cancelOrder(params: {
  order: IOrder;
  actorId?: string;
  actorRole: 'customer' | 'staff' | 'admin';
  reason: string;
}): Promise<IOrder> {
  const { order, actorId, actorRole, reason } = params;

  if (order.orderStatus === 'cancelled') {
    throw new AppError(409, 'INVALID_TRANSITION', 'Order is already cancelled');
  }
  if (order.orderStatus === 'delivered') {
    throw new AppError(409, 'INVALID_TRANSITION', 'Delivered orders cannot be cancelled');
  }

  if (actorRole === 'customer') {
    if (!['placed', 'payment_verified'].includes(order.orderStatus)) {
      throw new AppError(
        409,
        'INVALID_TRANSITION',
        'Order is already being prepared and can only be cancelled by branch staff'
      );
    }
  }

  assertValidOrderTransition({
    currentStatus: order.orderStatus,
    nextStatus: 'cancelled',
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    fulfilment: order.fulfilment
  });

  const updated = await Order.findOneAndUpdate(
    { _id: order._id, orderStatus: { $nin: ['delivered', 'cancelled'] } },
    {
      $set: { orderStatus: 'cancelled', cancelReason: reason },
      $push: {
        statusHistory: {
          status: 'cancelled',
          by: actorId ? new Types.ObjectId(actorId) : undefined,
          at: new Date(),
          note: reason
        }
      }
    },
    { new: true }
  );

  if (!updated) {
    throw new AppError(409, 'INVALID_TRANSITION', 'Order state changed concurrently');
  }

  await releaseStockForOrder(
    updated.branchId,
    updated.items.map((i) => ({ productId: i.productId, quantity: i.quantity }))
  );

  if (actorId && actorRole !== 'customer') {
    await writeAuditLog({
      actorId,
      action: 'order_cancelled',
      entity: 'Order',
      entityId: updated._id,
      meta: { orderNumber: updated.orderNumber, reason }
    });
  }

  return updated;
}

export async function updateOrderStatus(params: {
  order: IOrder;
  nextStatus: OrderStatus;
  actorId: string;
  note?: string;
}): Promise<IOrder> {
  const { order, nextStatus, actorId, note } = params;

  if (nextStatus === 'cancelled') {
    return cancelOrder({
      order,
      actorId,
      actorRole: 'staff',
      reason: note || 'Cancelled by staff'
    });
  }

  assertValidOrderTransition({
    currentStatus: order.orderStatus,
    nextStatus,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    fulfilment: order.fulfilment
  });

  const updated = await Order.findOneAndUpdate(
    { _id: order._id, orderStatus: order.orderStatus },
    {
      $set: { orderStatus: nextStatus },
      $push: {
        statusHistory: {
          status: nextStatus,
          by: new Types.ObjectId(actorId),
          at: new Date(),
          note
        }
      }
    },
    { new: true }
  );

  if (!updated) {
    throw new AppError(409, 'INVALID_TRANSITION', 'Order status was updated concurrently');
  }

  await writeAuditLog({
    actorId,
    action: 'order_status_updated',
    entity: 'Order',
    entityId: updated._id,
    meta: { orderNumber: updated.orderNumber, from: order.orderStatus, to: nextStatus, note }
  });

  return updated;
}

export async function expireUnpaidUpiOrders(): Promise<number> {
  const now = new Date();
  const candidates = await Order.find({
    paymentMethod: 'upi',
    paymentStatus: { $in: ['awaiting_proof', 'rejected'] },
    orderStatus: 'placed',
    upiProofExpiresAt: { $lte: now }
  });

  let expiredCount = 0;

  for (const candidate of candidates) {
    const updated = await Order.findOneAndUpdate(
      {
        _id: candidate._id,
        orderStatus: 'placed',
        paymentStatus: { $in: ['awaiting_proof', 'rejected'] }
      },
      {
        $set: {
          orderStatus: 'cancelled',
          paymentStatus: 'expired',
          cancelReason: 'payment_timeout'
        },
        $push: {
          statusHistory: {
            status: 'cancelled',
            at: now,
            note: 'UPI payment proof window expired'
          }
        }
      },
      { new: true }
    );

    if (updated) {
      await releaseStockForOrder(
        updated.branchId,
        updated.items.map((i) => ({ productId: i.productId, quantity: i.quantity }))
      );
      expiredCount += 1;
      logger.info({ orderNumber: updated.orderNumber }, 'Expired unpaid UPI order');
    }
  }

  return expiredCount;
}

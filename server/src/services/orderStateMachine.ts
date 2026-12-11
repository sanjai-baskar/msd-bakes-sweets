import { OrderStatus, PaymentMethod, PaymentStatus } from '../models/Order';
import { AppError } from '../utils/errors';

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  placed: ['payment_verified', 'preparing', 'cancelled'],
  payment_verified: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['out_for_delivery', 'delivered', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: []
};

export function getAllowedNextStatuses(params: {
  currentStatus: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  fulfilment: 'delivery' | 'pickup';
}): OrderStatus[] {
  const { currentStatus, paymentMethod, paymentStatus, fulfilment } = params;
  const raw = ALLOWED_TRANSITIONS[currentStatus] || [];

  return raw.filter((next) => {
    if (currentStatus === 'placed') {
      if (next === 'payment_verified' && paymentMethod !== 'upi') return false;
      if (next === 'preparing' && paymentMethod === 'upi' && paymentStatus !== 'verified') {
        return false;
      }
    }
    if (next === 'preparing' && paymentMethod === 'upi' && paymentStatus !== 'verified') {
      return false;
    }
    if (currentStatus === 'ready') {
      if (next === 'out_for_delivery' && fulfilment !== 'delivery') return false;
      if (next === 'delivered' && fulfilment !== 'pickup') return false;
    }
    return true;
  });
}

export function assertValidOrderTransition(params: {
  currentStatus: OrderStatus;
  nextStatus: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  fulfilment: 'delivery' | 'pickup';
}): void {
  const { currentStatus, nextStatus, paymentMethod, paymentStatus, fulfilment } = params;
  const baseAllowed = ALLOWED_TRANSITIONS[currentStatus] || [];

  if (!baseAllowed.includes(nextStatus)) {
    throw new AppError(
      409,
      'INVALID_TRANSITION',
      `Cannot move order from ${currentStatus} to ${nextStatus}`
    );
  }

  if (nextStatus === 'preparing' && paymentMethod === 'upi' && paymentStatus !== 'verified') {
    throw new AppError(
      409,
      'INVALID_TRANSITION',
      'UPI order cannot move to preparing until payment is verified'
    );
  }

  if (nextStatus === 'payment_verified' && paymentMethod !== 'upi') {
    throw new AppError(
      409,
      'INVALID_TRANSITION',
      'Only UPI orders can transition to payment_verified'
    );
  }

  if (currentStatus === 'ready') {
    if (nextStatus === 'out_for_delivery' && fulfilment !== 'delivery') {
      throw new AppError(
        409,
        'INVALID_TRANSITION',
        'Pickup orders cannot move to out_for_delivery'
      );
    }
    if (nextStatus === 'delivered' && fulfilment !== 'pickup') {
      throw new AppError(
        409,
        'INVALID_TRANSITION',
        'Delivery orders must go through out_for_delivery before delivered'
      );
    }
  }
}

import { apiFetch, apiFetchWithMeta } from './client';
import { BranchDto } from './products';

export interface OrderItemDto {
  productId: string;
  variantId: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  eggless: boolean;
  egglessSurcharge: number;
  lineTotal: number;
  messageOnCake?: string;
}

export interface OrderDto {
  _id: string;
  orderNumber: string;
  guest: { name: string; phone: string };
  branchId: string | BranchDto;
  branch?: BranchDto;
  fulfilment: 'delivery' | 'pickup';
  address?: {
    line1: string;
    line2?: string;
    city: string;
    pincode: string;
    landmark?: string;
  };
  scheduledFor: string;
  items: OrderItemDto[];
  pricing: {
    subtotal: number;
    egglessTotal: number;
    gst: number;
    deliveryFee: number;
    discount: number;
    total: number;
  };
  paymentMethod: 'cod' | 'upi';
  paymentStatus:
    | 'cod_pending'
    | 'cod_collected'
    | 'awaiting_proof'
    | 'pending_verification'
    | 'verified'
    | 'rejected'
    | 'refunded'
    | 'expired';
  orderStatus:
    | 'placed'
    | 'payment_verified'
    | 'preparing'
    | 'ready'
    | 'out_for_delivery'
    | 'delivered'
    | 'cancelled';
  statusHistory: Array<{ status: string; at: string; note?: string }>;
  cancelReason?: string;
  customerNote?: string;
  trackingToken?: string;
  upiProofExpiresAt?: string;
  createdAt: string;
}

export interface CartValidationResult {
  valid: boolean;
  issues: Array<{
    variantId: string;
    productId?: string;
    productName?: string;
    reason: string;
    message: string;
  }>;
  pricing: {
    subtotal: number;
    egglessTotal: number;
    gst: number;
    deliveryFee: number;
    discount: number;
    total: number;
  };
  minOrderAmount: number;
}

export function validateCart(payload: {
  branchId: string;
  fulfilment?: 'delivery' | 'pickup';
  items: Array<{
    variantId: string;
    quantity: number;
    eggless: boolean;
    messageOnCake?: string;
  }>;
}) {
  return apiFetch<CartValidationResult>('/cart/validate', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function createOrder(payload: {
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
  items: Array<{
    variantId: string;
    quantity: number;
    eggless: boolean;
    messageOnCake?: string;
  }>;
}) {
  return apiFetch<{
    order: OrderDto;
    trackingToken: string;
    next: 'confirmation' | 'upi_payment';
  }>('/orders', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function fetchOrderTracking(
  orderNumber: string,
  auth: { token?: string; phone?: string }
) {
  const qs = new URLSearchParams();
  if (auth.token) qs.set('token', auth.token);
  if (auth.phone) qs.set('phone', auth.phone);
  return apiFetch<{
    order: OrderDto;
    latestProof: {
      status: 'pending' | 'approved' | 'rejected';
      adminNote?: string;
      attempt: number;
      utr: string;
      createdAt: string;
    } | null;
    attemptsUsed: number;
    attemptsLeft: number;
  }>(`/orders/${encodeURIComponent(orderNumber)}?${qs.toString()}`);
}

export function cancelCustomerOrder(
  orderNumber: string,
  payload: { reason: string; token?: string; phone?: string }
) {
  const qs = new URLSearchParams();
  if (payload.token) qs.set('token', payload.token);
  if (payload.phone) qs.set('phone', payload.phone);
  return apiFetch<{ order: OrderDto }>(
    `/orders/${encodeURIComponent(orderNumber)}/cancel?${qs.toString()}`,
    {
      method: 'POST',
      body: JSON.stringify({ reason: payload.reason })
    }
  );
}

export function fetchMyOrders(page = 1) {
  return apiFetchWithMeta<
    OrderDto[],
    { page: number; limit: number; total: number; totalPages: number }
  >(`/orders/mine?page=${page}`);
}

import mongoose, { Document, Schema, Types } from 'mongoose';

export type FulfilmentType = 'delivery' | 'pickup';
export type PaymentMethod = 'cod' | 'upi';
export type OrderStatus =
  | 'placed'
  | 'payment_verified'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus =
  | 'cod_pending'
  | 'cod_collected'
  | 'awaiting_proof'
  | 'pending_verification'
  | 'verified'
  | 'rejected'
  | 'refunded'
  | 'expired';

export interface IOrderItem {
  productId: Types.ObjectId;
  variantId: Types.ObjectId;
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  eggless: boolean;
  egglessSurcharge: number;
  lineTotal: number;
  messageOnCake?: string;
}

export interface IStatusHistoryEntry {
  status: OrderStatus;
  by?: Types.ObjectId;
  at: Date;
  note?: string;
}

export interface IOrder extends Document {
  _id: Types.ObjectId;
  orderNumber: string;
  userId?: Types.ObjectId | null;
  guest: {
    name: string;
    phone: string;
  };
  branchId: Types.ObjectId;
  fulfilment: FulfilmentType;
  address?: {
    line1: string;
    line2?: string;
    city: string;
    pincode: string;
    landmark?: string;
  };
  scheduledFor: Date;
  items: IOrderItem[];
  pricing: {
    subtotal: number;
    egglessTotal: number;
    gst: number;
    deliveryFee: number;
    discount: number;
    total: number;
  };
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  statusHistory: IStatusHistoryEntry[];
  cancelReason?: string;
  customerNote?: string;
  trackingToken: string;
  upiProofExpiresAt?: Date;
  codCollectedAmount?: number;
  codCollectedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: Schema.Types.ObjectId, ref: 'ProductVariant', required: true },
    name: { type: String, required: true },
    variantLabel: { type: String, required: true },
    unitPrice: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    eggless: { type: Boolean, default: false },
    egglessSurcharge: { type: Number, default: 0 },
    lineTotal: { type: Number, required: true },
    messageOnCake: { type: String, trim: true }
  },
  { _id: false }
);

const statusHistorySchema = new Schema<IStatusHistoryEntry>(
  {
    status: {
      type: String,
      enum: [
        'placed',
        'payment_verified',
        'preparing',
        'ready',
        'out_for_delivery',
        'delivered',
        'cancelled'
      ],
      required: true
    },
    by: { type: Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date, required: true, default: Date.now },
    note: { type: String }
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    guest: {
      name: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true }
    },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    fulfilment: { type: String, enum: ['delivery', 'pickup'], required: true },
    address: {
      line1: { type: String, trim: true },
      line2: { type: String, trim: true },
      city: { type: String, trim: true },
      pincode: { type: String, trim: true },
      landmark: { type: String, trim: true }
    },
    scheduledFor: { type: Date, required: true },
    items: { type: [orderItemSchema], required: true },
    pricing: {
      subtotal: { type: Number, required: true },
      egglessTotal: { type: Number, required: true },
      gst: { type: Number, required: true },
      deliveryFee: { type: Number, required: true },
      discount: { type: Number, default: 0 },
      total: { type: Number, required: true }
    },
    paymentMethod: { type: String, enum: ['cod', 'upi'], required: true },
    paymentStatus: {
      type: String,
      enum: [
        'cod_pending',
        'cod_collected',
        'awaiting_proof',
        'pending_verification',
        'verified',
        'rejected',
        'refunded',
        'expired'
      ],
      required: true
    },
    orderStatus: {
      type: String,
      enum: [
        'placed',
        'payment_verified',
        'preparing',
        'ready',
        'out_for_delivery',
        'delivered',
        'cancelled'
      ],
      required: true,
      default: 'placed'
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    cancelReason: { type: String },
    customerNote: { type: String },
    trackingToken: { type: String, required: true },
    upiProofExpiresAt: { type: Date },
    codCollectedAmount: { type: Number },
    codCollectedAt: { type: Date }
  },
  { timestamps: true }
);

orderSchema.index({ branchId: 1, orderStatus: 1, createdAt: -1 });
orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ 'guest.phone': 1 });
orderSchema.index({ paymentMethod: 1, paymentStatus: 1, upiProofExpiresAt: 1 });

export const Order = mongoose.model<IOrder>('Order', orderSchema);

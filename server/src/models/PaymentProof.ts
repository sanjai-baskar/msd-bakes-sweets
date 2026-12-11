import mongoose, { Document, Schema, Types } from 'mongoose';

export type ProofStatus = 'pending' | 'approved' | 'rejected';

export interface IPaymentProof extends Document {
  _id: Types.ObjectId;
  orderId: Types.ObjectId;
  branchId: Types.ObjectId;
  imageUrl: string;
  imageHash: string;
  utr: string;
  amountClaimed: number;
  attempt: number;
  status: ProofStatus;
  adminNote?: string;
  bankMatched: boolean;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const paymentProofSchema = new Schema<IPaymentProof>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    imageUrl: { type: String, required: true },
    imageHash: { type: String, required: true },
    utr: { type: String, required: true, trim: true },
    amountClaimed: { type: Number, required: true, min: 0 },
    attempt: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    adminNote: { type: String, trim: true },
    bankMatched: { type: Boolean, default: false },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date }
  },
  { timestamps: true }
);

paymentProofSchema.index({ status: 1, branchId: 1, createdAt: 1 });
paymentProofSchema.index({ utr: 1, status: 1 });
paymentProofSchema.index({ imageHash: 1 });
paymentProofSchema.index({ orderId: 1, attempt: 1 }, { unique: true });
paymentProofSchema.index(
  { utr: 1 },
  { unique: true, partialFilterExpression: { status: 'approved' } }
);

export const PaymentProof = mongoose.model<IPaymentProof>('PaymentProof', paymentProofSchema);

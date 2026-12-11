import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IProductVariant extends Document {
  _id: Types.ObjectId;
  productId: Types.ObjectId;
  label: string;
  weightKg: number | null;
  price: number;
  sku: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const variantSchema = new Schema<IProductVariant>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    label: { type: String, required: true, trim: true },
    weightKg: { type: Number, default: null },
    price: { type: Number, required: true, min: 0 },
    sku: { type: String, required: true, unique: true, trim: true },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 }
  },
  { timestamps: true }
);

export const ProductVariant = mongoose.model<IProductVariant>('ProductVariant', variantSchema);

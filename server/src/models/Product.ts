import mongoose, { Document, Schema, Types } from 'mongoose';

export type PriceUnit = 'per_kg' | 'per_piece' | 'per_box';
export type ProductStatus = 'draft' | 'published' | 'archived';

export interface IProductImage {
  url: string;
  alt: string;
}

export interface IBranchAvailability {
  branchId: Types.ObjectId;
  isAvailable: boolean;
  stock: number | null; // null = made to order
}

export interface IProduct extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  categoryId: Types.ObjectId;
  description: string;
  ingredients?: string;
  allergens?: string;
  images: IProductImage[];
  basePrice: number;
  priceUnit: PriceUnit;
  hasEggless: boolean;
  egglessSurchargePerKg?: number;
  egglessFlat?: number;
  gstApplicable: boolean;
  tags: string[];
  availability: IBranchAvailability[];
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
}

const imageSchema = new Schema<IProductImage>(
  {
    url: { type: String, required: true },
    alt: { type: String, default: '' }
  },
  { _id: false }
);

const availabilitySchema = new Schema<IBranchAvailability>(
  {
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    isAvailable: { type: Boolean, default: true },
    stock: { type: Number, default: null }
  },
  { _id: false }
);

const productSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    description: { type: String, required: true, default: '' },
    ingredients: { type: String, default: '' },
    allergens: { type: String, default: '' },
    images: { type: [imageSchema], default: [] },
    basePrice: { type: Number, required: true, min: 0 },
    priceUnit: {
      type: String,
      enum: ['per_kg', 'per_piece', 'per_box'],
      required: true,
      default: 'per_kg'
    },
    hasEggless: { type: Boolean, default: true },
    egglessSurchargePerKg: { type: Number, min: 0 },
    egglessFlat: { type: Number, min: 0 },
    gstApplicable: { type: Boolean, default: true },
    tags: { type: [String], default: [] },
    availability: { type: [availabilitySchema], default: [] },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      required: true,
      default: 'draft'
    }
  },
  { timestamps: true }
);

productSchema.index({ categoryId: 1, status: 1 });
productSchema.index({ name: 'text', description: 'text', tags: 'text' });

export const Product = mongoose.model<IProduct>('Product', productSchema);

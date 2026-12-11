import mongoose, { Document, Schema, Types } from 'mongoose';

export type CategoryType = 'cake' | 'snack' | 'hamper';

export interface ICategory extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  sortOrder: number;
  isActive: boolean;
  type: CategoryType;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true },
    image: { type: String, trim: true },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    type: { type: String, enum: ['cake', 'snack', 'hamper'], required: true, default: 'cake' }
  },
  { timestamps: true }
);

export const Category = mongoose.model<ICategory>('Category', categorySchema);

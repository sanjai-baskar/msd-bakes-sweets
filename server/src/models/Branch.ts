import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IBranchTiming {
  day: number; // 0-6 (Sunday=0)
  open: string;
  close: string;
  closed: boolean;
}

export interface IBranch extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  address: {
    line1: string;
    city: string;
    pincode: string;
    lat?: number;
    lng?: number;
  };
  phone: string;
  timings: IBranchTiming[];
  servicePincodes: string[];
  deliveryFee: number;
  freeDeliveryAbove: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const timingSchema = new Schema<IBranchTiming>(
  {
    day: { type: Number, min: 0, max: 6, required: true },
    open: { type: String, required: true, default: '06:00' },
    close: { type: String, required: true, default: '23:00' },
    closed: { type: Boolean, default: false }
  },
  { _id: false }
);

const branchSchema = new Schema<IBranch>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    address: {
      line1: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      pincode: { type: String, required: true, trim: true },
      lat: { type: Number },
      lng: { type: Number }
    },
    phone: { type: String, required: true, trim: true },
    timings: { type: [timingSchema], default: [] },
    servicePincodes: { type: [String], default: [] },
    deliveryFee: { type: Number, required: true, default: 5000, min: 0 },
    freeDeliveryAbove: { type: Number, required: true, default: 80000, min: 0 },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

branchSchema.index({ servicePincodes: 1 });

export const Branch = mongoose.model<IBranch>('Branch', branchSchema);

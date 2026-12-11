import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISettings extends Document {
  _id: Types.ObjectId;
  key: string;
  brandName: string;
  gstPercent: number;
  egglessSurchargePerKg: number;
  minOrderAmount: number;
  upi: {
    id: string;
    payeeName: string;
    qrImageUrl?: string;
  };
  upiProofWindowMinutes: number;
  maxProofAttempts: number;
  codEnabled: boolean;
  upiEnabled: boolean;
  currency: string;
  leadTimeHours: number;
  createdAt: Date;
  updatedAt: Date;
}

const settingsSchema = new Schema<ISettings>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    brandName: { type: String, required: true, default: 'MSD Bakes and Sweets' },
    gstPercent: { type: Number, required: true, default: 5, min: 0, max: 50 },
    egglessSurchargePerKg: { type: Number, required: true, default: 10000, min: 0 },
    minOrderAmount: { type: Number, required: true, default: 30000, min: 0 },
    upi: {
      id: { type: String, required: true, default: 'bakery@upi' },
      payeeName: { type: String, required: true, default: 'MSD Bakes and Sweets' },
      qrImageUrl: { type: String, default: '' }
    },
    upiProofWindowMinutes: { type: Number, required: true, default: 30, min: 5 },
    maxProofAttempts: { type: Number, required: true, default: 3, min: 1 },
    codEnabled: { type: Boolean, default: true },
    upiEnabled: { type: Boolean, default: true },
    currency: { type: String, default: 'INR' },
    leadTimeHours: { type: Number, required: true, default: 24, min: 0 }
  },
  { timestamps: true }
);

export const Settings = mongoose.model<ISettings>('Settings', settingsSchema);

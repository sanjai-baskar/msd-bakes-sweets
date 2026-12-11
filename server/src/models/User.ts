import mongoose, { Document, Schema, Types } from 'mongoose';

export type UserRole = 'customer' | 'staff' | 'admin';

export interface IAddress {
  _id?: Types.ObjectId;
  label?: string;
  line1: string;
  line2?: string;
  city: string;
  pincode: string;
  landmark?: string;
}

export interface IRefreshTokenEntry {
  tokenHash: string;
  expiresAt: Date;
}

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email?: string;
  phone?: string;
  passwordHash?: string;
  role: UserRole;
  branchId?: Types.ObjectId;
  isActive: boolean;
  mustChangePassword?: boolean;
  addresses: IAddress[];
  lastLoginAt?: Date;
  failedLoginAttempts: number;
  lockUntil?: Date;
  refreshTokens: IRefreshTokenEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const addressSchema = new Schema<IAddress>(
  {
    label: { type: String, trim: true },
    line1: { type: String, required: true, trim: true },
    line2: { type: String, trim: true },
    city: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true }
  },
  { _id: true }
);

const refreshTokenSchema = new Schema<IRefreshTokenEntry>(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true }
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    passwordHash: { type: String },
    role: { type: String, enum: ['customer', 'staff', 'admin'], required: true, default: 'customer' },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    isActive: { type: Boolean, default: true },
    mustChangePassword: { type: Boolean, default: false },
    addresses: { type: [addressSchema], default: [] },
    lastLoginAt: { type: Date },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },
    refreshTokens: { type: [refreshTokenSchema], default: [] }
  },
  { timestamps: true }
);

userSchema.index({ email: 1 }, { unique: true, sparse: true });
userSchema.index({ phone: 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1, branchId: 1 });

export const User = mongoose.model<IUser>('User', userSchema);

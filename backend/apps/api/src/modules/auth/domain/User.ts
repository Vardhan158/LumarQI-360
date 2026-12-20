import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  email: string;
  phone: string;
  pendingPhone?: string;
  password?: string;
  name: string;
  role:
    | 'client'
    | 'contractor'
    | 'architect'
    | 'admin'
    | 'quality_inspector'
    | 'government_assistant'
    | 'supplier'
    | 'material_supplier'
    | 'interior_designer';
  status: 'pending' | 'active' | 'suspended';
  isVerified: boolean;
  profilePhotoUrl?: string;
  twoFactorEnabled?: boolean;
  requiresPasswordSetup?: boolean;
  activationTokenHash?: string;
  activationExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
    },
    pendingPhone: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'suspended'],
      default: 'pending',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    profilePhotoUrl: { type: String, default: '' },
    twoFactorEnabled: { type: Boolean, default: false },
    requiresPasswordSetup: { type: Boolean, default: false },
    activationTokenHash: { type: String, select: false },
    activationExpiresAt: { type: Date },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    role: {
      type: String,
      enum: [
        'client',
        'contractor',
        'architect',
        'admin',
        'quality_inspector',
        'government_assistant',
        'supplier',
        'material_supplier',
        'interior_designer',
      ],
      default: 'client',
    },
  },
  {
    timestamps: true,
  },
);

userSchema.index({ role: 1 });
userSchema.index({ isVerified: 1 });
userSchema.index({ createdAt: -1 });

export const User =
  (mongoose.models.User as mongoose.Model<IUser> | undefined) ||
  mongoose.model<IUser>('User', userSchema);

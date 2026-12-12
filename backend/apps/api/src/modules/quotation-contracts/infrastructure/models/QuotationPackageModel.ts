import mongoose, { Schema, type Document } from 'mongoose';
import type { BoqItem, PaymentMilestoneItem, QuotationStatus } from '../../domain/types.js';

export interface QuotationPackageDocument extends Document {
  tenantId: string;
  projectId: string;
  scopeVersion?: string;
  providerUserId: string;
  versionNumber: number;
  isLatest: boolean;
  isApprovedBaseline: boolean;
  boqItems: BoqItem[];
  materialSubtotal: number;
  labourSubtotal: number;
  equipmentSubtotal: number;
  otherSubtotal: number;
  subtotal: number;
  taxRatePercent: number;
  taxAmount: number;
  discountAmount: number;
  finalAmount: number;
  currency: string;
  validUntil: Date;
  inclusions: string[];
  exclusions: string[];
  paymentMilestones: PaymentMilestoneItem[];
  status: QuotationStatus;
  customerFeedback?: string;
  approvedByUserId?: string;
  approvedAt?: Date;
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const quotationPackageSchema = new Schema<QuotationPackageDocument>(
  {
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    scopeVersion: { type: String, index: true },
    providerUserId: { type: String, required: true, index: true },
    versionNumber: { type: Number, required: true, default: 1 },
    isLatest: { type: Boolean, default: true, index: true },
    isApprovedBaseline: { type: Boolean, default: false, index: true },
    boqItems: { type: [Object], default: [] },
    materialSubtotal: { type: Number, required: true, default: 0 },
    labourSubtotal: { type: Number, required: true, default: 0 },
    equipmentSubtotal: { type: Number, required: true, default: 0 },
    otherSubtotal: { type: Number, required: true, default: 0 },
    subtotal: { type: Number, required: true, default: 0 },
    taxRatePercent: { type: Number, required: true, default: 18 },
    taxAmount: { type: Number, required: true, default: 0 },
    discountAmount: { type: Number, required: true, default: 0 },
    finalAmount: { type: Number, required: true, default: 0 },
    currency: { type: String, required: true, default: 'INR' },
    validUntil: { type: Date, required: true, index: true },
    inclusions: { type: [String], default: [] },
    exclusions: { type: [String], default: [] },
    paymentMilestones: { type: [Object], default: [] },
    status: {
      type: String,
      enum: [
        'draft',
        'pending_customer_review',
        'correction_requested',
        'approved',
        'rejected',
        'superseded',
        'expired',
      ],
      default: 'pending_customer_review',
      index: true,
    },
    customerFeedback: { type: String },
    approvedByUserId: { type: String },
    approvedAt: { type: Date },
    submittedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

quotationPackageSchema.index({ projectId: 1, versionNumber: 1 }, { unique: true });

export const QuotationPackageModel =
  (mongoose.models.QuotationPackage as mongoose.Model<QuotationPackageDocument>) ||
  mongoose.model<QuotationPackageDocument>('QuotationPackage', quotationPackageSchema);

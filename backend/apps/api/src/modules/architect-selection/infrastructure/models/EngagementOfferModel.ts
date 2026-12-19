import mongoose, { Schema, type Document } from 'mongoose';
import type {
  EngagementOfferStatus,
  ProfessionalFeeProposal,
} from '../../domain/types.js';

export interface EngagementOfferDocument extends Document {
  requestId: string;
  tenantId: string;
  projectId: string;
  architectUserId: string;
  customerUserId: string;
  versionNumber: number;
  projectReference: string;
  proposedServiceScope: string;
  professionalFee: ProfessionalFeeProposal;
  estimatedDuration: string;
  deliverables: string[];
  engagementTerms: string;
  validUntil: Date;
  additionalRemarks?: string;
  status: EngagementOfferStatus;
  customerFeedback?: string;
  submittedAt: Date;
  respondedAt?: Date;
  withdrawnAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const engagementOfferSchema = new Schema<EngagementOfferDocument>(
  {
    requestId: { type: String, required: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    architectUserId: { type: String, required: true, index: true },
    customerUserId: { type: String, required: true, index: true },
    versionNumber: { type: Number, required: true },
    projectReference: { type: String, required: true },
    proposedServiceScope: { type: String, required: true },
    professionalFee: {
      applicable: { type: Boolean, required: true, default: true },
      amount: { type: Number },
      currency: { type: String },
      feeStructure: {
        type: String,
        enum: ['fixed', 'percentage', 'milestone_based', 'hourly'],
      },
      feeNotes: { type: String },
    },
    estimatedDuration: { type: String, required: true },
    deliverables: { type: [String], default: [] },
    engagementTerms: { type: String, required: true },
    validUntil: { type: Date, required: true },
    additionalRemarks: { type: String },
    status: {
      type: String,
      enum: [
        'pending_customer_review',
        'revision_requested',
        'accepted',
        'rejected',
        'withdrawn',
        'superseded',
        'expired',
      ],
      default: 'pending_customer_review',
      index: true,
    },
    customerFeedback: { type: String },
    submittedAt: { type: Date, required: true },
    respondedAt: { type: Date },
    withdrawnAt: { type: Date },
  },
  {
    strict: 'throw',
    timestamps: true,
  },
);

engagementOfferSchema.index(
  { requestId: 1, versionNumber: -1 },
  { unique: true },
);

export const EngagementOfferModel =
  (mongoose.models
    .EngagementOffer as mongoose.Model<EngagementOfferDocument>) ||
  mongoose.model<EngagementOfferDocument>(
    'EngagementOffer',
    engagementOfferSchema,
  );

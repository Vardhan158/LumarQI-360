import mongoose, { Schema, type Document } from 'mongoose';
import type { CommercialFeeProposal, ContractorEngagementOfferStatus } from '../../domain/types.js';

export interface ContractorEngagementOfferDocument extends Document {
  requestId: string;
  tenantId: string;
  projectId: string;
  contractorUserId: string;
  customerUserId: string;
  versionNumber: number;
  projectReference: string;
  proposedConstructionScope: string;
  estimatedFee: CommercialFeeProposal;
  estimatedDuration: string;
  deliverables: string[];
  engagementTerms: string;
  validUntil: Date;
  additionalRemarks?: string;
  status: ContractorEngagementOfferStatus;
  customerFeedback?: string;
  submittedAt: Date;
  respondedAt?: Date;
  withdrawnAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const contractorEngagementOfferSchema = new Schema<ContractorEngagementOfferDocument>(
  {
    requestId: { type: String, required: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    contractorUserId: { type: String, required: true, index: true },
    customerUserId: { type: String, required: true, index: true },
    versionNumber: { type: Number, required: true },
    projectReference: { type: String, required: true },
    proposedConstructionScope: { type: String, required: true },
    estimatedFee: {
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
    validUntil: { type: Date, required: true, index: true },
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
    submittedAt: { type: Date, required: true, default: Date.now },
    respondedAt: { type: Date },
    withdrawnAt: { type: Date },
  },
  { timestamps: true }
);

contractorEngagementOfferSchema.index({ requestId: 1, versionNumber: 1 }, { unique: true });

export const ContractorEngagementOfferModel =
  (mongoose.models.ContractorEngagementOffer as mongoose.Model<ContractorEngagementOfferDocument>) ||
  mongoose.model<ContractorEngagementOfferDocument>('ContractorEngagementOffer', contractorEngagementOfferSchema);

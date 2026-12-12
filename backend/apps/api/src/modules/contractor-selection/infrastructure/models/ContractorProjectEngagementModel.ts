import mongoose, { Schema, type Document } from 'mongoose';
import type { CommercialFeeProposal, ContractorProjectEngagementStatus } from '../../domain/types.js';

export interface ContractorProjectEngagementDocument extends Document {
  engagementCode: string;
  requestId: string;
  offerId: string;
  offerVersion: number;
  tenantId: string;
  projectId: string;
  customerUserId: string;
  contractorUserId: string;
  projectName: string;
  location: string;
  propertyType: string;
  agreedScope: string;
  agreedFee: CommercialFeeProposal;
  agreedDeliverables: string[];
  agreedTerms: string;
  estimatedDuration: string;
  status: ContractorProjectEngagementStatus;
  confirmedAt: Date;
  replacedByEngagementId?: string;
  supersededAt?: Date;
  terminationOrReplacementReason?: string;
  closedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const contractorProjectEngagementSchema = new Schema<ContractorProjectEngagementDocument>(
  {
    engagementCode: { type: String, required: true, unique: true, index: true },
    requestId: { type: String, required: true, index: true },
    offerId: { type: String, required: true, index: true },
    offerVersion: { type: Number, required: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    customerUserId: { type: String, required: true, index: true },
    contractorUserId: { type: String, required: true, index: true },
    projectName: { type: String, required: true },
    location: { type: String, required: true },
    propertyType: { type: String, required: true },
    agreedScope: { type: String, required: true },
    agreedFee: {
      applicable: { type: Boolean, required: true, default: true },
      amount: { type: Number },
      currency: { type: String },
      feeStructure: {
        type: String,
        enum: ['fixed', 'percentage', 'milestone_based', 'hourly'],
      },
      feeNotes: { type: String },
    },
    agreedDeliverables: { type: [String], default: [] },
    agreedTerms: { type: String, required: true },
    estimatedDuration: { type: String, required: true },
    status: {
      type: String,
      enum: ['active', 'replacement_pending', 'replaced', 'terminated', 'completed'],
      default: 'active',
      index: true,
    },
    confirmedAt: { type: Date, required: true },
    replacedByEngagementId: { type: String },
    supersededAt: { type: Date },
    terminationOrReplacementReason: { type: String },
    closedBy: { type: String },
  },
  { timestamps: true }
);

contractorProjectEngagementSchema.index(
  { tenantId: 1, projectId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['active', 'replacement_pending'] } },
  }
);

export const ContractorProjectEngagementModel =
  (mongoose.models.ContractorProjectEngagement as mongoose.Model<ContractorProjectEngagementDocument>) ||
  mongoose.model<ContractorProjectEngagementDocument>('ContractorProjectEngagement', contractorProjectEngagementSchema);

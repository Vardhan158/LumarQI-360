import mongoose, { Schema, type Document } from 'mongoose';
import type { ContractorReplacementRequestStatus, ContractorReplacementRequestType } from '../../domain/types.js';

export interface ContractorReplacementRequestDocument extends Document {
  engagementId: string;
  tenantId: string;
  projectId: string;
  requestedByUserId: string;
  requestedByRole: 'client' | 'admin';
  currentContractorUserId: string;
  requestType: ContractorReplacementRequestType;
  reason: string;
  proposedReplacementContractorUserId?: string;
  status: ContractorReplacementRequestStatus;
  reviewedByUserId?: string;
  reviewerName?: string;
  reviewNotes?: string;
  reviewedAt?: Date;
  resultingEngagementId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const contractorReplacementRequestSchema = new Schema<ContractorReplacementRequestDocument>(
  {
    engagementId: { type: String, required: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    requestedByUserId: { type: String, required: true },
    requestedByRole: { type: String, enum: ['client', 'admin'], required: true },
    currentContractorUserId: { type: String, required: true, index: true },
    requestType: { type: String, enum: ['replacement', 'termination'], required: true },
    reason: { type: String, required: true },
    proposedReplacementContractorUserId: { type: String },
    status: {
      type: String,
      enum: ['pending_admin_review', 'approved', 'rejected'],
      default: 'pending_admin_review',
      index: true,
    },
    reviewedByUserId: { type: String },
    reviewerName: { type: String },
    reviewNotes: { type: String },
    reviewedAt: { type: Date },
    resultingEngagementId: { type: String },
  },
  { timestamps: true }
);

export const ContractorReplacementRequestModel =
  (mongoose.models.ContractorReplacementRequest as mongoose.Model<ContractorReplacementRequestDocument>) ||
  mongoose.model<ContractorReplacementRequestDocument>('ContractorReplacementRequest', contractorReplacementRequestSchema);

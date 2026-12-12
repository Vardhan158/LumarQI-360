import mongoose, { Schema, type Document } from 'mongoose';
import type { ContractorBudgetInfo, CustomerDisclosureInfo, ContractorProjectRequestAttachment, ContractorProjectRequestStatus } from '../../domain/types.js';

export interface ContractorProjectRequestDocument extends Document {
  referenceCode: string;
  tenantId: string;
  projectId: string;
  customerUserId: string;
  contractorUserId: string;
  projectName: string;
  location: string;
  propertyType: string;
  requirements: string;
  scope: string;
  budget: ContractorBudgetInfo;
  expectedTimeline: string;
  customerDisclosure: CustomerDisclosureInfo;
  attachments: ContractorProjectRequestAttachment[];
  status: ContractorProjectRequestStatus;
  expiresAt?: Date;
  contractorResponseNote?: string;
  declineReason?: string;
  respondedAt?: Date;
  withdrawnReason?: string;
  withdrawnAt?: Date;
  latestOfferVersion: number;
  activeOfferId?: string;
  engagementId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const contractorProjectRequestSchema = new Schema<ContractorProjectRequestDocument>(
  {
    referenceCode: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    customerUserId: { type: String, required: true, index: true },
    contractorUserId: { type: String, required: true, index: true },
    projectName: { type: String, required: true },
    location: { type: String, required: true },
    propertyType: { type: String, required: true },
    requirements: { type: String, required: true },
    scope: { type: String, required: true },
    budget: {
      minAmount: { type: Number },
      maxAmount: { type: Number },
      currency: { type: String, required: true, default: 'INR' },
      notes: { type: String },
    },
    expectedTimeline: { type: String, required: true },
    customerDisclosure: {
      displayName: { type: String, required: true },
      companyOrHousehold: { type: String },
      contactEmail: { type: String },
      contactPhone: { type: String },
      discloseContactDetails: { type: Boolean, default: true },
    },
    attachments: { type: [Object], default: [] },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'withdrawn', 'expired'],
      default: 'pending',
      index: true,
    },
    expiresAt: { type: Date },
    contractorResponseNote: { type: String },
    declineReason: { type: String },
    respondedAt: { type: Date },
    withdrawnReason: { type: String },
    withdrawnAt: { type: Date },
    latestOfferVersion: { type: Number, default: 0 },
    activeOfferId: { type: String },
    engagementId: { type: String },
  },
  { timestamps: true }
);

contractorProjectRequestSchema.index(
  { tenantId: 1, projectId: 1, contractorUserId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'accepted'] } },
  }
);

export const ContractorProjectRequestModel =
  (mongoose.models.ContractorProjectRequest as mongoose.Model<ContractorProjectRequestDocument>) ||
  mongoose.model<ContractorProjectRequestDocument>('ContractorProjectRequest', contractorProjectRequestSchema);

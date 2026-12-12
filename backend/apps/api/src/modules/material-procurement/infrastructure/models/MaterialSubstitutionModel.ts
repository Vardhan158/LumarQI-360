import mongoose, { Schema, type Document } from 'mongoose';
import type { SubstitutionApprovalStatus } from '../../domain/types.js';

export interface MaterialSubstitutionDocument extends Document {
  proposalCode: string;
  tenantId: string;
  projectId: string;
  purchaseOrderId?: string;
  boqItemId?: string;
  versionNumber: number;
  isLatest: boolean;
  originalSpecification: string;
  proposedSpecification: string;
  reason: string;
  costImpactAmount: number;
  scheduleImpactDays: number;
  qualityImplications: string;
  changeOrderId?: string;
  customerApprovalStatus: SubstitutionApprovalStatus;
  technicalApprovalStatus: SubstitutionApprovalStatus;
  status: SubstitutionApprovalStatus;
  rejectionReason?: string;
  approvedByUserId?: string;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const materialSubstitutionSchema = new Schema<MaterialSubstitutionDocument>(
  {
    proposalCode: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    purchaseOrderId: { type: String, index: true },
    boqItemId: { type: String, index: true },
    versionNumber: { type: Number, required: true, default: 1 },
    isLatest: { type: Boolean, default: true, index: true },
    originalSpecification: { type: String, required: true },
    proposedSpecification: { type: String, required: true },
    reason: { type: String, required: true },
    costImpactAmount: { type: Number, default: 0 },
    scheduleImpactDays: { type: Number, default: 0 },
    qualityImplications: { type: String, required: true },
    changeOrderId: { type: String, index: true },
    customerApprovalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    technicalApprovalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectionReason: { type: String },
    approvedByUserId: { type: String },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

materialSubstitutionSchema.index({ projectId: 1, proposalCode: 1 }, { unique: true });

export const MaterialSubstitutionModel =
  (mongoose.models.MaterialSubstitution as mongoose.Model<MaterialSubstitutionDocument>) ||
  mongoose.model<MaterialSubstitutionDocument>('MaterialSubstitution', materialSubstitutionSchema);

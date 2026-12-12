import mongoose, { Schema, type Document } from 'mongoose';
import type { ContractorSelectionAuditAction } from '../../domain/types.js';

export interface ContractorSelectionAuditDocument extends Document {
  tenantId: string;
  projectId: string;
  requestId?: string;
  offerId?: string;
  engagementId?: string;
  replacementRequestId?: string;
  action: ContractorSelectionAuditAction;
  actorUserId: string;
  actorRole: string;
  reason?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
  occurredAt: Date;
  createdAt: Date;
}

const contractorSelectionAuditSchema = new Schema<ContractorSelectionAuditDocument>(
  {
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    requestId: { type: String, index: true },
    offerId: { type: String, index: true },
    engagementId: { type: String, index: true },
    replacementRequestId: { type: String, index: true },
    action: { type: String, required: true, index: true },
    actorUserId: { type: String, required: true },
    actorRole: { type: String, required: true },
    reason: { type: String },
    notes: { type: String },
    metadata: { type: Schema.Types.Mixed },
    occurredAt: { type: Date, required: true, default: Date.now, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const ContractorSelectionAuditModel =
  (mongoose.models.ContractorSelectionAudit as mongoose.Model<ContractorSelectionAuditDocument>) ||
  mongoose.model<ContractorSelectionAuditDocument>('ContractorSelectionAudit', contractorSelectionAuditSchema);

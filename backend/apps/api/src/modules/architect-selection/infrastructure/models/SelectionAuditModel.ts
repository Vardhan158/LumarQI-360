import mongoose, { Schema, type Document } from 'mongoose';
import type { SelectionAuditAction } from '../../domain/types.js';

export interface SelectionAuditDocument extends Document {
  tenantId: string;
  projectId: string;
  requestId?: string;
  offerId?: string;
  engagementId?: string;
  replacementRequestId?: string;
  action: SelectionAuditAction;
  actorUserId: string;
  actorRole: string;
  reason?: string;
  notes?: string;
  auditHash?: string;
  metadata?: Record<string, unknown>;
  occurredAt: Date;
}

const selectionAuditSchema = new Schema<SelectionAuditDocument>(
  {
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    requestId: { type: String, index: true },
    offerId: { type: String },
    engagementId: { type: String, index: true },
    replacementRequestId: { type: String },
    action: { type: String, required: true },
    actorUserId: { type: String, required: true },
    actorRole: { type: String, required: true },
    reason: { type: String },
    notes: { type: String },
    auditHash: { type: String },
    metadata: { type: Schema.Types.Mixed },
    occurredAt: { type: Date, required: true, index: true },
  },
  { strict: 'throw' },
);

selectionAuditSchema.index({ tenantId: 1, projectId: 1, occurredAt: -1 });

export const SelectionAuditModel =
  (mongoose.models.SelectionAudit as mongoose.Model<SelectionAuditDocument>) ||
  mongoose.model<SelectionAuditDocument>(
    'SelectionAudit',
    selectionAuditSchema,
  );

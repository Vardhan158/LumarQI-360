import mongoose, { Schema, type Document } from 'mongoose';

export interface QuotationAuditDocument extends Document {
  tenantId: string;
  projectId: string;
  quotationId?: string;
  contractId?: string;
  changeOrderId?: string;
  action: string;
  actorUserId: string;
  actorRole: string;
  notes?: string;
  occurredAt: Date;
  createdAt: Date;
}

const quotationAuditSchema = new Schema<QuotationAuditDocument>(
  {
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    quotationId: { type: String, index: true },
    contractId: { type: String, index: true },
    changeOrderId: { type: String, index: true },
    action: { type: String, required: true, index: true },
    actorUserId: { type: String, required: true },
    actorRole: { type: String, required: true },
    notes: { type: String },
    occurredAt: { type: Date, required: true, default: Date.now, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const QuotationAuditModel =
  (mongoose.models.QuotationAudit as mongoose.Model<QuotationAuditDocument>) ||
  mongoose.model<QuotationAuditDocument>('QuotationAudit', quotationAuditSchema);

import mongoose, { Schema, type Document } from 'mongoose';

export interface AdminAuditLogDocument extends Document {
  performedBy: string;
  action: string;
  entity: string;
  entityId?: string;
  previousValue?: Record<string, unknown> | null;
  updatedValue?: Record<string, unknown> | null;
  timestamp: Date;
  method: string;
  path: string;
  responseStatus: number;
}

const schema = new Schema<AdminAuditLogDocument>({
  performedBy: { type: String, required: true, index: true }, action: { type: String, required: true, index: true },
  entity: { type: String, required: true, index: true }, entityId: { type: String, index: true },
  previousValue: { type: Schema.Types.Mixed, default: null }, updatedValue: { type: Schema.Types.Mixed, default: null },
  timestamp: { type: Date, required: true, default: Date.now, index: true }, method: { type: String, required: true },
  path: { type: String, required: true }, responseStatus: { type: Number, required: true },
}, { versionKey: false, strict: true });
schema.index({ timestamp: -1, _id: -1 });

export const AdminAuditLogModel = (mongoose.models.AdminAuditLog as mongoose.Model<AdminAuditLogDocument> | undefined) || mongoose.model<AdminAuditLogDocument>('AdminAuditLog', schema);

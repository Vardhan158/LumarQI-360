import mongoose, { Schema, type Document } from 'mongoose';

export interface GovernmentApprovalAuditDocument extends Document {
  projectId: string;
  applicationId?: string;
  action: string;
  actorUserId: string;
  actorRole: string;
  notes?: string;
  timestamp: Date;
  createdAt: Date;
}

const governmentApprovalAuditSchema = new Schema<GovernmentApprovalAuditDocument>(
  {
    projectId: { type: String, required: true, index: true },
    applicationId: { type: String, index: true },
    action: { type: String, required: true, index: true },
    actorUserId: { type: String, required: true },
    actorRole: { type: String, required: true },
    notes: { type: String },
    timestamp: { type: Date, required: true, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const GovernmentApprovalAuditModel =
  (mongoose.models.GovernmentApprovalAudit as mongoose.Model<GovernmentApprovalAuditDocument>) ||
  mongoose.model<GovernmentApprovalAuditDocument>('GovernmentApprovalAudit', governmentApprovalAuditSchema);

import mongoose, { Schema, type Document } from 'mongoose';

export interface RectificationDocument extends Document {
  rectificationReference: string;
  tenantId: string;
  projectId: string;
  ncrId: string;
  assignedPersonnelId: string;
  proposedAction: string;
  startDate: Date;
  expectedCompletionDate: Date;
  actualCompletionDate?: Date;
  evidenceKeys: string[];
  status: 'in_progress' | 'submitted' | 'verified' | 'rejected';
  createdAt: Date;
  updatedAt: Date;
}

const rectificationSchema = new Schema<RectificationDocument>(
  {
    rectificationReference: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    ncrId: { type: String, required: true, index: true },
    assignedPersonnelId: { type: String, required: true },
    proposedAction: { type: String, required: true },
    startDate: { type: Date, required: true, default: Date.now },
    expectedCompletionDate: { type: Date, required: true },
    actualCompletionDate: { type: Date },
    evidenceKeys: { type: [String], default: [] },
    status: { type: String, enum: ['in_progress', 'submitted', 'verified', 'rejected'], default: 'in_progress', index: true },
  },
  { timestamps: true }
);

export const RectificationModel =
  (mongoose.models.Rectification as mongoose.Model<RectificationDocument>) ||
  mongoose.model<RectificationDocument>('Rectification', rectificationSchema);

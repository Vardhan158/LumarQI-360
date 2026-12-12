import mongoose, { Schema, type Document } from 'mongoose';
import type { DefectSeverity, DefectStatus } from '../../domain/types.js';

export interface DefectNcrDocument extends Document {
  ncrReference: string;
  tenantId: string;
  projectId: string;
  inspectionId: string;
  workPackageId?: string;
  milestoneId?: string;
  description: string;
  severity: DefectSeverity;
  responsibleContractorId: string;
  dueDate: Date;
  status: DefectStatus;
  evidenceKeys: string[];
  createdAt: Date;
  updatedAt: Date;
}

const defectNcrSchema = new Schema<DefectNcrDocument>(
  {
    ncrReference: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    inspectionId: { type: String, required: true, index: true },
    workPackageId: { type: String, index: true },
    milestoneId: { type: String, index: true },
    description: { type: String, required: true },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium', index: true },
    responsibleContractorId: { type: String, required: true, index: true },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ['open', 'rectification_submitted', 'verified', 'closed'], default: 'open', index: true },
    evidenceKeys: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const DefectNcrModel =
  (mongoose.models.DefectNcr as mongoose.Model<DefectNcrDocument>) ||
  mongoose.model<DefectNcrDocument>('DefectNcr', defectNcrSchema);

import mongoose, { Schema, type Document } from 'mongoose';
import type { InspectionStatus } from '../../domain/types.js';

export interface QualityInspectionDocument extends Document {
  inspectionReference: string;
  tenantId: string;
  projectId: string;
  scopeVersion?: string;
  sourceDrawingPackageId?: string;
  qualityPurpose?: 'predecessor' | 'final_acceptance';
  phaseName: string;
  workPackageId?: string;
  milestoneId?: string;
  inspectionType: string;
  inspectorUserId?: string;
  inspectorName?: string;
  plannedDate: Date;
  actualDate?: Date;
  status: InspectionStatus;
  criteria: Array<{ requirement: string; specification: string; accepted: boolean; remarks?: string }>;
  inspectorRemarks?: string;
  evidenceKeys: string[];
  originalInspectionId?: string;
  ncrId?: string;
  rectificationId?: string;
  specVersion?: string;
  createdAt: Date;
  updatedAt: Date;
}

const qualityInspectionSchema = new Schema<QualityInspectionDocument>(
  {
    inspectionReference: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    scopeVersion: { type: String, index: true },
    sourceDrawingPackageId: { type: String, index: true },
    qualityPurpose: { type: String, enum: ['predecessor', 'final_acceptance'], index: true },
    phaseName: { type: String, required: true },
    workPackageId: { type: String, index: true },
    milestoneId: { type: String, index: true },
    inspectionType: { type: String, required: true },
    inspectorUserId: { type: String, index: true },
    inspectorName: { type: String },
    plannedDate: { type: Date, required: true },
    actualDate: { type: Date },
    status: {
      type: String,
      enum: [
        'scheduled',
        'in_progress',
        'pending_result',
        'passed',
        'failed',
        'rectification_required',
        'reinspection_required',
        'certified',
        'cancelled',
      ],
      default: 'scheduled',
      index: true,
    },
    criteria: { type: [Object], default: [] },
    inspectorRemarks: { type: String },
    evidenceKeys: { type: [String], default: [] },
    originalInspectionId: { type: String, index: true },
    ncrId: { type: String, index: true },
    rectificationId: { type: String, index: true },
    specVersion: { type: String, default: 'v1.0' },
  },
  { timestamps: true }
);

export const QualityInspectionModel =
  (mongoose.models.QualityInspection as mongoose.Model<QualityInspectionDocument>) ||
  mongoose.model<QualityInspectionDocument>('QualityInspection', qualityInspectionSchema);

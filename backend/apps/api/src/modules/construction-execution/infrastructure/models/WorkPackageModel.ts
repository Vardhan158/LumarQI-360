import mongoose, { Schema, type Document } from 'mongoose';
import type { ActivityStatus } from '../../domain/types.js';

export interface WorkPackageDocument extends Document {
  tenantId: string;
  projectId: string;
  packageVersion: number;
  recordRevision: number;
  completionEvidenceKeys: string[];
  actualCompletionDate?: Date;
  safetyHold: boolean;
  packageName: string;
  scope: string;
  assignedContractorId: string;
  plannedStartDate: Date;
  plannedEndDate: Date;
  status: ActivityStatus;
}

const workPackageSchema = new Schema<WorkPackageDocument>(
  {
    tenantId: {
      type: String,
      required: true,
      default: 'default-tenant',
      index: true,
    },
    projectId: { type: String, required: true, index: true },
    packageVersion: { type: Number, required: true, default: 1, min: 1 },
    recordRevision: { type: Number, required: true, default: 0, min: 0 },
    completionEvidenceKeys: { type: [String], default: [] },
    actualCompletionDate: { type: Date },
    safetyHold: { type: Boolean, default: false, index: true },
    packageName: { type: String, required: true },
    scope: { type: String, required: true },
    assignedContractorId: { type: String, required: true, index: true },
    plannedStartDate: { type: Date, required: true },
    plannedEndDate: { type: Date, required: true },
    status: {
      type: String,
      enum: [
        'not_started',
        'ready_to_start',
        'in_progress',
        'on_hold',
        'delayed',
        'pending_inspection',
        'completed',
        'quality_certified',
        'cancelled',
      ],
      default: 'not_started',
      index: true,
    },
  },
  { timestamps: false },
);

export const WorkPackageModel =
  (mongoose.models.WorkPackage as mongoose.Model<WorkPackageDocument>) ||
  mongoose.model<WorkPackageDocument>('WorkPackage', workPackageSchema);

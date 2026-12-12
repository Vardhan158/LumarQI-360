import mongoose, { Schema, type Document } from 'mongoose';
import type { InstallationStatus } from '../../domain/types.js';

export interface InteriorInstallationDocument extends Document {
  projectId: string;
  tenantId: string;
  scopeVersion?: string;
  requirementId?: string;
  activityName: string;
  plannedStartDate: Date;
  plannedEndDate: Date;
  status: InstallationStatus;
  evidenceKeys: string[];
  completedAt?: Date;
}

const interiorInstallationSchema = new Schema<InteriorInstallationDocument>(
  {
    tenantId: { type: String, required: true, default: 'default-tenant', index: true },
    projectId: { type: String, required: true, index: true },
    scopeVersion: { type: String, index: true },
    requirementId: { type: String, index: true },
    activityName: { type: String, required: true },
    plannedStartDate: { type: Date, required: true },
    plannedEndDate: { type: Date, required: true },
    status: { type: String, enum: ['not_started', 'in_progress', 'completed', 'delayed', 'quality_certified'], default: 'not_started', index: true },
    evidenceKeys: { type: [String], default: [] },
    completedAt: { type: Date },
  },
  { timestamps: false }
);

export const InteriorInstallationModel =
  (mongoose.models.InteriorInstallation as mongoose.Model<InteriorInstallationDocument>) ||
  mongoose.model<InteriorInstallationDocument>('InteriorInstallation', interiorInstallationSchema);

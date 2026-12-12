import mongoose, { Schema } from 'mongoose';
const interiorInstallationSchema = new Schema({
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
}, { timestamps: false });
export const InteriorInstallationModel = mongoose.models.InteriorInstallation ||
    mongoose.model('InteriorInstallation', interiorInstallationSchema);

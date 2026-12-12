import mongoose, { Schema } from 'mongoose';
const rectificationSchema = new Schema({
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
}, { timestamps: true });
export const RectificationModel = mongoose.models.Rectification ||
    mongoose.model('Rectification', rectificationSchema);

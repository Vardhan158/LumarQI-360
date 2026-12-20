import mongoose, { Schema } from 'mongoose';
const workPackageSchema = new Schema({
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
}, { timestamps: false });
export const WorkPackageModel = mongoose.models.WorkPackage ||
    mongoose.model('WorkPackage', workPackageSchema);

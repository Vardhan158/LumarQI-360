import mongoose, { Schema } from 'mongoose';
const siteEvidenceSchema = new Schema({
    projectId: { type: String, required: true, index: true },
    referenceId: { type: String, required: true, index: true },
    referenceType: {
        type: String,
        enum: ['work_package', 'milestone', 'daily_log'],
        required: true,
    },
    title: { type: String, required: true },
    storageKey: { type: String, required: true },
    uploaderUserId: { type: String, required: true },
    uploadedAt: { type: Date, required: true, default: Date.now },
}, { timestamps: false });
export const SiteEvidenceModel = mongoose.models.SiteEvidence ||
    mongoose.model('SiteEvidence', siteEvidenceSchema);

import mongoose, { Schema } from 'mongoose';
const replacementRequestSchema = new Schema({
    engagementId: { type: String, required: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    requestedByUserId: { type: String, required: true },
    requestedByRole: { type: String, enum: ['client', 'admin'], required: true },
    currentArchitectUserId: { type: String, required: true },
    requestType: { type: String, enum: ['replacement', 'termination'], required: true },
    reason: { type: String, required: true },
    proposedReplacementArchitectUserId: { type: String, index: true },
    status: {
        type: String,
        enum: [
            'pending_admin_review',
            'awaiting_architect_acceptance',
            'approved',
            'rejected',
            'architect_declined',
        ],
        default: 'pending_admin_review',
        index: true,
    },
    reviewedByUserId: { type: String },
    reviewerName: { type: String },
    reviewNotes: { type: String },
    reviewedAt: { type: Date },
    replacementAcceptedAt: { type: Date },
    replacementAcceptanceNotes: { type: String },
    replacementDeclinedAt: { type: Date },
    replacementDeclineReason: { type: String },
    resultingEngagementId: { type: String },
}, {
    strict: 'throw',
    timestamps: true,
});
replacementRequestSchema.index({ proposedReplacementArchitectUserId: 1, status: 1, createdAt: -1 });
export const ReplacementRequestModel = mongoose.models.ReplacementRequest ||
    mongoose.model('ReplacementRequest', replacementRequestSchema);

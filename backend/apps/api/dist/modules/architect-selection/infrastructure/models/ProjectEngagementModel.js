import mongoose, { Schema } from 'mongoose';
const projectEngagementSchema = new Schema({
    engagementCode: { type: String, required: true, unique: true, index: true },
    requestId: { type: String, required: true, index: true },
    offerId: { type: String, required: true, index: true },
    offerVersion: { type: Number, required: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    customerUserId: { type: String, required: true, index: true },
    architectUserId: { type: String, required: true, index: true },
    projectName: { type: String, required: true },
    location: { type: String, required: true },
    propertyType: { type: String, required: true },
    agreedScope: { type: String, required: true },
    agreedFee: {
        applicable: { type: Boolean, required: true, default: true },
        amount: { type: Number },
        currency: { type: String },
        feeStructure: {
            type: String,
            enum: ['fixed', 'percentage', 'milestone_based', 'hourly'],
        },
        feeNotes: { type: String },
    },
    agreedDeliverables: { type: [String], default: [] },
    agreedTerms: { type: String, required: true },
    estimatedDuration: { type: String, required: true },
    status: {
        type: String,
        enum: ['active', 'replacement_pending', 'replaced', 'terminated', 'completed'],
        default: 'active',
        index: true,
    },
    confirmedAt: { type: Date, required: true },
    replacedByEngagementId: { type: String },
    supersededAt: { type: Date },
    terminationOrReplacementReason: { type: String },
    closedBy: { type: String },
}, {
    strict: 'throw',
    timestamps: true,
});
// Guarantees at most one active/replacement_pending engagement per project scope
projectEngagementSchema.index({ tenantId: 1, projectId: 1 }, {
    unique: true,
    partialFilterExpression: { status: { $in: ['active', 'replacement_pending'] } },
});
export const ProjectEngagementModel = mongoose.models.ProjectEngagement ||
    mongoose.model('ProjectEngagement', projectEngagementSchema);

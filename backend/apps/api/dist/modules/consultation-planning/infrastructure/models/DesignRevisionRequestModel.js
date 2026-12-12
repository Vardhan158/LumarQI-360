import mongoose, { Schema } from 'mongoose';
const designRevisionRequestSchema = new Schema({
    drawingId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    requestedByUserId: { type: String, required: true },
    versionNumber: { type: Number, required: true },
    reason: { type: String, required: true },
    impactDescription: { type: String },
    scopeImpact: { type: Boolean, default: false },
    budgetImpact: { type: Boolean, default: false },
    scheduleImpact: { type: Boolean, default: false },
    permitImpact: { type: Boolean, default: false },
    changeApprovalStatus: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: 'pending',
        index: true,
    },
    changeApprovalBlocked: { type: Boolean, default: false },
    status: { type: String, enum: ['pending', 'addressed', 'rejected'], default: 'pending', index: true },
    addressedInVersionNumber: { type: Number },
}, { timestamps: true });
export const DesignRevisionRequestModel = mongoose.models.DesignRevisionRequest ||
    mongoose.model('DesignRevisionRequest', designRevisionRequestSchema);

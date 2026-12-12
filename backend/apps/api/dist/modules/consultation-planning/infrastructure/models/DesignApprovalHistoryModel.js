import mongoose, { Schema } from 'mongoose';
const designApprovalHistorySchema = new Schema({
    projectId: { type: String, required: true, index: true },
    drawingId: { type: String, required: true, index: true },
    versionNumber: { type: Number, required: true },
    decision: { type: String, enum: ['approved', 'revision_requested', 'rejected'], required: true },
    decisionReason: { type: String },
    actorUserId: { type: String, required: true },
    actorRole: { type: String, required: true },
    timestamp: { type: Date, required: true, default: Date.now },
}, { timestamps: { createdAt: true, updatedAt: false } });
designApprovalHistorySchema.index({ projectId: 1, drawingId: 1, versionNumber: 1, decision: 1 }, { unique: true });
export const DesignApprovalHistoryModel = mongoose.models.DesignApprovalHistory ||
    mongoose.model('DesignApprovalHistory', designApprovalHistorySchema);

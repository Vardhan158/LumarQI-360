import mongoose, { Schema } from 'mongoose';
const governmentApprovalAuditSchema = new Schema({
    projectId: { type: String, required: true, index: true },
    applicationId: { type: String, index: true },
    action: { type: String, required: true, index: true },
    actorUserId: { type: String, required: true },
    actorRole: { type: String, required: true },
    notes: { type: String },
    timestamp: { type: Date, required: true, default: Date.now },
}, { timestamps: { createdAt: true, updatedAt: false } });
export const GovernmentApprovalAuditModel = mongoose.models.GovernmentApprovalAudit ||
    mongoose.model('GovernmentApprovalAudit', governmentApprovalAuditSchema);

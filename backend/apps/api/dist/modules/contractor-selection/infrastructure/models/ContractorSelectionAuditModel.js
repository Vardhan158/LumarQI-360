import mongoose, { Schema } from 'mongoose';
const contractorSelectionAuditSchema = new Schema({
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    requestId: { type: String, index: true },
    offerId: { type: String, index: true },
    engagementId: { type: String, index: true },
    replacementRequestId: { type: String, index: true },
    action: { type: String, required: true, index: true },
    actorUserId: { type: String, required: true },
    actorRole: { type: String, required: true },
    reason: { type: String },
    notes: { type: String },
    metadata: { type: Schema.Types.Mixed },
    occurredAt: { type: Date, required: true, default: Date.now, index: true },
}, { timestamps: { createdAt: true, updatedAt: false } });
export const ContractorSelectionAuditModel = mongoose.models.ContractorSelectionAudit ||
    mongoose.model('ContractorSelectionAudit', contractorSelectionAuditSchema);

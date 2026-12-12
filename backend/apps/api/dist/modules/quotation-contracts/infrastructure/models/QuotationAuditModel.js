import mongoose, { Schema } from 'mongoose';
const quotationAuditSchema = new Schema({
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    quotationId: { type: String, index: true },
    contractId: { type: String, index: true },
    changeOrderId: { type: String, index: true },
    action: { type: String, required: true, index: true },
    actorUserId: { type: String, required: true },
    actorRole: { type: String, required: true },
    notes: { type: String },
    occurredAt: { type: Date, required: true, default: Date.now, index: true },
}, { timestamps: { createdAt: true, updatedAt: false } });
export const QuotationAuditModel = mongoose.models.QuotationAudit ||
    mongoose.model('QuotationAudit', quotationAuditSchema);

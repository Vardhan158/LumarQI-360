import mongoose, { Schema } from 'mongoose';
const schema = new Schema({
    performedBy: { type: String, required: true, index: true }, action: { type: String, required: true, index: true },
    entity: { type: String, required: true, index: true }, entityId: { type: String, index: true },
    previousValue: { type: Schema.Types.Mixed, default: null }, updatedValue: { type: Schema.Types.Mixed, default: null },
    timestamp: { type: Date, required: true, default: Date.now, index: true }, method: { type: String, required: true },
    path: { type: String, required: true }, responseStatus: { type: Number, required: true },
}, { versionKey: false, strict: true });
schema.index({ timestamp: -1, _id: -1 });
export const AdminAuditLogModel = mongoose.models.AdminAuditLog || mongoose.model('AdminAuditLog', schema);

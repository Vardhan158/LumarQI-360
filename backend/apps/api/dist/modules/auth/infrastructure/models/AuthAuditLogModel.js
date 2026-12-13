import mongoose, { Schema } from 'mongoose';
const authAuditLogSchema = new Schema({
    userId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        index: true,
    },
    actorId: {
        type: String,
        index: true,
    },
    action: {
        type: String,
        required: true,
        index: true,
    },
    outcome: {
        type: String,
        enum: ['success', 'failure', 'blocked'],
        required: true,
    },
    metadata: {
        type: Schema.Types.Mixed,
    },
    ipAddress: {
        type: String,
    },
    occurredAt: {
        type: Date,
        default: Date.now,
        required: true,
        index: true,
    },
});
export const AuthAuditLogModel = mongoose.models.AuthAuditLog ||
    mongoose.model('AuthAuditLog', authAuditLogSchema);

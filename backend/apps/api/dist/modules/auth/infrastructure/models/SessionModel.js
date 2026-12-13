import mongoose, { Schema } from 'mongoose';
const sessionSchema = new Schema({
    sessionId: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    userId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    tokenVersion: {
        type: Number,
        required: true,
    },
    authProvider: {
        type: String,
        enum: ['local', 'oidc', 'google', 'microsoft'],
        default: 'local',
        required: true,
    },
    ipAddress: {
        type: String,
    },
    userAgent: {
        type: String,
    },
    expiresAt: {
        type: Date,
        required: true,
        index: true,
    },
    revokedAt: {
        type: Date,
    },
    revokedReason: {
        type: String,
    },
}, {
    timestamps: true,
});
sessionSchema.index({ userId: 1, revokedAt: 1, expiresAt: 1 });
export const SessionModel = mongoose.models.Session ||
    mongoose.model('Session', sessionSchema);

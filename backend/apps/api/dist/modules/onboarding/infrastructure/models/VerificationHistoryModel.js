import mongoose, { Schema } from 'mongoose';
const verificationHistorySchema = new Schema({
    architectUserId: { type: String, required: true, index: true },
    profileId: { type: String, required: true },
    revisionId: { type: String },
    revisionNumber: { type: Number },
    action: { type: String, required: true },
    fromStatus: { type: String },
    toStatus: { type: String },
    actorUserId: { type: String, required: true },
    actorRole: { type: String, required: true },
    reason: { type: String },
    notes: { type: String },
    metadata: { type: Schema.Types.Mixed },
    occurredAt: { type: Date, default: Date.now, required: true },
}, { timestamps: false });
verificationHistorySchema.index({ architectUserId: 1, occurredAt: -1 });
export const VerificationHistoryModel = mongoose.models.VerificationHistory ||
    mongoose.model('VerificationHistory', verificationHistorySchema);

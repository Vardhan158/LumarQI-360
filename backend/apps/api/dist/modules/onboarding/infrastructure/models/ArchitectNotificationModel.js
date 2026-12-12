import mongoose, { Schema } from 'mongoose';
const architectNotificationSchema = new Schema({
    architectUserId: { type: String, required: true, index: true },
    type: {
        type: String,
        enum: [
            'VERIFICATION_SUBMITTED',
            'REVIEW_STARTED',
            'VERIFICATION_APPROVED',
            'VERIFICATION_REJECTED',
            'EXPIRY_REMINDER',
            'CREDENTIAL_EXPIRED',
        ],
        required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false, required: true },
    readAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
    createdAt: { type: Date, default: Date.now, required: true },
}, { timestamps: false });
architectNotificationSchema.index({ architectUserId: 1, createdAt: -1 });
export const ArchitectNotificationModel = mongoose.models.ArchitectNotification ||
    mongoose.model('ArchitectNotification', architectNotificationSchema);

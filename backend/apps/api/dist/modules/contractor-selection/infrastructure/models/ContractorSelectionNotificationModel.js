import mongoose, { Schema } from 'mongoose';
const contractorSelectionNotificationSchema = new Schema({
    recipientUserId: { type: String, required: true, index: true },
    recipientRole: { type: String, required: true },
    type: { type: String, required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
}, { timestamps: { createdAt: true, updatedAt: false } });
export const ContractorSelectionNotificationModel = mongoose.models.ContractorSelectionNotification ||
    mongoose.model('ContractorSelectionNotification', contractorSelectionNotificationSchema);

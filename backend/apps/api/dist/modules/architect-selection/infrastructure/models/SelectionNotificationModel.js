import mongoose, { Schema } from 'mongoose';
const selectionNotificationSchema = new Schema({
    recipientUserId: { type: String, required: true, index: true },
    recipientRole: { type: String, required: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
    createdAt: { type: Date, default: () => new Date(), index: true },
}, { strict: 'throw' });
selectionNotificationSchema.index({ recipientUserId: 1, createdAt: -1 });
export const SelectionNotificationModel = mongoose.models
    .SelectionNotification ||
    mongoose.model('SelectionNotification', selectionNotificationSchema);

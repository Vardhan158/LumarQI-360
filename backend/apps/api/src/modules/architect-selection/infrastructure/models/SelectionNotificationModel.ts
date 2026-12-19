import mongoose, { Schema, type Document } from 'mongoose';
import type { SelectionNotificationType } from '../../domain/types.js';

export interface SelectionNotificationDocument extends Document {
  recipientUserId: string;
  recipientRole: string;
  type: SelectionNotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const selectionNotificationSchema = new Schema<SelectionNotificationDocument>(
  {
    recipientUserId: { type: String, required: true, index: true },
    recipientRole: { type: String, required: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
    createdAt: { type: Date, default: () => new Date(), index: true },
  },
  { strict: 'throw' },
);

selectionNotificationSchema.index({ recipientUserId: 1, createdAt: -1 });

export const SelectionNotificationModel =
  (mongoose.models
    .SelectionNotification as mongoose.Model<SelectionNotificationDocument>) ||
  mongoose.model<SelectionNotificationDocument>(
    'SelectionNotification',
    selectionNotificationSchema,
  );

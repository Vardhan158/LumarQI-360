import mongoose, { Schema, type Document } from 'mongoose';
import type { ContractorSelectionNotificationType } from '../../domain/types.js';

export interface ContractorSelectionNotificationDocument extends Document {
  recipientUserId: string;
  recipientRole: string;
  type: ContractorSelectionNotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const contractorSelectionNotificationSchema = new Schema<ContractorSelectionNotificationDocument>(
  {
    recipientUserId: { type: String, required: true, index: true },
    recipientRole: { type: String, required: true },
    type: { type: String, required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const ContractorSelectionNotificationModel =
  (mongoose.models.ContractorSelectionNotification as mongoose.Model<ContractorSelectionNotificationDocument>) ||
  mongoose.model<ContractorSelectionNotificationDocument>('ContractorSelectionNotification', contractorSelectionNotificationSchema);

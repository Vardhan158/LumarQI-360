import mongoose, { Document, Schema } from 'mongoose';
import type { NotificationType } from '../../domain/types.js';

export interface IArchitectNotificationDocument extends Document {
  architectUserId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const architectNotificationSchema = new Schema<IArchitectNotificationDocument>(
  {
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
  },
  { timestamps: false }
);

architectNotificationSchema.index({ architectUserId: 1, createdAt: -1 });

export const ArchitectNotificationModel =
  (mongoose.models.ArchitectNotification as mongoose.Model<IArchitectNotificationDocument> | undefined) ||
  mongoose.model<IArchitectNotificationDocument>(
    'ArchitectNotification',
    architectNotificationSchema
  );

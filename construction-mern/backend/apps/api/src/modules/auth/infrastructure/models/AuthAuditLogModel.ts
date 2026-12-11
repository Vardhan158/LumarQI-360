import mongoose, { Document, Schema } from 'mongoose';

export interface IAuthAuditLogDocument extends Document {
  userId?: mongoose.Types.ObjectId;
  actorId?: string;
  action: string;
  outcome: 'success' | 'failure' | 'blocked';
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  occurredAt: Date;
}

const authAuditLogSchema = new Schema<IAuthAuditLogDocument>({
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

export const AuthAuditLogModel =
  (mongoose.models.AuthAuditLog as mongoose.Model<IAuthAuditLogDocument> | undefined) ||
  mongoose.model<IAuthAuditLogDocument>('AuthAuditLog', authAuditLogSchema);

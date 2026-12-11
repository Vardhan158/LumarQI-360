import mongoose, { Document, Schema } from 'mongoose';
import type { AuthProvider } from '../../domain/types.js';

export interface ISessionDocument extends Document {
  sessionId: string;
  userId: mongoose.Types.ObjectId;
  tokenVersion: number;
  authProvider: AuthProvider;
  ipAddress?: string;
  userAgent?: string;
  expiresAt: Date;
  revokedAt?: Date;
  revokedReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<ISessionDocument>(
  {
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
  },
  {
    timestamps: true,
  }
);

sessionSchema.index({ userId: 1, revokedAt: 1, expiresAt: 1 });

export const SessionModel =
  (mongoose.models.Session as mongoose.Model<ISessionDocument> | undefined) ||
  mongoose.model<ISessionDocument>('Session', sessionSchema);

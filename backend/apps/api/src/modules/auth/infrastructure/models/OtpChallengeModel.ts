import mongoose, { Document, Schema } from 'mongoose';
import type { OtpChannel, OtpPurpose } from '../../domain/types.js';

export interface IOtpChallengeDocument extends Document {
  userId: mongoose.Types.ObjectId;
  channel: OtpChannel;
  target: string;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  consumedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const otpChallengeSchema = new Schema<IOtpChallengeDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    channel: {
      type: String,
      enum: ['email', 'mobile'],
      required: true,
    },
    target: {
      type: String,
      required: true,
      trim: true,
    },
    purpose: {
      type: String,
      enum: ['registration_verify', 'password_reset', 'phone_update'],
      required: true,
    },
    codeHash: {
      type: String,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      required: true,
    },
    maxAttempts: {
      type: Number,
      default: 5,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    consumedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

otpChallengeSchema.index({ userId: 1, channel: 1, purpose: 1, consumedAt: 1, createdAt: -1 });

export const OtpChallengeModel =
  (mongoose.models.OtpChallenge as mongoose.Model<IOtpChallengeDocument> | undefined) ||
  mongoose.model<IOtpChallengeDocument>('OtpChallenge', otpChallengeSchema);

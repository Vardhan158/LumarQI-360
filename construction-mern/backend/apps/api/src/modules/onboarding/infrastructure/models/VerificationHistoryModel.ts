import mongoose, { Document, Schema } from 'mongoose';
import type { CredentialStatus, VerificationHistoryAction } from '../../domain/types.js';

export interface IVerificationHistoryDocument extends Document {
  architectUserId: string;
  profileId: string;
  revisionId?: string;
  revisionNumber?: number;
  action: VerificationHistoryAction;
  fromStatus?: CredentialStatus;
  toStatus?: CredentialStatus;
  actorUserId: string;
  actorRole: string;
  reason?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
  occurredAt: Date;
}

const verificationHistorySchema = new Schema<IVerificationHistoryDocument>(
  {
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
  },
  { timestamps: false }
);

verificationHistorySchema.index({ architectUserId: 1, occurredAt: -1 });

export const VerificationHistoryModel =
  (mongoose.models.VerificationHistory as mongoose.Model<IVerificationHistoryDocument> | undefined) ||
  mongoose.model<IVerificationHistoryDocument>('VerificationHistory', verificationHistorySchema);

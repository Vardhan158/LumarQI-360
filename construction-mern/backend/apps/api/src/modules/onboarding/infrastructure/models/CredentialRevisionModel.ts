import mongoose, { Document, Schema } from 'mongoose';
import type { CredentialRevisionDocumentSnapshot, CredentialStatus } from '../../domain/types.js';

export interface ICredentialRevisionDocument extends Document {
  architectUserId: string;
  profileId: string;
  revisionNumber: number;
  statusAtSubmission: CredentialStatus;
  profileSnapshot: Record<string, unknown>;
  documentSnapshots: CredentialRevisionDocumentSnapshot[];
  submittedBy: string;
  submittedAt: Date;
  decision?: 'approved' | 'rejected' | 'under_review';
  decisionReason?: string;
  decisionNotes?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
}

const documentSnapshotSchema = new Schema<CredentialRevisionDocumentSnapshot>(
  {
    documentId: { type: String, required: true },
    category: { type: String, required: true },
    title: { type: String, required: true },
    originalFileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String, required: true },
    expiryDate: { type: String },
  },
  { _id: false }
);

const credentialRevisionSchema = new Schema<ICredentialRevisionDocument>(
  {
    architectUserId: { type: String, required: true, index: true },
    profileId: { type: String, required: true },
    revisionNumber: { type: Number, required: true, min: 1 },
    statusAtSubmission: {
      type: String,
      enum: [
        'draft',
        'pending_verification',
        'under_review',
        'verified',
        'rejected',
        'expired',
      ],
      required: true,
    },
    profileSnapshot: { type: Schema.Types.Mixed, required: true },
    documentSnapshots: { type: [documentSnapshotSchema], default: [] },
    submittedBy: { type: String, required: true },
    submittedAt: { type: Date, required: true },
    decision: { type: String, enum: ['approved', 'rejected', 'under_review'] },
    decisionReason: { type: String },
    decisionNotes: { type: String },
    reviewedBy: { type: String },
    reviewedAt: { type: Date },
  },
  { timestamps: false }
);

credentialRevisionSchema.index({ architectUserId: 1, revisionNumber: 1 }, { unique: true });

export const CredentialRevisionModel =
  (mongoose.models.CredentialRevision as mongoose.Model<ICredentialRevisionDocument> | undefined) ||
  mongoose.model<ICredentialRevisionDocument>('CredentialRevision', credentialRevisionSchema);

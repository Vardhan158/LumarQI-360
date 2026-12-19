import mongoose, { Document, Schema } from 'mongoose';
import type { DocumentCategory } from '../../domain/types.js';

export interface ICredentialDocumentRecord extends Document {
  architectUserId: string;
  profileId: string;
  category: DocumentCategory;
  title: string;
  originalFileName: string;
  storageKey: string;
  externalUrl?: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  issueDate?: string;
  expiryDate?: string;
  uploadedBy: string;
  uploadedAt: Date;
}

const credentialDocumentSchema = new Schema<ICredentialDocumentRecord>(
  {
    architectUserId: { type: String, required: true, index: true },
    profileId: { type: String, required: true, index: true },
    category: {
      type: String,
      enum: [
        'license_certificate',
        'degree_certificate',
        'identity_proof',
        'portfolio_pdf',
        'insurance_certificate',
        'firm_registration',
        'other',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    originalFileName: { type: String, required: true, trim: true },
    storageKey: { type: String, required: true, unique: true },
    externalUrl: { type: String, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    sha256: { type: String, required: true },
    issueDate: { type: String, trim: true },
    expiryDate: { type: String, trim: true },
    uploadedBy: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now, required: true },
  },
  { timestamps: false }
);

credentialDocumentSchema.index({ architectUserId: 1, uploadedAt: -1 });

export const CredentialDocumentModel =
  (mongoose.models.CredentialDocument as mongoose.Model<ICredentialDocumentRecord> | undefined) ||
  mongoose.model<ICredentialDocumentRecord>('CredentialDocument', credentialDocumentSchema);

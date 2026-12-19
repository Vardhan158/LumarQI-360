import mongoose, { Schema, type Document } from 'mongoose';

export interface ContractorCredentialDocumentDocument extends Document {
  contractorUserId: string;
  category: 'license' | 'insurance' | 'tax' | 'safety' | 'other';
  title: string;
  originalFileName: string;
  storageKey: string;
  documentUrl?: string;
  mimeType: string;
  sizeBytes: number;
  issueDate?: Date;
  expiryDate?: Date;
  verified: boolean;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const contractorCredentialDocumentSchema = new Schema<ContractorCredentialDocumentDocument>(
  {
    contractorUserId: { type: String, required: true, index: true },
    category: {
      type: String,
      enum: ['license', 'insurance', 'tax', 'safety', 'other'],
      required: true,
    },
    title: { type: String, required: true },
    originalFileName: { type: String, required: true },
    storageKey: { type: String, required: true },
    documentUrl: { type: String, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    issueDate: { type: Date },
    expiryDate: { type: Date },
    verified: { type: Boolean, default: false },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'verified',
    },
    rejectionReason: { type: String },
  },
  { timestamps: true }
);

export const ContractorCredentialDocumentModel =
  (mongoose.models.ContractorCredentialDocument as mongoose.Model<ContractorCredentialDocumentDocument>) ||
  mongoose.model<ContractorCredentialDocumentDocument>('ContractorCredentialDocument', contractorCredentialDocumentSchema);

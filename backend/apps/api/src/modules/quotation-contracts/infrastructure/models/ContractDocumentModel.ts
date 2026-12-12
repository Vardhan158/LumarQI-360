import mongoose, { Schema, type Document } from 'mongoose';
import type { ContractStatus } from '../../domain/types.js';

export interface ContractDocumentDocument extends Document {
  tenantId: string;
  projectId: string;
  scopeVersion?: string;
  quotationId: string;
  quotationVersion: number;
  contractVersion: number;
  title: string;
  scopeOfWork: string;
  commercialTerms: string;
  paymentConditions: string;
  contractSigned: boolean;
  clientSignedAt?: Date;
  contractorSignedAt?: Date;
  adminSignedAt?: Date;
  status: ContractStatus;
  storageKey?: string;
  originalFileName?: string;
  mimeType?: string;
  createdAt: Date;
  updatedAt: Date;
}

const contractDocumentSchema = new Schema<ContractDocumentDocument>(
  {
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    scopeVersion: { type: String, index: true },
    quotationId: { type: String, required: true, index: true },
    quotationVersion: { type: Number, required: true },
    contractVersion: { type: Number, required: true, default: 1 },
    title: { type: String, required: true },
    scopeOfWork: { type: String, required: true },
    commercialTerms: { type: String, required: true },
    paymentConditions: { type: String, required: true },
    contractSigned: { type: Boolean, default: false, index: true },
    clientSignedAt: { type: Date },
    contractorSignedAt: { type: Date },
    adminSignedAt: { type: Date },
    status: {
      type: String,
      enum: ['draft', 'pending_signature', 'signed', 'revised', 'terminated'],
      default: 'pending_signature',
      index: true,
    },
    storageKey: { type: String },
    originalFileName: { type: String },
    mimeType: { type: String },
  },
  { timestamps: true }
);

contractDocumentSchema.index({ projectId: 1, contractVersion: 1 }, { unique: true });

export const ContractDocumentModel =
  (mongoose.models.ContractDocument as mongoose.Model<ContractDocumentDocument>) ||
  mongoose.model<ContractDocumentDocument>('ContractDocument', contractDocumentSchema);

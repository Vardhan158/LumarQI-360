import mongoose, { Schema, type Document } from 'mongoose';
import type { CertificateStatus } from '../../domain/types.js';

export interface QualityCertificateDocument extends Document {
  certificateReference: string;
  tenantId: string;
  projectId: string;
  scopeVersion?: string;
  workPackageId?: string;
  milestoneId?: string;
  inspectionId: string;
  certifierUserId: string;
  certifierName: string;
  certificationDate: Date;
  status: CertificateStatus;
  specVersion: string;
  createdAt: Date;
  updatedAt: Date;
}

const qualityCertificateSchema = new Schema<QualityCertificateDocument>(
  {
    certificateReference: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    scopeVersion: { type: String, index: true },
    workPackageId: { type: String, index: true },
    milestoneId: { type: String, index: true },
    inspectionId: { type: String, required: true, index: true },
    certifierUserId: { type: String, required: true },
    certifierName: { type: String, required: true },
    certificationDate: { type: Date, required: true, default: Date.now },
    status: { type: String, enum: ['active', 'superseded', 'invalidated', 'revoked'], default: 'active', index: true },
    specVersion: { type: String, required: true, default: 'v1.0' },
  },
  { timestamps: true }
);

qualityCertificateSchema.index(
  { tenantId: 1, projectId: 1, inspectionId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'active', inspectionId: { $type: 'string' } } }
);

qualityCertificateSchema.index(
  { tenantId: 1, projectId: 1, milestoneId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'active', milestoneId: { $type: 'string' } } }
);

qualityCertificateSchema.index(
  { tenantId: 1, projectId: 1, workPackageId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'active', workPackageId: { $type: 'string' } } }
);

export const QualityCertificateModel =
  (mongoose.models.QualityCertificate as mongoose.Model<QualityCertificateDocument>) ||
  mongoose.model<QualityCertificateDocument>('QualityCertificate', qualityCertificateSchema);

import mongoose, { Schema, type Document } from 'mongoose';
import type { DrawingCategory, DrawingStatus, DrawingFileAttachment, ProfessionalSignoffRecord } from '../../domain/types.js';

export interface DrawingPackageDocument extends Document {
  tenantId: string;
  projectId: string;
  scopeVersion?: string;
  architectUserId: string;
  title: string;
  category: DrawingCategory;
  versionNumber: number;
  isLatest: boolean;
  status: DrawingStatus;
  description?: string;
  files: DrawingFileAttachment[];
  professionalSignoffs: ProfessionalSignoffRecord[];
  approvedByUserId?: string;
  approvedAt?: Date;
  approvalRemarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

const drawingPackageSchema = new Schema<DrawingPackageDocument>(
  {
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    scopeVersion: { type: String, index: true },
    architectUserId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    category: {
      type: String,
      enum: ['architectural', 'structural', 'MEP', 'concept_design', 'site_plan', 'floor_plans', 'elevation', 'electrical', 'plumbing', '3d_visualization', 'landscape', 'final_package'],
      required: true,
    },
    versionNumber: { type: Number, required: true, default: 1 },
    isLatest: { type: Boolean, default: true, index: true },
    status: {
      type: String,
      enum: ['draft', 'pending_customer_review', 'approved', 'revision_requested', 'superseded', 'rejected'],
      default: 'pending_customer_review',
      index: true,
    },
    description: { type: String },
    files: { type: [Object], default: [] },
    professionalSignoffs: {
      type: [
        {
          signoffType: { type: String, enum: ['architect', 'structural_engineer', 'mep_engineer'], required: true },
          signedOffByUserId: { type: String, required: true },
          signedOffByName: { type: String, required: true },
          licenseNumber: { type: String },
          signedOffAt: { type: Date, required: true, default: Date.now },
          remarks: { type: String },
        },
      ],
      default: [],
    },
    approvedByUserId: { type: String },
    approvedAt: { type: Date },
    approvalRemarks: { type: String },
  },
  { timestamps: true }
);

drawingPackageSchema.index({ projectId: 1, title: 1, versionNumber: 1 }, { unique: true });

export const DrawingPackageModel =
  (mongoose.models.DrawingPackage as mongoose.Model<DrawingPackageDocument>) ||
  mongoose.model<DrawingPackageDocument>('DrawingPackage', drawingPackageSchema);

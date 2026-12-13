import mongoose, { Schema, type Document } from 'mongoose';
import type {
  CustomerDisclosure,
  ProjectBudgetInfo,
  ProjectRequestAttachment,
  ProjectRequestStatus,
} from '../../domain/types.js';

export interface ProjectRequestDocument extends Document {
  referenceCode: string;
  tenantId: string;
  projectId: string;
  customerProjectId?: string;
  customerUserId: string;
  architectUserId: string;
  projectName: string;
  location: string;
  propertyType: string;
  requirements: string;
  scope: string;
  budget: ProjectBudgetInfo;
  expectedTimeline: string;
  customerDisclosure: CustomerDisclosure;
  attachments: ProjectRequestAttachment[];
  status: ProjectRequestStatus;
  expiresAt?: Date;
  architectResponseNote?: string;
  declineReason?: string;
  respondedAt?: Date;
  withdrawnReason?: string;
  withdrawnAt?: Date;
  latestOfferVersion: number;
  activeOfferId?: string;
  engagementId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const attachmentSchema = new Schema<ProjectRequestAttachment>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    originalFileName: { type: String, required: true },
    storageKey: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String, required: true },
    uploadedBy: { type: String, required: true },
    uploadedAt: { type: Date, required: true },
  },
  { _id: false }
);

const projectRequestSchema = new Schema<ProjectRequestDocument>(
  {
    referenceCode: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    customerProjectId: { type: String, trim: true, index: true },
    customerUserId: { type: String, required: true, index: true },
    architectUserId: { type: String, required: true, index: true },
    projectName: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    propertyType: { type: String, required: true, trim: true },
    requirements: { type: String, required: true },
    scope: { type: String, required: true },
    budget: {
      minAmount: { type: Number },
      maxAmount: { type: Number },
      currency: { type: String, required: true, default: 'INR' },
      notes: { type: String },
    },
    expectedTimeline: { type: String, required: true },
    customerDisclosure: {
      displayName: { type: String, required: true },
      companyOrHousehold: { type: String },
      contactEmail: { type: String },
      contactPhone: { type: String },
      discloseContactDetails: { type: Boolean, default: false },
    },
    attachments: { type: [attachmentSchema], default: [] },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'withdrawn', 'expired'],
      default: 'pending',
      index: true,
    },
    expiresAt: { type: Date },
    architectResponseNote: { type: String },
    declineReason: { type: String },
    respondedAt: { type: Date },
    withdrawnReason: { type: String },
    withdrawnAt: { type: Date },
    latestOfferVersion: { type: Number, default: 0 },
    activeOfferId: { type: String },
    engagementId: { type: String },
  },
  {
    strict: 'throw',
    timestamps: true,
  }
);

projectRequestSchema.index({ architectUserId: 1, status: 1, createdAt: -1 });
projectRequestSchema.index({ customerUserId: 1, status: 1, createdAt: -1 });
projectRequestSchema.index({ tenantId: 1, projectId: 1, architectUserId: 1 });

export const ProjectRequestModel =
  (mongoose.models.ProjectRequest as mongoose.Model<ProjectRequestDocument>) ||
  mongoose.model<ProjectRequestDocument>('ProjectRequest', projectRequestSchema);

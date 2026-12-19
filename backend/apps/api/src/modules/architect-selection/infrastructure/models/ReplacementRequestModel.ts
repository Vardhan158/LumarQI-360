import mongoose, { Schema, type Document } from 'mongoose';
import type {
  ReplacementRequestStatus,
  ReplacementRequestType,
} from '../../domain/types.js';

export interface ReplacementRequestDocument extends Document {
  engagementId: string;
  tenantId: string;
  projectId: string;
  requestedByUserId: string;
  requestedByRole: 'client' | 'admin';
  currentArchitectUserId: string;
  requestType: ReplacementRequestType;
  reason: string;
  proposedReplacementArchitectUserId?: string;
  status: ReplacementRequestStatus;
  reviewedByUserId?: string;
  reviewerName?: string;
  reviewNotes?: string;
  reviewedAt?: Date;
  resultingEngagementId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const replacementRequestSchema = new Schema<ReplacementRequestDocument>(
  {
    engagementId: { type: String, required: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    requestedByUserId: { type: String, required: true },
    requestedByRole: {
      type: String,
      enum: ['client', 'admin'],
      required: true,
    },
    currentArchitectUserId: { type: String, required: true },
    requestType: {
      type: String,
      enum: ['replacement', 'termination'],
      required: true,
    },
    reason: { type: String, required: true },
    proposedReplacementArchitectUserId: { type: String },
    status: {
      type: String,
      enum: ['pending_admin_review', 'approved', 'rejected'],
      default: 'pending_admin_review',
      index: true,
    },
    reviewedByUserId: { type: String },
    reviewerName: { type: String },
    reviewNotes: { type: String },
    reviewedAt: { type: Date },
    resultingEngagementId: { type: String },
  },
  {
    strict: 'throw',
    timestamps: true,
  },
);

export const ReplacementRequestModel =
  (mongoose.models
    .ReplacementRequest as mongoose.Model<ReplacementRequestDocument>) ||
  mongoose.model<ReplacementRequestDocument>(
    'ReplacementRequest',
    replacementRequestSchema,
  );

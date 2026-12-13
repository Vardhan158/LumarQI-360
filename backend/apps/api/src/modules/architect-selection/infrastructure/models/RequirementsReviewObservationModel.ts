import mongoose, { Schema, type Document } from 'mongoose';
import type {
  RequirementsObservationStatus,
  RequirementsObservationType,
  RequirementsReviewSection,
} from '../../domain/types.js';

export interface RequirementsReviewObservationDocument extends Document {
  tenantId: string;
  projectId: string;
  engagementId: string;
  briefId: string;
  reviewedBriefVersion: number;
  architectUserId: string;
  observationType: RequirementsObservationType;
  targetSection: RequirementsReviewSection;
  missingFields: string[];
  summary: string;
  details: string;
  requestedCorrection?: string;
  status: RequirementsObservationStatus;
  createdAt: Date;
  updatedAt: Date;
}

const requirementsReviewObservationSchema = new Schema<RequirementsReviewObservationDocument>(
  {
    tenantId: { type: String, required: true, index: true, immutable: true },
    projectId: { type: String, required: true, index: true, immutable: true },
    engagementId: { type: String, required: true, index: true, immutable: true },
    briefId: { type: String, required: true, immutable: true },
    reviewedBriefVersion: { type: Number, required: true, min: 1, immutable: true },
    architectUserId: { type: String, required: true, index: true, immutable: true },
    observationType: {
      type: String,
      required: true,
      enum: [
        'missing_requirement',
        'incomplete_requirement',
        'observation',
        'clarification_request',
        'correction_request',
      ],
    },
    targetSection: {
      type: String,
      required: true,
      enum: [
        'address',
        'plot',
        'ownership_readiness',
        'construction_requirements',
        'architectural_preferences',
        'budget_timeline',
        'supporting_documents',
        'general',
      ],
    },
    missingFields: { type: [String], default: [] },
    summary: { type: String, required: true },
    details: { type: String, required: true },
    requestedCorrection: { type: String },
    status: {
      type: String,
      required: true,
      enum: ['open', 'customer_responded', 'resolved'],
      default: 'open',
    },
  },
  { strict: 'throw', timestamps: true }
);

requirementsReviewObservationSchema.index({ tenantId: 1, projectId: 1, createdAt: -1 });
requirementsReviewObservationSchema.index({
  tenantId: 1,
  projectId: 1,
  reviewedBriefVersion: 1,
});

export const RequirementsReviewObservationModel =
  (mongoose.models
    .RequirementsReviewObservation as mongoose.Model<RequirementsReviewObservationDocument>) ||
  mongoose.model<RequirementsReviewObservationDocument>(
    'RequirementsReviewObservation',
    requirementsReviewObservationSchema
  );

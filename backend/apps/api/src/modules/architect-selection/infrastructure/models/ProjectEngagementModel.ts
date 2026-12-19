import mongoose, { Schema, type Document } from 'mongoose';
import type {
  ClosureConfirmationInfo,
  FeeMilestoneItem,
  ProfessionalFeeProposal,
  ProjectEngagementStatus,
  ServiceCompletionInfo,
  WarrantyQueryItem,
} from '../../domain/types.js';

export interface ProjectEngagementDocument extends Document {
  engagementCode: string;
  requestId: string;
  offerId: string;
  offerVersion: number;
  tenantId: string;
  projectId: string;
  customerUserId: string;
  architectUserId: string;
  projectName: string;
  location: string;
  propertyType: string;
  agreedScope: string;
  agreedFee: ProfessionalFeeProposal;
  agreedDeliverables: string[];
  agreedTerms: string;
  estimatedDuration: string;
  status: ProjectEngagementStatus;
  confirmedAt: Date;
  replacedByEngagementId?: string;
  supersededAt?: Date;
  terminationOrReplacementReason?: string;
  closedBy?: string;
  serviceCompletion?: ServiceCompletionInfo;
  closureConfirmation?: ClosureConfirmationInfo;
  archivedAt?: Date;
  feeMilestones?: FeeMilestoneItem[];
  warrantyQueries?: WarrantyQueryItem[];
  createdAt: Date;
  updatedAt: Date;
}

const projectEngagementSchema = new Schema<ProjectEngagementDocument>(
  {
    engagementCode: { type: String, required: true, unique: true, index: true },
    requestId: { type: String, required: true, index: true },
    offerId: { type: String, required: true, index: true },
    offerVersion: { type: Number, required: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    customerUserId: { type: String, required: true, index: true },
    architectUserId: { type: String, required: true, index: true },
    projectName: { type: String, required: true },
    location: { type: String, required: true },
    propertyType: { type: String, required: true },
    agreedScope: { type: String, required: true },
    agreedFee: {
      applicable: { type: Boolean, required: true, default: true },
      amount: { type: Number },
      currency: { type: String },
      feeStructure: {
        type: String,
        enum: ['fixed', 'percentage', 'milestone_based', 'hourly'],
      },
      feeNotes: { type: String },
    },
    agreedDeliverables: { type: [String], default: [] },
    agreedTerms: { type: String, required: true },
    estimatedDuration: { type: String, required: true },
    status: {
      type: String,
      enum: [
        'active',
        'replacement_pending',
        'replaced',
        'terminated',
        'completed',
        'archived',
      ],
      default: 'active',
      index: true,
    },
    confirmedAt: { type: Date, required: true },
    replacedByEngagementId: { type: String },
    supersededAt: { type: Date },
    terminationOrReplacementReason: { type: String },
    closedBy: { type: String },
    serviceCompletion: {
      submittedAt: { type: Date },
      completionReport: { type: String },
      deliverablesSummary: { type: [String], default: [] },
      warrantyPeriodMonths: { type: Number, default: 12 },
    },
    closureConfirmation: {
      confirmedAt: { type: Date },
      rating: { type: Number },
      customerFeedback: { type: String },
      closedBy: { type: String },
    },
    archivedAt: { type: Date },
    feeMilestones: [
      {
        id: { type: String, required: true },
        milestoneName: { type: String, required: true },
        amount: { type: Number, required: true },
        percentage: { type: Number, required: true },
        status: {
          type: String,
          enum: ['pending', 'authorized', 'paid'],
          default: 'pending',
        },
        authorizedAt: { type: Date },
        paidAt: { type: Date },
      },
    ],
    warrantyQueries: [
      {
        id: { type: String, required: true },
        submittedBy: { type: String, required: true },
        subject: { type: String, required: true },
        description: { type: String, required: true },
        priority: {
          type: String,
          enum: ['low', 'medium', 'high', 'critical'],
          default: 'medium',
        },
        status: {
          type: String,
          enum: ['open', 'in_progress', 'resolved', 'closed'],
          default: 'open',
        },
        response: { type: String },
        respondedBy: { type: String },
        respondedAt: { type: Date },
        submittedAt: { type: Date, required: true },
        updatedAt: { type: Date, required: true },
      },
    ],
  },
  {
    strict: 'throw',
    timestamps: true,
  },
);

// Guarantees at most one active/replacement_pending engagement per project scope
projectEngagementSchema.index(
  { tenantId: 1, projectId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['active', 'replacement_pending'] },
    },
  },
);

export const ProjectEngagementModel =
  (mongoose.models
    .ProjectEngagement as mongoose.Model<ProjectEngagementDocument>) ||
  mongoose.model<ProjectEngagementDocument>(
    'ProjectEngagement',
    projectEngagementSchema,
  );

import mongoose, { Schema, type Document } from 'mongoose';
import type {
  FeePaymentStatus,
  GovernmentApprovalStatus,
  PermitRequirementLevel,
  RejectionHistoryRecord,
  StatutoryDocumentAttachment,
} from '../../domain/types.js';

export interface GovernmentApplicationDocument extends Document {
  internalTrackingCode: string;
  officialGovernmentRefCode?: string;
  tenantId: string;
  projectId: string;
  designVersionNumber?: number;
  permitType: string;
  authorityName: string;
  requirementLevel: PermitRequirementLevel;
  assignedAssistantUserId?: string;
  assignedAssistantName?: string;
  estimatedFeeAmount: number;
  assessedFeeAmount?: number;
  feePaymentStatus: FeePaymentStatus;
  feePaymentEvidenceStorageKey?: string;
  feePaymentVerifiedByUserId?: string;
  feePaymentVerifiedAt?: Date;
  receiptStorageKey?: string;
  documents: StatutoryDocumentAttachment[];
  status: GovernmentApprovalStatus;
  correctionRemarks?: string;
  rejectionReason?: string;
  rejectionHistory: RejectionHistoryRecord[];
  permitNumber?: string;
  issuingAuthority?: string;
  issueDate?: Date;
  expiryDate?: Date;
  permitDocumentStorageKey?: string;
  conditionsAndRestrictions: string[];
  workHoldBlocked: boolean;
  statutoryPolicyReference: string;
  submittedAt?: Date;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const governmentApplicationSchema = new Schema<GovernmentApplicationDocument>(
  {
    internalTrackingCode: { type: String, required: true, unique: true, index: true },
    officialGovernmentRefCode: { type: String, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    designVersionNumber: { type: Number },
    permitType: { type: String, required: true, index: true },
    authorityName: { type: String, required: true },
    requirementLevel: { type: String, enum: ['mandatory', 'conditional', 'not_applicable'], default: 'mandatory' },
    assignedAssistantUserId: { type: String, index: true },
    assignedAssistantName: { type: String },
    estimatedFeeAmount: { type: Number, required: true, default: 0 },
    assessedFeeAmount: { type: Number },
    feePaymentStatus: {
      type: String,
      enum: ['unpaid', 'payment_evidence_submitted', 'paid', 'waived'],
      default: 'unpaid',
      index: true,
    },
    feePaymentEvidenceStorageKey: { type: String },
    feePaymentVerifiedByUserId: { type: String },
    feePaymentVerifiedAt: { type: Date },
    receiptStorageKey: { type: String },
    documents: { type: [Object], default: [] },
    status: {
      type: String,
      enum: [
        'not_started',
        'documents_required',
        'ready_for_submission',
        'submitted',
        'under_review',
        'correction_requested',
        'resubmitted',
        'approved',
        'rejected',
        'expired',
        'not_applicable',
      ],
      default: 'documents_required',
      index: true,
    },
    correctionRemarks: { type: String },
    rejectionReason: { type: String },
    rejectionHistory: { type: [Object], default: [] },
    permitNumber: { type: String, index: true },
    issuingAuthority: { type: String },
    issueDate: { type: Date },
    expiryDate: { type: Date },
    permitDocumentStorageKey: { type: String },
    conditionsAndRestrictions: { type: [String], default: [] },
    workHoldBlocked: { type: Boolean, default: true, index: true },
    statutoryPolicyReference: { type: String, default: 'R01-CP08-BD-001' },
    submittedAt: { type: Date },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

governmentApplicationSchema.index({ projectId: 1, permitType: 1 }, { unique: true });
governmentApplicationSchema.index(
  { receiptStorageKey: 1 },
  { unique: true, partialFilterExpression: { receiptStorageKey: { $type: 'string' } } }
);

export const GovernmentApplicationModel =
  (mongoose.models.GovernmentApplication as mongoose.Model<GovernmentApplicationDocument>) ||
  mongoose.model<GovernmentApplicationDocument>('GovernmentApplication', governmentApplicationSchema);

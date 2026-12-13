import mongoose, { Schema, type Document } from 'mongoose';
import {
  INTENDED_USES,
  OWNERSHIP_TYPES,
  PROPERTY_TYPES,
  type IntendedUse,
  type PropertyType,
} from '../../domain/projectCategories.js';

export interface IBid {
  id: string;
  name: string;
  credentialOrLicense: string;
  amount: number;
  rating: number;
  status: 'submitted' | 'shortlisted' | 'accepted' | 'rejected' | 'selected';
  details?: string;
}

export interface IDrawing {
  id: string;
  title: string;
  category: 'architectural' | 'structural' | 'MEP';
  version: string;
  status:
    | 'draft'
    | 'pending'
    | 'under_review'
    | 'approved'
    | 'rejected'
    | 'expired'
    | 'cancelled'
    | 'superseded';
  updatedAt: string;
}

export interface IRFI {
  id: string;
  subject: string;
  question: string;
  status: 'open' | 'answered' | 'resolved';
  answer?: string;
  date: string;
}

export interface IBOQItem {
  id: string;
  description: string;
  category: string;
  quantity: number;
  unit: string;
  unitRate: number;
  amount: number;
}

export interface IVariationOrder {
  id: string;
  title: string;
  description: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'cancelled' | 'superseded';
  requestedAt: string;
}

export interface IPermit {
  id: string;
  permitName: string;
  authorityName: string;
  permitNumber?: string;
  status: 'submitted' | 'in_review' | 'approved' | 'stop_work';
  submissionDate: string;
  approvalDate?: string;
}

export interface IMaterialRequisition {
  id: string;
  itemName: string;
  category: string;
  quantity: number;
  unit: string;
  estimatedCost: number;
  status:
    | 'requested'
    | 'approved'
    | 'rejected'
    | 'expired'
    | 'cancelled'
    | 'superseded'
    | 'ordered'
    | 'delivered';
}

export interface IMilestone {
  id: string;
  title: string;
  category: string;
  progressPercent: number;
  status: 'pending' | 'in_progress' | 'blocked' | 'completed' | 'cancelled';
  requiresQualityCertification?: boolean;
  qualityCertificationId?: string;
  delayReason?: string;
  revisedDueDate?: string;
  dueDate: string;
}

export interface IDailyLog {
  id: string;
  date: string;
  summary: string;
  weather: string;
  workersOnSite: number;
}

export interface IInspectionReport {
  id: string;
  milestoneId?: string;
  title: string;
  inspectorName: string;
  date: string;
  certifiedAt?: string;
  status: 'passed' | 'failed' | 'ncr_issued';
  ncrDetails?: string;
  rectified?: boolean;
}

export interface IRoomSpec {
  id: string;
  roomName: string;
  style: string;
  status:
    | 'draft'
    | 'pending'
    | 'approved'
    | 'rejected'
    | 'expired'
    | 'cancelled'
    | 'superseded'
    | 'installed';
  selections: { category: string; item: string; status: 'selected' | 'approved' }[];
  snags: { description: string; resolved: boolean }[];
}

export interface IPaymentMilestone {
  id: string;
  title: string;
  amount: number;
  dueDate: string;
  status: 'pending' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled' | 'void';
  currency?: string;
  payments?: IFinancialAdjustment[];
  refunds?: IFinancialAdjustment[];
  credits?: IFinancialAdjustment[];
  invoiceNo?: string;
  paidAt?: string;
}

export interface IFinancialAdjustment {
  id: string;
  amount: number;
  status: 'pending' | 'approved' | 'confirmed' | 'reconciled' | 'failed' | 'cancelled' | 'rejected';
  confirmedAt?: string;
  reconciledAt?: string;
}

export interface IProjectActivity {
  id: string;
  projectId?: string;
  milestoneId?: string;
  action: string;
  description: string;
  previousValue?: unknown;
  updatedValue?: unknown;
  actorId?: string;
  timestamp: Date;
}

export interface ISiteAssessmentRequiredInvestigation {
  id: string;
  assessmentId: string;
  reportReference: string;
  discipline: string;
  title: string;
  status: 'open' | 'in_progress' | 'completed' | 'waived';
  requiredBeforeProgression: boolean;
}

export interface IWarrantyItem {
  id: string;
  assetName: string;
  provider: string;
  validUntil: string;
  coverageDetails: string;
  status: 'active' | 'claim_pending' | 'resolved';
}

export interface ICustomerProject extends Document {
  ownerId: string;
  organizationId?: string;
  idempotencyKey?: string;
  idempotencyPayloadHash?: string;
  name: string;
  propertyType?: PropertyType;
  intendedUse?: IntendedUse;
  ownershipType?: (typeof OWNERSHIP_TYPES)[number];
  coOwners: Array<Record<string, unknown>>;
  ownershipVerificationStatus?: 'Not Submitted' | 'Pending Verification' | 'Verified' | 'Rejected';
  ownershipDocuments: Array<Record<string, unknown>>;
  location: string;
  address?: {
    addressLine1?: string;
    addressLine2?: string;
    country?: string;
    stateProvince?: string;
    city?: string;
    postalCode?: string;
  };
  plotSizeSqFt?: number;
  plotShape?: 'Rectangular' | 'Square' | 'Irregular';
  plotLength?: number;
  plotWidth?: number;
  dimensionUnit?: 'Feet' | 'Metres';
  totalPlotArea?: number;
  areaUnit?: 'Square Feet' | 'Square Metres';
  totalBudget: number;
  expectedStartDate?: string;
  expectedCompletionDate?: string;
  estimatedDurationDays?: number;
  approvedBaseCost?: number;
  currency?: string;
  status?:
    | 'draft'
    | 'active'
    | 'in_progress'
    | 'completed'
    | 'cancelled'
    | 'canceled'
    | 'on_hold'
    | 'on-hold'
    | 'on hold';
  currentPhase:
    | 'onboarding'
    | 'design'
    | 'contracting'
    | 'approvals'
    | 'procurement'
    | 'construction'
    | 'handover';
  scopeApproved: boolean;
  scopeApprovalStatus?: string;
  contractApprovalStatus?: string;
  scopeVersion: string;
  interiorAcceptanceRevision?: number;
  titleEvidenceVerified?: boolean;
  feasibilityStatus?: string;
  feasibilityReviewerId?: string;
  feasibilityRemarks?: string;
  feasibilityConditions: Array<Record<string, unknown>>;
  feasibilityHistory: Array<Record<string, unknown>>;
  feasibilityReviewedRequirementsVersion?: number;
  submissionStatus?: 'draft' | 'submitted' | 'under_review' | 'changes_requested' | 'reviewed';
  submittedAt?: Date;
  submittedBy?: string;
  submittedRequirementsVersion?: number;
  requirementsVersion: number;
  projectDescription?: string;
  projectObjectives?: string;
  numberOfFloors?: number;
  architectureTheme?: string;
  architecturalPreferences?: string;
  structuralRequirements?: string;
  amenities?: string[];
  roomRequirements?: string[];
  materialPreferences?: string[];
  interiorDesignRequirements?: string;
  accessibilityRequirements?: string;
  additionalRequirementsNotes?: string;
  targetTimeline?: string;
  requirementsHistory: Array<Record<string, unknown>>;
  projectRequirementDocuments: Array<Record<string, unknown>>;
  customerResponses: Array<Record<string, unknown>>;
  scopeVersions: Array<Record<string, unknown>>;
  progressionHolds: Array<Record<string, unknown>>;
  siteAssessmentRequiredInvestigations: ISiteAssessmentRequiredInvestigation[];
  notifications: Array<Record<string, unknown>>;

  // Selection
  architects: IBid[];
  contractors: IBid[];
  selectedArchitectId?: string;
  selectedContractorId?: string;

  // Planning & Engineering
  drawings: IDrawing[];
  rfis: IRFI[];

  // Quotation & Contract
  boq: IBOQItem[];
  contractSigned: boolean;
  contractSignedAt?: string;
  variationOrders: IVariationOrder[];

  // Government Approvals
  permits: IPermit[];

  // Materials
  materialRequisitions: IMaterialRequisition[];

  // Execution
  milestones: IMilestone[];
  dailyLogs: IDailyLog[];

  // Quality
  inspections: IInspectionReport[];

  // Interior
  roomSpecs: IRoomSpec[];

  // Payments
  paymentMilestones: IPaymentMilestone[];

  // Handover
  completionVerified: boolean;
  handoverAccepted: boolean;
  warranties: IWarrantyItem[];
  activityLog: IProjectActivity[];
  projectDetailRevisionRequests: Array<Record<string, unknown>>;

  // Metadata
  createdAt: Date;
  updatedAt: Date;
}

const customerProjectSchema = new Schema<ICustomerProject>(
  {
    ownerId: { type: String, required: true, index: true },
    organizationId: { type: String, index: true },
    idempotencyKey: { type: String, immutable: true, select: false },
    idempotencyPayloadHash: { type: String, immutable: true, select: false },
    name: {
      type: String,
      required: function (this: ICustomerProject) {
        return this.status !== 'draft';
      },
      trim: true,
    },
    propertyType: { type: String, enum: PROPERTY_TYPES },
    intendedUse: { type: String, enum: INTENDED_USES },
    ownershipType: { type: String, enum: OWNERSHIP_TYPES },
    coOwners: {
      type: [
        new Schema(
          {
            id: { type: String, required: true },
            fullName: { type: String, required: true, trim: true },
            relationshipToProperty: { type: String, required: true, trim: true },
            emailAddress: { type: String, required: true, trim: true, lowercase: true },
            mobileNumber: { type: String, required: true, trim: true },
            ownershipShare: { type: Number, min: 0, max: 100 },
            authorizationStatus: {
              type: String,
              enum: ['Not Submitted', 'Pending Verification', 'Verified', 'Rejected'],
              default: 'Not Submitted',
            },
            authorizationDocuments: { type: [String], default: [] },
            authorizationHistory: { type: [Schema.Types.Mixed], default: [] },
            reviewerRemarks: { type: String, default: '' },
            createdAt: { type: Date, required: true },
            updatedAt: { type: Date, required: true },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    ownershipVerificationStatus: {
      type: String,
      enum: ['Not Submitted', 'Pending Verification', 'Verified', 'Rejected'],
    },
    ownershipDocuments: { type: [Object], default: [] },

    location: {
      type: String,
      required: function (this: ICustomerProject) {
        return this.status !== 'draft';
      },
    },
    address: {
      type: new Schema(
        {
          addressLine1: { type: String, trim: true },
          addressLine2: { type: String, trim: true },
          country: { type: String, trim: true },
          stateProvince: { type: String, trim: true },
          city: { type: String, trim: true },
          postalCode: { type: String, trim: true },
        },
        { _id: false }
      ),
      required: false,
    },
    plotSizeSqFt: { type: Number },
    plotShape: { type: String, enum: ['Rectangular', 'Square', 'Irregular'] },
    plotLength: { type: Number, min: 0 },
    plotWidth: { type: Number, min: 0 },
    dimensionUnit: { type: String, enum: ['Feet', 'Metres'] },
    totalPlotArea: { type: Number, min: 0 },
    areaUnit: { type: String, enum: ['Square Feet', 'Square Metres'] },
    totalBudget: {
      type: Number,
      required: function (this: ICustomerProject) {
        return this.status !== 'draft';
      },
      min: 0,
    },
    expectedStartDate: { type: String },
    expectedCompletionDate: { type: String },
    estimatedDurationDays: { type: Number, min: 1 },
    approvedBaseCost: { type: Number },
    currency: { type: String, uppercase: true, trim: true },
    status: {
      type: String,
      enum: [
        'draft',
        'active',
        'in_progress',
        'completed',
        'cancelled',
        'canceled',
        'on_hold',
        'on-hold',
        'on hold',
      ],
      default: 'active',
    },
    currentPhase: {
      type: String,
      enum: [
        'onboarding',
        'design',
        'contracting',
        'approvals',
        'procurement',
        'construction',
        'handover',
      ],
      default: 'onboarding',
    },
    scopeApproved: { type: Boolean, default: false },
    scopeApprovalStatus: { type: String, default: 'pending' },
    contractApprovalStatus: { type: String },
    scopeVersion: { type: String, default: 'v1.0' },
    interiorAcceptanceRevision: { type: Number, default: 0, min: 0 },
    titleEvidenceVerified: { type: Boolean, default: false },
    feasibilityStatus: { type: String },
    feasibilityReviewerId: { type: String },
    feasibilityRemarks: { type: String },
    feasibilityConditions: { type: [Object], default: [] },
    feasibilityHistory: { type: [Object], default: [] },
    feasibilityReviewedRequirementsVersion: { type: Number },
    submissionStatus: {
      type: String,
      enum: ['draft', 'submitted', 'under_review', 'changes_requested', 'reviewed'],
    },
    submittedAt: { type: Date },
    submittedBy: { type: String },
    submittedRequirementsVersion: { type: Number },
    requirementsVersion: { type: Number, default: 1, min: 1 },
    projectDescription: { type: String, trim: true },
    projectObjectives: { type: String, trim: true },
    numberOfFloors: { type: Number, min: 1, max: 200 },
    architectureTheme: { type: String },
    architecturalPreferences: { type: String },
    structuralRequirements: { type: String },
    amenities: { type: [String] },
    roomRequirements: { type: [String] },
    materialPreferences: { type: [String] },
    interiorDesignRequirements: { type: String },
    accessibilityRequirements: { type: String },
    additionalRequirementsNotes: { type: String },
    targetTimeline: { type: String },
    requirementsHistory: { type: [Object], default: [] },
    projectRequirementDocuments: { type: [Object], default: [] },
    customerResponses: { type: [Object], default: [] },
    scopeVersions: { type: [Object], default: [] },
    progressionHolds: { type: [Object], default: [] },
    siteAssessmentRequiredInvestigations: {
      type: [
        new Schema(
          {
            id: { type: String, required: true },
            assessmentId: { type: String, required: true },
            reportReference: { type: String, required: true },
            discipline: { type: String, required: true },
            title: { type: String, required: true },
            status: {
              type: String,
              enum: ['open', 'in_progress', 'completed', 'waived'],
              required: true,
            },
            requiredBeforeProgression: { type: Boolean, default: true },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    notifications: { type: [Object], default: [] },

    architects: { type: [Object], default: [] },
    contractors: { type: [Object], default: [] },
    selectedArchitectId: { type: String },
    selectedContractorId: { type: String },

    drawings: { type: [Object], default: [] },
    rfis: { type: [Object], default: [] },

    boq: { type: [Object], default: [] },
    contractSigned: { type: Boolean, default: false },
    contractSignedAt: { type: String },
    variationOrders: { type: [Object], default: [] },

    permits: { type: [Object], default: [] },

    materialRequisitions: { type: [Object], default: [] },

    milestones: { type: [Object], default: [] },
    dailyLogs: { type: [Object], default: [] },

    inspections: { type: [Object], default: [] },

    roomSpecs: { type: [Object], default: [] },

    paymentMilestones: { type: [Object], default: [] },

    completionVerified: { type: Boolean, default: false },
    handoverAccepted: { type: Boolean, default: false },
    warranties: { type: [Object], default: [] },
    activityLog: {
      type: [
        new Schema(
          {
            id: { type: String, required: true, immutable: true },
            projectId: { type: String, immutable: true },
            milestoneId: { type: String, immutable: true },
            action: { type: String, required: true, immutable: true },
            description: { type: String, required: true, immutable: true },
            previousValue: { type: Schema.Types.Mixed, immutable: true },
            updatedValue: { type: Schema.Types.Mixed, immutable: true },
            actorId: { type: String, required: true, immutable: true },
            timestamp: { type: Date, required: true, immutable: true },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    projectDetailRevisionRequests: { type: [Object], default: [] },
  },
  { timestamps: true }
);

customerProjectSchema.index(
  { ownerId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
    name: 'uniq_customer_project_owner_idempotency_key',
  }
);

export const CustomerProject =
  (mongoose.models.CustomerProject as mongoose.Model<ICustomerProject>) ||
  mongoose.model<ICustomerProject>('CustomerProject', customerProjectSchema);

export function interiorAcceptanceRevisionCondition(
  revision: number | undefined
): Record<string, unknown> {
  const expected = Number.isSafeInteger(revision) && (revision as number) > 0 ? revision : 0;
  return expected === 0
    ? { $or: [{ interiorAcceptanceRevision: 0 }, { interiorAcceptanceRevision: { $exists: false } }] }
    : { interiorAcceptanceRevision: expected };
}

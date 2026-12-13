import mongoose, { Schema, type Document } from 'mongoose';
import type {
  FeasibilityRecommendation,
  MeasurementDiscrepancyEntry,
  MissingInformationRequestItem,
  SiteAssessmentDocumentEntity,
  SiteAssessmentHistoryEntry,
  SiteAssessmentProjectSnapshot,
  SiteAssessmentRiskItem,
  SiteAssessmentStatus,
  SiteObservations,
  SpecialistInvestigationItem,
  SurveyedPlotMeasurements,
} from '../../domain/siteAssessmentTypes.js';

export interface SiteAssessmentDocument extends Document {
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  engagementId: string;
  siteVisitId?: string;
  siteVisitReference?: string;
  siteVisitDate?: string;
  siteVisitTimeSlot?: string;
  assignedAssessorName?: string;
  customerUserId: string;
  customerName?: string;
  architectUserId: string;
  architectName?: string;
  reportReference: string;
  revisionNumber: number;
  parentAssessmentId?: string;
  supersededByAssessmentId?: string;
  associatedRequirementsVersion: number;
  status: SiteAssessmentStatus;
  projectSnapshot: SiteAssessmentProjectSnapshot;
  surveyedMeasurements: SurveyedPlotMeasurements;
  measurementDiscrepancies: MeasurementDiscrepancyEntry[];
  manualDiscrepancyNotes?: string;
  observations: SiteObservations;
  missingInformationRequests: MissingInformationRequestItem[];
  specialistInvestigations: SpecialistInvestigationItem[];
  assessmentSummary?: string;
  identifiedRisks: SiteAssessmentRiskItem[];
  recommendedActions: string[];
  feasibilityRecommendation?: FeasibilityRecommendation;
  applicableConditions: string[];
  supportingDocuments: SiteAssessmentDocumentEntity[];
  reviewerUserId?: string;
  reviewerName?: string;
  reviewerRemarks?: string;
  reviewedAt?: Date;
  submittedAt?: Date;
  submittedByUserId?: string;
  acceptedAt?: Date;
  acceptedByUserId?: string;
  requirementsRevisionRequestId?: string;
  activityHistory: SiteAssessmentHistoryEntry[];
  createdByUserId: string;
  lastUpdatedByUserId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const projectSnapshotSchema = new Schema<SiteAssessmentProjectSnapshot>(
  {
    projectName: { type: String, required: true },
    customerName: { type: String, required: true },
    propertyAddress: { type: String, required: true },
    propertyType: { type: String, required: true },
    intendedUse: { type: String, required: true },
    requirementsVersion: { type: Number, required: true },
    customerPlotShape: { type: String },
    customerPlotLength: { type: Number },
    customerPlotWidth: { type: Number },
    customerDimensionUnit: { type: String },
    customerTotalPlotArea: { type: Number },
    customerAreaUnit: { type: String },
    customerPlotSizeSqFt: { type: Number },
  },
  { _id: false }
);

const surveyedMeasurementsSchema = new Schema<SurveyedPlotMeasurements>(
  {
    plotShape: { type: String, enum: ['Rectangular', 'Square', 'Irregular'] },
    surveyedLength: { type: Number, min: 0 },
    surveyedWidth: { type: Number, min: 0 },
    surveyedArea: { type: Number, min: 0 },
    dimensionUnit: { type: String, enum: ['Feet', 'Metres'] },
    areaUnit: { type: String, enum: ['Square Feet', 'Square Metres'] },
    normalizedAreaSqFt: { type: Number, min: 0 },
    measurementSource: { type: String, trim: true },
    measurementNotes: { type: String, trim: true },
  },
  { _id: false }
);

const discrepancySchema = new Schema<MeasurementDiscrepancyEntry>(
  {
    field: {
      type: String,
      enum: ['plotShape', 'plotLength', 'plotWidth', 'totalPlotArea'],
      required: true,
    },
    customerValue: { type: String, required: true },
    surveyedValue: { type: String, required: true },
    variancePercent: { type: Number },
    severity: { type: String, enum: ['info', 'minor', 'significant'], required: true },
    note: { type: String, trim: true },
  },
  { _id: false }
);

const observationsSchema = new Schema<SiteObservations>(
  {
    existingStructures: { type: String, trim: true },
    roadAccess: { type: String, trim: true },
    siteAccessibility: { type: String, trim: true },
    waterAvailability: { type: String, trim: true },
    electricityAvailability: { type: String, trim: true },
    utilityRemarks: { type: String, trim: true },
    drainageConditions: { type: String, trim: true },
    terrainConditions: { type: String, trim: true },
    environmentalConditions: { type: String, trim: true },
    surroundingConditions: { type: String, trim: true },
    identifiedConstraints: { type: [String], default: [] },
    additionalObservations: { type: String, trim: true },
  },
  { _id: false }
);

const missingInfoSchema = new Schema<MissingInformationRequestItem>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    requestedFrom: {
      type: String,
      enum: ['customer', 'surveyor', 'specialist', 'authority'],
      required: true,
    },
    status: { type: String, enum: ['open', 'provided', 'resolved'], default: 'open' },
    responseNotes: { type: String, trim: true },
    requestedByUserId: { type: String, required: true },
    requestedAt: { type: Date, required: true },
    resolvedByUserId: { type: String },
    resolvedAt: { type: Date },
  },
  { _id: false }
);

const specialistInvestigationSchema = new Schema<SpecialistInvestigationItem>(
  {
    id: { type: String, required: true },
    discipline: {
      type: String,
      enum: ['structural', 'geotechnical', 'mep', 'environmental', 'survey', 'other'],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    reason: { type: String, required: true, trim: true },
    requiredBeforeProgression: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'completed', 'waived'],
      default: 'open',
    },
    findingsSummary: { type: String, trim: true },
    certifiedByUserId: { type: String },
    certifiedByRole: { type: String },
    certifiedAt: { type: Date },
    requestedByUserId: { type: String, required: true },
    requestedAt: { type: Date },
  },
  { _id: false }
);

const riskItemSchema = new Schema<SiteAssessmentRiskItem>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
    description: { type: String, required: true, trim: true },
    recommendedAction: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const siteAssessmentDocSchema = new Schema<SiteAssessmentDocumentEntity>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        'site_photograph',
        'survey_drawing',
        'measurement_record',
        'specialist_report',
        'supporting_document',
      ],
      default: 'supporting_document',
    },
    originalFileName: { type: String, required: true },
    storageKey: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String, required: true },
    uploadedByUserId: { type: String, required: true },
    uploadedByRole: { type: String, enum: ['customer', 'architect', 'admin'], required: true },
    uploadedAt: { type: Date, required: true },
    customerVisible: { type: Boolean, default: true },
  },
  { _id: false }
);

const historyEntrySchema = new Schema<SiteAssessmentHistoryEntry>(
  {
    id: { type: String, required: true },
    action: { type: String, required: true },
    fromStatus: { type: String },
    toStatus: { type: String },
    actorUserId: { type: String, required: true },
    actorRole: { type: String, required: true },
    remarks: { type: String, trim: true },
    occurredAt: { type: Date, required: true },
  },
  { _id: false }
);

const siteAssessmentSchema = new Schema<SiteAssessmentDocument>(
  {
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    customerProjectId: { type: String, required: true, index: true },
    engagementId: { type: String, required: true, index: true },
    siteVisitId: { type: String, index: true },
    siteVisitReference: { type: String, trim: true },
    siteVisitDate: { type: String, trim: true },
    siteVisitTimeSlot: { type: String, trim: true },
    assignedAssessorName: { type: String, trim: true },
    customerUserId: { type: String, required: true, index: true },
    customerName: { type: String, trim: true },
    architectUserId: { type: String, required: true, index: true },
    architectName: { type: String, trim: true },
    reportReference: { type: String, required: true, trim: true },
    revisionNumber: { type: Number, required: true, min: 1 },
    parentAssessmentId: { type: String },
    supersededByAssessmentId: { type: String },
    associatedRequirementsVersion: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: [
        'draft',
        'submitted',
        'under_review',
        'revision_required',
        'resubmitted',
        'accepted',
        'superseded',
      ],
      default: 'draft',
      index: true,
    },
    projectSnapshot: { type: projectSnapshotSchema, required: true },
    surveyedMeasurements: { type: surveyedMeasurementsSchema, default: {} },
    measurementDiscrepancies: { type: [discrepancySchema], default: [] },
    manualDiscrepancyNotes: { type: String, trim: true },
    observations: { type: observationsSchema, default: {} },
    missingInformationRequests: { type: [missingInfoSchema], default: [] },
    specialistInvestigations: { type: [specialistInvestigationSchema], default: [] },
    assessmentSummary: { type: String, trim: true },
    identifiedRisks: { type: [riskItemSchema], default: [] },
    recommendedActions: { type: [String], default: [] },
    feasibilityRecommendation: {
      type: String,
      enum: [
        'feasible',
        'conditionally_feasible',
        'changes_requested',
        'further_investigation_required',
        'not_feasible',
      ],
    },
    applicableConditions: { type: [String], default: [] },
    supportingDocuments: { type: [siteAssessmentDocSchema], default: [] },
    reviewerUserId: { type: String },
    reviewerName: { type: String, trim: true },
    reviewerRemarks: { type: String, trim: true },
    reviewedAt: { type: Date },
    submittedAt: { type: Date },
    submittedByUserId: { type: String },
    acceptedAt: { type: Date },
    acceptedByUserId: { type: String },
    requirementsRevisionRequestId: { type: String },
    activityHistory: { type: [historyEntrySchema], default: [] },
    createdByUserId: { type: String, required: true },
    lastUpdatedByUserId: { type: String },
  },
  {
    strict: 'throw',
    timestamps: true,
  }
);

siteAssessmentSchema.index(
  { reportReference: 1, revisionNumber: 1 },
  { unique: true, name: 'uniq_site_assessment_ref_revision' }
);
siteAssessmentSchema.index({ tenantId: 1, projectId: 1, createdAt: -1 });
siteAssessmentSchema.index({ architectUserId: 1, updatedAt: -1 });
siteAssessmentSchema.index({ customerUserId: 1, updatedAt: -1 });

export const SiteAssessmentModel =
  (mongoose.models.SiteAssessment as mongoose.Model<SiteAssessmentDocument>) ||
  mongoose.model<SiteAssessmentDocument>('SiteAssessment', siteAssessmentSchema);

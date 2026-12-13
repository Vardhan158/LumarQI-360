export type SiteAssessmentStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'revision_required'
  | 'resubmitted'
  | 'accepted'
  | 'superseded';

export type PlotShape = 'Rectangular' | 'Square' | 'Irregular';
export type DimensionUnit = 'Feet' | 'Metres';
export type AreaUnit = 'Square Feet' | 'Square Metres';

export type FeasibilityRecommendation =
  | 'feasible'
  | 'conditionally_feasible'
  | 'changes_requested'
  | 'further_investigation_required'
  | 'not_feasible';

export type SpecialistDiscipline =
  | 'structural'
  | 'geotechnical'
  | 'mep'
  | 'environmental'
  | 'survey'
  | 'other';

export type SpecialistInvestigationStatus = 'open' | 'in_progress' | 'completed' | 'waived';
export type MissingInformationStatus = 'open' | 'provided' | 'resolved';

export type SiteAssessmentDocumentCategory =
  | 'site_photograph'
  | 'survey_drawing'
  | 'measurement_record'
  | 'specialist_report'
  | 'supporting_document';

export interface SurveyedPlotMeasurements {
  plotShape?: PlotShape;
  surveyedLength?: number;
  surveyedWidth?: number;
  surveyedArea?: number;
  dimensionUnit?: DimensionUnit;
  areaUnit?: AreaUnit;
  normalizedAreaSqFt?: number;
  measurementSource?: string;
  measurementNotes?: string;
}

export interface MeasurementDiscrepancyEntry {
  field: 'plotShape' | 'plotLength' | 'plotWidth' | 'totalPlotArea';
  customerValue: string;
  surveyedValue: string;
  variancePercent?: number;
  severity: 'info' | 'minor' | 'significant';
  note?: string;
}

export interface SiteObservations {
  existingStructures?: string;
  roadAccess?: string;
  siteAccessibility?: string;
  waterAvailability?: string;
  electricityAvailability?: string;
  utilityRemarks?: string;
  drainageConditions?: string;
  terrainConditions?: string;
  environmentalConditions?: string;
  surroundingConditions?: string;
  identifiedConstraints?: string[];
  additionalObservations?: string;
}

export interface MissingInformationRequestItem {
  id: string;
  title: string;
  description: string;
  requestedFrom: 'customer' | 'surveyor' | 'specialist' | 'authority';
  status: MissingInformationStatus;
  responseNotes?: string;
  requestedByUserId: string;
  requestedAt: Date;
  resolvedByUserId?: string;
  resolvedAt?: Date;
}

export interface SpecialistInvestigationItem {
  id: string;
  discipline: SpecialistDiscipline;
  title: string;
  reason: string;
  requiredBeforeProgression: boolean;
  status: SpecialistInvestigationStatus;
  findingsSummary?: string;
  certifiedByUserId?: string;
  certifiedByRole?: string;
  certifiedAt?: Date;
  requestedByUserId: string;
  requestedAt: Date;
}

export interface SiteAssessmentRiskItem {
  id: string;
  title: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  recommendedAction: string;
}

export interface SiteAssessmentDocumentEntity {
  id: string;
  title: string;
  category: SiteAssessmentDocumentCategory;
  originalFileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  uploadedByUserId: string;
  uploadedByRole: 'customer' | 'architect' | 'admin';
  uploadedAt: Date;
  customerVisible: boolean;
}

export interface SiteAssessmentHistoryEntry {
  id: string;
  action: string;
  fromStatus?: SiteAssessmentStatus;
  toStatus?: SiteAssessmentStatus;
  actorUserId: string;
  actorRole: string;
  remarks?: string;
  occurredAt: Date;
}

export interface SiteAssessmentProjectSnapshot {
  projectName: string;
  customerName: string;
  propertyAddress: string;
  propertyType: string;
  intendedUse: string;
  requirementsVersion: number;
  customerPlotShape?: string;
  customerPlotLength?: number;
  customerPlotWidth?: number;
  customerDimensionUnit?: string;
  customerTotalPlotArea?: number;
  customerAreaUnit?: string;
  customerPlotSizeSqFt?: number;
}

export interface SiteAssessmentEntity {
  id: string;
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

export interface CustomerVisibleSiteAssessmentView {
  id: string;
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
  acceptedAt?: Date;
  requirementsRevisionRequestId?: string;
  activityHistory: SiteAssessmentHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export interface SiteAssessmentFeasibilityContext {
  status: string;
  submissionStatus: string;
  reviewerId?: string;
  remarks?: string;
  reviewedRequirementsVersion?: number;
  isCurrentVersionReviewed: boolean;
  conditions: Array<{
    id: string;
    text: string;
    status: string;
    response?: string;
    remarks?: string;
  }>;
  history: Array<Record<string, unknown>>;
}

export interface SiteAssessmentProgressionBlocker {
  id: string;
  message: string;
}

export interface ProjectProgressionReadinessView {
  projectId: string;
  customerProjectId: string;
  canProceedToArchitecturalDesign: boolean;
  feasibilityStatus: string;
  scopeApproved: boolean;
  unresolvedBlockers: SiteAssessmentProgressionBlocker[];
  progressionHolds: Array<Record<string, unknown>>;
}

export interface SiteAssessmentDetailView {
  assessment: SiteAssessmentEntity | CustomerVisibleSiteAssessmentView;
  revisions: Array<SiteAssessmentEntity | CustomerVisibleSiteAssessmentView>;
  feasibility: SiteAssessmentFeasibilityContext;
  readiness: ProjectProgressionReadinessView;
  engagementStatus: string;
  currentRequirementsVersion: number;
}

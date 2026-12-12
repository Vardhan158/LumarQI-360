import type { CanonicalProjectBriefDTO } from '../../project-requirements/domain/types.js';
import type {
  SiteAssessmentFeasibilityContext,
  SurveyedPlotMeasurements,
} from './siteAssessmentTypes.js';

export type ArchitecturalDesignStage =
  | 'concept_design'
  | 'preliminary_design'
  | 'detailed_design'
  | string;

export type ArchitecturalDesignPackageStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'revision_required'
  | 'approved'
  | 'superseded';

export type ArchitecturalDrawingCategory =
  | 'concept_drawing'
  | 'floor_plan'
  | 'elevation_drawing'
  | 'sectional_drawing'
  | 'site_layout_plan'
  | 'detail_drawing'
  | 'specification';

export type ArchitecturalDrawingFileFormat =
  | 'pdf'
  | 'png'
  | 'jpg'
  | 'webp'
  | 'dwg'
  | 'dxf';

export type ArchitecturalDrawingRevisionStatus =
  | 'draft'
  | 'submitted'
  | 'superseded'
  | 'approved'
  | 'rejected';

export interface ArchitecturalDrawingRevisionEntity {
  id: string;
  revisionNumber: number;
  revisionLabel: string;
  originalFileName: string;
  mimeType: string;
  fileFormat: ArchitecturalDrawingFileFormat;
  previewSupported: boolean;
  sizeBytes: number;
  sha256: string;
  storageKey: string;
  revisionRemarks: string;
  uploadedByUserId: string;
  uploadedByName: string;
  uploadedByRole: 'architect' | 'admin';
  uploadedAt: Date;
  associatedRequirementsVersion: number;
  status: ArchitecturalDrawingRevisionStatus;
}

export type SanitizedArchitecturalDrawingRevisionView = Omit<
  ArchitecturalDrawingRevisionEntity,
  'storageKey'
> & {
  downloadPath: string;
  previewPath?: string;
};

export interface ArchitecturalDrawingEntity {
  id: string;
  drawingReference: string;
  title: string;
  category: ArchitecturalDrawingCategory;
  description: string;
  sheetNumber?: string;
  scale?: string;
  currentRevisionNumber: number;
  approvedRevisionNumber?: number;
  revisions: ArchitecturalDrawingRevisionEntity[];
  createdByUserId: string;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SanitizedArchitecturalDrawingView
  extends Omit<ArchitecturalDrawingEntity, 'revisions'> {
  revisions: SanitizedArchitecturalDrawingRevisionView[];
  latestRevision?: SanitizedArchitecturalDrawingRevisionView;
  approvedRevision?: SanitizedArchitecturalDrawingRevisionView;
}

export interface ArchitecturalDesignPackageHistoryEntry {
  id: string;
  action: string;
  fromStatus?: ArchitecturalDesignPackageStatus;
  toStatus?: ArchitecturalDesignPackageStatus;
  actorUserId: string;
  actorRole: string;
  remarks?: string;
  occurredAt: Date;
}

export interface ArchitecturalDesignPackageProjectSnapshot {
  projectName: string;
  customerName: string;
  propertyAddress: string;
  propertyType: string;
  intendedUse: string;
  requirementsVersion: number;
  scopeVersion: string;
  feasibilityStatus: string;
}

export interface ArchitecturalDesignCompletenessCheck {
  packageId: string;
  packageReference: string;
  packageVersion: number;
  designStage: ArchitecturalDesignStage;
  complete: boolean;
  hasTitleAndScope: boolean;
  drawingCount: number;
  requiredCategories: ArchitecturalDrawingCategory[];
  presentCategories: ArchitecturalDrawingCategory[];
  missingCategories: ArchitecturalDrawingCategory[];
  policyApproved: boolean;
  policyApprovalReference: string | null;
  advisoryOnly: boolean;
  warnings: string[];
}

export interface ArchitecturalDesignPackageEntity {
  id: string;
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  engagementId: string;
  engagementCode: string;
  customerUserId: string;
  customerName?: string;
  architectUserId: string;
  architectName?: string;
  packageReference: string;
  packageVersion: number;
  parentPackageId?: string;
  supersededByPackageId?: string;
  associatedRequirementsVersion: number;
  associatedScopeVersion: string;
  linkedSiteAssessmentId?: string;
  linkedSiteAssessmentReference?: string;
  title: string;
  description: string;
  designStage: ArchitecturalDesignStage;
  applicableScope: string;
  designNotes?: string;
  architectInternalNotes?: string;
  status: ArchitecturalDesignPackageStatus;
  projectSnapshot: ArchitecturalDesignPackageProjectSnapshot;
  drawings: ArchitecturalDrawingEntity[];
  completenessSnapshot?: ArchitecturalDesignCompletenessCheck;
  requirementsRevisionRequestId?: string;
  submittedAt?: Date;
  submittedByUserId?: string;
  approvedAt?: Date;
  approvedByUserId?: string;
  concurrencyVersion: number;
  activityHistory: ArchitecturalDesignPackageHistoryEntry[];
  createdByUserId: string;
  lastUpdatedByUserId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SanitizedArchitecturalDesignPackageView
  extends Omit<ArchitecturalDesignPackageEntity, 'drawings' | 'architectInternalNotes'> {
  architectInternalNotes?: string;
  drawings: SanitizedArchitecturalDrawingView[];
}

export interface DesignProgressionBlocker {
  id: string;
  category:
    | 'ownership'
    | 'co_owner'
    | 'feasibility'
    | 'scope'
    | 'site_assessment'
    | 'specialist_investigation'
    | 'other';
  message: string;
  correctiveAction: string;
}

export interface ArchitecturalDesignReadinessView {
  projectId: string;
  customerProjectId: string;
  canProceedToArchitecturalDesign: boolean;
  feasibilityStatus: string;
  feasibilityCurrentVersionReviewed: boolean;
  scopeApproved: boolean;
  hasSubmittedSiteAssessment: boolean;
  outstandingInvestigationsCount: number;
  unresolvedBlockers: DesignProgressionBlocker[];
  progressionHolds: Array<Record<string, unknown>>;
}

export interface ArchitecturalDesignStagePolicy {
  configuredStages: string[];
  stagesApproved: boolean;
  stagesApprovalReference: string | null;
  requiredDeliverablesByStage: Record<string, ArchitecturalDrawingCategory[]>;
  deliverablesApproved: boolean;
  deliverablesApprovalReference: string | null;
  allowedDrawingFormats: ArchitecturalDrawingFileFormat[];
  maxDrawingBytes: number;
}

export interface ArchitecturalDesignProjectContextView {
  project: {
    tenantId: string;
    projectId: string;
    customerProjectId: string;
    engagementId: string;
    engagementCode: string;
    engagementStatus: string;
    projectName: string;
    customerName: string;
    architectName: string;
    propertyAddress: string;
    propertyType: string;
    intendedUse: string;
    approvedRequirementsVersion: number;
    scopeVersion: string;
    scopeApproved: boolean;
    scopeApprovalStatus: string;
    customerPlot: {
      plotShape?: string;
      plotLength?: number;
      plotWidth?: number;
      dimensionUnit?: string;
      totalPlotArea?: number;
      areaUnit?: string;
      plotSizeSqFt?: number;
    };
  };
  approvedRequirements: CanonicalProjectBriefDTO;
  consultationOutcomes: Array<{
    id: string;
    title: string;
    consultationDate: string;
    meetingMode: string;
    status: string;
    discussionSummary?: string;
    capturedPreferences: string[];
    designExpectations: string[];
    functionalRequirements: string[];
    requiresBriefRevision: boolean;
    suggestedRevisionSummary?: string;
    associatedRequirementsVersion?: number;
  }>;
  siteAssessments: Array<{
    id: string;
    reportReference: string;
    revisionNumber: number;
    status: string;
    submittedAt?: Date;
    acceptedAt?: Date;
    surveyedMeasurements: SurveyedPlotMeasurements;
    identifiedConstraints: string[];
    assessmentSummary?: string;
    feasibilityRecommendation?: string;
    applicableConditions: string[];
    specialistInvestigations: Array<{
      id: string;
      discipline: string;
      title: string;
      reason: string;
      requiredBeforeProgression: boolean;
      status: string;
      findingsSummary?: string;
    }>;
  }>;
  feasibility: SiteAssessmentFeasibilityContext;
  outstandingSpecialistInvestigations: Array<{
    id: string;
    assessmentId: string;
    reportReference: string;
    discipline: string;
    title: string;
    reason: string;
    status: string;
    requiredBeforeProgression: boolean;
  }>;
  readiness: ArchitecturalDesignReadinessView;
  designPolicy: ArchitecturalDesignStagePolicy;
  revisionRequests: Array<Record<string, unknown>>;
  packages: SanitizedArchitecturalDesignPackageView[];
}

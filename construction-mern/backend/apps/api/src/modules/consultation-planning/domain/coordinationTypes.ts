import type { CanonicalProjectBriefDTO } from '../../project-requirements/domain/types.js';
import type {
  ArchitecturalDesignReadinessView,
  ArchitecturalDrawingFileFormat,
  SanitizedArchitecturalDesignPackageView,
} from './architecturalDesignTypes.js';
import type {
  SiteAssessmentFeasibilityContext,
  SurveyedPlotMeasurements,
} from './siteAssessmentTypes.js';

export type CoordinationDiscipline =
  | 'structural'
  | 'mechanical'
  | 'electrical'
  | 'plumbing';

export type SpecialistAssignmentStatus =
  | 'requested'
  | 'assigned'
  | 'in_progress'
  | 'submitted'
  | 'under_review'
  | 'signed_off'
  | 'revision_required'
  | 'revoked';

export type CoordinationDocumentCategory =
  | 'structural_drawing'
  | 'foundation_plan'
  | 'framing_plan'
  | 'structural_calculation_sheet'
  | 'hvac_layout'
  | 'mechanical_schedule'
  | 'electrical_single_line_diagram'
  | 'lighting_power_layout'
  | 'plumbing_riser_diagram'
  | 'drainage_water_supply_plan'
  | 'mep_coordination_sheet'
  | 'technical_specification';

export type CoordinationIssueDiscipline =
  | CoordinationDiscipline
  | 'architectural'
  | 'multi_discipline';

export type CoordinationIssuePriority = 'low' | 'medium' | 'high' | 'critical';

export type CoordinationIssueStatus =
  | 'open'
  | 'assigned'
  | 'in_progress'
  | 'resolution_submitted'
  | 'under_review'
  | 'resolved'
  | 'reopened'
  | 'closed';

export type CoordinationSignOffOutcome =
  | 'approved'
  | 'approved_with_conditions'
  | 'revision_required'
  | 'rejected';

export type CoordinationSignOffStatus =
  | 'active'
  | 're_review_required'
  | 'superseded';

export interface SpecialistCredentialSnapshot {
  credentialStatus: string;
  licenseNumber?: string;
  licensingAuthority?: string;
  licenseExpiryDate?: string;
  specializations: string[];
  verifiedAt?: Date;
  credentialDocumentsCount: number;
}

export interface CoordinationSpecialistAssignmentEntity {
  id: string;
  discipline: CoordinationDiscipline;
  specialistUserId?: string;
  specialistName?: string;
  specialistEmail?: string;
  specialistRole?: string;
  status: SpecialistAssignmentStatus;
  scopeSummary: string;
  dueDate?: string;
  grantedPermissions: string[];
  credentialSnapshot?: SpecialistCredentialSnapshot;
  requestedByUserId: string;
  requestedAt: Date;
  assignedByUserId?: string;
  assignedAt?: Date;
  acceptedAt?: Date;
  revokedAt?: Date;
  revokedByUserId?: string;
  revocationReason?: string;
  notes?: string;
  updatedAt: Date;
}

export interface AssociatedArchitecturalDrawingRef {
  drawingId: string;
  drawingReference: string;
  drawingTitle: string;
  revisionNumber: number;
}

export interface CoordinationTechnicalDocumentRevisionEntity {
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
  uploadedByRole: string;
  uploadedAt: Date;
  associatedDesignPackageId: string;
  associatedPackageVersion: number;
  associatedArchitecturalDrawings: AssociatedArchitecturalDrawingRef[];
  status: 'submitted' | 'superseded' | 'signed_off' | 'revision_required';
}

export type SanitizedCoordinationTechnicalDocumentRevisionView = Omit<
  CoordinationTechnicalDocumentRevisionEntity,
  'storageKey'
> & {
  downloadPath: string;
  previewPath?: string;
};

export interface CoordinationTechnicalDocumentEntity {
  id: string;
  documentReference: string;
  discipline: CoordinationDiscipline;
  category: CoordinationDocumentCategory;
  title: string;
  description: string;
  sheetNumber?: string;
  scale?: string;
  customerVisible: boolean;
  associatedDesignPackageId: string;
  associatedPackageReference: string;
  associatedPackageVersion: number;
  associatedArchitecturalDrawings: AssociatedArchitecturalDrawingRef[];
  currentRevisionNumber: number;
  revisions: CoordinationTechnicalDocumentRevisionEntity[];
  createdByUserId: string;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SanitizedCoordinationTechnicalDocumentView
  extends Omit<CoordinationTechnicalDocumentEntity, 'revisions'> {
  revisions: SanitizedCoordinationTechnicalDocumentRevisionView[];
  latestRevision?: SanitizedCoordinationTechnicalDocumentRevisionView;
  architecturalReferenceOutdated: boolean;
  outdatedArchitecturalDrawings: Array<{
    drawingId: string;
    drawingReference: string;
    referencedRevisionNumber: number;
    currentRevisionNumber: number;
  }>;
}

export interface CoordinationIssueAttachmentEntity {
  id: string;
  title: string;
  originalFileName: string;
  mimeType: string;
  fileFormat: ArchitecturalDrawingFileFormat;
  previewSupported: boolean;
  sizeBytes: number;
  sha256: string;
  storageKey: string;
  uploadedByUserId: string;
  uploadedByName: string;
  uploadedAt: Date;
  customerVisible: boolean;
}

export type SanitizedCoordinationIssueAttachmentView = Omit<
  CoordinationIssueAttachmentEntity,
  'storageKey'
> & {
  downloadPath: string;
  previewPath?: string;
};

export interface CoordinationIssueActivityEntry {
  id: string;
  action: string;
  fromStatus?: CoordinationIssueStatus;
  toStatus?: CoordinationIssueStatus;
  actorUserId: string;
  actorName: string;
  actorRole: string;
  message: string;
  linkedDocumentId?: string;
  linkedRevisionNumber?: number;
  occurredAt: Date;
}

export interface CoordinationIssueEntity {
  id: string;
  issueReference: string;
  title: string;
  description: string;
  discipline: CoordinationIssueDiscipline;
  priority: CoordinationIssuePriority;
  status: CoordinationIssueStatus;
  affectedLocation: string;
  affectedTechnicalDocuments: Array<{
    documentId: string;
    documentReference: string;
    revisionNumber: number;
  }>;
  affectedArchitecturalDrawings: AssociatedArchitecturalDrawingRef[];
  responsibleUserId?: string;
  responsibleName?: string;
  responsibleRole?: string;
  dueDate?: string;
  customerVisible: boolean;
  requiresArchitecturalRevision: boolean;
  requiresRequirementsRevision: boolean;
  routedArchitecturalPackageId?: string;
  routedToArchitecturalDesignAt?: Date;
  requirementsRevisionRequestId?: string;
  routedToRequirementsAt?: Date;
  proposedResolutionSummary?: string;
  resolutionDocumentId?: string;
  resolutionRevisionNumber?: number;
  verificationRemarks?: string;
  verifiedByUserId?: string;
  verifiedAt?: Date;
  attachments: CoordinationIssueAttachmentEntity[];
  activityHistory: CoordinationIssueActivityEntry[];
  createdByUserId: string;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SanitizedCoordinationIssueView
  extends Omit<CoordinationIssueEntity, 'attachments'> {
  attachments: SanitizedCoordinationIssueAttachmentView[];
}

export interface CoordinationProfessionalSignOffEntity {
  id: string;
  signOffReference: string;
  discipline: CoordinationDiscipline;
  documentId: string;
  documentReference: string;
  documentTitle: string;
  documentRevisionNumber: number;
  designPackageId: string;
  packageReference: string;
  packageVersion: number;
  referencedArchitecturalDrawings: AssociatedArchitecturalDrawingRef[];
  reviewerUserId: string;
  reviewerName: string;
  reviewerRole: string;
  reviewerPermissionUsed: string;
  reviewerCredentialRef?: string;
  outcome: CoordinationSignOffOutcome;
  remarks: string;
  conditions: string[];
  certificationDocument?: {
    id: string;
    title: string;
    originalFileName: string;
    mimeType: string;
    sizeBytes: number;
    sha256: string;
    storageKey: string;
  };
  status: CoordinationSignOffStatus;
  invalidationReason?: string;
  invalidatedAt?: Date;
  invalidatedByEvent?: string;
  supersededByRevisionNumber?: number;
  signedOffAt: Date;
}

export interface SanitizedCoordinationProfessionalSignOffView
  extends Omit<CoordinationProfessionalSignOffEntity, 'certificationDocument'> {
  certificationDocument?: {
    id: string;
    title: string;
    originalFileName: string;
    mimeType: string;
    sizeBytes: number;
    sha256: string;
    downloadPath: string;
  };
}

export interface CoordinationHistoryEntry {
  id: string;
  action: string;
  actorUserId: string;
  actorRole: string;
  remarks?: string;
  occurredAt: Date;
}

export interface DisciplineReadinessSummary {
  discipline: CoordinationDiscipline;
  required: boolean;
  assignmentStatus: SpecialistAssignmentStatus | 'unassigned';
  assignedSpecialistUserId?: string;
  assignedSpecialistName?: string;
  documentCount: number;
  customerVisibleDocumentCount: number;
  latestSignOffOutcome?: CoordinationSignOffOutcome;
  latestSignOffStatus?: CoordinationSignOffStatus;
  reReviewRequiredCount: number;
  outdatedArchitecturalRefCount: number;
  openIssuesCount: number;
  criticalOrBlockingIssuesCount: number;
  ready: boolean;
  blockers: string[];
  pendingActions: string[];
}

export interface CoordinationReadinessSummary {
  projectId: string;
  /** Active (current) package version that readiness is evaluated against. */
  designPackageId: string;
  packageReference: string;
  packageVersion: number;
  /** Original package version the coordination was initiated against. */
  linkedPackageVersion: number;
  activePackageStatus: string;
  requiredDisciplines: CoordinationDiscipline[];
  disciplines: DisciplineReadinessSummary[];
  openIssuesTotal: number;
  criticalIssuesOpen: number;
  reReviewRequiredTotal: number;
  outdatedArchitecturalRefTotal: number;
  readyForDesignApprovalReview: boolean;
  finalDesignApprovalGranted: false;
  blockers: Array<{
    id: string;
    discipline: CoordinationDiscipline | 'general';
    message: string;
    correctiveAction: string;
  }>;
  pendingCorrectiveActions: string[];
}

export interface CoordinationPackageVersionLink {
  designPackageId: string;
  packageVersion: number;
  packageStatus: string;
  linkedAt: Date;
  reason: string;
}

export interface StructuralMepCoordinationEntity {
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
  coordinationReference: string;
  designPackageId: string;
  packageReference: string;
  packageVersion: number;
  designStage: string;
  /**
   * The package version coordination is currently evaluated against. The fields above
   * (designPackageId / packageVersion) remain the immutable original association.
   */
  activeDesignPackageId?: string;
  activePackageVersion?: number;
  /** Append-only record of every package version this coordination has been linked to. */
  packageVersionHistory: CoordinationPackageVersionLink[];
  associatedRequirementsVersion: number;
  associatedScopeVersion: string;
  coordinationScopeSummary: string;
  internalCoordinationNotes?: string;
  specialistAssignments: CoordinationSpecialistAssignmentEntity[];
  technicalDocuments: CoordinationTechnicalDocumentEntity[];
  coordinationIssues: CoordinationIssueEntity[];
  professionalSignOffs: CoordinationProfessionalSignOffEntity[];
  concurrencyVersion: number;
  activityHistory: CoordinationHistoryEntry[];
  createdByUserId: string;
  lastUpdatedByUserId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SanitizedCoordinationRecordView
  extends Omit<
    StructuralMepCoordinationEntity,
    | 'technicalDocuments'
    | 'coordinationIssues'
    | 'professionalSignOffs'
    | 'internalCoordinationNotes'
  > {
  internalCoordinationNotes?: string;
  technicalDocuments: SanitizedCoordinationTechnicalDocumentView[];
  coordinationIssues: SanitizedCoordinationIssueView[];
  professionalSignOffs: SanitizedCoordinationProfessionalSignOffView[];
  readiness: CoordinationReadinessSummary;
}

export interface CoordinationPolicyView {
  requiredDisciplines: CoordinationDiscipline[];
  disciplinePolicyApproved: boolean;
  disciplinePolicyApprovalReference: string | null;
  specialistEligibilityApproved: boolean;
  specialistEligibilityApprovalReference: string | null;
  signOffRulesApproved: boolean;
  signOffRulesApprovalReference: string | null;
  requireVerifiedCredentials: boolean;
  enforceIndependentSignOff: boolean;
  uploadPermissionsByDiscipline: Record<CoordinationDiscipline, string>;
  signOffPermissionsByDiscipline: Record<CoordinationDiscipline, string>;
  certifyPermission: string;
  allowedFormats: ArchitecturalDrawingFileFormat[];
  maxFileBytes: number;
}

export interface CoordinationProjectContextView {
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
  };
  actorContext: {
    userId: string;
    role: string;
    isPrimaryArchitect: boolean;
    isCustomerOwner: boolean;
    assignedDisciplines: CoordinationDiscipline[];
    permissions: string[];
  };
  approvedRequirements: CanonicalProjectBriefDTO;
  feasibility: SiteAssessmentFeasibilityContext;
  siteAssessments: Array<{
    id: string;
    reportReference: string;
    revisionNumber: number;
    status: string;
    surveyedMeasurements: SurveyedPlotMeasurements;
    identifiedConstraints: string[];
    assessmentSummary?: string;
    specialistInvestigations: Array<{
      id: string;
      discipline: string;
      title: string;
      status: string;
      requiredBeforeProgression: boolean;
      findingsSummary?: string;
    }>;
  }>;
  designReadiness: ArchitecturalDesignReadinessView;
  eligibleDesignPackages: SanitizedArchitecturalDesignPackageView[];
  coordinationRecords: SanitizedCoordinationRecordView[];
  eligibleSpecialists: Array<{
    userId: string;
    name: string;
    email: string;
    role: string;
    authorizedDisciplines: CoordinationDiscipline[];
    credentialStatus: string;
    licenseNumber?: string;
    licenseExpiryDate?: string;
    specializations: string[];
    eligible: boolean;
    ineligibilityReason?: string;
  }>;
  coordinationPolicy: CoordinationPolicyView;
}

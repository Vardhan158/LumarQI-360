import type { CanonicalProjectBriefDTO } from '../../project-requirements/domain/types.js';
import type { ArchitecturalDesignPackageEntity } from './architecturalDesignTypes.js';
import type {
  CoordinationDiscipline,
  CoordinationIssueDiscipline,
  SpecialistCredentialSnapshot,
  StructuralMepCoordinationEntity,
} from './coordinationTypes.js';
import type {
  SiteAssessmentEntity,
  SiteAssessmentFeasibilityContext,
  SiteAssessmentProgressionBlocker,
} from './siteAssessmentTypes.js';
import type {
  ArchitectAuthorizedConsultationProject,
  ConsultationAppointmentEntity,
  ConsultationAuditAction,
  ConsultationAuditLogEntry,
  ConsultationMode,
  ConsultationNotificationItem,
  ConsultationNotificationType,
} from './types.js';

export interface ConsultationAppointmentRepositoryPort {
  create(
    input: Omit<ConsultationAppointmentEntity, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ConsultationAppointmentEntity>;
  findById(consultationId: string): Promise<ConsultationAppointmentEntity | null>;
  save(entity: ConsultationAppointmentEntity): Promise<ConsultationAppointmentEntity>;
  listByProject(tenantId: string, projectId: string): Promise<ConsultationAppointmentEntity[]>;
  listByCustomer(customerUserId: string): Promise<ConsultationAppointmentEntity[]>;
  listByArchitect(
    architectUserId: string,
    filters?: { projectId?: string; status?: string }
  ): Promise<ConsultationAppointmentEntity[]>;
  findActiveForArchitectOnDate(
    architectUserId: string,
    consultationDate: string,
    excludeConsultationId?: string
  ): Promise<ConsultationAppointmentEntity[]>;
  findDuplicateBooking(input: {
    tenantId: string;
    projectId: string;
    consultationDate: string;
    startTime: string;
    endTime: string;
    excludeConsultationId?: string;
  }): Promise<ConsultationAppointmentEntity | null>;
}

export interface SiteAssessmentRepositoryPort {
  create(
    input: Omit<SiteAssessmentEntity, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<SiteAssessmentEntity>;
  findById(assessmentId: string): Promise<SiteAssessmentEntity | null>;
  save(entity: SiteAssessmentEntity): Promise<SiteAssessmentEntity>;
  listByProject(tenantId: string, projectId: string): Promise<SiteAssessmentEntity[]>;
  listByArchitect(
    architectUserId: string,
    filters?: { projectId?: string; status?: string }
  ): Promise<SiteAssessmentEntity[]>;
  listByCustomer(
    customerUserId: string,
    filters?: { projectId?: string; status?: string }
  ): Promise<SiteAssessmentEntity[]>;
  listByReportReference(
    tenantId: string,
    projectId: string,
    reportReference: string
  ): Promise<SiteAssessmentEntity[]>;
  listForReviewer(filters?: { status?: string }): Promise<SiteAssessmentEntity[]>;
}

export interface CanonicalSiteAssessmentProjectContext {
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  ownerId: string;
  projectName: string;
  formattedAddress: string;
  propertyType: string;
  intendedUse: string;
  requirementsVersion: number;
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
  feasibility: SiteAssessmentFeasibilityContext;
  progressionHolds: Array<Record<string, unknown>>;
  unresolvedBlockers: SiteAssessmentProgressionBlocker[];
  revisionRequests: Array<Record<string, unknown>>;
}

export interface SiteAssessmentCanonicalAdapterPort {
  getCanonicalSiteAssessmentContext(input: {
    tenantId: string;
    projectId: string;
    architectPermissions: readonly string[];
  }): Promise<CanonicalSiteAssessmentProjectContext | null>;
  validatePlotMeasurements(
    input: Record<string, unknown>,
    allowIncomplete?: boolean
  ): { value?: Record<string, unknown>; fields: Record<string, string> };
  syncProgressionBlockers(input: {
    tenantId: string;
    projectId: string;
    actorUserId: string;
    investigations: Array<{
      id: string;
      assessmentId: string;
      reportReference: string;
      discipline: string;
      title: string;
      status: 'open' | 'in_progress' | 'completed' | 'waived';
      requiredBeforeProgression: boolean;
    }>;
  }): Promise<{
    unresolvedBlockers: SiteAssessmentProgressionBlocker[];
    progressionHolds: Array<Record<string, unknown>>;
  } | null>;
  routeRequirementsRevision(input: {
    tenantId: string;
    projectId: string;
    architectUserId: string;
    assessmentId: string;
    reportReference: string;
    summary: string;
    reason: string;
    impact: string;
    proposedChanges?: Record<string, unknown>;
  }): Promise<{
    requestId: string;
    customerProjectId: string;
    status: string;
    currentRequirementsVersion: number;
    scopeVersion: string;
    scopeApproved: boolean;
  }>;
}

export interface ResolvedConsultationProjectContext {
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  engagementId: string;
  engagementCode: string;
  engagementStatus: 'active' | 'replacement_pending' | 'replaced' | 'terminated' | 'completed';
  customerUserId: string;
  customerName: string;
  architectUserId: string;
  architectName: string;
  projectName: string;
  location: string;
  propertyType: string;
  currentRequirementsVersion: number;
  actorHasActiveMembership: boolean;
  actorPermissions: string[];
  actorRole: 'client' | 'architect' | 'admin';
}

export interface ConsultationProjectContextPort {
  resolveUserAccount(
    userId: string
  ): Promise<{ id: string; name: string; email: string; role: string; status: string } | null>;
  listAuthorizedArchitectProjects(
    architectUserId: string
  ): Promise<ArchitectAuthorizedConsultationProject[]>;
  listAuthorizedCoordinationProjects(
    userId: string
  ): Promise<ArchitectAuthorizedConsultationProject[]>;
  listAuthorizedCustomerProjects(customerUserId: string): Promise<
    Array<{
      tenantId: string;
      projectId: string;
      customerProjectId: string;
      engagementId: string;
      engagementCode: string;
      architectUserId: string;
      architectName: string;
      projectName: string;
      location: string;
      currentRequirementsVersion: number;
    }>
  >;
  resolveProjectContext(input: {
    actorUserId: string;
    projectIdOrCanonicalId: string;
    tenantIdHint?: string;
    engagementIdHint?: string;
    requireActiveForMutation: boolean;
    allowFeasibilityReviewer?: boolean;
    allowAssignedSpecialist?: boolean;
  }): Promise<ResolvedConsultationProjectContext>;
}

export interface ArchitectAvailabilityPort {
  assertArchitectAvailable(input: {
    architectUserId: string;
    consultationDate: string;
    meetingMode: ConsultationMode;
  }): Promise<void>;
}

export interface ConsultationAuditPort {
  record(input: {
    tenantId: string;
    projectId: string;
    engagementId?: string;
    action: ConsultationAuditAction;
    actorUserId: string;
    actorRole: string;
    reason?: string;
    notes?: string;
    metadata?: Record<string, unknown>;
    occurredAt: Date;
  }): Promise<ConsultationAuditLogEntry>;
  listByConsultation(
    tenantId: string,
    projectId: string,
    consultationId: string
  ): Promise<ConsultationAuditLogEntry[]>;
  listBySiteAssessment?(
    tenantId: string,
    projectId: string,
    assessmentId: string
  ): Promise<ConsultationAuditLogEntry[]>;
  listByDesignPackage?(
    tenantId: string,
    projectId: string,
    designPackageId: string
  ): Promise<ConsultationAuditLogEntry[]>;
  listByCoordination?(
    tenantId: string,
    projectId: string,
    coordinationId: string
  ): Promise<ConsultationAuditLogEntry[]>;
}

export interface ConsultationNotificationPort {
  notify(input: {
    recipientUserId: string;
    recipientRole: string;
    type: ConsultationNotificationType;
    title: string;
    message: string;
    metadata?: Record<string, unknown>;
  }): Promise<void>;
  listConsultationNotifications(recipientUserId: string): Promise<ConsultationNotificationItem[]>;
}

export interface StoredConsultationFileMetadata {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}

export interface ConsultationDocumentStoragePort {
  saveFile(input: {
    projectId: string;
    originalFileName: string;
    declaredMimeType: string;
    buffer: Buffer;
    allowedFormats?: readonly string[];
    maxBytesOverride?: number;
    subFolder?: string;
  }): Promise<StoredConsultationFileMetadata>;
  readFile(storageKey: string): Promise<Buffer>;
}

export interface CanonicalArchitecturalDesignProjectContext
  extends CanonicalSiteAssessmentProjectContext {
  brief: CanonicalProjectBriefDTO;
}

export interface ArchitecturalDesignCanonicalAdapterPort {
  getCanonicalDesignContext(input: {
    tenantId: string;
    projectId: string;
    architectPermissions: readonly string[];
  }): Promise<CanonicalArchitecturalDesignProjectContext | null>;
  routeRequirementsRevision(input: {
    tenantId: string;
    projectId: string;
    architectUserId: string;
    designPackageId: string;
    packageReference: string;
    summary: string;
    reason: string;
    impact: string;
    proposedChanges?: Record<string, unknown>;
  }): Promise<{
    requestId: string;
    customerProjectId: string;
    status: string;
    currentRequirementsVersion: number;
    scopeVersion: string;
    scopeApproved: boolean;
  }>;
}

export interface ArchitecturalDesignRepositoryPort {
  create(
    input: Omit<
      ArchitecturalDesignPackageEntity,
      'id' | 'concurrencyVersion' | 'createdAt' | 'updatedAt'
    >
  ): Promise<ArchitecturalDesignPackageEntity>;
  findById(packageId: string): Promise<ArchitecturalDesignPackageEntity | null>;
  save(entity: ArchitecturalDesignPackageEntity): Promise<ArchitecturalDesignPackageEntity>;
  listByProject(
    tenantId: string,
    projectId: string
  ): Promise<ArchitecturalDesignPackageEntity[]>;
  listByArchitect(
    architectUserId: string,
    filters?: { projectId?: string; status?: string; designStage?: string }
  ): Promise<ArchitecturalDesignPackageEntity[]>;
  listByCustomer(
    customerUserId: string,
    filters?: { projectId?: string; status?: string; designStage?: string }
  ): Promise<ArchitecturalDesignPackageEntity[]>;
  listByPackageReference(
    tenantId: string,
    projectId: string,
    packageReference: string
  ): Promise<ArchitecturalDesignPackageEntity[]>;
  listForReviewer(filters?: {
    projectId?: string;
    status?: string;
  }): Promise<ArchitecturalDesignPackageEntity[]>;
}

export interface EligibleSpecialistCandidate {
  userId: string;
  name: string;
  email: string;
  role: string;
  authorizedDisciplines: CoordinationDiscipline[];
  credentialStatus: string;
  licenseNumber?: string;
  licensingAuthority?: string;
  licenseExpiryDate?: string;
  specializations: string[];
  verifiedAt?: Date;
  credentialDocumentsCount: number;
  eligible: boolean;
  ineligibilityReason?: string;
}

export interface CoordinationCanonicalAdapterPort {
  listEligibleSpecialists(input: {
    discipline?: CoordinationDiscipline;
    requireVerifiedCredentials: boolean;
    /** When given, discipline eligibility requires an explicit project-level grant. */
    projectScope?: { tenantId: string; projectId: string };
    uploadPermissions: Record<CoordinationDiscipline, string>;
    excludeUserIds?: string[];
  }): Promise<EligibleSpecialistCandidate[]>;
  getProjectPermissions(input: {
    tenantId: string;
    projectId: string;
    userId: string;
  }): Promise<string[]>;
  verifySpecialistCandidate(input: {
    userId: string;
    discipline: CoordinationDiscipline;
    requireVerifiedCredentials: boolean;
  }): Promise<{
    userId: string;
    name: string;
    email: string;
    role: string;
    credentialSnapshot: SpecialistCredentialSnapshot;
  }>;
  grantProjectSpecialistPermissions(input: {
    tenantId: string;
    projectId: string;
    userId: string;
    grantPermissions: string[];
  }): Promise<string[]>;
  revokeProjectSpecialistPermissions(input: {
    tenantId: string;
    projectId: string;
    userId: string;
    revokePermissions: string[];
    isPrimaryArchitect: boolean;
    remainingActiveAssignmentsCount: number;
  }): Promise<string[]>;
  setProjectCoordinationPermissions(input: {
    tenantId: string;
    projectId: string;
    userId: string;
    grantPermissions?: string[];
    revokePermissions?: string[];
  }): Promise<string[]>;
  routeIssueToArchitecturalDesign(input: {
    tenantId: string;
    projectId: string;
    designPackageId: string;
    issueId: string;
    issueReference: string;
    issueTitle: string;
    discipline: CoordinationIssueDiscipline;
    actorUserId: string;
    actorName: string;
    actorRole: string;
    remarks: string;
  }): Promise<{
    designPackageId: string;
    packageReference: string;
    packageVersion: number;
    status: string;
  }>;
  routeIssueToRequirements(input: {
    tenantId: string;
    projectId: string;
    actorUserId: string;
    actorRole: string;
    coordinationId: string;
    coordinationReference: string;
    issueId: string;
    issueReference: string;
    summary: string;
    reason: string;
    impact: string;
    proposedChanges?: Record<string, unknown>;
  }): Promise<{
    requestId: string;
    customerProjectId: string;
    status: string;
    currentRequirementsVersion: number;
    scopeVersion: string;
    scopeApproved: boolean;
  }>;
}

export interface CoordinationRepositoryPort {
  create(
    input: Omit<
      StructuralMepCoordinationEntity,
      'id' | 'concurrencyVersion' | 'createdAt' | 'updatedAt'
    >
  ): Promise<StructuralMepCoordinationEntity>;
  findById(coordinationId: string): Promise<StructuralMepCoordinationEntity | null>;
  findByDesignPackage(
    tenantId: string,
    projectId: string,
    designPackageId: string
  ): Promise<StructuralMepCoordinationEntity | null>;
  save(
    entity: StructuralMepCoordinationEntity
  ): Promise<StructuralMepCoordinationEntity>;
  listByProject(
    tenantId: string,
    projectId: string
  ): Promise<StructuralMepCoordinationEntity[]>;
  listByArchitectOrSpecialist(
    userId: string,
    filters?: { projectId?: string; discipline?: string }
  ): Promise<StructuralMepCoordinationEntity[]>;
  listByCustomer(
    customerUserId: string,
    filters?: { projectId?: string }
  ): Promise<StructuralMepCoordinationEntity[]>;
  listAll(filters?: { projectId?: string }): Promise<StructuralMepCoordinationEntity[]>;
}


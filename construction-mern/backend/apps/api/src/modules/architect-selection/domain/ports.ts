import type {
  ArchitectEligibilityCheckSnapshot,
  EligibleArchitectCandidate,
  EngagementOfferEntity,
  EngagementOfferStatus,
  ProjectBriefReadResult,
  ProjectBudgetInfo,
  ProjectEngagementEntity,
  ProjectEngagementStatus,
  ProjectRequestAttachment,
  ProjectRequestEntity,
  ProjectRequestStatus,
  ReplacementRequestEntity,
  ReplacementRequestStatus,
  RequirementsReviewObservationEntity,
  SelectionAccountSummary,
  SelectionAuditEntity,
  SelectionNotificationEntity,
} from './types.js';

export interface SelectionAccountPort {
  getAccountById(userId: string): Promise<SelectionAccountSummary | null>;
}

export interface ArchitectEligibilityPort {
  checkArchitectEligibility(
    architectUserId: string,
    now?: Date
  ): Promise<ArchitectEligibilityCheckSnapshot>;
  listEligibleArchitects(now?: Date): Promise<EligibleArchitectCandidate[]>;
}

export interface ProjectMembershipControlPort {
  grantMembership(input: {
    tenantId: string;
    projectId: string;
    subject: string;
    permissions: string[];
  }): Promise<void>;
  revokeMembership(input: {
    tenantId: string;
    projectId: string;
    subject: string;
  }): Promise<boolean>;
  removeMembership(input: {
    tenantId: string;
    projectId: string;
    subject: string;
  }): Promise<boolean>;
  hasActivePermission(input: {
    tenantId: string;
    projectId: string;
    subject: string;
    permission: string;
  }): Promise<boolean>;
  getActivePermissions(input: {
    tenantId: string;
    projectId: string;
    subject: string;
  }): Promise<string[]>;
  listProjectMembers(scope: {
    tenantId: string;
    projectId: string;
  }): Promise<Array<{ subject: string; permissions: string[]; active: boolean }>>;
}

export interface ProjectRequestRepository {
  create(
    data: Omit<ProjectRequestEntity, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ProjectRequestEntity>;
  findById(requestId: string): Promise<ProjectRequestEntity | null>;
  findOpenRequestForProjectAndArchitect(
    tenantId: string,
    projectId: string,
    architectUserId: string
  ): Promise<ProjectRequestEntity | null>;
  listByArchitect(
    architectUserId: string,
    filter?: { status?: ProjectRequestStatus; search?: string }
  ): Promise<ProjectRequestEntity[]>;
  listByCustomer(
    customerUserId: string,
    filter?: { status?: ProjectRequestStatus; search?: string }
  ): Promise<ProjectRequestEntity[]>;
  countByArchitectAndStatus(
    architectUserId: string,
    status: ProjectRequestStatus
  ): Promise<number>;
  updateById(
    requestId: string,
    patch: Partial<Omit<ProjectRequestEntity, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<ProjectRequestEntity | null>;
  appendAttachment(
    requestId: string,
    attachment: ProjectRequestAttachment
  ): Promise<ProjectRequestEntity | null>;
  atomicTransitionStatus(
    requestId: string,
    expectedStatuses: ProjectRequestStatus[],
    patch: Partial<Omit<ProjectRequestEntity, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<ProjectRequestEntity | null>;
}

export interface EngagementOfferRepository {
  create(
    data: Omit<EngagementOfferEntity, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<EngagementOfferEntity>;
  findById(offerId: string): Promise<EngagementOfferEntity | null>;
  listByRequestId(requestId: string): Promise<EngagementOfferEntity[]>;
  supersedeOpenOffersForRequest(requestId: string, now: Date): Promise<void>;
  atomicTransitionStatus(
    offerId: string,
    expectedStatuses: EngagementOfferStatus[],
    patch: Partial<Omit<EngagementOfferEntity, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<EngagementOfferEntity | null>;
  updateById(
    offerId: string,
    patch: Partial<Omit<EngagementOfferEntity, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<EngagementOfferEntity | null>;
}

export interface ProjectEngagementRepository {
  create(
    data: Omit<ProjectEngagementEntity, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ProjectEngagementEntity>;
  findById(engagementId: string): Promise<ProjectEngagementEntity | null>;
  findActiveByProject(
    tenantId: string,
    projectId: string
  ): Promise<ProjectEngagementEntity | null>;
  listByArchitect(
    architectUserId: string,
    filter?: { status?: ProjectEngagementStatus }
  ): Promise<ProjectEngagementEntity[]>;
  listActiveByArchitectOrdered(architectUserId: string): Promise<ProjectEngagementEntity[]>;
  listByCustomer(
    customerUserId: string,
    filter?: { status?: ProjectEngagementStatus }
  ): Promise<ProjectEngagementEntity[]>;
  listAll(filter?: { status?: ProjectEngagementStatus }): Promise<ProjectEngagementEntity[]>;
  countActiveByArchitect(architectUserId: string): Promise<number>;
  atomicTransitionStatus(
    engagementId: string,
    expectedStatuses: ProjectEngagementStatus[],
    patch: Partial<Omit<ProjectEngagementEntity, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<ProjectEngagementEntity | null>;
  deleteById(engagementId: string): Promise<boolean>;
}

export interface ReplacementRequestRepository {
  create(
    data: Omit<ReplacementRequestEntity, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ReplacementRequestEntity>;
  findById(replacementRequestId: string): Promise<ReplacementRequestEntity | null>;
  findPendingByEngagementId(engagementId: string): Promise<ReplacementRequestEntity | null>;
  listByEngagementId(engagementId: string): Promise<ReplacementRequestEntity[]>;
  listByProposedReplacementArchitect(
    architectUserId: string,
    status?: ReplacementRequestStatus
  ): Promise<ReplacementRequestEntity[]>;
  list(filter?: { status?: ReplacementRequestStatus }): Promise<ReplacementRequestEntity[]>;
  atomicTransitionDecision(
    replacementRequestId: string,
    expectedStatus: ReplacementRequestStatus,
    patch: Partial<Omit<ReplacementRequestEntity, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<ReplacementRequestEntity | null>;
  updateById(
    replacementRequestId: string,
    patch: Partial<Omit<ReplacementRequestEntity, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<ReplacementRequestEntity | null>;
}

export interface SelectionAuditRepository {
  record(entry: Omit<SelectionAuditEntity, 'id'>): Promise<SelectionAuditEntity>;
  listByRequestId(requestId: string): Promise<SelectionAuditEntity[]>;
  listByEngagementId(engagementId: string): Promise<SelectionAuditEntity[]>;
  listByProject(tenantId: string, projectId: string): Promise<SelectionAuditEntity[]>;
}

export interface SelectionNotificationRepository {
  create(
    notification: Omit<SelectionNotificationEntity, 'id' | 'isRead' | 'createdAt'>
  ): Promise<SelectionNotificationEntity>;
  listByRecipient(recipientUserId: string): Promise<SelectionNotificationEntity[]>;
  markAsRead(
    notificationId: string,
    recipientUserId: string
  ): Promise<SelectionNotificationEntity | null>;
}

export interface StoredRequestFileMetadata {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}

export interface RequestDocumentStorage {
  saveFile(input: {
    ownerUserId: string;
    originalFileName: string;
    declaredMimeType: string;
    buffer: Buffer;
  }): Promise<StoredRequestFileMetadata>;
  readFile(storageKey: string): Promise<Buffer>;
  deleteFile(storageKey: string): Promise<void>;
}

// =========================================================================
// Checkpoint 5: Anti-Corruption Read Port & Review Observation Repository
// =========================================================================

export interface ProjectBriefReadPort {
  getProjectBriefByScope(input: {
    tenantId: string;
    projectId: string;
    architectPermissions: readonly string[];
  }): Promise<ProjectBriefReadResult>;
  getSupportingDocumentContent?(input: {
    tenantId: string;
    projectId: string;
    documentId: string;
    architectPermissions: readonly string[];
  }): Promise<{
    fileName: string;
    mimeType: string;
    buffer: Buffer;
  } | null>;
}

export interface CanonicalProjectIntegrationPort {
  bindOrResolveProjectScope(input: {
    customerUserId: string;
    customerProjectId: string;
    preferredTenantId?: string;
    preferredProjectId?: string;
  }): Promise<{
    tenantId: string;
    projectId: string;
    customerProjectId: string;
    projectName: string;
    location: string;
    propertyType: string;
    requirementsSummary: string;
    scopeSummary: string;
    budget: ProjectBudgetInfo;
    expectedTimeline: string;
  }>;
  recordCustomerClarificationAndRevision(input: {
    tenantId: string;
    projectId: string;
    customerUserId: string;
    observationId?: string;
    message: string;
    revisions?: Record<string, unknown>;
  }): Promise<{
    briefId: string;
    responseId: string;
    briefVersionAtResponse: number;
    resultingBriefVersion: number;
    revisedFields: string[];
    projectName: string;
  }>;
  syncSelectedArchitect(input: {
    tenantId: string;
    projectId: string;
    architectUserId: string;
  }): Promise<boolean>;
}

export interface RequirementsReviewObservationRepository {
  create(
    data: Omit<RequirementsReviewObservationEntity, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<RequirementsReviewObservationEntity>;
  findById(observationId: string): Promise<RequirementsReviewObservationEntity | null>;
  listByProject(
    tenantId: string,
    projectId: string
  ): Promise<RequirementsReviewObservationEntity[]>;
  listByProjectAndVersion(
    tenantId: string,
    projectId: string,
    reviewedBriefVersion: number
  ): Promise<RequirementsReviewObservationEntity[]>;
  markCustomerResponded(
    observationId: string,
    now?: Date
  ): Promise<RequirementsReviewObservationEntity | null>;
}


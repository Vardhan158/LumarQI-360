import type {
  ContractorAccountSummary,
  ContractorEngagementOfferEntity,
  ContractorEngagementOfferStatus,
  ContractorProjectEngagementEntity,
  ContractorProjectEngagementStatus,
  ContractorProjectRequestEntity,
  ContractorProjectRequestStatus,
  ContractorReplacementRequestEntity,
  ContractorReplacementRequestStatus,
  ContractorSelectionAuditEntity,
  ContractorSelectionNotificationEntity,
  EligibleContractorCandidate,
} from './types.js';

export interface ContractorProjectRequestRepositoryPort {
  create(entity: Omit<ContractorProjectRequestEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ContractorProjectRequestEntity>;
  findById(id: string): Promise<ContractorProjectRequestEntity | null>;
  findByReference(referenceCode: string): Promise<ContractorProjectRequestEntity | null>;
  findActiveByProjectAndContractor(tenantId: string, projectId: string, contractorUserId: string): Promise<ContractorProjectRequestEntity | null>;
  listByCustomer(customerUserId: string, filter?: { status?: string; search?: string }): Promise<ContractorProjectRequestEntity[]>;
  listByContractor(contractorUserId: string, filter?: { status?: string; search?: string }): Promise<ContractorProjectRequestEntity[]>;
  updateById(id: string, updates: Partial<ContractorProjectRequestEntity>): Promise<ContractorProjectRequestEntity | null>;
  atomicTransitionStatus(
    requestId: string,
    expectedStatuses: ContractorProjectRequestStatus[],
    updates: Partial<ContractorProjectRequestEntity>
  ): Promise<ContractorProjectRequestEntity | null>;
}

export interface ContractorEngagementOfferRepositoryPort {
  create(entity: Omit<ContractorEngagementOfferEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ContractorEngagementOfferEntity>;
  findById(id: string): Promise<ContractorEngagementOfferEntity | null>;
  listByRequest(requestId: string): Promise<ContractorEngagementOfferEntity[]>;
  findLatestForRequest(requestId: string): Promise<ContractorEngagementOfferEntity | null>;
  updateById(id: string, updates: Partial<ContractorEngagementOfferEntity>): Promise<ContractorEngagementOfferEntity | null>;
  atomicTransitionStatus(
    offerId: string,
    expectedStatuses: ContractorEngagementOfferStatus[],
    updates: Partial<ContractorEngagementOfferEntity>
  ): Promise<ContractorEngagementOfferEntity | null>;
}

export interface ContractorProjectEngagementRepositoryPort {
  create(entity: Omit<ContractorProjectEngagementEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ContractorProjectEngagementEntity>;
  findById(id: string): Promise<ContractorProjectEngagementEntity | null>;
  findByEngagementCode(code: string): Promise<ContractorProjectEngagementEntity | null>;
  findActiveByProject(tenantId: string, projectId: string): Promise<ContractorProjectEngagementEntity | null>;
  listByCustomer(customerUserId: string, status?: string): Promise<ContractorProjectEngagementEntity[]>;
  listByContractor(contractorUserId: string, status?: string): Promise<ContractorProjectEngagementEntity[]>;
  listAll(status?: string): Promise<ContractorProjectEngagementEntity[]>;
  updateById(id: string, updates: Partial<ContractorProjectEngagementEntity>): Promise<ContractorProjectEngagementEntity | null>;
  atomicTransitionStatus(
    engagementId: string,
    expectedStatuses: ContractorProjectEngagementStatus[],
    updates: Partial<ContractorProjectEngagementEntity>
  ): Promise<ContractorProjectEngagementEntity | null>;
}

export interface ContractorReplacementRequestRepositoryPort {
  create(entity: Omit<ContractorReplacementRequestEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ContractorReplacementRequestEntity>;
  findById(id: string): Promise<ContractorReplacementRequestEntity | null>;
  listByEngagement(engagementId: string): Promise<ContractorReplacementRequestEntity[]>;
  listAll(status?: ContractorReplacementRequestStatus): Promise<ContractorReplacementRequestEntity[]>;
  updateById(id: string, updates: Partial<ContractorReplacementRequestEntity>): Promise<ContractorReplacementRequestEntity | null>;
}

export interface ContractorSelectionAuditRepositoryPort {
  record(audit: Omit<ContractorSelectionAuditEntity, 'id'>): Promise<ContractorSelectionAuditEntity>;
  listByProject(tenantId: string, projectId: string): Promise<ContractorSelectionAuditEntity[]>;
  listByRequest(requestId: string): Promise<ContractorSelectionAuditEntity[]>;
}

export interface ContractorSelectionNotificationRepositoryPort {
  notify(notification: Omit<ContractorSelectionNotificationEntity, 'id' | 'isRead' | 'createdAt'>): Promise<ContractorSelectionNotificationEntity>;
  listForUser(userId: string, unreadOnly?: boolean): Promise<ContractorSelectionNotificationEntity[]>;
  markAsRead(notificationId: string, userId: string): Promise<boolean>;
}

export interface ContractorAccountLookupPort {
  findAccountById(userId: string): Promise<ContractorAccountSummary | null>;
  findContractorCandidates(filter?: { search?: string; specialization?: string }): Promise<EligibleContractorCandidate[]>;
}

export interface ContractorMembershipControlPort {
  grantMembership(input: { tenantId: string; projectId: string; subject: string; permissions: string[] }): Promise<void>;
  revokeMembership(input: { tenantId: string; projectId: string; subject: string }): Promise<boolean>;
  listProjectMembers(scope: { tenantId: string; projectId: string }): Promise<Array<{ subject: string; permissions: string[]; active: boolean }>>;
}

export interface ContractorEligibilityAdapterPort {
  checkContractorEligibility(contractorUserId: string, now?: Date): Promise<{
    eligible: boolean;
    reasons: string[];
    maxProjectCapacity: number;
    currentProjectCount: number;
  }>;
}

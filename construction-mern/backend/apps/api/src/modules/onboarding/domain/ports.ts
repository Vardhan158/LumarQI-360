import type {
  AccountSummary,
  ArchitectEngagementSummary,
  ArchitectNotificationEntity,
  ArchitectProfileEntity,
  AuthorizedProjectScope,
  CredentialDocumentEntity,
  CredentialRevisionEntity,
  CredentialStatus,
  EligibilityPolicyEntity,
  VerificationHistoryEntity,
} from './types.js';

export interface AccountLookupPort {
  getAccountById(userId: string): Promise<AccountSummary | null>;
}

export interface ProjectMembershipPort {
  listAuthorizedProjects(subject: string): Promise<AuthorizedProjectScope[]>;
}

export interface ArchitectEngagementSummaryPort {
  getSummaryForArchitect(
    architectUserId: string,
    now?: Date
  ): Promise<ArchitectEngagementSummary>;
}

export interface OnboardingProfileRepository {
  findByUserId(userId: string): Promise<ArchitectProfileEntity | null>;
  findById(profileId: string): Promise<ArchitectProfileEntity | null>;
  create(
    data: Omit<ArchitectProfileEntity, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ArchitectProfileEntity>;
  updateByUserId(
    userId: string,
    patch: Partial<Omit<ArchitectProfileEntity, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<ArchitectProfileEntity | null>;
  list(filter?: {
    credentialStatus?: CredentialStatus;
    search?: string;
  }): Promise<ArchitectProfileEntity[]>;
}

export interface CredentialDocumentRepository {
  create(
    data: Omit<CredentialDocumentEntity, 'id' | 'uploadedAt'> & { uploadedAt?: Date }
  ): Promise<CredentialDocumentEntity>;
  findById(documentId: string): Promise<CredentialDocumentEntity | null>;
  listByArchitectUserId(architectUserId: string): Promise<CredentialDocumentEntity[]>;
  deleteById(documentId: string): Promise<boolean>;
}

export interface CredentialRevisionRepository {
  create(
    data: Omit<CredentialRevisionEntity, 'id'>
  ): Promise<CredentialRevisionEntity>;
  findById(revisionId: string): Promise<CredentialRevisionEntity | null>;
  listByArchitectUserId(architectUserId: string): Promise<CredentialRevisionEntity[]>;
  updateDecision(
    revisionId: string,
    patch: {
      decision: 'approved' | 'rejected' | 'under_review';
      decisionReason?: string;
      decisionNotes?: string;
      reviewedBy: string;
      reviewedAt: Date;
    }
  ): Promise<CredentialRevisionEntity | null>;
}

export interface VerificationHistoryRepository {
  record(entry: Omit<VerificationHistoryEntity, 'id'>): Promise<VerificationHistoryEntity>;
  listByArchitectUserId(architectUserId: string): Promise<VerificationHistoryEntity[]>;
}

export interface ArchitectNotificationRepository {
  create(
    notification: Omit<ArchitectNotificationEntity, 'id' | 'isRead' | 'createdAt'>
  ): Promise<ArchitectNotificationEntity>;
  listByArchitectUserId(architectUserId: string): Promise<ArchitectNotificationEntity[]>;
  markAsRead(
    notificationId: string,
    architectUserId: string
  ): Promise<ArchitectNotificationEntity | null>;
}

export interface EligibilityPolicyRepository {
  getDefaultPolicy(): Promise<EligibilityPolicyEntity>;
  upsertDefaultPolicy(
    patch: Partial<
      Omit<EligibilityPolicyEntity, 'id' | 'policyKey' | 'version' | 'updatedAt'>
    >,
    updatedBy: string
  ): Promise<EligibilityPolicyEntity>;
}

export interface StoredFileMetadata {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}

export interface DocumentStorage {
  saveFile(input: {
    architectUserId: string;
    originalFileName: string;
    declaredMimeType: string;
    buffer: Buffer;
  }): Promise<StoredFileMetadata>;
  readFile(storageKey: string): Promise<Buffer>;
  deleteFile(storageKey: string): Promise<void>;
}

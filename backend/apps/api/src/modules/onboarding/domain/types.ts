export type CredentialStatus =
  | 'draft'
  | 'pending_verification'
  | 'under_review'
  | 'verified'
  | 'rejected'
  | 'expired';

export type AccountStatusSnapshot =
  | 'pending_verification'
  | 'active'
  | 'suspended'
  | 'deactivated';

export type AvailabilityStatus = 'available' | 'limited' | 'unavailable';

export type DocumentCategory =
  | 'license_certificate'
  | 'degree_certificate'
  | 'identity_proof'
  | 'portfolio_pdf'
  | 'insurance_certificate'
  | 'firm_registration'
  | 'other';

export interface EducationalQualification {
  id: string;
  degree: string;
  institution: string;
  fieldOfStudy?: string;
  graduationYear: number;
  honors?: string;
}

export interface FirmDetails {
  firmName?: string;
  registrationNumber?: string;
  website?: string;
  teamSize?: number;
  address?: string;
  roleInFirm?: string;
}

export interface ServiceLocation {
  city: string;
  state?: string;
  country: string;
  serviceRadiusKm?: number;
  remoteAvailable?: boolean;
}

export interface PortfolioProject {
  id: string;
  title: string;
  category: string;
  location?: string;
  completionYear?: number;
  areaSqFt?: number;
  budgetRange?: string;
  summary: string;
  roleDescription?: string;
  referenceUrl?: string;
}

export interface AvailabilitySchedule {
  status: AvailabilityStatus;
  availableFrom?: string;
  maxConcurrentProjects?: number;
  consultationModes: string[];
  preferredProjectTypes: string[];
  notes?: string;
}

export interface CredentialExpiryMeta {
  hasExpiry: boolean;
  licenseExpiryDate?: string;
  daysUntilExpiry: number | null;
  isExpired: boolean;
  renewalReminderActive: boolean;
  reminderMessage?: string;
}

export interface ProfileCompletionSectionMissing {
  key: string;
  label: string;
  weight: number;
}

export interface ProfileCompletionBreakdown {
  percentage: number;
  isReadyForSubmission: boolean;
  completedSections: string[];
  missingSections: ProfileCompletionSectionMissing[];
}

export interface EligibilityPolicyEntity {
  id: string;
  policyKey: string;
  version: number;
  requireVerifiedCredentials: boolean;
  requireActiveAccount: boolean;
  requireValidLicenseWhenApplicable: boolean;
  allowEngagementWithExpiredCredentials: boolean;
  minimumCompletionPercentage: number;
  requiredDocumentCategories: DocumentCategory[];
  renewalReminderDaysBeforeExpiry: number;
  statutoryDisclaimer: string;
  updatedBy?: string;
  updatedAt: Date;
}

export interface ArchitectProfileEntity {
  id: string;
  userId: string;
  credentialStatus: CredentialStatus;
  licenseApplicable: boolean;
  licenseNumber?: string;
  licensingAuthority?: string;
  licenseIssueDate?: string;
  licenseExpiryDate?: string;
  headline?: string;
  bio?: string;
  yearsOfExperience?: number;
  specializations: string[];
  education: EducationalQualification[];
  firmDetails: FirmDetails;
  serviceLocations: ServiceLocation[];
  portfolioProjects: PortfolioProject[];
  availability: AvailabilitySchedule;
  completionPercentage: number;
  submittedRevisionNumber: number;
  currentRevisionId?: string;
  submittedAt?: Date;
  reviewedAt?: Date;
  reviewedBy?: string;
  reviewerName?: string;
  verifiedAt?: Date;
  rejectionReason?: string;
  reviewNotes?: string;
  lastReminderSentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface CredentialDocumentEntity {
  id: string;
  architectUserId: string;
  profileId: string;
  category: DocumentCategory;
  title: string;
  originalFileName: string;
  storageKey: string;
  externalUrl?: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  issueDate?: string;
  expiryDate?: string;
  uploadedBy: string;
  uploadedAt: Date;
}

export interface CredentialRevisionDocumentSnapshot {
  documentId: string;
  category: DocumentCategory;
  title: string;
  originalFileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  expiryDate?: string;
}

export interface CredentialRevisionEntity {
  id: string;
  architectUserId: string;
  profileId: string;
  revisionNumber: number;
  statusAtSubmission: CredentialStatus;
  profileSnapshot: Record<string, unknown>;
  documentSnapshots: CredentialRevisionDocumentSnapshot[];
  submittedBy: string;
  submittedAt: Date;
  decision?: 'approved' | 'rejected' | 'under_review';
  decisionReason?: string;
  decisionNotes?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
}

export type VerificationHistoryAction =
  | 'profile_saved'
  | 'document_uploaded'
  | 'document_deleted'
  | 'submitted_for_verification'
  | 'resubmitted_for_verification'
  | 'review_started'
  | 'approved'
  | 'rejected'
  | 'expired'
  | 'expiry_reminder_issued'
  | 'tamper_attempt_blocked'
  | 'engagement_blocked'
  | 'engagement_accepted'
  | 'policy_updated';

export interface VerificationHistoryEntity {
  id: string;
  architectUserId: string;
  profileId: string;
  revisionId?: string;
  revisionNumber?: number;
  action: VerificationHistoryAction;
  fromStatus?: CredentialStatus;
  toStatus?: CredentialStatus;
  actorUserId: string;
  actorRole: string;
  reason?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
  occurredAt: Date;
}

export type NotificationType =
  | 'VERIFICATION_SUBMITTED'
  | 'REVIEW_STARTED'
  | 'VERIFICATION_APPROVED'
  | 'VERIFICATION_REJECTED'
  | 'EXPIRY_REMINDER'
  | 'CREDENTIAL_EXPIRED';

export interface ArchitectNotificationEntity {
  id: string;
  architectUserId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface AccountSummary {
  id: string;
  name: string;
  email: string;
  mobileNumber?: string;
  role: string;
  status: AccountStatusSnapshot;
  emailVerified: boolean;
  mobileVerified: boolean;
  architectProfileSeed?: {
    licenseNumber?: string;
    firmName?: string;
    specialization?: string;
    yearsOfExperience?: number;
  };
}

export interface EligibilityEvaluationResult {
  eligible: boolean;
  reasons: string[];
  credentialStatus: CredentialStatus;
  accountStatus: AccountStatusSnapshot;
  policyVersion: number;
  statutoryDisclaimer: string;
  expiry: CredentialExpiryMeta;
}

export interface ArchitectProfileView {
  profile: ArchitectProfileEntity;
  account: AccountSummary;
  documents: CredentialDocumentEntity[];
  completion: ProfileCompletionBreakdown;
  expiry: CredentialExpiryMeta;
  eligibility: EligibilityEvaluationResult;
  revisions: CredentialRevisionEntity[];
  history: VerificationHistoryEntity[];
  notifications: ArchitectNotificationEntity[];
  statutoryDisclaimer: string;
}

export interface AdminVerificationListItem {
  architectUserId: string;
  profileId: string;
  name: string;
  email: string;
  mobileNumber?: string;
  accountStatus: AccountStatusSnapshot;
  credentialStatus: CredentialStatus;
  licenseApplicable: boolean;
  licenseNumber?: string;
  licenseExpiryDate?: string;
  yearsOfExperience?: number;
  specializations: string[];
  firmName?: string;
  completionPercentage: number;
  submittedRevisionNumber: number;
  submittedAt?: Date;
  reviewedAt?: Date;
  reviewedBy?: string;
  reviewerName?: string;
  rejectionReason?: string;
  documentCount: number;
  expiry: CredentialExpiryMeta;
}

export interface AuthorizedProjectScope {
  tenantId: string;
  projectId: string;
  permissions: string[];
}

export type DashboardMetricAvailability = 'available' | 'module_pending';

export interface DashboardMetricCardData {
  key:
    | 'pendingProjectRequests'
    | 'assignedActiveProjects'
    | 'upcomingConsultations'
    | 'scheduledSiteAssessments'
    | 'pendingDesignSubmissions'
    | 'designsAwaitingApproval'
    | 'openRfis'
    | 'overdueTasksAndDeadlines'
    | 'completedProjects';
  label: string;
  count: number | null;
  availability: DashboardMetricAvailability;
  owningModule: string;
  targetCheckpoint: string;
  statusLabel: string;
  reason: string;
  navigable: boolean;
}

export interface ModuleDependencyStatus {
  moduleName: string;
  label: string;
  status: 'implemented' | 'pending_future_checkpoint';
  targetCheckpoint: string;
  coversMetrics: string[];
}

export interface ArchitectEngagementSummary {
  pendingProjectRequestsCount: number;
  assignedActiveProjectsCount: number;
}

export interface ArchitectCandidateSummary {
  architectUserId: string;
  name: string;
  headline?: string;
  firmName?: string;
  specializations: string[];
  yearsOfExperience?: number;
  serviceLocations: ServiceLocation[];
  availability: AvailabilitySchedule;
  credentialStatus: CredentialStatus;
  completionPercentage: number;
  eligible: boolean;
  eligibilityReasons: string[];
}

export interface ArchitectSelectionCheckResult {
  account: AccountSummary;
  credentialStatus: CredentialStatus;
  availability: AvailabilitySchedule;
  eligibility: EligibilityEvaluationResult;
  completionPercentage: number;
}

export interface ArchitectDashboardView {
  architect: {
    userId: string;
    name: string;
    email: string;
    mobileNumber?: string;
    role: string;
    accountStatus: AccountStatusSnapshot;
  };
  credentialOverview: {
    credentialStatus: CredentialStatus;
    accountStatus: AccountStatusSnapshot;
    completionPercentage: number;
    isReadyForSubmission: boolean;
    missingSections: ProfileCompletionSectionMissing[];
    submittedRevisionNumber: number;
    submittedAt?: Date;
    reviewedAt?: Date;
    reviewerName?: string;
    rejectionReason?: string;
    licenseApplicable: boolean;
    licenseNumber?: string;
    licenseExpiryDate?: string;
    expiry: CredentialExpiryMeta;
    eligibility: EligibilityEvaluationResult;
    statutoryDisclaimer: string;
  };
  liveMetrics: {
    profileCompletionPercentage: number;
    uploadedDocumentsCount: number;
    submittedRevisionsCount: number;
    unreadNotificationsCount: number;
    totalNotificationsCount: number;
    recentActivitiesCount: number;
    authorizedProjectsCount: number;
    pendingProjectRequestsCount: number;
    assignedActiveProjectsCount: number;
  };
  pipelineMetrics: DashboardMetricCardData[];
  projectAccess: {
    enforced: boolean;
    authorizedProjects: AuthorizedProjectScope[];
    authorizedProjectCount: number;
  };
  recentActivities: VerificationHistoryEntity[];
  notifications: ArchitectNotificationEntity[];
  moduleDependencies: ModuleDependencyStatus[];
  generatedAt: Date;
}

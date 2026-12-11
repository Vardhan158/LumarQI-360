export { OnboardingService } from './application/OnboardingService.js';
export type {
  AcceptEngagementInput,
  AdminDecisionInput,
  UpdateArchitectProfileInput,
  UpdateEligibilityPolicyInput,
  UploadDocumentInput,
} from './application/OnboardingService.js';
export {
  calculateProfileCompletion,
  evaluateCredentialExpiry,
  evaluateEngagementEligibility,
} from './domain/completeness.js';
export { OnboardingDomainError } from './domain/errors.js';
export type {
  ArchitectEngagementSummaryPort,
} from './domain/ports.js';
export type {
  AccountStatusSnapshot,
  AccountSummary,
  AdminVerificationListItem,
  ArchitectCandidateSummary,
  ArchitectDashboardView,
  ArchitectEngagementSummary,
  ArchitectNotificationEntity,
  ArchitectProfileEntity,
  ArchitectProfileView,
  ArchitectSelectionCheckResult,
  AuthorizedProjectScope,
  AvailabilitySchedule,
  AvailabilityStatus,
  CredentialDocumentEntity,
  CredentialExpiryMeta,
  CredentialRevisionEntity,
  CredentialStatus,
  DashboardMetricAvailability,
  DashboardMetricCardData,
  DocumentCategory,
  EducationalQualification,
  EligibilityEvaluationResult,
  EligibilityPolicyEntity,
  FirmDetails,
  ModuleDependencyStatus,
  NotificationType,
  PortfolioProject,
  ProfileCompletionBreakdown,
  ServiceLocation,
  VerificationHistoryAction,
  VerificationHistoryEntity,
} from './domain/types.js';
export { ArchitectNotificationModel } from './infrastructure/models/ArchitectNotificationModel.js';
export { ArchitectProfileModel } from './infrastructure/models/ArchitectProfileModel.js';
export { CredentialDocumentModel } from './infrastructure/models/CredentialDocumentModel.js';
export { CredentialRevisionModel } from './infrastructure/models/CredentialRevisionModel.js';
export { EligibilityPolicyModel } from './infrastructure/models/EligibilityPolicyModel.js';
export { VerificationHistoryModel } from './infrastructure/models/VerificationHistoryModel.js';
export { ArchitectSelectionSummaryAdapter } from './infrastructure/ArchitectSelectionSummaryAdapter.js';
export {
  createAdminOnboardingRouter,
  createArchitectOnboardingRouter,
  createDefaultOnboardingService,
} from './presentation/onboardingRoutes.js';

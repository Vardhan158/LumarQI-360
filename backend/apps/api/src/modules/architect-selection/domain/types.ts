export type ProjectRequestStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'withdrawn'
  | 'expired';

export type EngagementOfferStatus =
  | 'pending_customer_review'
  | 'revision_requested'
  | 'accepted'
  | 'rejected'
  | 'withdrawn'
  | 'superseded'
  | 'expired';

export type ProjectEngagementStatus =
  | 'active'
  | 'replacement_pending'
  | 'replaced'
  | 'terminated'
  | 'completed';

export type ReplacementRequestType = 'replacement' | 'termination';

export type ReplacementRequestStatus =
  | 'pending_admin_review'
  | 'awaiting_architect_acceptance'
  | 'approved'
  | 'rejected'
  | 'architect_declined';

export type SelectionFeeStructure = 'fixed' | 'percentage' | 'milestone_based' | 'hourly';

export interface ProjectRequestAttachment {
  id: string;
  title: string;
  originalFileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  uploadedBy: string;
  uploadedAt: Date;
}

export interface CustomerDisclosure {
  displayName: string;
  companyOrHousehold?: string;
  contactEmail?: string;
  contactPhone?: string;
  discloseContactDetails: boolean;
}

export interface ProjectBudgetInfo {
  minAmount?: number;
  maxAmount?: number;
  currency: string;
  notes?: string;
}

export interface ProjectRequestEntity {
  id: string;
  referenceCode: string;
  tenantId: string;
  projectId: string;
  customerProjectId?: string;
  customerUserId: string;
  architectUserId: string;
  projectName: string;
  location: string;
  propertyType: string;
  requirements: string;
  scope: string;
  budget: ProjectBudgetInfo;
  expectedTimeline: string;
  customerDisclosure: CustomerDisclosure;
  attachments: ProjectRequestAttachment[];
  status: ProjectRequestStatus;
  expiresAt?: Date;
  architectResponseNote?: string;
  declineReason?: string;
  respondedAt?: Date;
  withdrawnReason?: string;
  withdrawnAt?: Date;
  latestOfferVersion: number;
  activeOfferId?: string;
  engagementId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProfessionalFeeProposal {
  applicable: boolean;
  amount?: number;
  currency?: string;
  feeStructure?: SelectionFeeStructure;
  feeNotes?: string;
}

export interface EngagementOfferEntity {
  id: string;
  requestId: string;
  tenantId: string;
  projectId: string;
  architectUserId: string;
  customerUserId: string;
  versionNumber: number;
  projectReference: string;
  proposedServiceScope: string;
  professionalFee: ProfessionalFeeProposal;
  estimatedDuration: string;
  deliverables: string[];
  engagementTerms: string;
  validUntil: Date;
  additionalRemarks?: string;
  status: EngagementOfferStatus;
  customerFeedback?: string;
  submittedAt: Date;
  respondedAt?: Date;
  withdrawnAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectEngagementEntity {
  id: string;
  engagementCode: string;
  requestId: string;
  offerId: string;
  offerVersion: number;
  tenantId: string;
  projectId: string;
  customerUserId: string;
  architectUserId: string;
  projectName: string;
  location: string;
  propertyType: string;
  agreedScope: string;
  agreedFee: ProfessionalFeeProposal;
  agreedDeliverables: string[];
  agreedTerms: string;
  estimatedDuration: string;
  status: ProjectEngagementStatus;
  confirmedAt: Date;
  replacedByEngagementId?: string;
  supersededAt?: Date;
  terminationOrReplacementReason?: string;
  closedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReplacementRequestEntity {
  id: string;
  engagementId: string;
  tenantId: string;
  projectId: string;
  requestedByUserId: string;
  requestedByRole: 'client' | 'admin';
  currentArchitectUserId: string;
  requestType: ReplacementRequestType;
  reason: string;
  proposedReplacementArchitectUserId?: string;
  status: ReplacementRequestStatus;
  reviewedByUserId?: string;
  reviewerName?: string;
  reviewNotes?: string;
  reviewedAt?: Date;
  replacementAcceptedAt?: Date;
  replacementAcceptanceNotes?: string;
  replacementDeclinedAt?: Date;
  replacementDeclineReason?: string;
  resultingEngagementId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type SelectionAuditAction =
  | 'request_created'
  | 'request_attachment_uploaded'
  | 'request_expired'
  | 'request_withdrawn'
  | 'request_declined'
  | 'request_accepted'
  | 'offer_submitted'
  | 'offer_revised'
  | 'offer_withdrawn'
  | 'offer_rejected'
  | 'offer_revision_requested'
  | 'offer_expired'
  | 'offer_accepted'
  | 'engagement_confirmed'
  | 'engagement_confirmation_rolled_back'
  | 'engagement_conflict_blocked'
  | 'membership_granted'
  | 'replacement_requested'
  | 'replacement_awaiting_architect_acceptance'
  | 'replacement_architect_accepted'
  | 'replacement_architect_declined'
  | 'replacement_approved'
  | 'replacement_rejected'
  | 'membership_revoked'
  | 'requirements_review_viewed'
  | 'requirements_observation_recorded'
  | 'requirements_clarification_requested'
  | 'requirements_clarification_responded'
  | 'requirements_correction_requested'
  | 'requirements_document_reviewed'
  | 'requirements_access_denied'
  | 'requirements_mutation_blocked'
  | 'brief_scope_reconciled';

export interface SelectionAuditEntity {
  id: string;
  tenantId: string;
  projectId: string;
  requestId?: string;
  offerId?: string;
  engagementId?: string;
  replacementRequestId?: string;
  action: SelectionAuditAction;
  actorUserId: string;
  actorRole: string;
  reason?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
  occurredAt: Date;
}

export type SelectionNotificationType =
  | 'PROJECT_REQUEST_RECEIVED'
  | 'PROJECT_REQUEST_ACCEPTED'
  | 'PROJECT_REQUEST_DECLINED'
  | 'PROJECT_REQUEST_WITHDRAWN'
  | 'PROJECT_REQUEST_EXPIRED'
  | 'ENGAGEMENT_OFFER_SUBMITTED'
  | 'ENGAGEMENT_OFFER_REVISION_REQUESTED'
  | 'ENGAGEMENT_OFFER_REJECTED'
  | 'ENGAGEMENT_OFFER_WITHDRAWN'
  | 'ENGAGEMENT_CONFIRMED'
  | 'REPLACEMENT_REQUESTED'
  | 'REPLACEMENT_ASSIGNMENT_INVITATION'
  | 'REPLACEMENT_ARCHITECT_ACCEPTED'
  | 'REPLACEMENT_ARCHITECT_DECLINED'
  | 'REPLACEMENT_APPROVED'
  | 'REPLACEMENT_REJECTED'
  | 'REQUIREMENTS_CLARIFICATION_REQUESTED'
  | 'REQUIREMENTS_CLARIFICATION_RESPONDED'
  | 'REQUIREMENTS_CORRECTION_REQUESTED';

export interface SelectionNotificationEntity {
  id: string;
  recipientUserId: string;
  recipientRole: string;
  type: SelectionNotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface SelectionAccountSummary {
  id: string;
  name: string;
  email: string;
  mobileNumber?: string;
  role: string;
  status: string;
}

export interface EligibleArchitectCandidate {
  architectUserId: string;
  name: string;
  headline?: string;
  firmName?: string;
  specializations: string[];
  yearsOfExperience?: number;
  serviceLocations: Array<{
    city: string;
    state?: string;
    country: string;
    serviceRadiusKm?: number;
    remoteAvailable?: boolean;
  }>;
  availability: {
    status: 'available' | 'limited' | 'unavailable';
    maxConcurrentProjects?: number;
    consultationModes: string[];
    preferredProjectTypes: string[];
  };
  credentialStatus: string;
  completionPercentage: number;
  eligible: boolean;
  eligibilityReasons: string[];
}

export interface ArchitectEligibilityCheckSnapshot {
  account: SelectionAccountSummary;
  credentialStatus: string;
  availability: {
    status: 'available' | 'limited' | 'unavailable';
    availableFrom?: string;
    maxConcurrentProjects?: number;
    consultationModes: string[];
    preferredProjectTypes: string[];
    notes?: string;
  };
  eligibility: {
    eligible: boolean;
    reasons: string[];
    credentialStatus: string;
    accountStatus: string;
    policyVersion: number;
    statutoryDisclaimer: string;
    expiry: {
      hasExpiry: boolean;
      licenseExpiryDate?: string;
      daysUntilExpiry: number | null;
      isExpired: boolean;
      renewalReminderActive: boolean;
      reminderMessage?: string;
    };
  };
  completionPercentage: number;
}

export interface ProjectRequestDetailView {
  request: ProjectRequestEntity;
  offers: EngagementOfferEntity[];
  engagement: ProjectEngagementEntity | null;
  auditHistory: SelectionAuditEntity[];
  architectSummary?: {
    id: string;
    name: string;
    email?: string;
  };
  customerSummary?: {
    id: string;
    displayName: string;
    companyOrHousehold?: string;
    contactEmail?: string;
    contactPhone?: string;
  };
}

export interface ProjectEngagementDetailView {
  engagement: ProjectEngagementEntity;
  request: ProjectRequestEntity | null;
  offers: EngagementOfferEntity[];
  replacementRequests: ReplacementRequestEntity[];
  auditHistory: SelectionAuditEntity[];
  authorizedMembers: Array<{
    subject: string;
    permissions: string[];
    active: boolean;
  }>;
}

export interface ReplacementAssignmentView {
  replacementRequest: ReplacementRequestEntity;
  supersededEngagement: ProjectEngagementEntity;
  projectRequest: ProjectRequestEntity | null;
  customerSummary?: {
    id: string;
    displayName: string;
    companyOrHousehold?: string;
  };
}

// =========================================================================
// Checkpoint 5: Canonical Project Requirements Review (R02 Consumer Layer)
// =========================================================================

export interface StructuredPropertyAddress {
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  district?: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface PlotDetailsSnapshot {
  shape: string;
  dimensions: {
    length?: number;
    width?: number;
    frontage?: number;
    depth?: number;
    sidesDescription?: string;
    unit: string;
  };
  area: {
    value: number;
    unit: string;
  };
  roadFacing?: string;
  setbacks?: string;
}

export interface OwnershipReadinessSummary {
  ownershipType: string;
  verificationStatus: 'not_required' | 'pending' | 'partially_verified' | 'verified' | 'rejected';
  coOwnersApplicable: boolean;
  coOwnerCount?: number;
  coOwnerVerificationStatus?: 'not_applicable' | 'pending' | 'verified' | 'rejected';
  readinessSummary: string;
}

export interface ConstructionRequirementsSnapshot {
  summary: string;
  constructionType?: string;
  floorsPlanned?: number;
  builtUpAreaTarget?: {
    value: number;
    unit: string;
  };
  structuralPreferences?: string[];
  sustainabilityGoals?: string[];
  specialSiteConstraints?: string;
}

export interface ArchitecturalPreferencesSnapshot {
  stylePreferences: string[];
  amenities: string[];
  functionalRequirements: string[];
  vastuOrOrientationNotes?: string;
  accessibilityRequirements?: string[];
  additionalNotes?: string;
}

export interface BriefSupportingDocumentSummary {
  documentId: string;
  title: string;
  category: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  requiredPermission: string;
  accessibleToArchitect: boolean;
  downloadPath?: string;
}

export interface BriefCustomerResponseSnapshot {
  responseId: string;
  observationId?: string;
  briefVersionAtResponse: number;
  resultingBriefVersion?: number;
  respondedByUserId: string;
  respondedAt: string;
  message: string;
  revisedFields?: string[];
}

export interface BriefVersionHistoryEntry {
  version: number;
  updatedAt: string;
  updatedByUserId: string;
  changeSummary: string;
  customerApprovalStatus: 'draft' | 'submitted' | 'revision_requested' | 'approved';
}

export interface CanonicalProjectBriefSnapshot {
  tenantId: string;
  projectId: string;
  briefId: string;
  currentVersion: number;
  customerApprovalStatus: 'draft' | 'submitted' | 'revision_requested' | 'approved';
  approvedAt?: string;
  projectName: string;
  propertyAddress: StructuredPropertyAddress;
  plot: PlotDetailsSnapshot;
  propertyType: string;
  intendedUse: string;
  ownershipReadiness: OwnershipReadinessSummary;
  constructionRequirements: ConstructionRequirementsSnapshot;
  architecturalPreferences: ArchitecturalPreferencesSnapshot;
  estimatedBudget: ProjectBudgetInfo;
  expectedTimeline: {
    targetStartWindow?: string;
    expectedDuration: string;
    targetCompletionDate?: string;
    notes?: string;
  };
  supportingDocuments: BriefSupportingDocumentSummary[];
  customerResponses: BriefCustomerResponseSnapshot[];
  versionHistory: BriefVersionHistoryEntry[];
  lastUpdatedAt: string;
}

export type ProjectBriefReadResult =
  | {
      available: true;
      brief: CanonicalProjectBriefSnapshot;
    }
  | {
      available: false;
      blockerCode: 'R01_PROJECT_REQUIREMENTS_UNAVAILABLE' | 'PROJECT_BRIEF_NOT_FOUND';
      reason: string;
      moduleStatus: 'not-implemented' | 'missing-brief';
    };

export type RequirementsObservationType =
  | 'missing_requirement'
  | 'incomplete_requirement'
  | 'observation'
  | 'clarification_request'
  | 'correction_request';

export type RequirementsReviewSection =
  | 'address'
  | 'plot'
  | 'ownership_readiness'
  | 'construction_requirements'
  | 'architectural_preferences'
  | 'budget_timeline'
  | 'supporting_documents'
  | 'general';

export type RequirementsObservationStatus = 'open' | 'customer_responded' | 'resolved';

export interface RequirementsReviewObservationEntity {
  id: string;
  tenantId: string;
  projectId: string;
  engagementId: string;
  briefId: string;
  reviewedBriefVersion: number;
  architectUserId: string;
  observationType: RequirementsObservationType;
  targetSection: RequirementsReviewSection;
  missingFields: string[];
  summary: string;
  details: string;
  requestedCorrection?: string;
  status: RequirementsObservationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface RequirementsReviewWorkspaceView {
  engagement: ProjectEngagementEntity;
  architectPermissions: string[];
  brief: CanonicalProjectBriefSnapshot;
  observations: RequirementsReviewObservationEntity[];
  activityLogs: SelectionAuditEntity[];
  readOnlyProtections: {
    canModifyRequirements: false;
    canModifyOwnershipVerification: false;
    canModifyCustomerApprovalStatus: false;
  };
}


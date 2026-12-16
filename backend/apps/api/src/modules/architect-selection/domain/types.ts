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
  | 'completed'
  | 'archived';

export type ReplacementRequestType = 'replacement' | 'termination';

export type ReplacementRequestStatus = 'pending_admin_review' | 'approved' | 'rejected';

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

export interface ServiceCompletionInfo {
  submittedAt: Date;
  completionReport: string;
  deliverablesSummary: string[];
  warrantyPeriodMonths: number;
}

export interface ClosureConfirmationInfo {
  confirmedAt: Date;
  rating: number;
  customerFeedback: string;
  closedBy: string;
}

export interface FeeMilestoneItem {
  id: string;
  milestoneName: string;
  amount: number;
  percentage: number;
  status: 'pending' | 'authorized' | 'paid';
  authorizedAt?: Date;
  paidAt?: Date;
}

export interface WarrantyQueryItem {
  id: string;
  submittedBy: string;
  subject: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  response?: string;
  respondedBy?: string;
  respondedAt?: Date;
  submittedAt: Date;
  updatedAt: Date;
}

export interface ClosureReadinessResult {
  isReady: boolean;
  deliverablesCompleted: boolean;
  pendingTasksCount: number;
  unresolvedRfisCount: number;
  outstandingRevisionsCount: number;
  feeMilestones: FeeMilestoneItem[];
  paymentStatus: 'fully_paid' | 'pending_milestones';
  summary: string;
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
  serviceCompletion?: ServiceCompletionInfo;
  closureConfirmation?: ClosureConfirmationInfo;
  archivedAt?: Date;
  feeMilestones?: FeeMilestoneItem[];
  warrantyQueries?: WarrantyQueryItem[];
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
  | 'engagement_conflict_blocked'
  | 'membership_granted'
  | 'replacement_requested'
  | 'replacement_approved'
  | 'replacement_rejected'
  | 'membership_revoked'
  | 'service_completion_submitted'
  | 'engagement_closure_confirmed'
  | 'engagement_archived'
  | 'fee_milestone_updated'
  | 'warranty_query_submitted'
  | 'warranty_query_responded';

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
  auditHash?: string;
  metadata?: Record<string, unknown>;
  occurredAt: Date;
}

export type SelectionNotificationType =
  | 'PROJECT_REQUEST_RECEIVED'
  | 'PROJECT_REQUEST_ACCEPTED'
  | 'PROJECT_REQUEST_DECLINED'
  | 'PROJECT_REQUEST_WITHDRAWN'
  | 'PROJECT_REQUEST_EXPIRED'
  | 'CREDENTIAL_VERIFIED'
  | 'CREDENTIAL_EXPIRY_WARNING'
  | 'ENGAGEMENT_OFFER_SUBMITTED'
  | 'ENGAGEMENT_OFFER_REVISION_REQUESTED'
  | 'ENGAGEMENT_OFFER_REJECTED'
  | 'ENGAGEMENT_OFFER_WITHDRAWN'
  | 'ENGAGEMENT_CONFIRMED'
  | 'REPLACEMENT_REQUESTED'
  | 'REPLACEMENT_APPROVED'
  | 'REPLACEMENT_REJECTED'
  | 'REQUIREMENTS_REVISED'
  | 'FEASIBILITY_SUBMITTED'
  | 'DESIGN_PACKAGE_SUBMITTED'
  | 'DESIGN_REVISION_REQUESTED'
  | 'DESIGN_APPROVED'
  | 'COORDINATION_ISSUE_RAISED'
  | 'DRAWING_RELEASED'
  | 'DRAWING_SUPERSEDED'
  | 'STATUTORY_OBSERVATION_RECEIVED'
  | 'ARCHITECTURAL_RFI_RECEIVED'
  | 'SITE_VISIT_SCHEDULED'
  | 'CHANGE_REQUEST_APPROVED'
  | 'DELIVERABLE_OVERDUE_WARNING'
  | 'HANDOVER_PACKAGE_SUBMITTED'
  | 'SERVICE_COMPLETION_SUBMITTED'
  | 'ENGAGEMENT_CLOSURE_CONFIRMED'
  | 'ENGAGEMENT_ARCHIVED'
  | 'WARRANTY_QUERY_SUBMITTED'
  | 'WARRANTY_QUERY_RESPONDED';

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

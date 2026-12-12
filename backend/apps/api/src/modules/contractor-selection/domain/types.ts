export type ContractorProjectRequestStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'withdrawn'
  | 'expired';

export type ContractorEngagementOfferStatus =
  | 'pending_customer_review'
  | 'revision_requested'
  | 'accepted'
  | 'rejected'
  | 'withdrawn'
  | 'superseded'
  | 'expired';

export type ContractorProjectEngagementStatus =
  | 'active'
  | 'replacement_pending'
  | 'replaced'
  | 'terminated'
  | 'completed';

export type ContractorReplacementRequestType = 'replacement' | 'termination';

export type ContractorReplacementRequestStatus = 'pending_admin_review' | 'approved' | 'rejected';

export type ContractorSelectionFeeStructure = 'fixed' | 'percentage' | 'milestone_based' | 'hourly';

export interface ContractorProjectRequestAttachment {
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

export interface CustomerDisclosureInfo {
  displayName: string;
  companyOrHousehold?: string;
  contactEmail?: string;
  contactPhone?: string;
  discloseContactDetails: boolean;
}

export interface ContractorBudgetInfo {
  minAmount?: number;
  maxAmount?: number;
  currency: string;
  notes?: string;
}

export interface ContractorProjectRequestEntity {
  id: string;
  referenceCode: string;
  tenantId: string;
  projectId: string;
  customerUserId: string;
  contractorUserId: string;
  projectName: string;
  location: string;
  propertyType: string;
  requirements: string;
  scope: string;
  budget: ContractorBudgetInfo;
  expectedTimeline: string;
  customerDisclosure: CustomerDisclosureInfo;
  attachments: ContractorProjectRequestAttachment[];
  status: ContractorProjectRequestStatus;
  expiresAt?: Date;
  contractorResponseNote?: string;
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

export interface CommercialFeeProposal {
  applicable: boolean;
  amount?: number;
  currency?: string;
  feeStructure?: ContractorSelectionFeeStructure;
  feeNotes?: string;
}

export interface ContractorEngagementOfferEntity {
  id: string;
  requestId: string;
  tenantId: string;
  projectId: string;
  contractorUserId: string;
  customerUserId: string;
  versionNumber: number;
  projectReference: string;
  proposedConstructionScope: string;
  estimatedFee: CommercialFeeProposal;
  estimatedDuration: string;
  deliverables: string[];
  engagementTerms: string;
  validUntil: Date;
  additionalRemarks?: string;
  status: ContractorEngagementOfferStatus;
  customerFeedback?: string;
  submittedAt: Date;
  respondedAt?: Date;
  withdrawnAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ContractorProjectEngagementEntity {
  id: string;
  engagementCode: string;
  requestId: string;
  offerId: string;
  offerVersion: number;
  tenantId: string;
  projectId: string;
  customerUserId: string;
  contractorUserId: string;
  projectName: string;
  location: string;
  propertyType: string;
  agreedScope: string;
  agreedFee: CommercialFeeProposal;
  agreedDeliverables: string[];
  agreedTerms: string;
  estimatedDuration: string;
  status: ContractorProjectEngagementStatus;
  confirmedAt: Date;
  replacedByEngagementId?: string;
  supersededAt?: Date;
  terminationOrReplacementReason?: string;
  closedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ContractorReplacementRequestEntity {
  id: string;
  engagementId: string;
  tenantId: string;
  projectId: string;
  requestedByUserId: string;
  requestedByRole: 'client' | 'admin';
  currentContractorUserId: string;
  requestType: ContractorReplacementRequestType;
  reason: string;
  proposedReplacementContractorUserId?: string;
  status: ContractorReplacementRequestStatus;
  reviewedByUserId?: string;
  reviewerName?: string;
  reviewNotes?: string;
  reviewedAt?: Date;
  resultingEngagementId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type ContractorSelectionAuditAction =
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
  | 'membership_revoked';

export interface ContractorSelectionAuditEntity {
  id: string;
  tenantId: string;
  projectId: string;
  requestId?: string;
  offerId?: string;
  engagementId?: string;
  replacementRequestId?: string;
  action: ContractorSelectionAuditAction;
  actorUserId: string;
  actorRole: string;
  reason?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
  occurredAt: Date;
}

export type ContractorSelectionNotificationType =
  | 'CONTRACTOR_REQUEST_RECEIVED'
  | 'CONTRACTOR_REQUEST_ACCEPTED'
  | 'CONTRACTOR_REQUEST_DECLINED'
  | 'CONTRACTOR_REQUEST_WITHDRAWN'
  | 'CONTRACTOR_REQUEST_EXPIRED'
  | 'CONTRACTOR_OFFER_SUBMITTED'
  | 'CONTRACTOR_OFFER_REVISION_REQUESTED'
  | 'CONTRACTOR_OFFER_REJECTED'
  | 'CONTRACTOR_OFFER_WITHDRAWN'
  | 'CONTRACTOR_ENGAGEMENT_CONFIRMED'
  | 'CONTRACTOR_REPLACEMENT_REQUESTED'
  | 'CONTRACTOR_REPLACEMENT_APPROVED'
  | 'CONTRACTOR_REPLACEMENT_REJECTED';

export interface ContractorSelectionNotificationEntity {
  id: string;
  recipientUserId: string;
  recipientRole: string;
  type: ContractorSelectionNotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface ContractorAccountSummary {
  id: string;
  name: string;
  email: string;
  mobileNumber?: string;
  role: string;
  status: string;
}

export interface EligibleContractorCandidate {
  contractorUserId: string;
  name: string;
  companyName?: string;
  specializations: string[];
  yearsOfExperience?: number;
  serviceRegions: Array<{
    city: string;
    state?: string;
    country: string;
    serviceRadiusKm?: number;
  }>;
  supportedCategories: string[];
  completedProjectsCount?: number;
  insuranceStatus: string;
  credentialStatus: string;
  verificationStatus: string;
  completionPercentage: number;
  eligible: boolean;
  eligibilityReasons: string[];
}

export interface ContractorRequestDetailView {
  request: ContractorProjectRequestEntity;
  offers: ContractorEngagementOfferEntity[];
  engagement: ContractorProjectEngagementEntity | null;
  auditHistory: ContractorSelectionAuditEntity[];
  contractorSummary?: {
    id: string;
    name: string;
    email?: string;
    companyName?: string;
  };
  customerSummary?: {
    id: string;
    displayName: string;
    companyOrHousehold?: string;
    contactEmail?: string;
    contactPhone?: string;
  };
}

export interface ContractorEngagementDetailView {
  engagement: ContractorProjectEngagementEntity;
  request: ContractorProjectRequestEntity | null;
  offers: ContractorEngagementOfferEntity[];
  replacementRequests: ContractorReplacementRequestEntity[];
  auditHistory: ContractorSelectionAuditEntity[];
  authorizedMembers: Array<{
    subject: string;
    permissions: string[];
    active: boolean;
  }>;
}

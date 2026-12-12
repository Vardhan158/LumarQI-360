export type PermitRequirementLevel = 'mandatory' | 'conditional' | 'not_applicable';

export type GovernmentApprovalStatus =
  | 'not_started'
  | 'documents_required'
  | 'ready_for_submission'
  | 'submitted'
  | 'under_review'
  | 'correction_requested'
  | 'resubmitted'
  | 'approved'
  | 'rejected'
  | 'expired'
  | 'not_applicable';

export type FeePaymentStatus = 'unpaid' | 'payment_evidence_submitted' | 'paid' | 'waived';

export interface StatutoryDocumentAttachment {
  id: string;
  title: string;
  documentType: string;
  originalFileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  uploadedByUserId: string;
  uploadedAt: Date;
  status: 'submitted' | 'missing' | 'rejected' | 'verified';
  rejectionRemarks?: string;
}

export interface RejectionHistoryRecord {
  versionNumber: number;
  action: 'correction_requested' | 'rejected';
  reason: string;
  remarks: string;
  recordedByUserId: string;
  recordedAt: Date;
}

export interface GovernmentApplicationEntity {
  id: string;
  internalTrackingCode: string;
  officialGovernmentRefCode?: string;
  tenantId: string;
  projectId: string;
  designVersionNumber?: number;
  permitType: string; // e.g. "Building Plan Sanction", "NOC Fire & Safety", "Environmental Clearance", "Electrical Installation NOC"
  authorityName: string; // e.g. "Municipal Corporation", "State Fire Department"
  requirementLevel: PermitRequirementLevel;
  assignedAssistantUserId?: string;
  assignedAssistantName?: string;
  estimatedFeeAmount: number;
  assessedFeeAmount?: number;
  feePaymentStatus: FeePaymentStatus;
  feePaymentEvidenceStorageKey?: string;
  feePaymentVerifiedByUserId?: string;
  feePaymentVerifiedAt?: Date;
  receiptStorageKey?: string;
  documents: StatutoryDocumentAttachment[];
  status: GovernmentApprovalStatus;
  correctionRemarks?: string;
  rejectionReason?: string;
  rejectionHistory: RejectionHistoryRecord[];
  permitNumber?: string;
  issuingAuthority?: string;
  issueDate?: Date;
  expiryDate?: Date;
  permitDocumentStorageKey?: string;
  conditionsAndRestrictions: string[];
  workHoldBlocked: boolean;
  statutoryPolicyReference: string;
  submittedAt?: Date;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface GovernmentChecklistItemEntity {
  id: string;
  projectId: string;
  permitType: string;
  authorityName: string;
  requirementLevel: PermitRequirementLevel;
  description: string;
  isSatisfied: boolean;
}

export interface WorkHoldStatusReport {
  projectId: string;
  constructionAuthorized: boolean;
  workHoldBlocked: boolean;
  blockingReasons: string[];
  mandatoryPermitsCount: number;
  approvedPermitsCount: number;
  pendingPermitsCount: number;
}

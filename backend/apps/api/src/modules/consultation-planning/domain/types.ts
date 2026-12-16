export type DrawingCategory = 'architectural' | 'structural' | 'MEP' | 'concept' | 'schematic' | 'detailed';

export type DrawingStatus =
  | 'draft'
  | 'pending_customer_review'
  | 'approved'
  | 'revision_requested'
  | 'superseded'
  | 'rejected';

export type ConsultationStatus = 'requested' | 'confirmed' | 'rescheduled' | 'cancelled' | 'completed';

export type ConsultationMode = 'video' | 'in_person' | 'phone';

export type RfiStatus = 'open' | 'under_architect_review' | 'answered' | 'closed';

export type ProfessionalSignoffType = 'architect' | 'structural_engineer' | 'mep_engineer';

export interface ProfessionalSignoffRecord {
  signoffType: ProfessionalSignoffType;
  signedOffByUserId: string;
  signedOffByName: string;
  licenseNumber?: string;
  signedOffAt: Date;
  remarks?: string;
}

export interface DrawingFileAttachment {
  id: string;
  title: string;
  originalFileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: Date;
}

export interface DrawingPackageEntity {
  id: string;
  tenantId: string;
  projectId: string;
  scopeVersion?: string;
  architectUserId: string;
  title: string;
  category: DrawingCategory;
  versionNumber: number;
  isLatest: boolean;
  status: DrawingStatus;
  description?: string;
  files: DrawingFileAttachment[];
  professionalSignoffs: ProfessionalSignoffRecord[];
  approvedByUserId?: string;
  approvedAt?: Date;
  approvalRemarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DrawingCommentEntity {
  id: string;
  drawingId: string;
  projectId: string;
  versionNumber: number;
  authorUserId: string;
  authorName: string;
  authorRole: 'client' | 'architect' | 'admin';
  commentText: string;
  architectResponse?: string;
  respondedAt?: Date;
  createdAt: Date;
}

export interface DesignRevisionRequestEntity {
  id: string;
  drawingId: string;
  projectId: string;
  requestedByUserId: string;
  versionNumber: number;
  reason: string;
  impactDescription?: string;
  scopeImpact?: boolean;
  budgetImpact?: boolean;
  scheduleImpact?: boolean;
  permitImpact?: boolean;
  changeApprovalStatus: 'pending' | 'approved' | 'rejected';
  changeApprovalBlocked: boolean;
  status: 'pending' | 'addressed' | 'rejected';
  addressedInVersionNumber?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface RfiEntity {
  id: string;
  projectId: string;
  drawingId?: string;
  versionNumber?: number;
  requestedByUserId: string;
  requestedByName: string;
  assignedArchitectUserId: string;
  subject: string;
  question: string;
  answer?: string;
  answeredAt?: Date;
  status: RfiStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConsultationAppointmentEntity {
  id: string;
  projectId: string;
  customerUserId: string;
  architectUserId: string;
  requestedDate: string; // YYYY-MM-DD
  requestedTimeSlot: string; // e.g. "10:00 AM - 11:00 AM"
  purpose: string;
  meetingMode: ConsultationMode;
  status: ConsultationStatus;
  cancellationReason?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DesignApprovalHistoryEntity {
  id: string;
  projectId: string;
  drawingId: string;
  versionNumber: number;
  decision: 'approved' | 'revision_requested' | 'rejected';
  decisionReason?: string;
  actorUserId: string;
  actorRole: string;
  timestamp: Date;
}

export interface SiteSurveyReportEntity {
  id: string;
  projectId: string;
  surveyorUserId: string;
  surveyorName: string;
  surveyDate: Date;
  propertyDimensions: string;
  siteObservations: string[];
  constraints: string[];
  feasibilityFindings: string;
  status: 'feasible' | 'conditional' | 'unfeasible';
  feasibilityVerdict?: 'feasible' | 'conditional' | 'unfeasible';
  conditions: string[];
  documents: Array<{ title: string; storageKey: string; mimeType: string }>;
  createdAt: Date;
}

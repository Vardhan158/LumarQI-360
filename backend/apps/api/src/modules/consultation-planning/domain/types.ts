export type ConsultationStatus =
  | 'requested'
  | 'confirmed'
  | 'reschedule_requested'
  | 'rescheduled'
  | 'declined'
  | 'cancelled'
  | 'completed';

export type ConsultationMode =
  | 'online'
  | 'office_meeting'
  | 'site_visit'
  | 'video'
  | 'in_person'
  | 'phone';

export type ActionItemStatus = 'pending' | 'in_progress' | 'completed';

export type ConsultationAuditAction =
  | 'consultation_requested'
  | 'consultation_scheduled'
  | 'consultation_confirmed'
  | 'consultation_declined'
  | 'consultation_reschedule_requested'
  | 'consultation_rescheduled'
  | 'consultation_cancelled'
  | 'consultation_notes_recorded'
  | 'consultation_action_item_created'
  | 'consultation_action_item_updated'
  | 'consultation_document_uploaded'
  | 'consultation_completed'
  | 'site_visit_scheduled'
  | 'site_visit_rescheduled'
  | 'site_visit_cancelled'
  | 'site_assessment_draft_created'
  | 'site_assessment_draft_updated'
  | 'site_assessment_document_uploaded'
  | 'site_assessment_missing_info_requested'
  | 'site_assessment_missing_info_updated'
  | 'site_assessment_investigation_requested'
  | 'site_assessment_investigation_updated'
  | 'site_assessment_submitted'
  | 'site_assessment_resubmitted'
  | 'site_assessment_revision_created'
  | 'site_assessment_review_started'
  | 'site_assessment_revision_required'
  | 'site_assessment_accepted'
  | 'site_assessment_superseded'
  | 'site_assessment_requirements_revision_routed'
  | 'site_assessment_tamper_blocked'
  | 'architectural_design_package_created'
  | 'architectural_design_package_updated'
  | 'architectural_design_package_revision_created'
  | 'architectural_drawing_added'
  | 'architectural_drawing_updated'
  | 'architectural_drawing_revision_uploaded'
  | 'architectural_drawing_deleted'
  | 'architectural_design_submitted'
  | 'architectural_design_requirements_revision_routed'
  | 'architectural_design_tamper_blocked'
  | 'coordination_initiated'
  | 'coordination_specialist_requested'
  | 'coordination_specialist_assigned'
  | 'coordination_specialist_revoked'
  | 'coordination_specialist_permissions_updated'
  | 'coordination_document_uploaded'
  | 'coordination_document_revision_uploaded'
  | 'coordination_issue_created'
  | 'coordination_issue_updated'
  | 'coordination_issue_resolution_submitted'
  | 'coordination_issue_verified'
  | 'coordination_issue_resolved'
  | 'coordination_issue_routed_to_design'
  | 'coordination_issue_routed_to_requirements'
  | 'coordination_signoff_recorded'
  | 'coordination_signoff_invalidated'
  | 'coordination_tamper_blocked'
  | 'coordination_package_version_advanced';

export type ConsultationNotificationType =
  | 'CONSULTATION_REQUESTED'
  | 'CONSULTATION_SCHEDULED'
  | 'CONSULTATION_CONFIRMED'
  | 'CONSULTATION_DECLINED'
  | 'CONSULTATION_RESCHEDULE_REQUESTED'
  | 'CONSULTATION_RESCHEDULED'
  | 'CONSULTATION_CANCELLED'
  | 'CONSULTATION_COMPLETED'
  | 'CONSULTATION_ACTION_ITEM_ASSIGNED'
  | 'SITE_VISIT_SCHEDULED'
  | 'SITE_VISIT_RESCHEDULED'
  | 'SITE_VISIT_CANCELLED'
  | 'SITE_ASSESSMENT_SUBMITTED'
  | 'SITE_ASSESSMENT_RESUBMITTED'
  | 'SITE_ASSESSMENT_REVISION_REQUIRED'
  | 'SITE_ASSESSMENT_ACCEPTED'
  | 'SITE_ASSESSMENT_MISSING_INFO_REQUESTED'
  | 'SITE_ASSESSMENT_INVESTIGATION_REQUESTED'
  | 'SITE_ASSESSMENT_INVESTIGATION_UPDATED'
  | 'ARCHITECTURAL_DESIGN_SUBMITTED'
  | 'ARCHITECTURAL_DRAWING_REVISION_UPLOADED'
  | 'COORDINATION_INITIATED'
  | 'SPECIALIST_ASSIGNED'
  | 'SPECIALIST_ASSIGNMENT_REVOKED'
  | 'COORDINATION_DELIVERABLE_SUBMITTED'
  | 'COORDINATION_ISSUE_RESOLUTION_SUBMITTED'
  | 'COORDINATION_ISSUE_RESOLVED'
  | 'COORDINATION_SPECIALIST_ASSIGNED'
  | 'COORDINATION_SPECIALIST_REVOKED'
  | 'COORDINATION_DELIVERABLE_UPLOADED'
  | 'COORDINATION_ISSUE_ASSIGNED'
  | 'COORDINATION_ISSUE_UPDATED'
  | 'COORDINATION_SIGN_OFF_RECORDED'
  | 'COORDINATION_SIGN_OFF_RE_REVIEW_REQUIRED'
  | 'COORDINATION_ARCHITECTURAL_REVISION_REQUIRED';

export interface ConsultationRescheduleHistoryEntry {
  version: number;
  previousDate: string;
  previousStartTime: string;
  previousEndTime: string;
  previousTimezone: string;
  previousMode: ConsultationMode;
  proposedDate: string;
  proposedStartTime: string;
  proposedEndTime: string;
  proposedTimezone: string;
  proposedMode: ConsultationMode;
  reason: string;
  requestedByUserId: string;
  requestedByRole: 'customer' | 'architect' | 'admin';
  status: 'pending' | 'accepted' | 'superseded' | 'rejected';
  respondedByUserId?: string;
  respondedAt?: Date;
  createdAt: Date;
}

export interface ConsultationPendingReschedule {
  proposedDate: string;
  proposedStartTime: string;
  proposedEndTime: string;
  proposedTimezone: string;
  proposedMode: ConsultationMode;
  reason: string;
  requestedByUserId: string;
  requestedByRole: 'customer' | 'architect' | 'admin';
  requestedAt: Date;
}

export interface ConsultationActionItemEntity {
  id: string;
  title: string;
  description?: string;
  responsibleUserId: string;
  responsibleName: string;
  responsibleRole: 'customer' | 'architect';
  dueDate: string; // YYYY-MM-DD
  status: ActionItemStatus;
  progressNote?: string;
  updatedByUserId?: string;
  updatedAt?: Date;
  completedAt?: Date;
}

export interface ConsultationSupportingDocumentEntity {
  id: string;
  title: string;
  originalFileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  uploadedByUserId: string;
  uploadedByRole: 'customer' | 'architect' | 'admin';
  uploadedAt: Date;
  customerVisible: boolean;
}

export interface ConsultationAppointmentEntity {
  id: string;
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  engagementId: string;
  projectName: string;
  customerUserId: string;
  customerName?: string;
  architectUserId: string;
  architectName?: string;
  title: string;
  purpose: string;
  agenda?: string;
  consultationDate: string; // YYYY-MM-DD
  requestedDate: string; // R01 alias kept synchronized with consultationDate
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  requestedTimeSlot: string; // "HH:mm - HH:mm" synchronized with startTime/endTime
  timezone: string;
  meetingMode: ConsultationMode;
  meetingLocationOrNote?: string;
  visitCategory?: 'general_consultation' | 'site_assessment';
  assignedAssessorUserId?: string;
  assignedAssessorName?: string;
  siteLocation?: string;
  initiatedBy: 'customer' | 'architect';
  status: ConsultationStatus;
  decisionRemarks?: string;
  declinedReason?: string;
  cancellationReason?: string;
  cancelledByUserId?: string;
  cancelledAt?: Date;
  reschedulingHistory: ConsultationRescheduleHistoryEntry[];
  pendingReschedule?: ConsultationPendingReschedule | null;
  associatedRequirementsVersion?: number;
  discussionSummary?: string;
  architectNotes?: string;
  internalNotes?: string;
  capturedPreferences: string[];
  designExpectations: string[];
  functionalRequirements: string[];
  requiresBriefRevision: boolean;
  suggestedRevisionSummary?: string;
  actionItems: ConsultationActionItemEntity[];
  supportingDocuments: ConsultationSupportingDocumentEntity[];
  completedAt?: Date;
  completedByUserId?: string;
  createdByUserId: string;
  createdByRole: 'customer' | 'architect' | 'admin';
  lastUpdatedByUserId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CustomerVisibleConsultationView = Omit<ConsultationAppointmentEntity, 'internalNotes'>;

export interface ConsultationAuditLogEntry {
  id: string;
  tenantId: string;
  projectId: string;
  engagementId?: string;
  action: string;
  actorUserId: string;
  actorRole: string;
  reason?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
  occurredAt: Date;
}

export interface ConsultationNotificationItem {
  id: string;
  recipientUserId: string;
  recipientRole: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  readAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface ArchitectAuthorizedConsultationProject {
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  engagementId: string;
  engagementCode: string;
  customerUserId: string;
  customerName: string;
  architectUserId: string;
  projectName: string;
  location: string;
  propertyType: string;
  currentRequirementsVersion: number;
  architectPermissions: string[];
}

export interface ConsultationDetailView {
  consultation: ConsultationAppointmentEntity | CustomerVisibleConsultationView;
  auditHistory: ConsultationAuditLogEntry[];
  currentRequirementsVersion: number;
  engagementStatus: string;
}

export interface ConsultationScheduleListView {
  upcoming: Array<ConsultationAppointmentEntity | CustomerVisibleConsultationView>;
  past: Array<ConsultationAppointmentEntity | CustomerVisibleConsultationView>;
  all: Array<ConsultationAppointmentEntity | CustomerVisibleConsultationView>;
  notifications: ConsultationNotificationItem[];
}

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
  | 'consultation_completed';

export type ConsultationNotificationType =
  | 'CONSULTATION_REQUESTED'
  | 'CONSULTATION_SCHEDULED'
  | 'CONSULTATION_CONFIRMED'
  | 'CONSULTATION_DECLINED'
  | 'CONSULTATION_RESCHEDULE_REQUESTED'
  | 'CONSULTATION_RESCHEDULED'
  | 'CONSULTATION_CANCELLED'
  | 'CONSULTATION_COMPLETED'
  | 'CONSULTATION_ACTION_ITEM_ASSIGNED';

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

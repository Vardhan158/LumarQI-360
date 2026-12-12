import type {
  ArchitectAuthorizedConsultationProject,
  ConsultationAppointmentEntity,
  ConsultationAuditAction,
  ConsultationAuditLogEntry,
  ConsultationMode,
  ConsultationNotificationItem,
  ConsultationNotificationType,
} from './types.js';

export interface ConsultationAppointmentRepositoryPort {
  create(
    input: Omit<ConsultationAppointmentEntity, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ConsultationAppointmentEntity>;
  findById(consultationId: string): Promise<ConsultationAppointmentEntity | null>;
  save(entity: ConsultationAppointmentEntity): Promise<ConsultationAppointmentEntity>;
  listByProject(tenantId: string, projectId: string): Promise<ConsultationAppointmentEntity[]>;
  listByCustomer(customerUserId: string): Promise<ConsultationAppointmentEntity[]>;
  listByArchitect(
    architectUserId: string,
    filters?: { projectId?: string; status?: string }
  ): Promise<ConsultationAppointmentEntity[]>;
  findActiveForArchitectOnDate(
    architectUserId: string,
    consultationDate: string,
    excludeConsultationId?: string
  ): Promise<ConsultationAppointmentEntity[]>;
  findDuplicateBooking(input: {
    tenantId: string;
    projectId: string;
    consultationDate: string;
    startTime: string;
    endTime: string;
    excludeConsultationId?: string;
  }): Promise<ConsultationAppointmentEntity | null>;
}

export interface ResolvedConsultationProjectContext {
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  engagementId: string;
  engagementCode: string;
  engagementStatus: 'active' | 'replacement_pending' | 'replaced' | 'terminated' | 'completed';
  customerUserId: string;
  customerName: string;
  architectUserId: string;
  architectName: string;
  projectName: string;
  location: string;
  propertyType: string;
  currentRequirementsVersion: number;
  actorHasActiveMembership: boolean;
  actorPermissions: string[];
  actorRole: 'client' | 'architect' | 'admin';
}

export interface ConsultationProjectContextPort {
  resolveUserAccount(
    userId: string
  ): Promise<{ id: string; name: string; email: string; role: string; status: string } | null>;
  listAuthorizedArchitectProjects(
    architectUserId: string
  ): Promise<ArchitectAuthorizedConsultationProject[]>;
  listAuthorizedCustomerProjects(customerUserId: string): Promise<
    Array<{
      tenantId: string;
      projectId: string;
      customerProjectId: string;
      engagementId: string;
      engagementCode: string;
      architectUserId: string;
      architectName: string;
      projectName: string;
      location: string;
      currentRequirementsVersion: number;
    }>
  >;
  resolveProjectContext(input: {
    actorUserId: string;
    projectIdOrCanonicalId: string;
    tenantIdHint?: string;
    engagementIdHint?: string;
    requireActiveForMutation: boolean;
  }): Promise<ResolvedConsultationProjectContext>;
}

export interface ArchitectAvailabilityPort {
  assertArchitectAvailable(input: {
    architectUserId: string;
    consultationDate: string;
    meetingMode: ConsultationMode;
  }): Promise<void>;
}

export interface ConsultationAuditPort {
  record(input: {
    tenantId: string;
    projectId: string;
    engagementId?: string;
    action: ConsultationAuditAction;
    actorUserId: string;
    actorRole: string;
    reason?: string;
    notes?: string;
    metadata?: Record<string, unknown>;
    occurredAt: Date;
  }): Promise<ConsultationAuditLogEntry>;
  listByConsultation(
    tenantId: string,
    projectId: string,
    consultationId: string
  ): Promise<ConsultationAuditLogEntry[]>;
}

export interface ConsultationNotificationPort {
  notify(input: {
    recipientUserId: string;
    recipientRole: string;
    type: ConsultationNotificationType;
    title: string;
    message: string;
    metadata?: Record<string, unknown>;
  }): Promise<void>;
  listConsultationNotifications(recipientUserId: string): Promise<ConsultationNotificationItem[]>;
}

export interface StoredConsultationFileMetadata {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}

export interface ConsultationDocumentStoragePort {
  saveFile(input: {
    projectId: string;
    originalFileName: string;
    declaredMimeType: string;
    buffer: Buffer;
  }): Promise<StoredConsultationFileMetadata>;
  readFile(storageKey: string): Promise<Buffer>;
}

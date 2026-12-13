import { randomUUID } from 'node:crypto';
import { ConsultationPlanningDomainError } from '../domain/errors.js';
import type {
  ArchitectAvailabilityPort,
  ConsultationAppointmentRepositoryPort,
  ConsultationAuditPort,
  ConsultationDocumentStoragePort,
  ConsultationNotificationPort,
  ConsultationProjectContextPort,
  ResolvedConsultationProjectContext,
} from '../domain/ports.js';
import type {
  ActionItemStatus,
  ArchitectAuthorizedConsultationProject,
  ConsultationActionItemEntity,
  ConsultationAppointmentEntity,
  ConsultationDetailView,
  ConsultationMode,
  ConsultationNotificationItem,
  ConsultationScheduleListView,
  CustomerVisibleConsultationView,
} from '../domain/types.js';

const VALID_MODES = new Set<ConsultationMode>([
  'online',
  'office_meeting',
  'site_visit',
  'video',
  'in_person',
  'phone',
]);

const TERMINAL_STATUSES = new Set(['cancelled', 'declined', 'completed']);

function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
  );
}

function parseTimeToMinutes(timeStr: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(timeStr)) {
    return null;
  }
  const [hh, mm] = timeStr.split(':').map(Number);
  return hh * 60 + mm;
}

function assertValidTimeRange(startTime: string, endTime: string): void {
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);
  if (startMin === null || endMin === null) {
    throw new ConsultationPlanningDomainError(
      'Start time and end time must use valid 24-hour HH:mm format.',
      400,
      'INVALID_TIME_FORMAT'
    );
  }
  if (startMin >= endMin) {
    throw new ConsultationPlanningDomainError(
      'Consultation end time must be strictly after start time.',
      400,
      'INVALID_TIME_RANGE'
    );
  }
}

function assertValidTimezone(timezone: string): string {
  const trimmed = timezone.trim();
  if (!trimmed) {
    throw new ConsultationPlanningDomainError(
      'Consultation timezone is required.',
      400,
      'INVALID_TIMEZONE'
    );
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone: trimmed });
    return trimmed;
  } catch {
    throw new ConsultationPlanningDomainError(
      `Unsupported or invalid IANA timezone "${trimmed}".`,
      400,
      'INVALID_TIMEZONE'
    );
  }
}

function normalizeMode(mode?: string): ConsultationMode {
  const value = (mode || 'online').trim().toLowerCase() as ConsultationMode;
  if (!VALID_MODES.has(value)) {
    throw new ConsultationPlanningDomainError(
      `Unsupported consultation mode "${mode}".`,
      400,
      'INVALID_CONSULTATION_MODE'
    );
  }
  return value;
}

function resolveScheduleFields(input: {
  consultationDate?: string;
  requestedDate?: string;
  startTime?: string;
  endTime?: string;
  requestedTimeSlot?: string;
  timezone?: string;
  meetingMode?: string;
}): {
  consultationDate: string;
  startTime: string;
  endTime: string;
  requestedTimeSlot: string;
  timezone: string;
  meetingMode: ConsultationMode;
} {
  const consultationDate = (input.consultationDate || input.requestedDate || '').trim();
  if (!isValidIsoDate(consultationDate)) {
    throw new ConsultationPlanningDomainError(
      'Consultation date must be a valid YYYY-MM-DD calendar date.',
      400,
      'INVALID_CONSULTATION_DATE'
    );
  }

  let startTime = (input.startTime || '').trim();
  let endTime = (input.endTime || '').trim();

  if ((!startTime || !endTime) && input.requestedTimeSlot) {
    const match = /^(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/.exec(input.requestedTimeSlot.trim());
    if (match) {
      startTime = match[1];
      endTime = match[2];
    }
  }

  assertValidTimeRange(startTime, endTime);
  const timezone = assertValidTimezone(input.timezone || 'Asia/Kolkata');
  const meetingMode = normalizeMode(input.meetingMode);

  return {
    consultationDate,
    startTime,
    endTime,
    requestedTimeSlot: `${startTime} - ${endTime}`,
    timezone,
    meetingMode,
  };
}

function intervalsOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  const s1 = parseTimeToMinutes(aStart);
  const e1 = parseTimeToMinutes(aEnd);
  const s2 = parseTimeToMinutes(bStart);
  const e2 = parseTimeToMinutes(bEnd);
  if (s1 === null || e1 === null || s2 === null || e2 === null) {
    return false;
  }
  return s1 < e2 && s2 < e1;
}

function sanitizeForCustomer(
  entity: ConsultationAppointmentEntity
): CustomerVisibleConsultationView {
  const { supportingDocuments, ...rest } = entity;
  delete (rest as { internalNotes?: string }).internalNotes;
  return {
    ...(rest as Omit<ConsultationAppointmentEntity, 'internalNotes' | 'supportingDocuments'>),
    supportingDocuments: supportingDocuments.filter((doc) => doc.customerVisible !== false),
  };
}

function splitScheduleBuckets<
  T extends Pick<ConsultationAppointmentEntity, 'consultationDate' | 'status'>
>(items: T[]): { upcoming: T[]; past: T[] } {
  const todayIso = new Date().toISOString().slice(0, 10);
  const upcoming: T[] = [];
  const past: T[] = [];

  for (const item of items) {
    if (TERMINAL_STATUSES.has(item.status) || item.consultationDate < todayIso) {
      past.push(item);
    } else {
      upcoming.push(item);
    }
  }
  return { upcoming, past };
}

function normalizeStringList(values?: string[]): string[] {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.map((v) => v.trim()).filter(Boolean))];
}

export interface CreateConsultationInput {
  projectId: string;
  tenantId?: string;
  title?: string;
  purpose: string;
  agenda?: string;
  notes?: string;
  consultationDate?: string;
  requestedDate?: string;
  startTime?: string;
  endTime?: string;
  requestedTimeSlot?: string;
  timezone?: string;
  meetingMode?: string;
  meetingLocationOrNote?: string;
}

export interface ProposeRescheduleInput {
  proposedDate: string;
  proposedStartTime: string;
  proposedEndTime: string;
  proposedTimezone?: string;
  proposedMode?: string;
  reason: string;
}

export interface RecordConsultationNotesInput {
  discussionSummary?: string;
  architectNotes?: string;
  internalNotes?: string;
  capturedPreferences?: string[];
  designExpectations?: string[];
  functionalRequirements?: string[];
  requiresBriefRevision?: boolean;
  suggestedRevisionSummary?: string;
}

export interface CreateActionItemInput {
  title: string;
  description?: string;
  responsibleRole: 'customer' | 'architect';
  dueDate: string;
}

export interface UpdateActionItemInput {
  status: ActionItemStatus;
  progressNote?: string;
}

export class ConsultationPlanningService {
  constructor(
    private readonly repo: ConsultationAppointmentRepositoryPort,
    private readonly projectContext: ConsultationProjectContextPort,
    private readonly availabilityPort: ArchitectAvailabilityPort,
    private readonly auditPort: ConsultationAuditPort,
    private readonly notificationPort: ConsultationNotificationPort,
    private readonly documentStorage: ConsultationDocumentStoragePort
  ) {}

  private async assertNoScheduleConflict(input: {
    tenantId: string;
    projectId: string;
    architectUserId: string;
    consultationDate: string;
    startTime: string;
    endTime: string;
    excludeConsultationId?: string;
  }): Promise<void> {
    const duplicate = await this.repo.findDuplicateBooking({
      tenantId: input.tenantId,
      projectId: input.projectId,
      consultationDate: input.consultationDate,
      startTime: input.startTime,
      endTime: input.endTime,
      excludeConsultationId: input.excludeConsultationId,
    });
    if (duplicate) {
      throw new ConsultationPlanningDomainError(
        'A consultation for this project is already booked at the selected date and time.',
        409,
        'DUPLICATE_CONSULTATION_BOOKING'
      );
    }

    const activeOnDate = await this.repo.findActiveForArchitectOnDate(
      input.architectUserId,
      input.consultationDate,
      input.excludeConsultationId
    );

    const overlapping = activeOnDate.find((existing) =>
      intervalsOverlap(input.startTime, input.endTime, existing.startTime, existing.endTime)
    );
    if (overlapping) {
      throw new ConsultationPlanningDomainError(
        `Architect already has an overlapping consultation (${overlapping.startTime}–${overlapping.endTime}) on ${input.consultationDate}.`,
        409,
        'CONSULTATION_SLOT_CONFLICT',
        {
          conflictingConsultationId: overlapping.id,
          conflictingSlot: `${overlapping.startTime} - ${overlapping.endTime}`,
        }
      );
    }
  }

  private async requireConsultationWithContext(input: {
    actorUserId: string;
    consultationId: string;
    requireActiveForMutation: boolean;
  }): Promise<{
    consultation: ConsultationAppointmentEntity;
    ctx: ResolvedConsultationProjectContext;
  }> {
    const consultation = await this.repo.findById(input.consultationId);
    if (!consultation) {
      throw new ConsultationPlanningDomainError(
        'Consultation appointment not found.',
        404,
        'CONSULTATION_NOT_FOUND'
      );
    }

    const ctx = await this.projectContext.resolveProjectContext({
      actorUserId: input.actorUserId,
      projectIdOrCanonicalId: consultation.projectId,
      tenantIdHint: consultation.tenantId,
      engagementIdHint: consultation.engagementId,
      requireActiveForMutation: input.requireActiveForMutation,
    });

    return { consultation, ctx };
  }

  async listArchitectAuthorizedProjects(
    architectUserId: string
  ): Promise<ArchitectAuthorizedConsultationProject[]> {
    const account = await this.projectContext.resolveUserAccount(architectUserId);
    if (!account || account.role !== 'architect' || account.status !== 'active') {
      throw new ConsultationPlanningDomainError(
        'Active architect account required.',
        403,
        'FORBIDDEN_ROLE'
      );
    }
    return this.projectContext.listAuthorizedArchitectProjects(architectUserId);
  }

  async listCustomerAuthorizedProjects(customerUserId: string) {
    const account = await this.projectContext.resolveUserAccount(customerUserId);
    if (!account || account.role !== 'client' || account.status !== 'active') {
      throw new ConsultationPlanningDomainError(
        'Active customer account required.',
        403,
        'FORBIDDEN_ROLE'
      );
    }
    return this.projectContext.listAuthorizedCustomerProjects(customerUserId);
  }

  async listArchitectSchedule(
    architectUserId: string,
    filters?: { projectId?: string; status?: string }
  ): Promise<ConsultationScheduleListView> {
    const authorizedProjects = await this.listArchitectAuthorizedProjects(architectUserId);
    let scopedProjectId = filters?.projectId?.trim() || undefined;

    if (scopedProjectId) {
      const ctx = await this.projectContext.resolveProjectContext({
        actorUserId: architectUserId,
        projectIdOrCanonicalId: scopedProjectId,
        requireActiveForMutation: false,
      });
      scopedProjectId = ctx.projectId;
    }

    const authorizedEngagementIds = new Set(authorizedProjects.map((p) => p.engagementId));

    const [consultations, notifications] = await Promise.all([
      this.repo.listByArchitect(architectUserId, {
        projectId: scopedProjectId,
        status: filters?.status?.trim() || undefined,
      }),
      this.notificationPort.listConsultationNotifications(architectUserId),
    ]);

    const visibleConsultations = consultations.filter((c) =>
      authorizedEngagementIds.has(c.engagementId)
    );
    const { upcoming, past } = splitScheduleBuckets(visibleConsultations);

    return {
      upcoming,
      past,
      all: visibleConsultations,
      notifications,
    };
  }

  async listCustomerSchedule(
    customerUserId: string,
    filters?: { projectId?: string; status?: string }
  ): Promise<ConsultationScheduleListView> {
    const account = await this.projectContext.resolveUserAccount(customerUserId);
    if (!account || account.role !== 'client' || account.status !== 'active') {
      throw new ConsultationPlanningDomainError(
        'Active customer account required.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    let scopedProjectId = filters?.projectId?.trim() || undefined;
    if (scopedProjectId) {
      const ctx = await this.projectContext.resolveProjectContext({
        actorUserId: customerUserId,
        projectIdOrCanonicalId: scopedProjectId,
        requireActiveForMutation: false,
      });
      scopedProjectId = ctx.projectId;
    }

    const [rawList, notifications] = await Promise.all([
      this.repo.listByCustomer(customerUserId),
      this.notificationPort.listConsultationNotifications(customerUserId),
    ]);

    const filtered = rawList
      .filter((c) => (!scopedProjectId || c.projectId === scopedProjectId))
      .filter((c) => (!filters?.status || c.status === filters.status))
      .map(sanitizeForCustomer);

    const { upcoming, past } = splitScheduleBuckets(filtered);

    return {
      upcoming,
      past,
      all: filtered,
      notifications,
    };
  }

  async requestCustomerConsultation(
    customerUserId: string,
    input: CreateConsultationInput
  ): Promise<CustomerVisibleConsultationView> {
    const ctx = await this.projectContext.resolveProjectContext({
      actorUserId: customerUserId,
      projectIdOrCanonicalId: input.projectId,
      tenantIdHint: input.tenantId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'client') {
      throw new ConsultationPlanningDomainError(
        'Only the project owner can request customer consultations.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    const purpose = input.purpose?.trim();
    if (!purpose || purpose.length < 3) {
      throw new ConsultationPlanningDomainError(
        'Consultation purpose must be at least 3 characters.',
        400,
        'PURPOSE_REQUIRED'
      );
    }

    const title = (input.title?.trim() || purpose).slice(0, 160);
    const agenda = (input.agenda?.trim() || input.notes?.trim() || '').slice(0, 3000) || undefined;

    const schedule = resolveScheduleFields(input);

    await this.availabilityPort.assertArchitectAvailable({
      architectUserId: ctx.architectUserId,
      consultationDate: schedule.consultationDate,
      meetingMode: schedule.meetingMode,
    });

    await this.assertNoScheduleConflict({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      architectUserId: ctx.architectUserId,
      consultationDate: schedule.consultationDate,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
    });

    const created = await this.repo.create({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      customerProjectId: ctx.customerProjectId,
      engagementId: ctx.engagementId,
      projectName: ctx.projectName,
      customerUserId: ctx.customerUserId,
      customerName: ctx.customerName,
      architectUserId: ctx.architectUserId,
      architectName: ctx.architectName,
      title,
      purpose,
      agenda,
      consultationDate: schedule.consultationDate,
      requestedDate: schedule.consultationDate,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      requestedTimeSlot: schedule.requestedTimeSlot,
      timezone: schedule.timezone,
      meetingMode: schedule.meetingMode,
      meetingLocationOrNote: input.meetingLocationOrNote?.trim() || undefined,
      visitCategory: 'general_consultation',
      initiatedBy: 'customer',
      status: 'requested',
      reschedulingHistory: [],
      pendingReschedule: null,
      associatedRequirementsVersion: ctx.currentRequirementsVersion,
      capturedPreferences: [],
      designExpectations: [],
      functionalRequirements: [],
      requiresBriefRevision: false,
      actionItems: [],
      supportingDocuments: [],
      createdByUserId: customerUserId,
      createdByRole: 'customer',
      lastUpdatedByUserId: customerUserId,
    });

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'consultation_requested',
        actorUserId: customerUserId,
        actorRole: 'customer',
        notes: `${title} (${schedule.consultationDate} ${schedule.requestedTimeSlot} ${schedule.timezone})`,
        metadata: {
          consultationId: created.id,
          meetingMode: schedule.meetingMode,
          associatedRequirementsVersion: ctx.currentRequirementsVersion,
        },
        occurredAt: new Date(),
      }),
      this.notificationPort.notify({
        recipientUserId: ctx.architectUserId,
        recipientRole: 'architect',
        type: 'CONSULTATION_REQUESTED',
        title: `Consultation requested: ${ctx.projectName}`,
        message: `${ctx.customerName} requested "${title}" on ${schedule.consultationDate} (${schedule.requestedTimeSlot} ${schedule.timezone}).`,
        metadata: {
          consultationId: created.id,
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
          engagementId: ctx.engagementId,
        },
      }),
    ]);

    return sanitizeForCustomer(created);
  }

  async scheduleArchitectConsultation(
    architectUserId: string,
    input: CreateConsultationInput
  ): Promise<ConsultationAppointmentEntity> {
    const ctx = await this.projectContext.resolveProjectContext({
      actorUserId: architectUserId,
      projectIdOrCanonicalId: input.projectId,
      tenantIdHint: input.tenantId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can directly schedule architect consultations.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    const purpose = input.purpose?.trim();
    if (!purpose || purpose.length < 3) {
      throw new ConsultationPlanningDomainError(
        'Consultation purpose must be at least 3 characters.',
        400,
        'PURPOSE_REQUIRED'
      );
    }

    const title = (input.title?.trim() || purpose).slice(0, 160);
    const agenda = (input.agenda?.trim() || input.notes?.trim() || '').slice(0, 3000) || undefined;

    const schedule = resolveScheduleFields(input);

    await this.availabilityPort.assertArchitectAvailable({
      architectUserId: ctx.architectUserId,
      consultationDate: schedule.consultationDate,
      meetingMode: schedule.meetingMode,
    });

    await this.assertNoScheduleConflict({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      architectUserId: ctx.architectUserId,
      consultationDate: schedule.consultationDate,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
    });

    const created = await this.repo.create({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      customerProjectId: ctx.customerProjectId,
      engagementId: ctx.engagementId,
      projectName: ctx.projectName,
      customerUserId: ctx.customerUserId,
      customerName: ctx.customerName,
      architectUserId: ctx.architectUserId,
      architectName: ctx.architectName,
      title,
      purpose,
      agenda,
      consultationDate: schedule.consultationDate,
      requestedDate: schedule.consultationDate,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      requestedTimeSlot: schedule.requestedTimeSlot,
      timezone: schedule.timezone,
      meetingMode: schedule.meetingMode,
      meetingLocationOrNote: input.meetingLocationOrNote?.trim() || undefined,
      visitCategory: 'general_consultation',
      initiatedBy: 'architect',
      status: 'confirmed',
      reschedulingHistory: [],
      pendingReschedule: null,
      associatedRequirementsVersion: ctx.currentRequirementsVersion,
      capturedPreferences: [],
      designExpectations: [],
      functionalRequirements: [],
      requiresBriefRevision: false,
      actionItems: [],
      supportingDocuments: [],
      createdByUserId: architectUserId,
      createdByRole: 'architect',
      lastUpdatedByUserId: architectUserId,
    });

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'consultation_scheduled',
        actorUserId: architectUserId,
        actorRole: 'architect',
        notes: `${title} (${schedule.consultationDate} ${schedule.requestedTimeSlot} ${schedule.timezone})`,
        metadata: {
          consultationId: created.id,
          meetingMode: schedule.meetingMode,
          associatedRequirementsVersion: ctx.currentRequirementsVersion,
        },
        occurredAt: new Date(),
      }),
      this.notificationPort.notify({
        recipientUserId: ctx.customerUserId,
        recipientRole: 'client',
        type: 'CONSULTATION_SCHEDULED',
        title: `Consultation scheduled: ${ctx.projectName}`,
        message: `${ctx.architectName} scheduled "${title}" on ${schedule.consultationDate} (${schedule.requestedTimeSlot} ${schedule.timezone}).`,
        metadata: {
          consultationId: created.id,
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
          engagementId: ctx.engagementId,
        },
      }),
    ]);

    return created;
  }

  async getConsultationDetail(
    actorUserId: string,
    consultationId: string
  ): Promise<ConsultationDetailView> {
    const { consultation, ctx } = await this.requireConsultationWithContext({
      actorUserId,
      consultationId,
      requireActiveForMutation: false,
    });

    const auditHistory = await this.auditPort.listByConsultation(
      ctx.tenantId,
      ctx.projectId,
      consultation.id
    );

    return {
      consultation:
        ctx.actorRole === 'client' ? sanitizeForCustomer(consultation) : consultation,
      auditHistory,
      currentRequirementsVersion: ctx.currentRequirementsVersion,
      engagementStatus: ctx.engagementStatus,
    };
  }

  async confirmConsultation(
    architectUserId: string,
    consultationId: string,
    remarks?: string
  ): Promise<ConsultationAppointmentEntity> {
    const { consultation, ctx } = await this.requireConsultationWithContext({
      actorUserId: architectUserId,
      consultationId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can confirm a consultation request.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    if (consultation.status !== 'requested') {
      throw new ConsultationPlanningDomainError(
        `Cannot confirm consultation in "${consultation.status}" status.`,
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    await this.availabilityPort.assertArchitectAvailable({
      architectUserId: ctx.architectUserId,
      consultationDate: consultation.consultationDate,
      meetingMode: consultation.meetingMode,
    });

    await this.assertNoScheduleConflict({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      architectUserId: ctx.architectUserId,
      consultationDate: consultation.consultationDate,
      startTime: consultation.startTime,
      endTime: consultation.endTime,
      excludeConsultationId: consultation.id,
    });

    const updated = await this.repo.save({
      ...consultation,
      status: 'confirmed',
      decisionRemarks: remarks?.trim() || consultation.decisionRemarks,
      lastUpdatedByUserId: architectUserId,
    });

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'consultation_confirmed',
        actorUserId: architectUserId,
        actorRole: 'architect',
        notes: remarks?.trim() || 'Consultation confirmed by architect',
        metadata: { consultationId: updated.id },
        occurredAt: new Date(),
      }),
      this.notificationPort.notify({
        recipientUserId: ctx.customerUserId,
        recipientRole: 'client',
        type: 'CONSULTATION_CONFIRMED',
        title: `Consultation confirmed: ${ctx.projectName}`,
        message: `${ctx.architectName} confirmed "${updated.title}" for ${updated.consultationDate} (${updated.requestedTimeSlot}).`,
        metadata: {
          consultationId: updated.id,
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
        },
      }),
    ]);

    return updated;
  }

  async declineConsultation(
    architectUserId: string,
    consultationId: string,
    reason: string
  ): Promise<ConsultationAppointmentEntity> {
    const trimmedReason = reason?.trim();
    if (!trimmedReason || trimmedReason.length < 5) {
      throw new ConsultationPlanningDomainError(
        'A decline reason of at least 5 characters is required.',
        400,
        'DECLINE_REASON_REQUIRED'
      );
    }

    const { consultation, ctx } = await this.requireConsultationWithContext({
      actorUserId: architectUserId,
      consultationId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can decline a consultation request.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    if (consultation.status !== 'requested') {
      throw new ConsultationPlanningDomainError(
        `Cannot decline consultation in "${consultation.status}" status.`,
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    const updated = await this.repo.save({
      ...consultation,
      status: 'declined',
      declinedReason: trimmedReason,
      decisionRemarks: trimmedReason,
      pendingReschedule: null,
      lastUpdatedByUserId: architectUserId,
    });

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'consultation_declined',
        actorUserId: architectUserId,
        actorRole: 'architect',
        reason: trimmedReason,
        metadata: { consultationId: updated.id },
        occurredAt: new Date(),
      }),
      this.notificationPort.notify({
        recipientUserId: ctx.customerUserId,
        recipientRole: 'client',
        type: 'CONSULTATION_DECLINED',
        title: `Consultation declined: ${ctx.projectName}`,
        message: `${ctx.architectName} declined "${updated.title}". Reason: ${trimmedReason}`,
        metadata: {
          consultationId: updated.id,
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
        },
      }),
    ]);

    return updated;
  }

  async proposeReschedule(
    actorUserId: string,
    consultationId: string,
    input: ProposeRescheduleInput
  ): Promise<ConsultationAppointmentEntity | CustomerVisibleConsultationView> {
    const reason = input.reason?.trim();
    if (!reason || reason.length < 5) {
      throw new ConsultationPlanningDomainError(
        'Rescheduling reason must be at least 5 characters.',
        400,
        'RESCHEDULE_REASON_REQUIRED'
      );
    }

    const { consultation, ctx } = await this.requireConsultationWithContext({
      actorUserId,
      consultationId,
      requireActiveForMutation: true,
    });

    if (TERMINAL_STATUSES.has(consultation.status)) {
      throw new ConsultationPlanningDomainError(
        `Cannot reschedule a consultation in "${consultation.status}" status.`,
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    const proposedSchedule = resolveScheduleFields({
      consultationDate: input.proposedDate,
      startTime: input.proposedStartTime,
      endTime: input.proposedEndTime,
      timezone: input.proposedTimezone || consultation.timezone,
      meetingMode: input.proposedMode || consultation.meetingMode,
    });

    await this.availabilityPort.assertArchitectAvailable({
      architectUserId: ctx.architectUserId,
      consultationDate: proposedSchedule.consultationDate,
      meetingMode: proposedSchedule.meetingMode,
    });

    await this.assertNoScheduleConflict({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      architectUserId: ctx.architectUserId,
      consultationDate: proposedSchedule.consultationDate,
      startTime: proposedSchedule.startTime,
      endTime: proposedSchedule.endTime,
      excludeConsultationId: consultation.id,
    });

    const actorRoleMapped: 'customer' | 'architect' | 'admin' =
      ctx.actorRole === 'client' ? 'customer' : ctx.actorRole;

    const now = new Date();
    const updatedHistory = consultation.reschedulingHistory.map((entry) =>
      entry.status === 'pending'
        ? { ...entry, status: 'superseded' as const, respondedByUserId: actorUserId, respondedAt: now }
        : entry
    );

    const nextVersion = updatedHistory.length + 1;
    updatedHistory.push({
      version: nextVersion,
      previousDate: consultation.consultationDate,
      previousStartTime: consultation.startTime,
      previousEndTime: consultation.endTime,
      previousTimezone: consultation.timezone,
      previousMode: consultation.meetingMode,
      proposedDate: proposedSchedule.consultationDate,
      proposedStartTime: proposedSchedule.startTime,
      proposedEndTime: proposedSchedule.endTime,
      proposedTimezone: proposedSchedule.timezone,
      proposedMode: proposedSchedule.meetingMode,
      reason,
      requestedByUserId: actorUserId,
      requestedByRole: actorRoleMapped,
      status: 'pending',
      createdAt: now,
    });

    const updated = await this.repo.save({
      ...consultation,
      status: 'reschedule_requested',
      reschedulingHistory: updatedHistory,
      pendingReschedule: {
        proposedDate: proposedSchedule.consultationDate,
        proposedStartTime: proposedSchedule.startTime,
        proposedEndTime: proposedSchedule.endTime,
        proposedTimezone: proposedSchedule.timezone,
        proposedMode: proposedSchedule.meetingMode,
        reason,
        requestedByUserId: actorUserId,
        requestedByRole: actorRoleMapped,
        requestedAt: now,
      },
      lastUpdatedByUserId: actorUserId,
    });

    const recipientUserId =
      ctx.actorRole === 'client' ? ctx.architectUserId : ctx.customerUserId;
    const recipientRole = ctx.actorRole === 'client' ? 'architect' : 'client';

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'consultation_reschedule_requested',
        actorUserId,
        actorRole: actorRoleMapped,
        reason,
        notes: `Proposed ${proposedSchedule.consultationDate} ${proposedSchedule.requestedTimeSlot} (${proposedSchedule.timezone})`,
        metadata: { consultationId: updated.id, version: nextVersion },
        occurredAt: now,
      }),
      this.notificationPort.notify({
        recipientUserId,
        recipientRole,
        type: 'CONSULTATION_RESCHEDULE_REQUESTED',
        title: `Reschedule requested: ${ctx.projectName}`,
        message: `New slot proposed for "${updated.title}": ${proposedSchedule.consultationDate} (${proposedSchedule.requestedTimeSlot} ${proposedSchedule.timezone}). Reason: ${reason}`,
        metadata: {
          consultationId: updated.id,
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
        },
      }),
    ]);

    return ctx.actorRole === 'client' ? sanitizeForCustomer(updated) : updated;
  }

  async respondToReschedule(
    actorUserId: string,
    consultationId: string,
    input: { decision: 'accept' | 'reject'; remarks?: string }
  ): Promise<ConsultationAppointmentEntity | CustomerVisibleConsultationView> {
    const { consultation, ctx } = await this.requireConsultationWithContext({
      actorUserId,
      consultationId,
      requireActiveForMutation: true,
    });

    if (consultation.status !== 'reschedule_requested' || !consultation.pendingReschedule) {
      throw new ConsultationPlanningDomainError(
        'There is no pending reschedule proposal to respond to.',
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    if (consultation.pendingReschedule.requestedByUserId === actorUserId) {
      throw new ConsultationPlanningDomainError(
        'The counterparty must review and accept or reject this reschedule proposal.',
        403,
        'RESCHEDULE_SELF_APPROVAL_FORBIDDEN'
      );
    }

    const pending = consultation.pendingReschedule;
    const now = new Date();
    const actorRoleMapped: 'customer' | 'architect' | 'admin' =
      ctx.actorRole === 'client' ? 'customer' : ctx.actorRole;

    if (input.decision === 'accept') {
      await this.availabilityPort.assertArchitectAvailable({
        architectUserId: ctx.architectUserId,
        consultationDate: pending.proposedDate,
        meetingMode: pending.proposedMode,
      });

      await this.assertNoScheduleConflict({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        architectUserId: ctx.architectUserId,
        consultationDate: pending.proposedDate,
        startTime: pending.proposedStartTime,
        endTime: pending.proposedEndTime,
        excludeConsultationId: consultation.id,
      });

      const updatedHistory = consultation.reschedulingHistory.map((entry) =>
        entry.status === 'pending'
          ? { ...entry, status: 'accepted' as const, respondedByUserId: actorUserId, respondedAt: now }
          : entry
      );

      const updated = await this.repo.save({
        ...consultation,
        consultationDate: pending.proposedDate,
        requestedDate: pending.proposedDate,
        startTime: pending.proposedStartTime,
        endTime: pending.proposedEndTime,
        requestedTimeSlot: `${pending.proposedStartTime} - ${pending.proposedEndTime}`,
        timezone: pending.proposedTimezone,
        meetingMode: pending.proposedMode,
        status: 'rescheduled',
        pendingReschedule: null,
        reschedulingHistory: updatedHistory,
        decisionRemarks: input.remarks?.trim() || consultation.decisionRemarks,
        lastUpdatedByUserId: actorUserId,
      });

      await Promise.all([
        this.auditPort.record({
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
          engagementId: ctx.engagementId,
          action:
            updated.visitCategory === 'site_assessment'
              ? 'site_visit_rescheduled'
              : 'consultation_rescheduled',
          actorUserId,
          actorRole: actorRoleMapped,
          notes: `Rescheduled to ${updated.consultationDate} ${updated.requestedTimeSlot} (${updated.timezone})`,
          metadata: { consultationId: updated.id, visitCategory: updated.visitCategory },
          occurredAt: now,
        }),
        this.notificationPort.notify({
          recipientUserId: pending.requestedByUserId,
          recipientRole: pending.requestedByRole === 'customer' ? 'client' : pending.requestedByRole,
          type:
            updated.visitCategory === 'site_assessment'
              ? 'SITE_VISIT_RESCHEDULED'
              : 'CONSULTATION_RESCHEDULED',
          title:
            updated.visitCategory === 'site_assessment'
              ? `Site visit rescheduled: ${ctx.projectName}`
              : `Reschedule accepted: ${ctx.projectName}`,
          message: `"${updated.title}" is now rescheduled to ${updated.consultationDate} (${updated.requestedTimeSlot} ${updated.timezone}).`,
          metadata: {
            consultationId: updated.id,
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
          },
        }),
      ]);

      return ctx.actorRole === 'client' ? sanitizeForCustomer(updated) : updated;
    }

    const updatedHistory = consultation.reschedulingHistory.map((entry) =>
      entry.status === 'pending'
        ? { ...entry, status: 'rejected' as const, respondedByUserId: actorUserId, respondedAt: now }
        : entry
    );

    const hadAcceptedHistory = consultation.reschedulingHistory.some(
      (entry) => entry.status === 'accepted'
    );
    const restoredStatus =
      consultation.initiatedBy === 'architect' || hadAcceptedHistory || Boolean(consultation.decisionRemarks)
        ? 'confirmed'
        : 'requested';

    const updated = await this.repo.save({
      ...consultation,
      status: restoredStatus,
      pendingReschedule: null,
      reschedulingHistory: updatedHistory,
      decisionRemarks: input.remarks?.trim() || consultation.decisionRemarks,
      lastUpdatedByUserId: actorUserId,
    });

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'consultation_reschedule_requested',
        actorUserId,
        actorRole: actorRoleMapped,
        reason: input.remarks?.trim() || 'Reschedule proposal declined',
        notes: `Reschedule rejected; consultation remains at ${updated.consultationDate} ${updated.requestedTimeSlot}`,
        metadata: { consultationId: updated.id, decision: 'rejected' },
        occurredAt: now,
      }),
      this.notificationPort.notify({
        recipientUserId: pending.requestedByUserId,
        recipientRole: pending.requestedByRole === 'customer' ? 'client' : pending.requestedByRole,
        type: 'CONSULTATION_RESCHEDULE_REQUESTED',
        title: `Reschedule declined: ${ctx.projectName}`,
        message: `The proposed reschedule for "${updated.title}" was declined. Consultation stays on ${updated.consultationDate} (${updated.requestedTimeSlot}).`,
        metadata: {
          consultationId: updated.id,
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
        },
      }),
    ]);

    return ctx.actorRole === 'client' ? sanitizeForCustomer(updated) : updated;
  }

  async cancelConsultation(
    actorUserId: string,
    consultationId: string,
    reason: string
  ): Promise<ConsultationAppointmentEntity | CustomerVisibleConsultationView> {
    const trimmedReason = reason?.trim();
    if (!trimmedReason || trimmedReason.length < 5) {
      throw new ConsultationPlanningDomainError(
        'Cancellation reason must be at least 5 characters.',
        400,
        'CANCELLATION_REASON_REQUIRED'
      );
    }

    const { consultation, ctx } = await this.requireConsultationWithContext({
      actorUserId,
      consultationId,
      requireActiveForMutation: true,
    });

    if (TERMINAL_STATUSES.has(consultation.status)) {
      throw new ConsultationPlanningDomainError(
        `Cannot cancel consultation in "${consultation.status}" status.`,
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    const now = new Date();
    const updatedHistory = consultation.reschedulingHistory.map((entry) =>
      entry.status === 'pending'
        ? { ...entry, status: 'superseded' as const, respondedByUserId: actorUserId, respondedAt: now }
        : entry
    );

    const updated = await this.repo.save({
      ...consultation,
      status: 'cancelled',
      cancellationReason: trimmedReason,
      cancelledByUserId: actorUserId,
      cancelledAt: now,
      pendingReschedule: null,
      reschedulingHistory: updatedHistory,
      lastUpdatedByUserId: actorUserId,
    });

    const actorRoleMapped: 'customer' | 'architect' | 'admin' =
      ctx.actorRole === 'client' ? 'customer' : ctx.actorRole;
    const recipientUserId =
      ctx.actorRole === 'client' ? ctx.architectUserId : ctx.customerUserId;
    const recipientRole = ctx.actorRole === 'client' ? 'architect' : 'client';

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action:
          updated.visitCategory === 'site_assessment'
            ? 'site_visit_cancelled'
            : 'consultation_cancelled',
        actorUserId,
        actorRole: actorRoleMapped,
        reason: trimmedReason,
        metadata: { consultationId: updated.id, visitCategory: updated.visitCategory },
        occurredAt: now,
      }),
      this.notificationPort.notify({
        recipientUserId,
        recipientRole,
        type:
          updated.visitCategory === 'site_assessment'
            ? 'SITE_VISIT_CANCELLED'
            : 'CONSULTATION_CANCELLED',
        title:
          updated.visitCategory === 'site_assessment'
            ? `Site visit cancelled: ${ctx.projectName}`
            : `Consultation cancelled: ${ctx.projectName}`,
        message: `"${updated.title}" scheduled for ${updated.consultationDate} was cancelled. Reason: ${trimmedReason}`,
        metadata: {
          consultationId: updated.id,
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
        },
      }),
    ]);

    return ctx.actorRole === 'client' ? sanitizeForCustomer(updated) : updated;
  }

  async recordConsultationNotes(
    architectUserId: string,
    consultationId: string,
    input: RecordConsultationNotesInput
  ): Promise<ConsultationAppointmentEntity> {
    const { consultation, ctx } = await this.requireConsultationWithContext({
      actorUserId: architectUserId,
      consultationId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can record consultation notes and preferences.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    if (consultation.status === 'cancelled' || consultation.status === 'declined') {
      throw new ConsultationPlanningDomainError(
        `Cannot record consultation notes on a ${consultation.status} consultation.`,
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    const updated = await this.repo.save({
      ...consultation,
      associatedRequirementsVersion: ctx.currentRequirementsVersion,
      discussionSummary:
        input.discussionSummary !== undefined
          ? input.discussionSummary.trim() || undefined
          : consultation.discussionSummary,
      architectNotes:
        input.architectNotes !== undefined
          ? input.architectNotes.trim() || undefined
          : consultation.architectNotes,
      internalNotes:
        input.internalNotes !== undefined
          ? input.internalNotes.trim() || undefined
          : consultation.internalNotes,
      capturedPreferences:
        input.capturedPreferences !== undefined
          ? normalizeStringList(input.capturedPreferences)
          : consultation.capturedPreferences,
      designExpectations:
        input.designExpectations !== undefined
          ? normalizeStringList(input.designExpectations)
          : consultation.designExpectations,
      functionalRequirements:
        input.functionalRequirements !== undefined
          ? normalizeStringList(input.functionalRequirements)
          : consultation.functionalRequirements,
      requiresBriefRevision:
        input.requiresBriefRevision !== undefined
          ? Boolean(input.requiresBriefRevision)
          : consultation.requiresBriefRevision,
      suggestedRevisionSummary:
        input.suggestedRevisionSummary !== undefined
          ? input.suggestedRevisionSummary.trim() || undefined
          : consultation.suggestedRevisionSummary,
      lastUpdatedByUserId: architectUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'consultation_notes_recorded',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Consultation notes updated (linked to brief v${ctx.currentRequirementsVersion})`,
      metadata: {
        consultationId: updated.id,
        associatedRequirementsVersion: ctx.currentRequirementsVersion,
        requiresBriefRevision: updated.requiresBriefRevision,
      },
      occurredAt: new Date(),
    });

    return updated;
  }

  async createActionItem(
    architectUserId: string,
    consultationId: string,
    input: CreateActionItemInput
  ): Promise<ConsultationAppointmentEntity> {
    const { consultation, ctx } = await this.requireConsultationWithContext({
      actorUserId: architectUserId,
      consultationId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can create consultation action items.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    if (consultation.status === 'cancelled' || consultation.status === 'declined') {
      throw new ConsultationPlanningDomainError(
        `Cannot create action items on a ${consultation.status} consultation.`,
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    if (!isValidIsoDate(input.dueDate)) {
      throw new ConsultationPlanningDomainError(
        'Action item due date must be a valid YYYY-MM-DD date.',
        400,
        'INVALID_DUE_DATE'
      );
    }

    const responsibleUserId =
      input.responsibleRole === 'customer' ? ctx.customerUserId : ctx.architectUserId;
    const responsibleName =
      input.responsibleRole === 'customer' ? ctx.customerName : ctx.architectName;

    const now = new Date();
    const newItem: ConsultationActionItemEntity = {
      id: randomUUID(),
      title: input.title.trim(),
      description: input.description?.trim() || undefined,
      responsibleUserId,
      responsibleName,
      responsibleRole: input.responsibleRole,
      dueDate: input.dueDate,
      status: 'pending',
      updatedByUserId: architectUserId,
      updatedAt: now,
    };

    const updated = await this.repo.save({
      ...consultation,
      actionItems: [...consultation.actionItems, newItem],
      lastUpdatedByUserId: architectUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'consultation_action_item_created',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Action item "${newItem.title}" assigned to ${newItem.responsibleRole} due ${newItem.dueDate}`,
      metadata: {
        consultationId: updated.id,
        actionItemId: newItem.id,
        responsibleRole: newItem.responsibleRole,
      },
      occurredAt: now,
    });

    if (newItem.responsibleRole === 'customer') {
      await this.notificationPort.notify({
        recipientUserId: ctx.customerUserId,
        recipientRole: 'client',
        type: 'CONSULTATION_ACTION_ITEM_ASSIGNED',
        title: `Action item assigned: ${ctx.projectName}`,
        message: `${ctx.architectName} assigned you "${newItem.title}" (due ${newItem.dueDate}) from consultation "${updated.title}".`,
        metadata: {
          consultationId: updated.id,
          actionItemId: newItem.id,
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
        },
      });
    }

    return updated;
  }

  async updateActionItem(
    actorUserId: string,
    consultationId: string,
    actionItemId: string,
    input: UpdateActionItemInput
  ): Promise<ConsultationAppointmentEntity | CustomerVisibleConsultationView> {
    const { consultation, ctx } = await this.requireConsultationWithContext({
      actorUserId,
      consultationId,
      requireActiveForMutation: true,
    });

    if (consultation.status === 'cancelled' || consultation.status === 'declined') {
      throw new ConsultationPlanningDomainError(
        `Cannot update action items on a ${consultation.status} consultation.`,
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    const targetIndex = consultation.actionItems.findIndex((item) => item.id === actionItemId);
    if (targetIndex < 0) {
      throw new ConsultationPlanningDomainError(
        'Action item not found.',
        404,
        'ACTION_ITEM_NOT_FOUND'
      );
    }

    const existing = consultation.actionItems[targetIndex];
    if (ctx.actorRole === 'client' && existing.responsibleRole !== 'customer') {
      throw new ConsultationPlanningDomainError(
        'Forbidden: customers may only update action items assigned to them.',
        403,
        'FORBIDDEN_ACTION_ITEM_UPDATE'
      );
    }

    const now = new Date();
    const updatedItem: ConsultationActionItemEntity = {
      ...existing,
      status: input.status,
      progressNote:
        input.progressNote !== undefined
          ? input.progressNote.trim() || undefined
          : existing.progressNote,
      updatedByUserId: actorUserId,
      updatedAt: now,
      completedAt: input.status === 'completed' ? now : undefined,
    };

    const nextItems = consultation.actionItems.map((item, idx) =>
      idx === targetIndex ? updatedItem : item
    );

    const updated = await this.repo.save({
      ...consultation,
      actionItems: nextItems,
      lastUpdatedByUserId: actorUserId,
    });

    const actorRoleMapped: 'customer' | 'architect' | 'admin' =
      ctx.actorRole === 'client' ? 'customer' : ctx.actorRole;

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'consultation_action_item_updated',
      actorUserId,
      actorRole: actorRoleMapped,
      notes: `Action item "${updatedItem.title}" updated to ${updatedItem.status}`,
      metadata: {
        consultationId: updated.id,
        actionItemId: updatedItem.id,
        status: updatedItem.status,
      },
      occurredAt: now,
    });

    return ctx.actorRole === 'client' ? sanitizeForCustomer(updated) : updated;
  }

  async uploadSupportingDocument(
    actorUserId: string,
    consultationId: string,
    input: {
      title: string;
      originalFileName: string;
      declaredMimeType: string;
      buffer: Buffer;
      customerVisible?: boolean;
    }
  ): Promise<ConsultationAppointmentEntity | CustomerVisibleConsultationView> {
    const { consultation, ctx } = await this.requireConsultationWithContext({
      actorUserId,
      consultationId,
      requireActiveForMutation: true,
    });

    if (consultation.status === 'cancelled' || consultation.status === 'declined') {
      throw new ConsultationPlanningDomainError(
        `Cannot upload supporting documents to a ${consultation.status} consultation.`,
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    const stored = await this.documentStorage.saveFile({
      projectId: ctx.projectId,
      originalFileName: input.originalFileName,
      declaredMimeType: input.declaredMimeType,
      buffer: input.buffer,
    });

    const now = new Date();
    const actorRoleMapped: 'customer' | 'architect' | 'admin' =
      ctx.actorRole === 'client' ? 'customer' : ctx.actorRole;
    const customerVisible =
      ctx.actorRole === 'client' ? true : input.customerVisible ?? true;

    const docRecord = {
      id: randomUUID(),
      title: input.title.trim(),
      originalFileName: input.originalFileName,
      storageKey: stored.storageKey,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      sha256: stored.sha256,
      uploadedByUserId: actorUserId,
      uploadedByRole: actorRoleMapped,
      uploadedAt: now,
      customerVisible,
    };

    const updated = await this.repo.save({
      ...consultation,
      supportingDocuments: [...consultation.supportingDocuments, docRecord],
      lastUpdatedByUserId: actorUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'consultation_document_uploaded',
      actorUserId,
      actorRole: actorRoleMapped,
      notes: `Uploaded "${docRecord.title}" (${docRecord.mimeType})`,
      metadata: {
        consultationId: updated.id,
        documentId: docRecord.id,
        customerVisible,
      },
      occurredAt: now,
    });

    return ctx.actorRole === 'client' ? sanitizeForCustomer(updated) : updated;
  }

  async downloadSupportingDocument(
    actorUserId: string,
    consultationId: string,
    documentId: string
  ): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const { consultation, ctx } = await this.requireConsultationWithContext({
      actorUserId,
      consultationId,
      requireActiveForMutation: false,
    });

    const doc = consultation.supportingDocuments.find((item) => item.id === documentId);
    if (!doc) {
      throw new ConsultationPlanningDomainError(
        'Consultation document not found.',
        404,
        'DOCUMENT_NOT_FOUND'
      );
    }

    if (ctx.actorRole === 'client' && doc.customerVisible === false) {
      throw new ConsultationPlanningDomainError(
        'Forbidden: this internal consultation document is restricted.',
        403,
        'FORBIDDEN_DOCUMENT_ACCESS'
      );
    }

    const buffer = await this.documentStorage.readFile(doc.storageKey);
    return {
      fileName: doc.originalFileName,
      mimeType: doc.mimeType,
      buffer,
    };
  }

  async completeConsultation(
    architectUserId: string,
    consultationId: string,
    input?: RecordConsultationNotesInput
  ): Promise<ConsultationAppointmentEntity> {
    const { consultation, ctx } = await this.requireConsultationWithContext({
      actorUserId: architectUserId,
      consultationId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can mark a consultation completed.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    if (consultation.status !== 'confirmed' && consultation.status !== 'rescheduled') {
      throw new ConsultationPlanningDomainError(
        `Only confirmed or rescheduled consultations can be completed (current status: "${consultation.status}").`,
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    const discussionSummary = (
      input?.discussionSummary ?? consultation.discussionSummary ?? ''
    ).trim();

    if (discussionSummary.length < 10) {
      throw new ConsultationPlanningDomainError(
        'A consultation discussion summary of at least 10 characters must be recorded before completing this consultation.',
        400,
        'DISCUSSION_SUMMARY_REQUIRED'
      );
    }

    const now = new Date();
    const updated = await this.repo.save({
      ...consultation,
      status: 'completed',
      associatedRequirementsVersion:
        consultation.associatedRequirementsVersion ?? ctx.currentRequirementsVersion,
      discussionSummary,
      architectNotes:
        input?.architectNotes !== undefined
          ? input.architectNotes.trim() || undefined
          : consultation.architectNotes,
      internalNotes:
        input?.internalNotes !== undefined
          ? input.internalNotes.trim() || undefined
          : consultation.internalNotes,
      capturedPreferences:
        input?.capturedPreferences !== undefined
          ? normalizeStringList(input.capturedPreferences)
          : consultation.capturedPreferences,
      designExpectations:
        input?.designExpectations !== undefined
          ? normalizeStringList(input.designExpectations)
          : consultation.designExpectations,
      functionalRequirements:
        input?.functionalRequirements !== undefined
          ? normalizeStringList(input.functionalRequirements)
          : consultation.functionalRequirements,
      requiresBriefRevision:
        input?.requiresBriefRevision !== undefined
          ? Boolean(input.requiresBriefRevision)
          : consultation.requiresBriefRevision,
      suggestedRevisionSummary:
        input?.suggestedRevisionSummary !== undefined
          ? input.suggestedRevisionSummary.trim() || undefined
          : consultation.suggestedRevisionSummary,
      completedAt: now,
      completedByUserId: architectUserId,
      lastUpdatedByUserId: architectUserId,
    });

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'consultation_completed',
        actorUserId: architectUserId,
        actorRole: 'architect',
        notes: `Consultation completed (brief v${updated.associatedRequirementsVersion})`,
        metadata: {
          consultationId: updated.id,
          associatedRequirementsVersion: updated.associatedRequirementsVersion,
        },
        occurredAt: now,
      }),
      this.notificationPort.notify({
        recipientUserId: ctx.customerUserId,
        recipientRole: 'client',
        type: 'CONSULTATION_COMPLETED',
        title: `Consultation completed: ${ctx.projectName}`,
        message: `${ctx.architectName} marked "${updated.title}" completed and published the consultation summary.`,
        metadata: {
          consultationId: updated.id,
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
        },
      }),
    ]);

    return updated;
  }

  async listConsultationNotifications(
    userId: string
  ): Promise<ConsultationNotificationItem[]> {
    return this.notificationPort.listConsultationNotifications(userId);
  }
}

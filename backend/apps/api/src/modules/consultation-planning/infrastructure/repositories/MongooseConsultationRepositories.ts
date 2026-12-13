import mongoose from 'mongoose';
import { ConsultationPlanningDomainError } from '../../domain/errors.js';
import type { ConsultationAppointmentRepositoryPort } from '../../domain/ports.js';
import type { ConsultationAppointmentEntity } from '../../domain/types.js';
import {
  ConsultationAppointmentModel,
  type ConsultationAppointmentDocument,
} from '../models/ConsultationAppointmentModel.js';

const ACTIVE_SLOT_STATUSES = [
  'requested',
  'confirmed',
  'reschedule_requested',
  'rescheduled',
] as const;

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  );
}

function getUtcEpochMinutes(dateStr: string, timeStr: string, timeZone: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  const targetTime = Date.UTC(year, month - 1, day, hour, minute);

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric',
    hour12: false
  });

  let guessEpoch = targetTime;
  for (let i = 0; i < 3; i++) {
    const parts = formatter.formatToParts(new Date(guessEpoch));
    const p: Record<string, string> = {};
    for (const part of parts) p[part.type] = part.value;

    let h = parseInt(p.hour, 10);
    if (h === 24) h = 0;

    const guessLocalTime = Date.UTC(
      parseInt(p.year, 10),
      parseInt(p.month, 10) - 1,
      parseInt(p.day, 10),
      h,
      parseInt(p.minute, 10)
    );
    const diff = targetTime - guessLocalTime;
    if (diff === 0) break;
    guessEpoch += diff;
  }
  return Math.floor(guessEpoch / 60000);
}

function mapConsultation(doc: ConsultationAppointmentDocument): ConsultationAppointmentEntity {
  const plain = doc.toObject<ConsultationAppointmentDocument & { _id: unknown }>({
    flattenMaps: true,
    virtuals: false,
  });

  return {
    id: String(plain._id),
    tenantId: plain.tenantId,
    projectId: plain.projectId,
    customerProjectId: plain.customerProjectId,
    engagementId: plain.engagementId,
    projectName: plain.projectName,
    customerUserId: plain.customerUserId,
    customerName: plain.customerName,
    architectUserId: plain.architectUserId,
    architectName: plain.architectName,
    title: plain.title,
    purpose: plain.purpose,
    agenda: plain.agenda,
    consultationDate: plain.consultationDate,
    requestedDate: plain.requestedDate,
    startTime: plain.startTime,
    endTime: plain.endTime,
    requestedTimeSlot: plain.requestedTimeSlot,
    timezone: plain.timezone,
    meetingMode: plain.meetingMode,
    meetingLocationOrNote: plain.meetingLocationOrNote,
    visitCategory: plain.visitCategory || 'general_consultation',
    assignedAssessorUserId: plain.assignedAssessorUserId,
    assignedAssessorName: plain.assignedAssessorName,
    siteLocation: plain.siteLocation,
    initiatedBy: plain.initiatedBy,
    status: plain.status,
    decisionRemarks: plain.decisionRemarks,
    declinedReason: plain.declinedReason,
    cancellationReason: plain.cancellationReason,
    cancelledByUserId: plain.cancelledByUserId,
    cancelledAt: plain.cancelledAt,
    reschedulingHistory: Array.isArray(plain.reschedulingHistory)
      ? plain.reschedulingHistory.map((h) => ({ ...h }))
      : [],
    pendingReschedule: plain.pendingReschedule ? { ...plain.pendingReschedule } : null,
    associatedRequirementsVersion: plain.associatedRequirementsVersion,
    discussionSummary: plain.discussionSummary,
    architectNotes: plain.architectNotes,
    internalNotes: plain.internalNotes,
    capturedPreferences: Array.isArray(plain.capturedPreferences)
      ? [...plain.capturedPreferences]
      : [],
    designExpectations: Array.isArray(plain.designExpectations)
      ? [...plain.designExpectations]
      : [],
    functionalRequirements: Array.isArray(plain.functionalRequirements)
      ? [...plain.functionalRequirements]
      : [],
    requiresBriefRevision: Boolean(plain.requiresBriefRevision),
    suggestedRevisionSummary: plain.suggestedRevisionSummary,
    actionItems: Array.isArray(plain.actionItems)
      ? plain.actionItems.map((item) => ({ ...item }))
      : [],
    supportingDocuments: Array.isArray(plain.supportingDocuments)
      ? plain.supportingDocuments.map((d) => ({ ...d }))
      : [],
    completedAt: plain.completedAt,
    completedByUserId: plain.completedByUserId,
    createdByUserId: plain.createdByUserId,
    createdByRole: plain.createdByRole,
    lastUpdatedByUserId: plain.lastUpdatedByUserId,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

export class MongooseConsultationAppointmentRepository
  implements ConsultationAppointmentRepositoryPort
{
  async create(
    input: Omit<ConsultationAppointmentEntity, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ConsultationAppointmentEntity> {
    try {
      const doc = await ConsultationAppointmentModel.create(input);
      return mapConsultation(doc);
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ConsultationPlanningDomainError(
          'This architect already has an active consultation booked for the selected date and time slot.',
          409,
          'CONSULTATION_SLOT_CONFLICT'
        );
      }
      throw err;
    }
  }

  async findById(consultationId: string): Promise<ConsultationAppointmentEntity | null> {
    if (!mongoose.isValidObjectId(consultationId)) {
      return null;
    }
    const doc = await ConsultationAppointmentModel.findById(consultationId);
    return doc ? mapConsultation(doc) : null;
  }

  async save(entity: ConsultationAppointmentEntity): Promise<ConsultationAppointmentEntity> {
    if (!mongoose.isValidObjectId(entity.id)) {
      throw new ConsultationPlanningDomainError(
        'Consultation identifier is invalid.',
        400,
        'INVALID_CONSULTATION_ID'
      );
    }
    const rest = { ...entity } as Partial<typeof entity>;
    delete rest.id;
    delete rest.createdAt;
    delete rest.updatedAt;

    const activeMinutes: number[] = [];
    if (rest.consultationDate && rest.startTime && rest.endTime && rest.timezone) {
      const sMin = getUtcEpochMinutes(rest.consultationDate, rest.startTime, rest.timezone);
      const eMin = getUtcEpochMinutes(rest.consultationDate, rest.endTime, rest.timezone);
      if (sMin < eMin) {
        for (let i = sMin; i < eMin; i++) {
          activeMinutes.push(i);
        }
      }
    }

    try {
      const updated = await ConsultationAppointmentModel.findByIdAndUpdate(
        entity.id,
        { $set: { ...rest, activeMinutes } },
        { new: true, runValidators: true }
      );
      if (!updated) {
        throw new ConsultationPlanningDomainError(
          'Consultation appointment not found.',
          404,
          'CONSULTATION_NOT_FOUND'
        );
      }
      return mapConsultation(updated);
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ConsultationPlanningDomainError(
          'This architect already has an active consultation booked for the selected date and time slot.',
          409,
          'CONSULTATION_SLOT_CONFLICT'
        );
      }
      throw err;
    }
  }

  async listByProject(
    tenantId: string,
    projectId: string
  ): Promise<ConsultationAppointmentEntity[]> {
    const docs = await ConsultationAppointmentModel.find({ tenantId, projectId }).sort({
      consultationDate: 1,
      startTime: 1,
      createdAt: -1,
    });
    return docs.map(mapConsultation);
  }

  async listByCustomer(customerUserId: string): Promise<ConsultationAppointmentEntity[]> {
    const docs = await ConsultationAppointmentModel.find({ customerUserId }).sort({
      consultationDate: 1,
      startTime: 1,
      createdAt: -1,
    });
    return docs.map(mapConsultation);
  }

  async listByArchitect(
    architectUserId: string,
    filters?: { projectId?: string; status?: string }
  ): Promise<ConsultationAppointmentEntity[]> {
    const query: Record<string, unknown> = { architectUserId };
    if (filters?.projectId) {
      query.projectId = filters.projectId;
    }
    if (filters?.status) {
      query.status = filters.status;
    }
    const docs = await ConsultationAppointmentModel.find(query).sort({
      consultationDate: 1,
      startTime: 1,
      createdAt: -1,
    });
    return docs.map(mapConsultation);
  }

  async findActiveForArchitectOnDate(
    architectUserId: string,
    consultationDate: string,
    excludeConsultationId?: string
  ): Promise<ConsultationAppointmentEntity[]> {
    const query: Record<string, unknown> = {
      architectUserId,
      consultationDate,
      status: { $in: [...ACTIVE_SLOT_STATUSES] },
    };
    if (excludeConsultationId && mongoose.isValidObjectId(excludeConsultationId)) {
      query._id = { $ne: excludeConsultationId };
    }
    const docs = await ConsultationAppointmentModel.find(query);
    return docs.map(mapConsultation);
  }

  async findDuplicateBooking(input: {
    tenantId: string;
    projectId: string;
    consultationDate: string;
    startTime: string;
    endTime: string;
    excludeConsultationId?: string;
  }): Promise<ConsultationAppointmentEntity | null> {
    const query: Record<string, unknown> = {
      tenantId: input.tenantId,
      projectId: input.projectId,
      consultationDate: input.consultationDate,
      startTime: input.startTime,
      endTime: input.endTime,
      status: { $in: [...ACTIVE_SLOT_STATUSES] },
    };
    if (input.excludeConsultationId && mongoose.isValidObjectId(input.excludeConsultationId)) {
      query._id = { $ne: input.excludeConsultationId };
    }
    const doc = await ConsultationAppointmentModel.findOne(query);
    return doc ? mapConsultation(doc) : null;
  }
}

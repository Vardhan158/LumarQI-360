import mongoose, { Schema, type Document } from 'mongoose';
import type {
  ActionItemStatus,
  ConsultationActionItemEntity,
  ConsultationMode,
  ConsultationPendingReschedule,
  ConsultationRescheduleHistoryEntry,
  ConsultationStatus,
  ConsultationSupportingDocumentEntity,
} from '../../domain/types.js';

export interface ConsultationAppointmentDocument extends Document {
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
  consultationDate: string;
  requestedDate: string;
  startTime: string;
  endTime: string;
  requestedTimeSlot: string;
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

const rescheduleHistorySchema = new Schema<ConsultationRescheduleHistoryEntry>(
  {
    version: { type: Number, required: true },
    previousDate: { type: String, required: true },
    previousStartTime: { type: String, required: true },
    previousEndTime: { type: String, required: true },
    previousTimezone: { type: String, required: true },
    previousMode: { type: String, required: true },
    proposedDate: { type: String, required: true },
    proposedStartTime: { type: String, required: true },
    proposedEndTime: { type: String, required: true },
    proposedTimezone: { type: String, required: true },
    proposedMode: { type: String, required: true },
    reason: { type: String, required: true },
    requestedByUserId: { type: String, required: true },
    requestedByRole: { type: String, enum: ['customer', 'architect', 'admin'], required: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'superseded', 'rejected'],
      required: true,
    },
    respondedByUserId: { type: String },
    respondedAt: { type: Date },
    createdAt: { type: Date, required: true },
  },
  { _id: false }
);

const pendingRescheduleSchema = new Schema<ConsultationPendingReschedule>(
  {
    proposedDate: { type: String, required: true },
    proposedStartTime: { type: String, required: true },
    proposedEndTime: { type: String, required: true },
    proposedTimezone: { type: String, required: true },
    proposedMode: { type: String, required: true },
    reason: { type: String, required: true },
    requestedByUserId: { type: String, required: true },
    requestedByRole: { type: String, enum: ['customer', 'architect', 'admin'], required: true },
    requestedAt: { type: Date, required: true },
  },
  { _id: false }
);

const actionItemSchema = new Schema<ConsultationActionItemEntity>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    responsibleUserId: { type: String, required: true },
    responsibleName: { type: String, required: true },
    responsibleRole: { type: String, enum: ['customer', 'architect'], required: true },
    dueDate: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed'] satisfies ActionItemStatus[],
      default: 'pending',
    },
    progressNote: { type: String, trim: true },
    updatedByUserId: { type: String },
    updatedAt: { type: Date },
    completedAt: { type: Date },
  },
  { _id: false }
);

const supportingDocumentSchema = new Schema<ConsultationSupportingDocumentEntity>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    originalFileName: { type: String, required: true },
    storageKey: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String, required: true },
    uploadedByUserId: { type: String, required: true },
    uploadedByRole: { type: String, enum: ['customer', 'architect', 'admin'], required: true },
    uploadedAt: { type: Date, required: true },
    customerVisible: { type: Boolean, default: true },
  },
  { _id: false }
);

const consultationAppointmentSchema = new Schema<ConsultationAppointmentDocument>(
  {
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    customerProjectId: { type: String, required: true, index: true },
    engagementId: { type: String, required: true, index: true },
    projectName: { type: String, required: true },
    customerUserId: { type: String, required: true, index: true },
    customerName: { type: String },
    architectUserId: { type: String, required: true, index: true },
    architectName: { type: String },
    title: { type: String, required: true, trim: true },
    purpose: { type: String, required: true, trim: true },
    agenda: { type: String, trim: true },
    consultationDate: { type: String, required: true, index: true },
    requestedDate: { type: String, required: true, index: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    requestedTimeSlot: { type: String, required: true },
    timezone: { type: String, required: true, default: 'Asia/Kolkata' },
    meetingMode: {
      type: String,
      enum: ['online', 'office_meeting', 'site_visit', 'video', 'in_person', 'phone'],
      default: 'online',
      required: true,
    },
    meetingLocationOrNote: { type: String, trim: true },
    initiatedBy: {
      type: String,
      enum: ['customer', 'architect'],
      required: true,
    },
    status: {
      type: String,
      enum: [
        'requested',
        'confirmed',
        'reschedule_requested',
        'rescheduled',
        'declined',
        'cancelled',
        'completed',
      ],
      default: 'requested',
      index: true,
    },
    decisionRemarks: { type: String, trim: true },
    declinedReason: { type: String, trim: true },
    cancellationReason: { type: String, trim: true },
    cancelledByUserId: { type: String },
    cancelledAt: { type: Date },
    reschedulingHistory: { type: [rescheduleHistorySchema], default: [] },
    pendingReschedule: { type: pendingRescheduleSchema, default: null },
    associatedRequirementsVersion: { type: Number },
    discussionSummary: { type: String, trim: true },
    architectNotes: { type: String, trim: true },
    internalNotes: { type: String, trim: true },
    capturedPreferences: { type: [String], default: [] },
    designExpectations: { type: [String], default: [] },
    functionalRequirements: { type: [String], default: [] },
    requiresBriefRevision: { type: Boolean, default: false },
    suggestedRevisionSummary: { type: String, trim: true },
    actionItems: { type: [actionItemSchema], default: [] },
    supportingDocuments: { type: [supportingDocumentSchema], default: [] },
    completedAt: { type: Date },
    completedByUserId: { type: String },
    createdByUserId: { type: String, required: true },
    createdByRole: {
      type: String,
      enum: ['customer', 'architect', 'admin'],
      required: true,
    },
    lastUpdatedByUserId: { type: String },
  },
  {
    strict: 'throw',
    timestamps: true,
  }
);

consultationAppointmentSchema.index(
  { architectUserId: 1, consultationDate: 1, startTime: 1, endTime: 1 },
  {
    unique: true,
    name: 'uniq_active_architect_consultation_slot',
    partialFilterExpression: {
      status: { $in: ['requested', 'confirmed', 'reschedule_requested', 'rescheduled'] },
    },
  }
);

consultationAppointmentSchema.index({ tenantId: 1, projectId: 1, consultationDate: 1 });
consultationAppointmentSchema.index({ customerUserId: 1, consultationDate: -1 });
consultationAppointmentSchema.index({ architectUserId: 1, consultationDate: -1 });

export const ConsultationAppointmentModel =
  (mongoose.models
    .ConsultationAppointment as mongoose.Model<ConsultationAppointmentDocument>) ||
  mongoose.model<ConsultationAppointmentDocument>(
    'ConsultationAppointment',
    consultationAppointmentSchema
  );

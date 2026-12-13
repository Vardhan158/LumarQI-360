import mongoose, { Schema, type Document } from 'mongoose';
import type { ConsultationMode, ConsultationStatus } from '../../domain/types.js';

export interface ConsultationAppointmentDocument extends Document {
  projectId: string;
  customerUserId: string;
  architectUserId: string;
  requestedDate: string;
  requestedTimeSlot: string;
  purpose: string;
  meetingMode: ConsultationMode;
  status: ConsultationStatus;
  cancellationReason?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const consultationAppointmentSchema = new Schema<ConsultationAppointmentDocument>(
  {
    projectId: { type: String, required: true, index: true },
    customerUserId: { type: String, required: true, index: true },
    architectUserId: { type: String, required: true, index: true },
    requestedDate: { type: String, required: true, index: true },
    requestedTimeSlot: { type: String, required: true },
    purpose: { type: String, required: true },
    meetingMode: { type: String, enum: ['video', 'in_person', 'phone', 'site_visit'], default: 'video' },
    status: {
      type: String,
      enum: ['requested', 'confirmed', 'rescheduled', 'cancelled', 'completed', 'no_show'],
      default: 'requested',
      index: true,
    },
    cancellationReason: { type: String },
    notes: { type: String },
  },
  { timestamps: true }
);

consultationAppointmentSchema.index(
  { architectUserId: 1, requestedDate: 1, requestedTimeSlot: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['requested', 'confirmed'] } } }
);

export const ConsultationAppointmentModel =
  (mongoose.models.ConsultationAppointment as mongoose.Model<ConsultationAppointmentDocument>) ||
  mongoose.model<ConsultationAppointmentDocument>('ConsultationAppointment', consultationAppointmentSchema);

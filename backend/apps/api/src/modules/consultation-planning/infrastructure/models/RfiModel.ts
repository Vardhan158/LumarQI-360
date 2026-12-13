import mongoose, { Schema, type Document } from 'mongoose';
import type { RfiStatus } from '../../domain/r01DrawingTypes.js';

export interface RfiDocument extends Document {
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

const rfiSchema = new Schema<RfiDocument>(
  {
    projectId: { type: String, required: true, index: true },
    drawingId: { type: String, index: true },
    versionNumber: { type: Number },
    requestedByUserId: { type: String, required: true },
    requestedByName: { type: String, required: true },
    assignedArchitectUserId: { type: String, required: true, index: true },
    subject: { type: String, required: true },
    question: { type: String, required: true },
    answer: { type: String },
    answeredAt: { type: Date },
    status: {
      type: String,
      enum: ['open', 'under_architect_review', 'answered', 'closed'],
      default: 'open',
      index: true,
    },
  },
  { timestamps: true }
);

export const RfiModel =
  (mongoose.models.Rfi as mongoose.Model<RfiDocument>) ||
  mongoose.model<RfiDocument>('Rfi', rfiSchema);

import mongoose, { Schema, type Document } from 'mongoose';
import type { ActivityStatus } from '../../domain/types.js';

export interface ConstructionMilestoneDocument extends Document {
  projectId: string;
  title: string;
  category: string;
  plannedDate: Date;
  actualDate?: Date;
  progressPercent: number;
  status: ActivityStatus;
  certifiedCompleted: boolean;
  certificationId?: string;
}

const constructionMilestoneSchema = new Schema<ConstructionMilestoneDocument>(
  {
    projectId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    category: { type: String, required: true },
    plannedDate: { type: Date, required: true },
    actualDate: { type: Date },
    progressPercent: { type: Number, required: true, default: 0 },
    status: {
      type: String,
      enum: [
        'not_started',
        'ready_to_start',
        'in_progress',
        'on_hold',
        'delayed',
        'pending_inspection',
        'completed',
        'quality_certified',
        'cancelled',
      ],
      default: 'not_started',
      index: true,
    },
    certifiedCompleted: { type: Boolean, default: false },
    certificationId: { type: String },
  },
  { timestamps: false },
);

export const ConstructionMilestoneModel =
  (mongoose.models
    .ConstructionMilestone as mongoose.Model<ConstructionMilestoneDocument>) ||
  mongoose.model<ConstructionMilestoneDocument>(
    'ConstructionMilestone',
    constructionMilestoneSchema,
  );

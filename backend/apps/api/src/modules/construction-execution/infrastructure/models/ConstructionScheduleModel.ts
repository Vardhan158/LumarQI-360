import mongoose, { Schema, type Document } from 'mongoose';
import type { ActivityStatus } from '../../domain/types.js';

export interface ConstructionScheduleDocument extends Document {
  projectId: string;
  phaseName: string;
  activityName: string;
  plannedStartDate: Date;
  plannedEndDate: Date;
  revisedStartDate?: Date;
  revisedEndDate?: Date;
  dependencies: string[];
  status: ActivityStatus;
  delayReason?: string;
  correctiveAction?: string;
}

const constructionScheduleSchema = new Schema<ConstructionScheduleDocument>(
  {
    projectId: { type: String, required: true, index: true },
    phaseName: { type: String, required: true },
    activityName: { type: String, required: true },
    plannedStartDate: { type: Date, required: true },
    plannedEndDate: { type: Date, required: true },
    revisedStartDate: { type: Date },
    revisedEndDate: { type: Date },
    dependencies: { type: [String], default: [] },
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
    delayReason: { type: String },
    correctiveAction: { type: String },
  },
  { timestamps: false },
);

export const ConstructionScheduleModel =
  (mongoose.models
    .ConstructionSchedule as mongoose.Model<ConstructionScheduleDocument>) ||
  mongoose.model<ConstructionScheduleDocument>(
    'ConstructionSchedule',
    constructionScheduleSchema,
  );

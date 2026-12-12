import mongoose, { Schema, type Document } from 'mongoose';

export interface DailyLogDocument extends Document {
  projectId: string;
  date: Date;
  summary: string;
  weather: string;
  workersOnSite: number;
  equipmentAvailable: string[];
  issuesAndDelays: string[];
  recordedByUserId: string;
  createdAt: Date;
}

const dailyLogSchema = new Schema<DailyLogDocument>(
  {
    projectId: { type: String, required: true, index: true },
    date: { type: Date, required: true, default: Date.now },
    summary: { type: String, required: true },
    weather: { type: String, required: true },
    workersOnSite: { type: Number, required: true, default: 0 },
    equipmentAvailable: { type: [String], default: [] },
    issuesAndDelays: { type: [String], default: [] },
    recordedByUserId: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const DailyLogModel =
  (mongoose.models.DailyLog as mongoose.Model<DailyLogDocument>) ||
  mongoose.model<DailyLogDocument>('DailyLog', dailyLogSchema);

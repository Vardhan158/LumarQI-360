import mongoose, { Schema } from 'mongoose';
const dailyLogSchema = new Schema({
    projectId: { type: String, required: true, index: true },
    date: { type: Date, required: true, default: Date.now },
    summary: { type: String, required: true },
    weather: { type: String, required: true },
    workersOnSite: { type: Number, required: true, default: 0 },
    equipmentAvailable: { type: [String], default: [] },
    issuesAndDelays: { type: [String], default: [] },
    recordedByUserId: { type: String, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });
export const DailyLogModel = mongoose.models.DailyLog ||
    mongoose.model('DailyLog', dailyLogSchema);

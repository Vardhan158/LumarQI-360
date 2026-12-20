import mongoose, { Schema } from 'mongoose';
const constructionScheduleSchema = new Schema({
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
}, { timestamps: false });
export const ConstructionScheduleModel = mongoose.models
    .ConstructionSchedule ||
    mongoose.model('ConstructionSchedule', constructionScheduleSchema);

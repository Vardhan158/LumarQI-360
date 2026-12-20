import mongoose, { Schema } from 'mongoose';
const constructionMilestoneSchema = new Schema({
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
}, { timestamps: false });
export const ConstructionMilestoneModel = mongoose.models
    .ConstructionMilestone ||
    mongoose.model('ConstructionMilestone', constructionMilestoneSchema);

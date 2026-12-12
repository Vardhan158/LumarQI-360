import mongoose, { Schema } from 'mongoose';
const rfiSchema = new Schema({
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
}, { timestamps: true });
export const RfiModel = mongoose.models.Rfi ||
    mongoose.model('Rfi', rfiSchema);

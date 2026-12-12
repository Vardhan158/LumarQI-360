import mongoose, { Schema } from 'mongoose';
const governmentChecklistSchema = new Schema({
    projectId: { type: String, required: true, index: true },
    permitType: { type: String, required: true },
    authorityName: { type: String, required: true },
    requirementLevel: { type: String, enum: ['mandatory', 'conditional', 'not_applicable'], required: true },
    description: { type: String, required: true },
    isSatisfied: { type: Boolean, default: false },
}, { timestamps: false });
export const GovernmentChecklistModel = mongoose.models.GovernmentChecklist ||
    mongoose.model('GovernmentChecklist', governmentChecklistSchema);

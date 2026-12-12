import mongoose, { Schema } from 'mongoose';
const interiorSelectionSchema = new Schema({
    projectId: { type: String, required: true, index: true },
    category: { type: String, required: true },
    itemName: { type: String, required: true },
    finishOrColor: { type: String, required: true },
    selectedOption: { type: String, required: true },
    status: { type: String, enum: ['proposed', 'selected', 'approved'], default: 'proposed', index: true },
}, { timestamps: false });
export const InteriorSelectionModel = mongoose.models.InteriorSelection ||
    mongoose.model('InteriorSelection', interiorSelectionSchema);

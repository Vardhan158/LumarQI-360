import mongoose, { Schema, type Document } from 'mongoose';

export interface InteriorSelectionDocument extends Document {
  projectId: string;
  category: string;
  itemName: string;
  finishOrColor: string;
  selectedOption: string;
  status: 'proposed' | 'selected' | 'approved';
}

const interiorSelectionSchema = new Schema<InteriorSelectionDocument>(
  {
    projectId: { type: String, required: true, index: true },
    category: { type: String, required: true },
    itemName: { type: String, required: true },
    finishOrColor: { type: String, required: true },
    selectedOption: { type: String, required: true },
    status: { type: String, enum: ['proposed', 'selected', 'approved'], default: 'proposed', index: true },
  },
  { timestamps: false }
);

export const InteriorSelectionModel =
  (mongoose.models.InteriorSelection as mongoose.Model<InteriorSelectionDocument>) ||
  mongoose.model<InteriorSelectionDocument>('InteriorSelection', interiorSelectionSchema);

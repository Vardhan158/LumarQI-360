import mongoose, { Schema, type Document } from 'mongoose';
import type { PermitRequirementLevel } from '../../domain/types.js';

export interface GovernmentChecklistDocument extends Document {
  projectId: string;
  permitType: string;
  authorityName: string;
  requirementLevel: PermitRequirementLevel;
  description: string;
  isSatisfied: boolean;
}

const governmentChecklistSchema = new Schema<GovernmentChecklistDocument>(
  {
    projectId: { type: String, required: true, index: true },
    permitType: { type: String, required: true },
    authorityName: { type: String, required: true },
    requirementLevel: { type: String, enum: ['mandatory', 'conditional', 'not_applicable'], required: true },
    description: { type: String, required: true },
    isSatisfied: { type: Boolean, default: false },
  },
  { timestamps: false }
);

export const GovernmentChecklistModel =
  (mongoose.models.GovernmentChecklist as mongoose.Model<GovernmentChecklistDocument>) ||
  mongoose.model<GovernmentChecklistDocument>('GovernmentChecklist', governmentChecklistSchema);

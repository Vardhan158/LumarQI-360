import mongoose, { Schema, type Document } from 'mongoose';

export interface InteriorAcceptanceDocument extends Document {
  tenantId: string;
  projectId: string;
  scopeVersion: string;
  proposalReference: string;
  proposalVersion: number;
  decisionRound: number;
  acceptedByUserId: string;
  decision: 'accepted' | 'rejected';
  comments: string;
  timestamp: Date;
}

const interiorAcceptanceSchema = new Schema<InteriorAcceptanceDocument>(
  {
    tenantId: { type: String, required: true, default: 'default-tenant', index: true },
    projectId: { type: String, required: true },
    scopeVersion: { type: String, required: true },
    proposalReference: { type: String, required: true, index: true },
    proposalVersion: { type: Number, required: true, min: 1 },
    decisionRound: { type: Number, required: true, min: 1 },
    acceptedByUserId: { type: String, required: true },
    decision: { type: String, enum: ['accepted', 'rejected'], required: true },
    comments: { type: String, required: true },
    timestamp: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false }
);

interiorAcceptanceSchema.index(
  { tenantId: 1, projectId: 1, scopeVersion: 1, proposalReference: 1, proposalVersion: 1, decisionRound: 1 },
  { unique: true, name: 'uniq_interior_acceptance_decision_round' }
);

export const InteriorAcceptanceModel =
  (mongoose.models.InteriorAcceptance as mongoose.Model<InteriorAcceptanceDocument>) ||
  mongoose.model<InteriorAcceptanceDocument>('InteriorAcceptance', interiorAcceptanceSchema);

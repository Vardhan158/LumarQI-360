import mongoose, { Schema, Document } from 'mongoose';

export interface ISupplierPerformanceDocument extends Document {
  supplierUserId: string;
  projectId: string;
  evaluatorUserId: string;
  evaluatorRole: string;
  onTimeDeliveryScore: number;
  qualityAcceptanceScore: number;
  pricingCompetitivenessScore: number;
  overallRating: number;
  reviewComments?: string;
  createdAt: Date;
}

const supplierPerformanceSchema = new Schema<ISupplierPerformanceDocument>(
  {
    supplierUserId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    evaluatorUserId: { type: String, required: true },
    evaluatorRole: { type: String, required: true },
    onTimeDeliveryScore: { type: Number, required: true, min: 1, max: 5 },
    qualityAcceptanceScore: { type: Number, required: true, min: 1, max: 5 },
    pricingCompetitivenessScore: { type: Number, required: true, min: 1, max: 5 },
    overallRating: { type: Number, required: true, min: 1, max: 5 },
    reviewComments: { type: String },
  },
  { timestamps: true }
);

export const SupplierPerformanceModel =
  (mongoose.models.SupplierPerformance as mongoose.Model<ISupplierPerformanceDocument> | undefined) ||
  mongoose.model<ISupplierPerformanceDocument>('SupplierPerformance', supplierPerformanceSchema);

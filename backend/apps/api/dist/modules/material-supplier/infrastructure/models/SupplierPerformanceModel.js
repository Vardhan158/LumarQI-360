import mongoose, { Schema } from 'mongoose';
const supplierPerformanceSchema = new Schema({
    supplierUserId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    evaluatorUserId: { type: String, required: true },
    evaluatorRole: { type: String, required: true },
    onTimeDeliveryScore: { type: Number, required: true, min: 1, max: 5 },
    qualityAcceptanceScore: { type: Number, required: true, min: 1, max: 5 },
    pricingCompetitivenessScore: { type: Number, required: true, min: 1, max: 5 },
    overallRating: { type: Number, required: true, min: 1, max: 5 },
    reviewComments: { type: String },
}, { timestamps: true });
export const SupplierPerformanceModel = mongoose.models.SupplierPerformance ||
    mongoose.model('SupplierPerformance', supplierPerformanceSchema);

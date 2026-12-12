import mongoose, { Schema, type Document } from 'mongoose';
import type { QualityInspectionStatus } from '../../domain/types.js';

export interface MaterialInspectionDocument extends Document {
  inspectionCode: string;
  deliveryId: string;
  purchaseOrderId: string;
  projectId: string;
  inspectorUserId: string;
  inspectorName: string;
  inspectionDate: Date;
  acceptedQuantity: number;
  rejectedQuantity: number;
  damagedQuantity: number;
  heldQuantity: number;
  inspectionStatus: QualityInspectionStatus;
  rejectionReason?: string;
  inspectionEvidenceKey?: string;
  replacementRequested: boolean;
  createdAt: Date;
}

const materialInspectionSchema = new Schema<MaterialInspectionDocument>(
  {
    inspectionCode: { type: String, required: true, unique: true, index: true },
    deliveryId: { type: String, required: true, index: true },
    purchaseOrderId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    inspectorUserId: { type: String, required: true },
    inspectorName: { type: String, required: true },
    inspectionDate: { type: Date, required: true, default: Date.now },
    acceptedQuantity: { type: Number, default: 0 },
    rejectedQuantity: { type: Number, default: 0 },
    damagedQuantity: { type: Number, default: 0 },
    heldQuantity: { type: Number, default: 0 },
    inspectionStatus: {
      type: String,
      enum: ['accepted', 'rejected', 'damaged', 'held'],
      default: 'accepted',
      index: true,
    },
    rejectionReason: { type: String },
    inspectionEvidenceKey: { type: String },
    replacementRequested: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const MaterialInspectionModel =
  (mongoose.models.MaterialInspection as mongoose.Model<MaterialInspectionDocument>) ||
  mongoose.model<MaterialInspectionDocument>('MaterialInspection', materialInspectionSchema);

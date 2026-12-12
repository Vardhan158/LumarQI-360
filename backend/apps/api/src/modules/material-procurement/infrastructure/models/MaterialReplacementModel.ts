import mongoose, { Schema, type Document } from 'mongoose';

export type ReplacementStatus =
  | 'requested'
  | 'acknowledged'
  | 'dispatched'
  | 'partially_received'
  | 'received'
  | 'quality_accepted'
  | 'closed';

export interface MaterialReplacementDocument extends Document {
  replacementReferenceCode: string;
  tenantId: string;
  projectId: string;
  purchaseOrderId: string;
  originalDeliveryId: string;
  originalInspectionId: string;
  supplierName: string;
  rejectedOrDamagedQuantity: number;
  requiredReplacementQuantity: number;
  receivedReplacementQuantity: number;
  qualityAcceptedReplacementQuantity: number;
  outstandingReplacementQuantity: number;
  replacementReason: string;
  requestDate: Date;
  expectedDeliveryDate: Date;
  actualReplacementDeliveryIds: string[];
  status: ReplacementStatus;
  createdAt: Date;
  updatedAt: Date;
}

const materialReplacementSchema = new Schema<MaterialReplacementDocument>(
  {
    replacementReferenceCode: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    purchaseOrderId: { type: String, required: true, index: true },
    originalDeliveryId: { type: String, required: true, index: true },
    originalInspectionId: { type: String, required: true, index: true },
    supplierName: { type: String, required: true },
    rejectedOrDamagedQuantity: { type: Number, required: true, default: 0 },
    requiredReplacementQuantity: { type: Number, required: true, default: 0 },
    receivedReplacementQuantity: { type: Number, required: true, default: 0 },
    qualityAcceptedReplacementQuantity: { type: Number, required: true, default: 0 },
    outstandingReplacementQuantity: { type: Number, required: true, default: 0 },
    replacementReason: { type: String, required: true },
    requestDate: { type: Date, required: true, default: Date.now },
    expectedDeliveryDate: { type: Date, required: true },
    actualReplacementDeliveryIds: { type: [String], default: [] },
    status: {
      type: String,
      enum: [
        'requested',
        'acknowledged',
        'dispatched',
        'partially_received',
        'received',
        'quality_accepted',
        'closed',
      ],
      default: 'requested',
      index: true,
    },
  },
  { timestamps: true }
);

export const MaterialReplacementModel =
  (mongoose.models.MaterialReplacement as mongoose.Model<MaterialReplacementDocument>) ||
  mongoose.model<MaterialReplacementDocument>('MaterialReplacement', materialReplacementSchema);

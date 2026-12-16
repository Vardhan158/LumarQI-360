import mongoose, { Schema, type Document } from 'mongoose';
import type { QualityInspectionStatus } from '../../domain/types.js';

export interface MaterialInspectionDocument extends Document {
  inspectionCode: string;
  deliveryId: string;
  purchaseOrderId: string;
  projectId: string;
  grnReferenceCode?: string;
  batchNumber?: string;
  inspectorUserId: string;
  inspectorName: string;
  inspectionDate: Date;
  specificationVerified?: boolean;
  certificateVerified?: boolean;
  physicalConditionStatus?: string;
  labTestStatus?: 'pending' | 'passed' | 'failed' | 'not_required';
  acceptedQuantity: number;
  rejectedQuantity: number;
  damagedQuantity: number;
  heldQuantity: number;
  eligibleBillingQuantity?: number;
  inspectionStatus: QualityInspectionStatus;
  rejectionReason?: string;
  inspectionObservations?: string;
  inspectionEvidenceKey?: string;
  ncrCode?: string;
  supplierClarification?: string;
  reinspectionRequested?: boolean;
  replacementRequested: boolean;
  createdAt: Date;
}

const materialInspectionSchema = new Schema<MaterialInspectionDocument>(
  {
    inspectionCode: { type: String, required: true, unique: true, index: true },
    deliveryId: { type: String, required: true, index: true },
    purchaseOrderId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    grnReferenceCode: { type: String, default: '' },
    batchNumber: { type: String, default: '' },
    inspectorUserId: { type: String, required: true },
    inspectorName: { type: String, required: true },
    inspectionDate: { type: Date, required: true, default: Date.now },
    specificationVerified: { type: Boolean, default: true },
    certificateVerified: { type: Boolean, default: true },
    physicalConditionStatus: { type: String, default: 'Satisfactory' },
    labTestStatus: {
      type: String,
      enum: ['pending', 'passed', 'failed', 'not_required'],
      default: 'passed',
    },
    acceptedQuantity: { type: Number, default: 0 },
    rejectedQuantity: { type: Number, default: 0 },
    damagedQuantity: { type: Number, default: 0 },
    heldQuantity: { type: Number, default: 0 },
    eligibleBillingQuantity: { type: Number, default: 0 },
    inspectionStatus: {
      type: String,
      enum: ['accepted', 'rejected', 'damaged', 'held'],
      default: 'accepted',
      index: true,
    },
    rejectionReason: { type: String, default: '' },
    inspectionObservations: { type: String, default: 'Sample batch verified against technical data sheet.' },
    inspectionEvidenceKey: { type: String, default: '' },
    ncrCode: { type: String, default: '' },
    supplierClarification: { type: String, default: '' },
    reinspectionRequested: { type: Boolean, default: false },
    replacementRequested: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const MaterialInspectionModel =
  (mongoose.models.MaterialInspection as mongoose.Model<MaterialInspectionDocument>) ||
  mongoose.model<MaterialInspectionDocument>('MaterialInspection', materialInspectionSchema);

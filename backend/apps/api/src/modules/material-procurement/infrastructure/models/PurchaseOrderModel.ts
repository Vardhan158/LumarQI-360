import mongoose, { Schema, type Document } from 'mongoose';
import type { PurchaseOrderStatus } from '../../domain/types.js';

export interface PurchaseOrderDocument extends Document {
  poReferenceCode: string;
  tenantId: string;
  projectId: string;
  boqItemId?: string;
  supplierName: string;
  materialName: string;
  category: string;
  specification: string;
  unit: string;
  orderedQuantity: number;
  unitRate: number;
  totalCommittedAmount: number;
  status: PurchaseOrderStatus;
  orderDate: Date;
  expectedDeliveryDate: Date;
  totalDeliveredQuantity: number;
  remainingQuantity: number;
  createdAt: Date;
  updatedAt: Date;
}

const purchaseOrderSchema = new Schema<PurchaseOrderDocument>(
  {
    poReferenceCode: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    boqItemId: { type: String, index: true },
    supplierName: { type: String, required: true },
    materialName: { type: String, required: true },
    category: { type: String, required: true },
    specification: { type: String, required: true },
    unit: { type: String, required: true },
    orderedQuantity: { type: Number, required: true, default: 0 },
    unitRate: { type: Number, required: true, default: 0 },
    totalCommittedAmount: { type: Number, required: true, default: 0 },
    status: {
      type: String,
      enum: ['draft', 'issued', 'partially_delivered', 'fully_delivered', 'cancelled'],
      default: 'issued',
      index: true,
    },
    orderDate: { type: Date, required: true, default: Date.now },
    expectedDeliveryDate: { type: Date, required: true },
    totalDeliveredQuantity: { type: Number, default: 0 },
    remainingQuantity: { type: Number, default: 0 },
  },
  { timestamps: true }
);

purchaseOrderSchema.index({ projectId: 1, poReferenceCode: 1 }, { unique: true });

export const PurchaseOrderModel =
  (mongoose.models.PurchaseOrder as mongoose.Model<PurchaseOrderDocument>) ||
  mongoose.model<PurchaseOrderDocument>('PurchaseOrder', purchaseOrderSchema);

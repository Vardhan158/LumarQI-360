import mongoose, { Schema, type Document } from 'mongoose';
import type { DeliveryStatus } from '../../domain/types.js';

export interface MaterialDeliveryDocument extends Document {
  deliveryReferenceCode: string;
  purchaseOrderId: string;
  projectId: string;
  deliveryDate: Date;
  expectedDeliveryDate: Date;
  dispatchedQuantity: number;
  deliveredQuantity: number;
  status: DeliveryStatus;
  delayReason?: string;
  revisedDeliveryDate?: Date;
  createdAt: Date;
}

const materialDeliverySchema = new Schema<MaterialDeliveryDocument>(
  {
    deliveryReferenceCode: { type: String, required: true, unique: true, index: true },
    purchaseOrderId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    deliveryDate: { type: Date, required: true, default: Date.now },
    expectedDeliveryDate: { type: Date, required: true },
    dispatchedQuantity: { type: Number, required: true, default: 0 },
    deliveredQuantity: { type: Number, required: true, default: 0 },
    status: {
      type: String,
      enum: ['dispatched', 'delivered', 'delay_reported'],
      default: 'delivered',
      index: true,
    },
    delayReason: { type: String },
    revisedDeliveryDate: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const MaterialDeliveryModel =
  (mongoose.models.MaterialDelivery as mongoose.Model<MaterialDeliveryDocument>) ||
  mongoose.model<MaterialDeliveryDocument>('MaterialDelivery', materialDeliverySchema);

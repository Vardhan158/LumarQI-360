import mongoose, { Schema, type Document } from 'mongoose';
import type { PurchaseOrderStatus } from '../../domain/types.js';

export interface PurchaseOrderDocument extends Document {
  poReferenceCode: string;
  tenantId: string;
  projectId: string;
  boqItemId?: string;
  quotationId?: string;
  supplierUserId?: string;
  buyerUserId?: string;
  buyerName?: string;
  supplierName: string;
  materialName: string;
  category: string;
  specification: string;
  unit: string;
  orderedQuantity: number;
  unitRate: number;
  agreedDiscount?: number;
  taxAmount?: number;
  totalCommittedAmount: number;
  deliveryAddress?: string;
  deliveryContactPerson?: string;
  deliveryContactPhone?: string;
  allowPartialDelivery?: boolean;
  paymentTerms?: string;
  qualityAcceptanceTerms?: string;
  returnReplacementTerms?: string;
  rejectionReason?: string;
  poVersionNumber?: number;
  preparationStatus?: 'pending' | 'picking' | 'packaged' | 'ready_for_dispatch';
  batchNumber?: string;
  manufacturingDate?: Date;
  expiryDate?: Date;
  warehouseName?: string;
  physicalStockQuantity?: number;
  reservedStockQuantity?: number;
  availableToPromiseQuantity?: number;
  shortageQuantity?: number;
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
    quotationId: { type: String, index: true },
    supplierUserId: { type: String, index: true },
    buyerUserId: { type: String },
    buyerName: { type: String, default: 'Authorized Buyer' },
    supplierName: { type: String, required: true },
    materialName: { type: String, required: true },
    category: { type: String, required: true },
    specification: { type: String, required: true },
    unit: { type: String, required: true },
    orderedQuantity: { type: Number, required: true, default: 0 },
    unitRate: { type: Number, required: true, default: 0 },
    agreedDiscount: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    totalCommittedAmount: { type: Number, required: true, default: 0 },
    deliveryAddress: { type: String, default: 'Designated Construction Site Address' },
    deliveryContactPerson: { type: String, default: 'Site Storekeeper' },
    deliveryContactPhone: { type: String, default: '+919988776655' },
    allowPartialDelivery: { type: Boolean, default: true },
    paymentTerms: { type: String, default: 'Net 30 Days' },
    qualityAcceptanceTerms: { type: String, default: 'Subject to site QA/QC inspection and strength certification' },
    returnReplacementTerms: { type: String, default: 'Immediate replacement for rejected or damaged goods within 48 hours' },
    rejectionReason: { type: String },
    poVersionNumber: { type: Number, default: 1 },
    preparationStatus: {
      type: String,
      enum: ['pending', 'picking', 'packaged', 'ready_for_dispatch'],
      default: 'pending',
    },
    batchNumber: { type: String, default: '' },
    manufacturingDate: { type: Date },
    expiryDate: { type: Date },
    warehouseName: { type: String, default: 'Central Regional Warehouse' },
    physicalStockQuantity: { type: Number, default: 1100 },
    reservedStockQuantity: { type: Number, default: 500 },
    availableToPromiseQuantity: { type: Number, default: 600 },
    shortageQuantity: { type: Number, default: 0 },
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

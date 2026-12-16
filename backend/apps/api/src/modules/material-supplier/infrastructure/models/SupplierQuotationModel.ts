import mongoose, { Schema, Document } from 'mongoose';
import { QuotationStatus } from '../../domain/types.js';

export interface ISupplierQuotationDocument extends Document {
  quotationCode: string;
  rfqId: string;
  supplierUserId: string;
  projectId: string;
  items: Array<{
    catalogueItemId?: string;
    materialName: string;
    category: string;
    specification: string;
    quantity: number;
    uom: string;
    unitRate: number;
    itemDiscountAmount?: number;
    itemTaxAmount?: number;
    totalPrice: number;
    leadTimeDays: number;
    alternateSpecNote?: string;
  }>;
  subtotal: number;
  totalDiscount?: number;
  taxAmount: number;
  freightCharges: number;
  additionalCharges?: number;
  totalAmount: number;
  availabilityConfirmed?: boolean;
  proposedDeliveryDate?: Date;
  partialDeliverySchedule?: string;
  validityDate: Date;
  paymentTerms: string;
  warrantyTerms?: string;
  technicalDeviations?: string;
  attachedCertificates?: Array<{ docName: string; docUrl: string }>;
  technicalClarifications?: Array<{ question: string; answer?: string; askedAt: Date }>;
  negotiationRequests?: Array<{ requestNote: string; requestedAt: Date }>;
  negotiationHistory?: Array<{ note: string; timestamp: Date }>;
  alternativeMaterialApproval?: 'pending' | 'approved' | 'rejected';
  revisionNumber: number;
  status: QuotationStatus;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const supplierQuotationSchema = new Schema<ISupplierQuotationDocument>(
  {
    quotationCode: { type: String, required: true, unique: true, index: true },
    rfqId: { type: String, required: true, index: true },
    supplierUserId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    items: [
      {
        catalogueItemId: { type: String },
        materialName: { type: String, required: true },
        category: { type: String, required: true },
        specification: { type: String, required: true },
        quantity: { type: Number, required: true },
        uom: { type: String, required: true },
        unitRate: { type: Number, required: true },
        itemDiscountAmount: { type: Number, default: 0 },
        itemTaxAmount: { type: Number, default: 0 },
        totalPrice: { type: Number, required: true },
        leadTimeDays: { type: Number, default: 3 },
        alternateSpecNote: { type: String },
      },
    ],
    subtotal: { type: Number, required: true },
    totalDiscount: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    freightCharges: { type: Number, default: 0 },
    additionalCharges: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    availabilityConfirmed: { type: Boolean, default: true },
    proposedDeliveryDate: { type: Date },
    partialDeliverySchedule: { type: String, default: '' },
    validityDate: { type: Date, required: true },
    paymentTerms: { type: String, default: 'Net 30 Days' },
    warrantyTerms: { type: String, default: '12 Months Manufacturer Warranty' },
    technicalDeviations: { type: String, default: 'None' },
    attachedCertificates: [{ docName: { type: String }, docUrl: { type: String } }],
    technicalClarifications: [
      {
        question: { type: String, required: true },
        answer: { type: String },
        askedAt: { type: Date, default: Date.now },
      },
    ],
    negotiationRequests: [
      {
        requestNote: { type: String, required: true },
        requestedAt: { type: Date, default: Date.now },
      },
    ],
    negotiationHistory: [
      {
        note: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    alternativeMaterialApproval: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    revisionNumber: { type: Number, default: 1 },
    status: {
      type: String,
      enum: ['draft', 'submitted', 'under_negotiation', 'revised', 'accepted', 'partially_accepted', 'rejected', 'withdrawn'],
      default: 'submitted',
      index: true,
    },
    rejectionReason: { type: String },
  },
  { timestamps: true }
);

export const SupplierQuotationModel =
  (mongoose.models.SupplierQuotation as mongoose.Model<ISupplierQuotationDocument> | undefined) ||
  mongoose.model<ISupplierQuotationDocument>('SupplierQuotation', supplierQuotationSchema);

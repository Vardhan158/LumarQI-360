import mongoose, { Schema, Document } from 'mongoose';
import { InvoiceStatus } from '../../domain/types.js';

export interface ISupplierInvoiceDocument extends Document {
  invoiceCode: string;
  poId: string;
  poReferenceCode: string;
  deliveryChallanCode?: string;
  grnReferenceCode?: string;
  inspectionCode?: string;
  supplierUserId: string;
  supplierGstin?: string;
  supplierPan?: string;
  customerOrContractorUserId: string;
  buyerGstin?: string;
  buyerName?: string;
  projectId: string;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitRate: number;
    total: number;
  }>;
  subtotal: number;
  discountAmount?: number;
  freightCharges: number;
  additionalCharges?: number;
  taxableValue?: number;
  taxAmount: number;
  totalAmount: number;
  creditNoteDeduction?: number;
  advancePaymentDeduction?: number;
  netInvoiceAmount?: number;
  amountPaid: number;
  balanceDue: number;
  threeWayMatchingStatus?: 'matched' | 'mismatch_quantity' | 'mismatch_rate' | 'mismatch_quality' | 'pending';
  invoiceDate: Date;
  dueDate: Date;
  creditPeriodDays?: number;
  status: InvoiceStatus;
  rejectionReason?: string;
  paymentMethod?: string;
  paymentReference?: string;
  tdsWithholdingAmount?: number;
  paymentDiscrepancyNotes?: string;
  invoiceDocuments?: string[];
  invoicePdfUrl?: string;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const supplierInvoiceSchema = new Schema<ISupplierInvoiceDocument>(
  {
    invoiceCode: { type: String, required: true, unique: true, index: true },
    poId: { type: String, required: true, index: true },
    poReferenceCode: { type: String, required: true },
    deliveryChallanCode: { type: String, default: '' },
    grnReferenceCode: { type: String, default: '' },
    inspectionCode: { type: String, default: '' },
    supplierUserId: { type: String, required: true, index: true },
    supplierGstin: { type: String, default: '29AAAAA0000A1Z5' },
    supplierPan: { type: String, default: 'AAAAA0000A' },
    customerOrContractorUserId: { type: String, required: true, index: true },
    buyerGstin: { type: String, default: '29BBBBB1111B1Z2' },
    buyerName: { type: String, default: 'Authorized Buyer' },
    projectId: { type: String, required: true, index: true },
    lineItems: [
      {
        description: { type: String, required: true },
        quantity: { type: Number, required: true },
        unitRate: { type: Number, required: true },
        total: { type: Number, required: true },
      },
    ],
    subtotal: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    freightCharges: { type: Number, default: 0 },
    additionalCharges: { type: Number, default: 0 },
    taxableValue: { type: Number, required: true },
    taxAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    creditNoteDeduction: { type: Number, default: 0 },
    advancePaymentDeduction: { type: Number, default: 0 },
    netInvoiceAmount: { type: Number, required: true },
    amountPaid: { type: Number, default: 0 },
    balanceDue: { type: Number, required: true },
    threeWayMatchingStatus: {
      type: String,
      enum: ['matched', 'mismatch_quantity', 'mismatch_rate', 'mismatch_quality', 'pending'],
      default: 'matched',
    },
    invoiceDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    creditPeriodDays: { type: Number, default: 30 },
    status: {
      type: String,
      enum: ['draft', 'submitted', 'approved', 'partially_paid', 'paid', 'overdue', 'rejected'],
      default: 'submitted',
      index: true,
    },
    rejectionReason: { type: String, default: '' },
    paymentMethod: { type: String, default: 'NEFT / RTGS Bank Transfer' },
    paymentReference: { type: String },
    tdsWithholdingAmount: { type: Number, default: 0 },
    paymentDiscrepancyNotes: { type: String, default: '' },
    invoiceDocuments: [{ type: String }],
    invoicePdfUrl: { type: String, default: '' },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

export const SupplierInvoiceModel =
  (mongoose.models.SupplierInvoice as mongoose.Model<ISupplierInvoiceDocument> | undefined) ||
  mongoose.model<ISupplierInvoiceDocument>('SupplierInvoice', supplierInvoiceSchema);

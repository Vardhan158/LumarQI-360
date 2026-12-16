import mongoose, { Schema, type Document } from 'mongoose';
import type { DeliveryStatus } from '../../domain/types.js';

export interface MaterialDeliveryDocument extends Document {
  deliveryReferenceCode: string;
  purchaseOrderId: string;
  projectId: string;
  deliveryChallanCode?: string;
  packingListCode?: string;
  asnReferenceCode?: string;
  dispatchQrCode?: string;
  ewayBillNumber?: string;
  dispatchWarehouse?: string;
  plannedDispatchDate?: Date;
  deliveryDate: Date;
  expectedDeliveryDate: Date;
  deliveryTimeSlot?: string;
  gpsTrackingUrl?: string;
  siteArrivalTimestamp?: Date;
  siteAccessInstructions?: string;
  failedDeliveryReason?: string;
  incidentReportNotes?: string;
  trackingHistory?: Array<{ status: string; location: string; notes: string; timestamp: Date }>;
  vehicleNumber?: string;
  vehicleType?: string;
  transporterName?: string;
  driverName?: string;
  driverPhone?: string;
  batchNumber?: string;
  manufacturingDate?: Date;
  expiryDate?: Date;
  countryOfOrigin?: string;
  manufacturerTestCertificates?: string[];
  millTestCertificates?: string[];
  qualityCertificates?: string[];
  conformityCertificates?: string[];
  bisCertifications?: string[];
  technicalDatasheetUrl?: string;
  safetyDataSheetUrl?: string;
  warrantyCertificateUrl?: string;
  thirdPartyLabReports?: string[];
  preDispatchInspectionRequested?: boolean;
  preDispatchInspectionStatus?: 'pending' | 'passed' | 'failed' | 'not_required';
  complianceReviewStatus?: 'pending' | 'approved' | 'rejected';
  loadingConfirmed?: boolean;
  dispatchAuthorizedBy?: string;
  dispatchedQuantity: number;
  deliveredQuantity: number;
  receiverUserId?: string;
  receiverName?: string;
  receivedAt?: Date;
  actualReceivedQuantity?: number;
  shortageQuantity?: number;
  excessQuantity?: number;
  transitDamagedQuantity?: number;
  deliveryEvidenceUrls?: string[];
  podDocumentUrl?: string;
  grnReferenceCode?: string;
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
    deliveryChallanCode: { type: String },
    packingListCode: { type: String },
    asnReferenceCode: { type: String },
    dispatchQrCode: { type: String },
    ewayBillNumber: { type: String, default: '' },
    dispatchWarehouse: { type: String, default: 'Central Regional Warehouse' },
    plannedDispatchDate: { type: Date, default: Date.now },
    deliveryDate: { type: Date, required: true, default: Date.now },
    expectedDeliveryDate: { type: Date, required: true },
    deliveryTimeSlot: { type: String, default: '09:00 AM - 01:00 PM' },
    gpsTrackingUrl: { type: String, default: '' },
    siteArrivalTimestamp: { type: Date },
    siteAccessInstructions: { type: String, default: 'Unload at Gate 2 Material Yard. Contact Storekeeper upon arrival.' },
    failedDeliveryReason: { type: String, default: '' },
    incidentReportNotes: { type: String, default: '' },
    trackingHistory: [
      {
        status: { type: String, required: true },
        location: { type: String, default: 'En Route' },
        notes: { type: String, default: '' },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    vehicleNumber: { type: String, default: '' },
    vehicleType: { type: String, default: '10-Ton Multi-Axle Truck' },
    transporterName: { type: String, default: 'Build360 Express Logistics' },
    driverName: { type: String, default: '' },
    driverPhone: { type: String, default: '' },
    batchNumber: { type: String, default: '' },
    manufacturingDate: { type: Date },
    expiryDate: { type: Date },
    countryOfOrigin: { type: String, default: 'India' },
    manufacturerTestCertificates: [{ type: String }],
    millTestCertificates: [{ type: String }],
    qualityCertificates: [{ type: String }],
    conformityCertificates: [{ type: String }],
    bisCertifications: [{ type: String }],
    technicalDatasheetUrl: { type: String, default: '' },
    safetyDataSheetUrl: { type: String, default: '' },
    warrantyCertificateUrl: { type: String, default: '' },
    thirdPartyLabReports: [{ type: String }],
    preDispatchInspectionRequested: { type: Boolean, default: false },
    preDispatchInspectionStatus: {
      type: String,
      enum: ['pending', 'passed', 'failed', 'not_required'],
      default: 'not_required',
    },
    complianceReviewStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    loadingConfirmed: { type: Boolean, default: true },
    dispatchAuthorizedBy: { type: String, default: 'Warehouse Logistics Dispatcher' },
    dispatchedQuantity: { type: Number, required: true, default: 0 },
    deliveredQuantity: { type: Number, required: true, default: 0 },
    receiverUserId: { type: String, default: '' },
    receiverName: { type: String, default: '' },
    receivedAt: { type: Date },
    actualReceivedQuantity: { type: Number, default: 0 },
    shortageQuantity: { type: Number, default: 0 },
    excessQuantity: { type: Number, default: 0 },
    transitDamagedQuantity: { type: Number, default: 0 },
    deliveryEvidenceUrls: [{ type: String }],
    podDocumentUrl: { type: String, default: '' },
    grnReferenceCode: { type: String, default: '' },
    status: {
      type: String,
      enum: ['dispatched', 'delivered', 'delay_reported'],
      default: 'dispatched',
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

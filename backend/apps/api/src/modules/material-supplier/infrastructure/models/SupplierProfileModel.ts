import mongoose, { Schema, Document } from 'mongoose';
import { SupplierVerificationStatus } from '../../domain/types.js';

export interface ISupplierProfileDocument extends Document {
  userId: string;
  profilePhotoUrl?: string;
  companyLogoUrl?: string;
  companyName: string;
  businessRegistrationType?: string;
  tradeLicenseNumber: string;
  panNumber?: string;
  gstin: string;
  contactPerson: string;
  email: string;
  phone: string;
  yearsOfExperience?: number;
  supplierClassification?: 'Manufacturer' | 'Authorized Distributor' | 'Dealer' | 'Trader';
  businessAddress: {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    stateProvince: string;
    postalCode: string;
    country: string;
  };
  warehouseAddresses?: Array<{
    addressLine1: string;
    city: string;
    stateProvince: string;
    postalCode: string;
  }>;
  bankDetails: {
    accountHolderName: string;
    accountNumber: string;
    ifscCode: string;
    bankName: string;
    branchName: string;
  };
  categoriesServed: string[];
  brandAuthorizations: string[];
  serviceableLocations?: string[];
  monthlyCapacityTonsOrUnits?: number;
  transportationCapabilities?: string;
  creditTermsDays: number;
  verificationStatus: SupplierVerificationStatus;
  rejectionReason?: string;
  credentialExpiryDate?: Date;
  verificationDocuments: Array<{
    documentType: string;
    documentUrl: string;
    uploadedAt: Date;
  }>;
  ratingAverage: number;
  totalRatingsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const supplierProfileSchema = new Schema<ISupplierProfileDocument>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    profilePhotoUrl: { type: String, default: '' },
    companyLogoUrl: { type: String, default: '' },
    companyName: { type: String, required: true, trim: true },
    businessRegistrationType: { type: String, default: 'Private Limited' },
    tradeLicenseNumber: { type: String, default: '', trim: true },
    panNumber: { type: String, default: '', trim: true },
    gstin: { type: String, default: '', trim: true },
    contactPerson: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    yearsOfExperience: { type: Number, default: 5 },
    supplierClassification: {
      type: String,
      enum: ['Manufacturer', 'Authorized Distributor', 'Dealer', 'Trader'],
      default: 'Authorized Distributor',
    },
    businessAddress: {
      addressLine1: { type: String, default: '' },
      addressLine2: { type: String, default: '' },
      city: { type: String, default: '' },
      stateProvince: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      country: { type: String, default: 'IN' },
    },
    warehouseAddresses: [
      {
        addressLine1: { type: String, default: '' },
        city: { type: String, default: '' },
        stateProvince: { type: String, default: '' },
        postalCode: { type: String, default: '' },
      },
    ],
    bankDetails: {
      accountHolderName: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
      ifscCode: { type: String, default: '' },
      bankName: { type: String, default: '' },
      branchName: { type: String, default: '' },
    },
    categoriesServed: [{ type: String }],
    brandAuthorizations: [{ type: String }],
    serviceableLocations: [{ type: String }],
    monthlyCapacityTonsOrUnits: { type: Number, default: 5000 },
    transportationCapabilities: { type: String, default: 'In-House Logistics Fleet & 3PL Logistics Partners' },
    creditTermsDays: { type: Number, default: 30 },
    verificationStatus: {
      type: String,
      enum: ['draft', 'pending', 'verified', 'rejected'],
      default: 'draft',
      index: true,
    },
    rejectionReason: { type: String },
    credentialExpiryDate: { type: Date },
    verificationDocuments: [
      {
        documentType: { type: String, required: true },
        documentUrl: { type: String, required: true },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    ratingAverage: { type: Number, default: 5.0 },
    totalRatingsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const SupplierProfileModel =
  (mongoose.models.SupplierProfile as mongoose.Model<ISupplierProfileDocument> | undefined) ||
  mongoose.model<ISupplierProfileDocument>('SupplierProfile', supplierProfileSchema);

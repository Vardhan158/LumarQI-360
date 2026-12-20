import mongoose, { Schema, type Document } from 'mongoose';

export interface ContractorProfileDocument extends Document {
  contractorUserId: string;
  companyName: string;
  profilePhotoUrl?: string;
  companyLogoUrl?: string;
  businessRegistrationType?: string;
  companyRegistrationNumber?: string;
  panNumber?: string;
  gstinNumber?: string;
  contractorLicenseNumber?: string;
  licenseExpiryDate?: Date;
  registeredOfficeAddress?: string;
  authorizedRepresentativeName?: string;
  specializations: string[];
  yearsOfExperience: number;
  serviceRegions: Array<{
    city: string;
    state?: string;
    country: string;
    serviceRadiusKm?: number;
  }>;
  supportedCategories: string[];
  portfolioProjects: Array<{
    title: string;
    description: string;
    location: string;
    completedYear: number;
    category: string;
  }>;
  workforceCapacity?: number;
  equipmentCapacitySummary?: string;
  maxProjectCapacity: number;
  currentProjectCount: number;
  insuranceVerified: boolean;
  insuranceExpiryDate?: Date;
  labourComplianceRegistration?: string;
  bankDetails?: {
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
  };
  credentialStatus: 'draft' | 'pending_verification' | 'under_review' | 'verified' | 'needs_revision' | 'rejected' | 'suspended';
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
  status: 'pending' | 'verified' | 'rejected' | 'suspended';
  createdAt: Date;
  updatedAt: Date;
}

const contractorProfileSchema = new Schema<ContractorProfileDocument>(
  {
    contractorUserId: { type: String, required: true, unique: true, index: true },
    companyName: { type: String, required: true, trim: true },
    profilePhotoUrl: { type: String },
    companyLogoUrl: { type: String },
    businessRegistrationType: { type: String, default: 'Private Limited' },
    companyRegistrationNumber: { type: String },
    panNumber: { type: String },
    gstinNumber: { type: String },
    contractorLicenseNumber: { type: String, default: 'PWD/GRADE-A/2026/894' },
    licenseExpiryDate: { type: Date },
    registeredOfficeAddress: { type: String },
    authorizedRepresentativeName: { type: String },
    specializations: { type: [String], default: [] },
    yearsOfExperience: {
      type: Number,
      default: 0,
      min: [0, 'Years of experience must be a non-negative integer.'],
      validate: {
        validator: Number.isInteger,
        message: 'Years of experience must be a whole integer number.',
      },
    },
    serviceRegions: {
      type: [
        {
          city: { type: String, required: true },
          state: { type: String },
          country: { type: String, required: true, default: 'India' },
          serviceRadiusKm: { type: Number, default: 50 },
        },
      ],
      default: [],
    },
    supportedCategories: { type: [String], default: ['Residential', 'Commercial'] },
    portfolioProjects: {
      type: [
        {
          title: { type: String, required: true },
          description: { type: String, default: '' },
          location: { type: String, required: true },
          completedYear: { type: Number, required: true },
          category: { type: String, default: 'General Construction' },
        },
      ],
      default: [],
    },
    workforceCapacity: {
      type: Number,
      default: 1,
      min: [1, 'Workforce capacity must be a positive integer.'],
      validate: {
        validator: Number.isInteger,
        message: 'Workforce capacity must be a whole integer number.',
      },
    },
    equipmentCapacitySummary: { type: String, default: 'Ready-Mix Concrete Pump, 15-Ton Crane, Scaffolding' },
    maxProjectCapacity: {
      type: Number,
      default: 1,
      min: [1, 'Maximum project capacity must be a positive integer.'],
      validate: {
        validator: Number.isInteger,
        message: 'Maximum project capacity must be a whole integer number.',
      },
    },
    currentProjectCount: { type: Number, default: 0 },
    insuranceVerified: { type: Boolean, default: true },
    insuranceExpiryDate: { type: Date },
    labourComplianceRegistration: { type: String },
    bankDetails: {
      bankName: { type: String },
      accountNumber: { type: String },
      ifscCode: { type: String },
    },
    credentialStatus: {
      type: String,
      enum: ['draft', 'pending_verification', 'under_review', 'verified', 'needs_revision', 'rejected', 'suspended'],
      default: 'verified',
      index: true,
    },
    rejectionReason: { type: String },
    reviewedBy: { type: String },
    reviewedAt: { type: Date },
    status: {
      type: String,
      enum: ['pending', 'verified', 'rejected', 'suspended'],
      default: 'verified',
      index: true,
    },
  },
  { timestamps: true }
);

export const ContractorProfileModel =
  (mongoose.models.ContractorProfile as mongoose.Model<ContractorProfileDocument>) ||
  mongoose.model<ContractorProfileDocument>('ContractorProfile', contractorProfileSchema);

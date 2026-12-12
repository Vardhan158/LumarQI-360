import mongoose, { Schema, type Document } from 'mongoose';

export interface ContractorProfileDocument extends Document {
  contractorUserId: string;
  companyName: string;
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
  maxProjectCapacity: number;
  currentProjectCount: number;
  insuranceVerified: boolean;
  insuranceExpiryDate?: Date;
  status: 'pending' | 'verified' | 'rejected' | 'suspended';
  createdAt: Date;
  updatedAt: Date;
}

const contractorProfileSchema = new Schema<ContractorProfileDocument>(
  {
    contractorUserId: { type: String, required: true, unique: true, index: true },
    companyName: { type: String, required: true, trim: true },
    specializations: { type: [String], default: [] },
    yearsOfExperience: { type: Number, default: 0 },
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
    maxProjectCapacity: { type: Number, default: 5 },
    currentProjectCount: { type: Number, default: 0 },
    insuranceVerified: { type: Boolean, default: true },
    insuranceExpiryDate: { type: Date },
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

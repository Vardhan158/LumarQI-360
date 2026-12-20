import mongoose, { Document, Schema } from 'mongoose';
import type {
  AvailabilitySchedule,
  CredentialStatus,
  EducationalQualification,
  FirmDetails,
  PortfolioProject,
  ServiceLocation,
} from '../../domain/types.js';

export interface IArchitectProfileDocument extends Document {
  userId: string;
  credentialStatus: CredentialStatus;
  licenseApplicable: boolean;
  licenseNumber?: string;
  licensingAuthority?: string;
  licenseIssueDate?: string;
  licenseExpiryDate?: string;
  qualification?: string;
  headline?: string;
  bio?: string;
  yearsOfExperience?: number;
  specializations: string[];
  education: EducationalQualification[];
  firmDetails: FirmDetails;
  serviceLocations: ServiceLocation[];
  portfolioProjects: PortfolioProject[];
  availability: AvailabilitySchedule;
  completionPercentage: number;
  submittedRevisionNumber: number;
  currentRevisionId?: string;
  submittedAt?: Date;
  reviewedAt?: Date;
  reviewedBy?: string;
  reviewerName?: string;
  verifiedAt?: Date;
  rejectionReason?: string;
  reviewNotes?: string;
  lastReminderSentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const educationSchema = new Schema<EducationalQualification>(
  {
    id: { type: String, required: true },
    degree: { type: String, required: true, trim: true },
    institution: { type: String, required: true, trim: true },
    fieldOfStudy: { type: String, trim: true },
    graduationYear: { type: Number, required: true },
    honors: { type: String, trim: true },
  },
  { _id: false }
);

const firmDetailsSchema = new Schema<FirmDetails>(
  {
    firmName: { type: String, trim: true },
    registrationNumber: { type: String, trim: true },
    website: { type: String, trim: true },
    teamSize: { type: Number, min: 1 },
    address: { type: String, trim: true },
    roleInFirm: { type: String, trim: true },
  },
  { _id: false }
);

const serviceLocationSchema = new Schema<ServiceLocation>(
  {
    city: { type: String, required: true, trim: true },
    state: { type: String, trim: true },
    country: { type: String, required: true, trim: true },
    serviceRadiusKm: { type: Number, min: 0 },
    remoteAvailable: { type: Boolean, default: false },
  },
  { _id: false }
);

const portfolioProjectSchema = new Schema<PortfolioProject>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    location: { type: String, trim: true },
    completionYear: { type: Number },
    areaSqFt: { type: Number },
    budgetRange: { type: String, trim: true },
    summary: { type: String, required: true, trim: true },
    roleDescription: { type: String, trim: true },
    referenceUrl: { type: String, trim: true },
  },
  { _id: false }
);

const availabilitySchema = new Schema<AvailabilitySchedule>(
  {
    status: {
      type: String,
      enum: ['available', 'limited', 'unavailable'],
      default: 'available',
      required: true,
    },
    availableFrom: { type: String, trim: true },
    maxConcurrentProjects: { type: Number, min: 0 },
    consultationModes: { type: [String], default: [] },
    preferredProjectTypes: { type: [String], default: [] },
    notes: { type: String, trim: true },
  },
  { _id: false }
);

const architectProfileSchema = new Schema<IArchitectProfileDocument>(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    credentialStatus: {
      type: String,
      enum: [
        'draft',
        'pending_verification',
        'under_review',
        'verified',
        'rejected',
        'expired',
      ],
      default: 'draft',
      required: true,
      index: true,
    },
    licenseApplicable: { type: Boolean, default: true, required: true },
    licenseNumber: { type: String, trim: true },
    licensingAuthority: { type: String, trim: true },
    licenseIssueDate: { type: String, trim: true },
    licenseExpiryDate: { type: String, trim: true },
    qualification: { type: String, trim: true },
    headline: { type: String, trim: true },
    bio: { type: String, trim: true },
    yearsOfExperience: { type: Number, min: 0, max: 80 },
    specializations: { type: [String], default: [] },
    education: { type: [educationSchema], default: [] },
    firmDetails: { type: firmDetailsSchema, default: {} },
    serviceLocations: { type: [serviceLocationSchema], default: [] },
    portfolioProjects: { type: [portfolioProjectSchema], default: [] },
    availability: {
      type: availabilitySchema,
      default: () => ({
        status: 'available',
        consultationModes: ['video', 'in_person'],
        preferredProjectTypes: [],
      }),
    },
    completionPercentage: { type: Number, default: 0, min: 0, max: 100 },
    submittedRevisionNumber: { type: Number, default: 0, min: 0 },
    currentRevisionId: { type: String },
    submittedAt: { type: Date },
    reviewedAt: { type: Date },
    reviewedBy: { type: String },
    reviewerName: { type: String },
    verifiedAt: { type: Date },
    rejectionReason: { type: String },
    reviewNotes: { type: String },
    lastReminderSentAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

architectProfileSchema.index({ credentialStatus: 1, submittedAt: -1 });

export const ArchitectProfileModel =
  (mongoose.models.ArchitectProfile as mongoose.Model<IArchitectProfileDocument> | undefined) ||
  mongoose.model<IArchitectProfileDocument>('ArchitectProfile', architectProfileSchema);

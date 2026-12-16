import mongoose, { Schema, type Document } from 'mongoose';

export interface IGovernmentAssistantProfileDocument extends Document {
  userId: string;
  officerName: string;
  profilePhotoUrl?: string;
  classification?: 'individual' | 'agency';
  agencyName?: string;
  businessRegistrationNumber?: string;
  taxId?: string;
  department: string;
  designation: string;
  licenseSealCode: string;
  qualifications?: string[];
  experienceYears?: number;
  regulatoryExperienceYears?: number;
  specializations?: string[];
  supportedConstructionCategories?: string[];
  jurisdictions: string[];
  supportedMunicipalities?: string[];
  supportedDepartments?: string[];
  licenseDocumentUrl?: string;
  identityDocumentUrl?: string;
  agencyDocumentUrl?: string;
  projectReferences?: string[];
  serviceChargesNotes?: string;
  representationScope?: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  verificationRejectionReason?: string;
  credentialExpiryDate?: Date;
  conflictOfInterestDeclared?: boolean;
  activeApplicationsCount: number;
  completedClearancesCount: number;
  contactEmail: string;
  contactPhone: string;
  officeAddress: string;
  createdAt: Date;
  updatedAt: Date;
}

const governmentAssistantProfileSchema = new Schema<IGovernmentAssistantProfileDocument>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    officerName: { type: String, required: true },
    profilePhotoUrl: { type: String, default: '' },
    classification: { type: String, enum: ['individual', 'agency'], default: 'individual' },
    agencyName: { type: String, default: 'LumarQI Statutory Clearances Consultancy' },
    businessRegistrationNumber: { type: String, default: 'REG-KA-2022-8891' },
    taxId: { type: String, default: '29AAAAA0000A1Z5' },
    department: { type: String, default: 'Town Planning & Municipal Clearances Dept' },
    designation: { type: String, default: 'Senior Statutory Clearance Officer' },
    licenseSealCode: { type: String, default: 'GOV-TPO-99201' },
    qualifications: [{ type: String }],
    experienceYears: { type: Number, default: 12 },
    regulatoryExperienceYears: { type: Number, default: 10 },
    specializations: [{ type: String }],
    supportedConstructionCategories: [{ type: String }],
    jurisdictions: [{ type: String }],
    supportedMunicipalities: [{ type: String }],
    supportedDepartments: [{ type: String }],
    licenseDocumentUrl: { type: String, default: '' },
    identityDocumentUrl: { type: String, default: '' },
    agencyDocumentUrl: { type: String, default: '' },
    projectReferences: [{ type: String }],
    serviceChargesNotes: { type: String, default: 'Standard Statutory Consultation Fee Schedule v2.0' },
    representationScope: { type: String, default: 'Authorized for Municipal Building Plan Sanctions and NOC clearances.' },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'verified',
    },
    verificationRejectionReason: { type: String, default: '' },
    credentialExpiryDate: { type: Date },
    conflictOfInterestDeclared: { type: Boolean, default: true },
    activeApplicationsCount: { type: Number, default: 0 },
    completedClearancesCount: { type: Number, default: 0 },
    contactEmail: { type: String, default: 'govassistant@lumarqi.com' },
    contactPhone: { type: String, default: '+919876543215' },
    officeAddress: { type: String, default: 'BBMP Head Office, Corporation Circle, Bengaluru - 560002' },
  },
  { timestamps: true }
);

export const GovernmentAssistantProfileModel =
  (mongoose.models.GovernmentAssistantProfile as mongoose.Model<IGovernmentAssistantProfileDocument>) ||
  mongoose.model<IGovernmentAssistantProfileDocument>('GovernmentAssistantProfile', governmentAssistantProfileSchema);

import mongoose, { Schema, type Document } from 'mongoose';

export interface IGovernmentAssistantProfileDocument extends Document {
  userId: string;
  officerName: string;
  department: string;
  designation: string;
  licenseSealCode: string;
  jurisdictions: string[];
  verificationStatus: 'pending' | 'verified' | 'rejected';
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
    department: { type: String, default: 'Town Planning & Municipal Clearances Dept' },
    designation: { type: String, default: 'Senior Statutory Clearance Officer' },
    licenseSealCode: { type: String, default: 'GOV-TPO-99201' },
    jurisdictions: [{ type: String }],
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'verified',
    },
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

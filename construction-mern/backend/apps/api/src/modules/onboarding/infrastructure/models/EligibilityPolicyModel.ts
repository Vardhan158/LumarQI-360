import mongoose, { Document, Schema } from 'mongoose';
import type { DocumentCategory } from '../../domain/types.js';

export interface IEligibilityPolicyDocument extends Document {
  policyKey: string;
  version: number;
  requireVerifiedCredentials: boolean;
  requireActiveAccount: boolean;
  requireValidLicenseWhenApplicable: boolean;
  allowEngagementWithExpiredCredentials: boolean;
  minimumCompletionPercentage: number;
  requiredDocumentCategories: DocumentCategory[];
  renewalReminderDaysBeforeExpiry: number;
  statutoryDisclaimer: string;
  updatedBy?: string;
  updatedAt: Date;
}

const eligibilityPolicySchema = new Schema<IEligibilityPolicyDocument>(
  {
    policyKey: { type: String, required: true, unique: true, default: 'default' },
    version: { type: Number, required: true, default: 1 },
    requireVerifiedCredentials: { type: Boolean, required: true, default: true },
    requireActiveAccount: { type: Boolean, required: true, default: true },
    requireValidLicenseWhenApplicable: { type: Boolean, required: true, default: true },
    allowEngagementWithExpiredCredentials: { type: Boolean, required: true, default: false },
    minimumCompletionPercentage: { type: Number, required: true, default: 100, min: 0, max: 100 },
    requiredDocumentCategories: { type: [String], default: [] },
    renewalReminderDaysBeforeExpiry: { type: Number, required: true, default: 30, min: 1 },
    statutoryDisclaimer: {
      type: String,
      required: true,
      default:
        'Platform verification reflects review of submitted onboarding materials for marketplace readiness only and does not constitute statutory licensing, government certification, or legal authorization to practice architecture.',
    },
    updatedBy: { type: String },
    updatedAt: { type: Date, default: Date.now, required: true },
  },
  { timestamps: false }
);

export const EligibilityPolicyModel =
  (mongoose.models.EligibilityPolicy as mongoose.Model<IEligibilityPolicyDocument> | undefined) ||
  mongoose.model<IEligibilityPolicyDocument>('EligibilityPolicy', eligibilityPolicySchema);

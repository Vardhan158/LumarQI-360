import mongoose, { Schema, type Document } from 'mongoose';

export interface PlatformSettingsDocument extends Document {
  key: string;
  companyProfile: Record<string, unknown>;
  branding: Record<string, unknown>;
  serviceCategories: string[];
  documentRequirements: string[];
  verificationRules: Record<string, unknown>;
  notificationTemplates: Record<string, unknown>;
  securityPolicies: Record<string, unknown>;
  paymentConfiguration: Record<string, unknown>;
  updatedBy: string;
}

const schema = new Schema<PlatformSettingsDocument>({
  key: { type: String, unique: true, default: 'platform', required: true },
  companyProfile: { type: Schema.Types.Mixed, default: {} }, branding: { type: Schema.Types.Mixed, default: {} },
  serviceCategories: { type: [String], default: [] }, documentRequirements: { type: [String], default: [] },
  verificationRules: { type: Schema.Types.Mixed, default: {} }, notificationTemplates: { type: Schema.Types.Mixed, default: {} },
  securityPolicies: { type: Schema.Types.Mixed, default: {} }, paymentConfiguration: { type: Schema.Types.Mixed, default: {} },
  updatedBy: { type: String, default: '' },
}, { timestamps: true, versionKey: false });

export const PlatformSettingsModel = (mongoose.models.PlatformSettings as mongoose.Model<PlatformSettingsDocument> | undefined) || mongoose.model<PlatformSettingsDocument>('PlatformSettings', schema);

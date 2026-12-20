import mongoose, { Schema } from 'mongoose';
const schema = new Schema({
    key: { type: String, unique: true, default: 'platform', required: true },
    companyProfile: { type: Schema.Types.Mixed, default: {} }, branding: { type: Schema.Types.Mixed, default: {} },
    serviceCategories: { type: [String], default: [] }, documentRequirements: { type: [String], default: [] },
    verificationRules: { type: Schema.Types.Mixed, default: {} }, notificationTemplates: { type: Schema.Types.Mixed, default: {} },
    securityPolicies: { type: Schema.Types.Mixed, default: {} }, paymentConfiguration: { type: Schema.Types.Mixed, default: {} },
    updatedBy: { type: String, default: '' },
}, { timestamps: true, versionKey: false });
export const PlatformSettingsModel = mongoose.models.PlatformSettings || mongoose.model('PlatformSettings', schema);

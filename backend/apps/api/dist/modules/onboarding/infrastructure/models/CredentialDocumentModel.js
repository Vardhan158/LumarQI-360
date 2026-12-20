import mongoose, { Schema } from 'mongoose';
const credentialDocumentSchema = new Schema({
    architectUserId: { type: String, required: true, index: true },
    profileId: { type: String, required: true, index: true },
    category: {
        type: String,
        enum: [
            'license_certificate',
            'degree_certificate',
            'identity_proof',
            'portfolio_pdf',
            'insurance_certificate',
            'firm_registration',
            'other',
        ],
        required: true,
    },
    title: { type: String, required: true, trim: true },
    originalFileName: { type: String, required: true, trim: true },
    storageKey: { type: String, required: true, unique: true },
    externalUrl: { type: String, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    sha256: { type: String, required: true },
    issueDate: { type: String, trim: true },
    expiryDate: { type: String, trim: true },
    uploadedBy: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now, required: true },
}, { timestamps: false });
credentialDocumentSchema.index({ architectUserId: 1, uploadedAt: -1 });
export const CredentialDocumentModel = mongoose.models.CredentialDocument ||
    mongoose.model('CredentialDocument', credentialDocumentSchema);

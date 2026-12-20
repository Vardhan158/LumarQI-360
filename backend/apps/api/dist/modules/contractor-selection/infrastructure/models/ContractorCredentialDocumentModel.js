import mongoose, { Schema } from 'mongoose';
const contractorCredentialDocumentSchema = new Schema({
    contractorUserId: { type: String, required: true, index: true },
    category: {
        type: String,
        enum: ['license', 'insurance', 'tax', 'safety', 'other'],
        required: true,
    },
    title: { type: String, required: true },
    originalFileName: { type: String, required: true },
    storageKey: { type: String, required: true },
    documentUrl: { type: String, trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    issueDate: { type: Date },
    expiryDate: { type: Date },
    verified: { type: Boolean, default: false },
    verificationStatus: {
        type: String,
        enum: ['pending', 'verified', 'rejected'],
        default: 'verified',
    },
    rejectionReason: { type: String },
}, { timestamps: true });
export const ContractorCredentialDocumentModel = mongoose.models.ContractorCredentialDocument ||
    mongoose.model('ContractorCredentialDocument', contractorCredentialDocumentSchema);

import mongoose, { Schema } from 'mongoose';
const contractorEngagementOfferSchema = new Schema({
    requestId: { type: String, required: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    contractorUserId: { type: String, required: true, index: true },
    customerUserId: { type: String, required: true, index: true },
    versionNumber: { type: Number, required: true },
    projectReference: { type: String, required: true },
    proposedConstructionScope: { type: String, required: true },
    estimatedFee: {
        applicable: { type: Boolean, required: true, default: true },
        amount: { type: Number },
        currency: { type: String },
        feeStructure: {
            type: String,
            enum: ['fixed', 'percentage', 'milestone_based', 'hourly'],
        },
        feeNotes: { type: String },
    },
    estimatedDuration: { type: String, required: true },
    deliverables: { type: [String], default: [] },
    engagementTerms: { type: String, required: true },
    validUntil: { type: Date, required: true, index: true },
    additionalRemarks: { type: String },
    status: {
        type: String,
        enum: [
            'pending_customer_review',
            'revision_requested',
            'accepted',
            'rejected',
            'withdrawn',
            'superseded',
            'expired',
        ],
        default: 'pending_customer_review',
        index: true,
    },
    customerFeedback: { type: String },
    submittedAt: { type: Date, required: true, default: Date.now },
    respondedAt: { type: Date },
    withdrawnAt: { type: Date },
}, { timestamps: true });
contractorEngagementOfferSchema.index({ requestId: 1, versionNumber: 1 }, { unique: true });
export const ContractorEngagementOfferModel = mongoose.models.ContractorEngagementOffer ||
    mongoose.model('ContractorEngagementOffer', contractorEngagementOfferSchema);

import mongoose, { Schema } from 'mongoose';
const supplierRfqSchema = new Schema({
    rfqCode: { type: String, required: true, unique: true, index: true },
    requesterUserId: { type: String, required: true, index: true },
    requesterRole: { type: String, enum: ['client', 'contractor'], required: true },
    projectId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    items: [
        {
            materialName: { type: String, required: true },
            category: { type: String, required: true },
            specification: { type: String, required: true },
            requiredQuantity: { type: Number, required: true, min: 0.01 },
            uom: { type: String, required: true },
            approvedBrands: [{ type: String }],
        },
    ],
    deliveryLocation: { type: String, required: true },
    requiredDeliveryDate: { type: Date, required: true },
    allowPartialDelivery: { type: Boolean, default: true },
    submissionDeadline: { type: Date },
    rfqDocuments: [{ docName: { type: String }, docUrl: { type: String } }],
    commercialTerms: { type: String, default: 'Standard Build360 Commercial Terms' },
    invitedSupplierUserIds: [{ type: String }],
    participationStatus: {
        type: String,
        enum: ['pending', 'interested', 'declined', 'quoted'],
        default: 'pending',
    },
    clarifications: [
        {
            question: { type: String, required: true },
            answer: { type: String },
            askedByUserId: { type: String, required: true },
            askedAt: { type: Date, default: Date.now },
        },
    ],
    notes: { type: String },
    status: {
        type: String,
        enum: ['open', 'quoted', 'closed', 'cancelled'],
        default: 'open',
        index: true,
    },
}, { timestamps: true });
export const SupplierRfqModel = mongoose.models.SupplierRfq ||
    mongoose.model('SupplierRfq', supplierRfqSchema);

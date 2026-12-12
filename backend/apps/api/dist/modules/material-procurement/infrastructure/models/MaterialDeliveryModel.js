import mongoose, { Schema } from 'mongoose';
const materialDeliverySchema = new Schema({
    deliveryReferenceCode: { type: String, required: true, unique: true, index: true },
    purchaseOrderId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    deliveryDate: { type: Date, required: true, default: Date.now },
    expectedDeliveryDate: { type: Date, required: true },
    dispatchedQuantity: { type: Number, required: true, default: 0 },
    deliveredQuantity: { type: Number, required: true, default: 0 },
    status: {
        type: String,
        enum: ['dispatched', 'delivered', 'delay_reported'],
        default: 'delivered',
        index: true,
    },
    delayReason: { type: String },
    revisedDeliveryDate: { type: Date },
}, { timestamps: { createdAt: true, updatedAt: false } });
export const MaterialDeliveryModel = mongoose.models.MaterialDelivery ||
    mongoose.model('MaterialDelivery', materialDeliverySchema);

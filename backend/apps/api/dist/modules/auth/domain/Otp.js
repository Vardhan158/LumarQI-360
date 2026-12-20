import mongoose, { Schema } from 'mongoose';
const otpSchema = new Schema({
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        index: true,
    },
    otpHash: {
        type: String,
        required: true,
    },
    purpose: {
        type: String,
        enum: ['account_verification', 'password_reset', 'phone_update'],
        default: 'account_verification',
    },
    attempts: {
        type: Number,
        default: 0,
    },
    consumed: {
        type: Boolean,
        default: false,
    },
    expiresAt: {
        type: Date,
        required: true,
        index: { expires: 0 }, // TTL index for automatic cleanup
    },
    lastResentAt: {
        type: Date,
        default: Date.now,
    },
}, {
    timestamps: true,
});
otpSchema.index({ email: 1, purpose: 1, consumed: 1 });
export const Otp = mongoose.models.Otp ||
    mongoose.model('Otp', otpSchema);

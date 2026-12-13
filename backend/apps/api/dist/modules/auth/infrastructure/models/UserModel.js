import mongoose, { Schema } from 'mongoose';
const architectProfileSchema = new Schema({
    licenseNumber: { type: String, trim: true },
    firmName: { type: String, trim: true },
    specialization: { type: String, trim: true },
    yearsOfExperience: { type: Number, min: 0, max: 80 },
}, { _id: false });
const userSchema = new Schema({
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true,
        index: true,
    },
    mobileNumber: {
        type: String,
        trim: true,
    },
    pendingMobileNumber: {
        type: String,
        trim: true,
    },
    password: {
        type: String,
        select: false,
        required: function () {
            return this.authProvider === 'local';
        },
    },
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
    },
    role: {
        type: String,
        enum: [
            'client',
            'contractor',
            'architect',
            'admin',
            'quality_inspector',
            'government_assistant',
        ],
        default: 'client',
        required: true,
    },
    status: {
        type: String,
        enum: ['pending_verification', 'active', 'suspended', 'deactivated'],
        default: 'pending_verification',
        required: true,
        index: true,
    },
    statusReason: {
        type: String,
        trim: true,
    },
    suspendedAt: {
        type: Date,
    },
    emailVerified: {
        type: Boolean,
        default: false,
        required: true,
    },
    mobileVerified: {
        type: Boolean,
        default: false,
        required: true,
    },
    authProvider: {
        type: String,
        enum: ['local', 'oidc', 'google', 'microsoft'],
        default: 'local',
        required: true,
    },
    providerSubject: {
        type: String,
        trim: true,
    },
    tokenVersion: {
        type: Number,
        default: 0,
        required: true,
    },
    failedLoginAttempts: {
        type: Number,
        default: 0,
        required: true,
    },
    lockUntil: {
        type: Date,
    },
    lastLoginAt: {
        type: Date,
    },
    architectProfile: {
        type: architectProfileSchema,
    },
}, {
    timestamps: true,
});
userSchema.index({ mobileNumber: 1 }, {
    unique: true,
    partialFilterExpression: { mobileNumber: { $type: 'string' } },
});
userSchema.index({ authProvider: 1, providerSubject: 1 }, {
    unique: true,
    partialFilterExpression: { providerSubject: { $type: 'string' } },
});
export const UserModel = mongoose.models.User ||
    mongoose.model('User', userSchema);
export const User = UserModel;

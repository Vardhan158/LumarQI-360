import mongoose, { Schema } from 'mongoose';
const contractorProfileSchema = new Schema({
    contractorUserId: { type: String, required: true, unique: true, index: true },
    companyName: { type: String, required: true, trim: true },
    specializations: { type: [String], default: [] },
    yearsOfExperience: { type: Number, default: 0 },
    serviceRegions: {
        type: [
            {
                city: { type: String, required: true },
                state: { type: String },
                country: { type: String, required: true, default: 'India' },
                serviceRadiusKm: { type: Number, default: 50 },
            },
        ],
        default: [],
    },
    supportedCategories: { type: [String], default: ['Residential', 'Commercial'] },
    portfolioProjects: {
        type: [
            {
                title: { type: String, required: true },
                description: { type: String, default: '' },
                location: { type: String, required: true },
                completedYear: { type: Number, required: true },
                category: { type: String, default: 'General Construction' },
            },
        ],
        default: [],
    },
    maxProjectCapacity: { type: Number, default: 5 },
    currentProjectCount: { type: Number, default: 0 },
    insuranceVerified: { type: Boolean, default: true },
    insuranceExpiryDate: { type: Date },
    status: {
        type: String,
        enum: ['pending', 'verified', 'rejected', 'suspended'],
        default: 'verified',
        index: true,
    },
}, { timestamps: true });
export const ContractorProfileModel = mongoose.models.ContractorProfile ||
    mongoose.model('ContractorProfile', contractorProfileSchema);

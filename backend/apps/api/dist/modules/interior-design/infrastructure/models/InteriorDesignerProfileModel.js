import mongoose, { Schema } from 'mongoose';
const profileSchema = new Schema({
    userId: { type: String, required: true, unique: true, index: true },
    qualification: { type: String, default: '' },
    experienceYears: { type: Number, default: 0 },
    specializations: [{ type: String }],
    portfolio: [{ title: { type: String, default: '' }, url: { type: String, default: '' }, description: { type: String, default: '' } }],
    serviceAreas: [{ type: String }],
    supportingCredentials: [{ name: { type: String, default: '' }, url: { type: String, default: '' } }],
    verificationStatus: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
}, { timestamps: true });
export const InteriorDesignerProfileModel = mongoose.models.InteriorDesignerProfile ||
    mongoose.model('InteriorDesignerProfile', profileSchema);

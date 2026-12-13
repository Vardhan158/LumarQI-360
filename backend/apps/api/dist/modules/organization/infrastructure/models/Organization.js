import mongoose, { Schema } from 'mongoose';
const organizationSchema = new Schema({
    name: {
        type: String,
        required: [true, 'Organization name is required'],
        trim: true,
    },
    code: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        index: true,
    },
    ownerId: {
        type: String,
        required: true,
        index: true,
    },
    status: {
        type: String,
        enum: ['active', 'suspended'],
        default: 'active',
    },
}, { timestamps: true });
export const Organization = mongoose.models.Organization ||
    mongoose.model('Organization', organizationSchema);

import mongoose, { Schema } from 'mongoose';
const organizationMemberSchema = new Schema({
    organizationId: {
        type: String,
        required: true,
        index: true,
    },
    userId: {
        type: String,
        required: true,
        index: true,
    },
    role: {
        type: String,
        enum: ['owner', 'admin', 'member', 'guest'],
        default: 'member',
    },
    status: {
        type: String,
        enum: ['active', 'pending', 'revoked'],
        default: 'active',
    },
}, { timestamps: true });
organizationMemberSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
export const OrganizationMember = mongoose.models.OrganizationMember ||
    mongoose.model('OrganizationMember', organizationMemberSchema);

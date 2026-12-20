import mongoose, { Schema } from 'mongoose';
const revokedTokenSchema = new Schema({
    tokenHash: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    userId: {
        type: String,
        required: true,
        index: true,
    },
    expiresAt: {
        type: Date,
        required: true,
        index: { expires: 0 }, // TTL Index: MongoDB automatically purges expired revoked tokens
    },
}, {
    timestamps: true,
});
export const RevokedToken = mongoose.models.RevokedToken ||
    mongoose.model('RevokedToken', revokedTokenSchema);

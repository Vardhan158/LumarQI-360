import mongoose, { Schema } from 'mongoose';
const schema = new Schema({
    title: { type: String, required: true, trim: true }, message: { type: String, required: true, trim: true },
    audience: { type: String, required: true, default: 'all' }, createdBy: { type: String, required: true },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });
export const AdminAnnouncementModel = mongoose.models.AdminAnnouncement || mongoose.model('AdminAnnouncement', schema);

import mongoose, { Schema, type Document } from 'mongoose';

export interface AdminAnnouncementDocument extends Document {
  title: string;
  message: string;
  audience: string;
  createdBy: string;
  createdAt: Date;
}

const schema = new Schema<AdminAnnouncementDocument>({
  title: { type: String, required: true, trim: true }, message: { type: String, required: true, trim: true },
  audience: { type: String, required: true, default: 'all' }, createdBy: { type: String, required: true },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

export const AdminAnnouncementModel = (mongoose.models.AdminAnnouncement as mongoose.Model<AdminAnnouncementDocument> | undefined) || mongoose.model<AdminAnnouncementDocument>('AdminAnnouncement', schema);

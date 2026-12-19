import mongoose, { Schema, type Document } from 'mongoose';

export interface IInteriorDesignerProfileDocument extends Document {
  userId: string;
  qualification: string;
  experienceYears: number;
  specializations: string[];
  portfolio: Array<{ title: string; url: string; description?: string }>;
  serviceAreas: string[];
  supportingCredentials: Array<{ name: string; url: string }>;
  verificationStatus: 'pending' | 'verified' | 'rejected';
}

const profileSchema = new Schema<IInteriorDesignerProfileDocument>({
  userId: { type: String, required: true, unique: true, index: true },
  qualification: { type: String, default: '' },
  experienceYears: { type: Number, default: 0 },
  specializations: [{ type: String }],
  portfolio: [{ title: { type: String, default: '' }, url: { type: String, default: '' }, description: { type: String, default: '' } }],
  serviceAreas: [{ type: String }],
  supportingCredentials: [{ name: { type: String, default: '' }, url: { type: String, default: '' } }],
  verificationStatus: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
}, { timestamps: true });

export const InteriorDesignerProfileModel =
  (mongoose.models.InteriorDesignerProfile as mongoose.Model<IInteriorDesignerProfileDocument> | undefined) ||
  mongoose.model<IInteriorDesignerProfileDocument>('InteriorDesignerProfile', profileSchema);

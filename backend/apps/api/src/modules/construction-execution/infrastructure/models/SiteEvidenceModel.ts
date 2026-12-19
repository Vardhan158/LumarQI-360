import mongoose, { Schema, type Document } from 'mongoose';

export interface SiteEvidenceDocument extends Document {
  projectId: string;
  referenceId: string;
  referenceType: 'work_package' | 'milestone' | 'daily_log';
  title: string;
  storageKey: string;
  uploaderUserId: string;
  uploadedAt: Date;
}

const siteEvidenceSchema = new Schema<SiteEvidenceDocument>(
  {
    projectId: { type: String, required: true, index: true },
    referenceId: { type: String, required: true, index: true },
    referenceType: {
      type: String,
      enum: ['work_package', 'milestone', 'daily_log'],
      required: true,
    },
    title: { type: String, required: true },
    storageKey: { type: String, required: true },
    uploaderUserId: { type: String, required: true },
    uploadedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false },
);

export const SiteEvidenceModel =
  (mongoose.models.SiteEvidence as mongoose.Model<SiteEvidenceDocument>) ||
  mongoose.model<SiteEvidenceDocument>('SiteEvidence', siteEvidenceSchema);

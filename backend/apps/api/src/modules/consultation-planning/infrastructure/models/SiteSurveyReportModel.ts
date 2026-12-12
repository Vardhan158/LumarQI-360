import mongoose, { Schema, type Document } from 'mongoose';

export interface SiteSurveyReportDocument extends Document {
  projectId: string;
  surveyorUserId: string;
  surveyorName: string;
  surveyDate: Date;
  propertyDimensions: string;
  siteObservations: string[];
  constraints: string[];
  feasibilityFindings: string;
  status: 'feasible' | 'conditional' | 'unfeasible';
  conditions: string[];
  documents: Array<{ title: string; storageKey: string; mimeType: string }>;
  createdAt: Date;
}

const siteSurveyReportSchema = new Schema<SiteSurveyReportDocument>(
  {
    projectId: { type: String, required: true, unique: true, index: true },
    surveyorUserId: { type: String, required: true },
    surveyorName: { type: String, required: true },
    surveyDate: { type: Date, required: true, default: Date.now },
    propertyDimensions: { type: String, required: true },
    siteObservations: { type: [String], default: [] },
    constraints: { type: [String], default: [] },
    feasibilityFindings: { type: String, required: true },
    status: { type: String, enum: ['feasible', 'conditional', 'unfeasible'], default: 'feasible' },
    conditions: { type: [String], default: [] },
    documents: { type: [Object], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const SiteSurveyReportModel =
  (mongoose.models.SiteSurveyReport as mongoose.Model<SiteSurveyReportDocument>) ||
  mongoose.model<SiteSurveyReportDocument>('SiteSurveyReport', siteSurveyReportSchema);

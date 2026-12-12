import mongoose, { Schema } from 'mongoose';
const siteSurveyReportSchema = new Schema({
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
}, { timestamps: { createdAt: true, updatedAt: false } });
export const SiteSurveyReportModel = mongoose.models.SiteSurveyReport ||
    mongoose.model('SiteSurveyReport', siteSurveyReportSchema);

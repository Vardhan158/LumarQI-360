import mongoose, { Schema } from 'mongoose';
const defectNcrSchema = new Schema({
    ncrReference: { type: String, required: true, unique: true, index: true },
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    inspectionId: { type: String, required: true, index: true },
    workPackageId: { type: String, index: true },
    milestoneId: { type: String, index: true },
    description: { type: String, required: true },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium', index: true },
    responsibleContractorId: { type: String, required: true, index: true },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ['open', 'rectification_submitted', 'verified', 'closed'], default: 'open', index: true },
    evidenceKeys: { type: [String], default: [] },
}, { timestamps: true });
export const DefectNcrModel = mongoose.models.DefectNcr ||
    mongoose.model('DefectNcr', defectNcrSchema);

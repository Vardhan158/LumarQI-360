import mongoose, { Schema } from 'mongoose';
const interiorProposalSchema = new Schema({
    tenantId: { type: String, required: true, default: 'default-tenant', index: true },
    proposalReference: { type: String, required: true, unique: true, index: true },
    projectId: { type: String, required: true, index: true },
    scopeVersion: { type: String, index: true },
    drawingPackageIds: { type: [String], default: [] },
    approvalReferences: { type: Schema.Types.Mixed },
    mandatoryInstallationRequirements: { type: [String] },
    acceptanceDecisionRevision: { type: Number, default: 0, min: 0 },
    title: { type: String, required: true },
    versionNumber: { type: Number, required: true, default: 1 },
    drawings: { type: [String], default: [] },
    status: { type: String, enum: ['pending', 'revision_requested', 'approved', 'rejected'], default: 'pending', index: true },
    customerDecisionStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    customerDecisionHistory: { type: [Object], default: [] },
    customerComments: { type: String },
}, { timestamps: true });
interiorProposalSchema.index({ tenantId: 1, projectId: 1, versionNumber: 1 }, { unique: true });
export const InteriorProposalModel = mongoose.models.InteriorProposal ||
    mongoose.model('InteriorProposal', interiorProposalSchema);

import mongoose, { Schema } from 'mongoose';
const projectScopeMappingSchema = new Schema({
    tenantId: { type: String, required: true, trim: true, immutable: true },
    projectId: { type: String, required: true, trim: true, immutable: true },
    customerProjectId: {
        type: String,
        required: true,
        trim: true,
        unique: true,
        immutable: true,
    },
    ownerId: { type: String, required: true, trim: true, index: true },
    organizationId: { type: String, trim: true },
}, {
    strict: 'throw',
    timestamps: true,
});
projectScopeMappingSchema.index({ tenantId: 1, projectId: 1 }, { unique: true, name: 'uniq_project_scope_tenant_project' });
export const ProjectScopeMappingModel = mongoose.models.ProjectScopeMapping ||
    mongoose.model('ProjectScopeMapping', projectScopeMappingSchema);

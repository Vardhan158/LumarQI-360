import mongoose, { Schema, type Document } from 'mongoose';

export interface ProjectScopeMappingDocument extends Document {
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  ownerId: string;
  organizationId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const projectScopeMappingSchema = new Schema<ProjectScopeMappingDocument>(
  {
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
  },
  {
    strict: 'throw',
    timestamps: true,
  }
);

projectScopeMappingSchema.index(
  { tenantId: 1, projectId: 1 },
  { unique: true, name: 'uniq_project_scope_tenant_project' }
);

export const ProjectScopeMappingModel =
  (mongoose.models.ProjectScopeMapping as mongoose.Model<ProjectScopeMappingDocument>) ||
  mongoose.model<ProjectScopeMappingDocument>('ProjectScopeMapping', projectScopeMappingSchema);

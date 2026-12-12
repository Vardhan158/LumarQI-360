import mongoose, { Schema, type Document } from 'mongoose';

export interface InteriorScopeDocument extends Document {
  tenantId: string;
  projectId: string;
  scopeVersion?: string;
  interiorIncluded: boolean;
  designerUserId?: string;
  designerName?: string;
  scopeNotes: string;
  status: 'draft' | 'approved';
  approvedByUserId?: string;
  approvedAt?: Date;
  mandatoryInstallationRequirements: Array<{ requirementId: string; description: string; predecessorWorkPackageIds: string[]; installationWorkPackageIds: string[]; workPackageVersions: Record<string, number>; requiredInspectionTypes: string[]; requiredDocumentTypes: string[] }>;
  approvalHistory: Array<{ scopeVersion: string; actorId: string; approvedAt: Date; requirements: unknown[] }>;
}

const interiorScopeSchema = new Schema<InteriorScopeDocument>(
  {
    tenantId: { type: String, required: true, default: 'default-tenant', index: true },
    projectId: { type: String, required: true, index: true },
    scopeVersion: { type: String, index: true },
    interiorIncluded: { type: Boolean, required: true, default: true },
    designerUserId: { type: String, index: true },
    designerName: { type: String },
    scopeNotes: { type: String, required: true, default: 'Standard interior design and finishing package' },
    status: { type: String, enum: ['draft', 'approved'], default: 'draft', index: true },
    approvedByUserId: { type: String },
    approvedAt: { type: Date },
    mandatoryInstallationRequirements: { type: [{ requirementId: { type: String, required: true }, description: { type: String, required: true }, predecessorWorkPackageIds: { type: [String], required: true }, installationWorkPackageIds: { type: [String], required: true }, workPackageVersions: { type: Schema.Types.Mixed, required: true }, requiredInspectionTypes: { type: [String], required: true }, requiredDocumentTypes: { type: [String], required: true } }], default: undefined },
    approvalHistory: { type: [Object], default: [] },
  },
  { timestamps: false }
);

interiorScopeSchema.index({ tenantId: 1, projectId: 1, scopeVersion: 1 }, { unique: true, name: 'uniq_interior_scope_version' });

export const InteriorScopeModel =
  (mongoose.models.InteriorScope as mongoose.Model<InteriorScopeDocument>) ||
  mongoose.model<InteriorScopeDocument>('InteriorScope', interiorScopeSchema);

import mongoose, { Schema, type Document } from 'mongoose';
import type {
  ArchitecturalDesignCompletenessCheck,
  ArchitecturalDesignPackageHistoryEntry,
  ArchitecturalDesignPackageProjectSnapshot,
  ArchitecturalDesignPackageStatus,
  ArchitecturalDrawingEntity,
  ArchitecturalDrawingRevisionEntity,
} from '../../domain/architecturalDesignTypes.js';

export interface ArchitecturalDesignPackageDocument extends Document {
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  engagementId: string;
  engagementCode: string;
  customerUserId: string;
  customerName?: string;
  architectUserId: string;
  architectName?: string;
  packageReference: string;
  packageVersion: number;
  parentPackageId?: string;
  supersededByPackageId?: string;
  associatedRequirementsVersion: number;
  associatedScopeVersion: string;
  linkedSiteAssessmentId?: string;
  linkedSiteAssessmentReference?: string;
  title: string;
  description: string;
  designStage: string;
  applicableScope: string;
  designNotes?: string;
  architectInternalNotes?: string;
  status: ArchitecturalDesignPackageStatus;
  projectSnapshot: ArchitecturalDesignPackageProjectSnapshot;
  drawings: ArchitecturalDrawingEntity[];
  completenessSnapshot?: ArchitecturalDesignCompletenessCheck;
  requirementsRevisionRequestId?: string;
  submittedAt?: Date;
  submittedByUserId?: string;
  approvedAt?: Date;
  approvedByUserId?: string;
  concurrencyVersion: number;
  activityHistory: ArchitecturalDesignPackageHistoryEntry[];
  createdByUserId: string;
  lastUpdatedByUserId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const projectSnapshotSchema = new Schema<ArchitecturalDesignPackageProjectSnapshot>(
  {
    projectName: { type: String, required: true },
    customerName: { type: String, required: true },
    propertyAddress: { type: String, required: true },
    propertyType: { type: String, required: true },
    intendedUse: { type: String, required: true },
    requirementsVersion: { type: Number, required: true },
    scopeVersion: { type: String, required: true },
    feasibilityStatus: { type: String, required: true },
  },
  { _id: false }
);

const drawingRevisionSchema = new Schema<ArchitecturalDrawingRevisionEntity>(
  {
    id: { type: String, required: true },
    revisionNumber: { type: Number, required: true, min: 1 },
    revisionLabel: { type: String, required: true },
    originalFileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileFormat: {
      type: String,
      enum: ['pdf', 'png', 'jpg', 'webp', 'dwg', 'dxf'],
      required: true,
    },
    previewSupported: { type: Boolean, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    sha256: { type: String, required: true },
    storageKey: { type: String, required: true },
    revisionRemarks: { type: String, required: true, trim: true },
    uploadedByUserId: { type: String, required: true },
    uploadedByName: { type: String, required: true },
    uploadedByRole: { type: String, enum: ['architect', 'admin'], required: true },
    uploadedAt: { type: Date, required: true },
    associatedRequirementsVersion: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['draft', 'submitted', 'superseded', 'approved', 'rejected'],
      default: 'draft',
    },
  },
  { _id: false }
);

const drawingSchema = new Schema<ArchitecturalDrawingEntity>(
  {
    id: { type: String, required: true },
    drawingReference: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        'concept_drawing',
        'floor_plan',
        'elevation_drawing',
        'sectional_drawing',
        'site_layout_plan',
        'detail_drawing',
        'specification',
      ],
      required: true,
    },
    description: { type: String, trim: true, default: '' },
    sheetNumber: { type: String, trim: true },
    scale: { type: String, trim: true },
    currentRevisionNumber: { type: Number, required: true, min: 1 },
    approvedRevisionNumber: { type: Number, min: 1 },
    revisions: { type: [drawingRevisionSchema], default: [] },
    createdByUserId: { type: String, required: true },
    createdByName: { type: String, required: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { _id: false }
);

const completenessSchema = new Schema<ArchitecturalDesignCompletenessCheck>(
  {
    packageId: { type: String, required: true },
    packageReference: { type: String, required: true },
    packageVersion: { type: Number, required: true },
    designStage: { type: String, required: true },
    complete: { type: Boolean, required: true },
    hasTitleAndScope: { type: Boolean, required: true },
    drawingCount: { type: Number, required: true },
    requiredCategories: { type: [String], default: [] },
    presentCategories: { type: [String], default: [] },
    missingCategories: { type: [String], default: [] },
    policyApproved: { type: Boolean, required: true },
    policyApprovalReference: { type: String, default: null },
    advisoryOnly: { type: Boolean, required: true },
    warnings: { type: [String], default: [] },
  },
  { _id: false }
);

const historyEntrySchema = new Schema<ArchitecturalDesignPackageHistoryEntry>(
  {
    id: { type: String, required: true },
    action: { type: String, required: true },
    fromStatus: { type: String },
    toStatus: { type: String },
    actorUserId: { type: String, required: true },
    actorRole: { type: String, required: true },
    remarks: { type: String, trim: true },
    occurredAt: { type: Date, required: true },
  },
  { _id: false }
);

const architecturalDesignPackageSchema = new Schema<ArchitecturalDesignPackageDocument>(
  {
    tenantId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    customerProjectId: { type: String, required: true, index: true },
    engagementId: { type: String, required: true, index: true },
    engagementCode: { type: String, required: true, trim: true },
    customerUserId: { type: String, required: true, index: true },
    customerName: { type: String, trim: true },
    architectUserId: { type: String, required: true, index: true },
    architectName: { type: String, trim: true },
    packageReference: { type: String, required: true, trim: true },
    packageVersion: { type: Number, required: true, min: 1 },
    parentPackageId: { type: String },
    supersededByPackageId: { type: String },
    associatedRequirementsVersion: { type: Number, required: true, min: 1 },
    associatedScopeVersion: { type: String, required: true, trim: true },
    linkedSiteAssessmentId: { type: String },
    linkedSiteAssessmentReference: { type: String, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    designStage: { type: String, required: true, trim: true },
    applicableScope: { type: String, trim: true, default: '' },
    designNotes: { type: String, trim: true },
    architectInternalNotes: { type: String, trim: true },
    status: {
      type: String,
      enum: [
        'draft',
        'submitted',
        'under_review',
        'revision_required',
        'approved',
        'superseded',
      ],
      default: 'draft',
      index: true,
    },
    projectSnapshot: { type: projectSnapshotSchema, required: true },
    drawings: { type: [drawingSchema], default: [] },
    completenessSnapshot: { type: completenessSchema },
    requirementsRevisionRequestId: { type: String },
    submittedAt: { type: Date },
    submittedByUserId: { type: String },
    approvedAt: { type: Date },
    approvedByUserId: { type: String },
    concurrencyVersion: { type: Number, required: true, default: 1, min: 1 },
    activityHistory: { type: [historyEntrySchema], default: [] },
    createdByUserId: { type: String, required: true },
    lastUpdatedByUserId: { type: String },
  },
  {
    strict: 'throw',
    timestamps: true,
  }
);

architecturalDesignPackageSchema.index(
  { packageReference: 1, packageVersion: 1 },
  { unique: true, name: 'uniq_architectural_design_ref_version' }
);
architecturalDesignPackageSchema.index({ tenantId: 1, projectId: 1, createdAt: -1 });
architecturalDesignPackageSchema.index({ architectUserId: 1, updatedAt: -1 });
architecturalDesignPackageSchema.index({ customerUserId: 1, updatedAt: -1 });

export const ArchitecturalDesignPackageModel =
  (mongoose.models
    .ArchitecturalDesignPackage as mongoose.Model<ArchitecturalDesignPackageDocument>) ||
  mongoose.model<ArchitecturalDesignPackageDocument>(
    'ArchitecturalDesignPackage',
    architecturalDesignPackageSchema
  );

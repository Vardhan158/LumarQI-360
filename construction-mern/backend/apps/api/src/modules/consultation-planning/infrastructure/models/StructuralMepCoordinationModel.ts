import mongoose, { Schema, type Document } from 'mongoose';
import type {
  AssociatedArchitecturalDrawingRef,
  CoordinationPackageVersionLink,
  CoordinationHistoryEntry,
  CoordinationIssueActivityEntry,
  CoordinationIssueAttachmentEntity,
  CoordinationIssueEntity,
  CoordinationProfessionalSignOffEntity,
  CoordinationSpecialistAssignmentEntity,
  CoordinationTechnicalDocumentEntity,
  CoordinationTechnicalDocumentRevisionEntity,
  SpecialistCredentialSnapshot,
} from '../../domain/coordinationTypes.js';

export interface StructuralMepCoordinationDocument extends Document {
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  engagementId: string;
  engagementCode: string;
  customerUserId: string;
  customerName?: string;
  architectUserId: string;
  architectName?: string;
  coordinationReference: string;
  designPackageId: string;
  packageReference: string;
  packageVersion: number;
  designStage: string;
  activeDesignPackageId?: string;
  activePackageVersion?: number;
  packageVersionHistory: CoordinationPackageVersionLink[];
  associatedRequirementsVersion: number;
  associatedScopeVersion: string;
  coordinationScopeSummary: string;
  internalCoordinationNotes?: string;
  specialistAssignments: CoordinationSpecialistAssignmentEntity[];
  technicalDocuments: CoordinationTechnicalDocumentEntity[];
  coordinationIssues: CoordinationIssueEntity[];
  professionalSignOffs: CoordinationProfessionalSignOffEntity[];
  concurrencyVersion: number;
  activityHistory: CoordinationHistoryEntry[];
  createdByUserId: string;
  lastUpdatedByUserId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const credentialSnapshotSchema = new Schema<SpecialistCredentialSnapshot>(
  {
    credentialStatus: { type: String, required: true },
    licenseNumber: { type: String, trim: true },
    licensingAuthority: { type: String, trim: true },
    licenseExpiryDate: { type: String, trim: true },
    specializations: { type: [String], default: [] },
    verifiedAt: { type: Date },
    credentialDocumentsCount: { type: Number, default: 0 },
  },
  { _id: false }
);

const specialistAssignmentSchema = new Schema<CoordinationSpecialistAssignmentEntity>(
  {
    id: { type: String, required: true },
    discipline: {
      type: String,
      enum: ['structural', 'mechanical', 'electrical', 'plumbing'],
      required: true,
    },
    specialistUserId: { type: String, trim: true },
    specialistName: { type: String, trim: true },
    specialistEmail: { type: String, trim: true },
    specialistRole: { type: String, trim: true },
    status: {
      type: String,
      enum: [
        'requested',
        'assigned',
        'in_progress',
        'submitted',
        'under_review',
        'signed_off',
        'revision_required',
        'revoked',
      ],
      required: true,
      default: 'requested',
    },
    scopeSummary: { type: String, required: true, trim: true },
    dueDate: { type: String, trim: true },
    grantedPermissions: { type: [String], default: [] },
    credentialSnapshot: { type: credentialSnapshotSchema },
    requestedByUserId: { type: String, required: true },
    requestedAt: { type: Date, required: true },
    assignedByUserId: { type: String },
    assignedAt: { type: Date },
    acceptedAt: { type: Date },
    revokedAt: { type: Date },
    revokedByUserId: { type: String },
    revocationReason: { type: String, trim: true },
    notes: { type: String, trim: true },
    updatedAt: { type: Date, required: true },
  },
  { _id: false }
);

const associatedDrawingRefSchema = new Schema<AssociatedArchitecturalDrawingRef>(
  {
    drawingId: { type: String, required: true },
    drawingReference: { type: String, required: true },
    drawingTitle: { type: String, required: true },
    revisionNumber: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const technicalDocRevisionSchema = new Schema<CoordinationTechnicalDocumentRevisionEntity>(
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
    uploadedByRole: { type: String, required: true },
    uploadedAt: { type: Date, required: true },
    associatedDesignPackageId: { type: String, required: true },
    associatedPackageVersion: { type: Number, required: true, min: 1 },
    associatedArchitecturalDrawings: {
      type: [associatedDrawingRefSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['submitted', 'superseded', 'signed_off', 'revision_required'],
      default: 'submitted',
    },
  },
  { _id: false }
);

const technicalDocumentSchema = new Schema<CoordinationTechnicalDocumentEntity>(
  {
    id: { type: String, required: true },
    documentReference: { type: String, required: true, trim: true },
    discipline: {
      type: String,
      enum: ['structural', 'mechanical', 'electrical', 'plumbing'],
      required: true,
    },
    category: {
      type: String,
      enum: [
        'structural_drawing',
        'foundation_plan',
        'framing_plan',
        'structural_calculation_sheet',
        'hvac_layout',
        'mechanical_schedule',
        'electrical_single_line_diagram',
        'lighting_power_layout',
        'plumbing_riser_diagram',
        'drainage_water_supply_plan',
        'mep_coordination_sheet',
        'technical_specification',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    sheetNumber: { type: String, trim: true },
    scale: { type: String, trim: true },
    customerVisible: { type: Boolean, default: true },
    associatedDesignPackageId: { type: String, required: true },
    associatedPackageReference: { type: String, required: true },
    associatedPackageVersion: { type: Number, required: true, min: 1 },
    associatedArchitecturalDrawings: {
      type: [associatedDrawingRefSchema],
      default: [],
    },
    currentRevisionNumber: { type: Number, required: true, min: 1 },
    revisions: { type: [technicalDocRevisionSchema], default: [] },
    createdByUserId: { type: String, required: true },
    createdByName: { type: String, required: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { _id: false }
);

const issueAttachmentSchema = new Schema<CoordinationIssueAttachmentEntity>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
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
    uploadedByUserId: { type: String, required: true },
    uploadedByName: { type: String, required: true },
    uploadedAt: { type: Date, required: true },
    customerVisible: { type: Boolean, default: true },
  },
  { _id: false }
);

const issueActivitySchema = new Schema<CoordinationIssueActivityEntry>(
  {
    id: { type: String, required: true },
    action: { type: String, required: true },
    fromStatus: { type: String },
    toStatus: { type: String },
    actorUserId: { type: String, required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    message: { type: String, required: true, trim: true },
    linkedDocumentId: { type: String },
    linkedRevisionNumber: { type: Number },
    occurredAt: { type: Date, required: true },
  },
  { _id: false }
);

const coordinationIssueSchema = new Schema<CoordinationIssueEntity>(
  {
    id: { type: String, required: true },
    issueReference: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    discipline: {
      type: String,
      enum: [
        'structural',
        'mechanical',
        'electrical',
        'plumbing',
        'architectural',
        'multi_discipline',
      ],
      required: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
      required: true,
    },
    status: {
      type: String,
      enum: [
        'open',
        'assigned',
        'in_progress',
        'resolution_submitted',
        'under_review',
        'resolved',
        'reopened',
        'closed',
      ],
      default: 'open',
      required: true,
    },
    affectedLocation: { type: String, required: true, trim: true },
    affectedTechnicalDocuments: {
      type: [
        new Schema(
          {
            documentId: { type: String, required: true },
            documentReference: { type: String, required: true },
            revisionNumber: { type: Number, required: true },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    affectedArchitecturalDrawings: {
      type: [associatedDrawingRefSchema],
      default: [],
    },
    responsibleUserId: { type: String },
    responsibleName: { type: String, trim: true },
    responsibleRole: { type: String, trim: true },
    dueDate: { type: String, trim: true },
    customerVisible: { type: Boolean, default: true },
    requiresArchitecturalRevision: { type: Boolean, default: false },
    requiresRequirementsRevision: { type: Boolean, default: false },
    routedArchitecturalPackageId: { type: String },
    routedToArchitecturalDesignAt: { type: Date },
    requirementsRevisionRequestId: { type: String },
    routedToRequirementsAt: { type: Date },
    proposedResolutionSummary: { type: String, trim: true },
    resolutionDocumentId: { type: String },
    resolutionRevisionNumber: { type: Number },
    verificationRemarks: { type: String, trim: true },
    verifiedByUserId: { type: String },
    verifiedAt: { type: Date },
    attachments: { type: [issueAttachmentSchema], default: [] },
    activityHistory: { type: [issueActivitySchema], default: [] },
    createdByUserId: { type: String, required: true },
    createdByName: { type: String, required: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { _id: false }
);

const signOffCertDocSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    originalFileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String, required: true },
    storageKey: { type: String, required: true },
  },
  { _id: false }
);

const professionalSignOffSchema = new Schema<CoordinationProfessionalSignOffEntity>(
  {
    id: { type: String, required: true },
    signOffReference: { type: String, required: true, trim: true },
    discipline: {
      type: String,
      enum: ['structural', 'mechanical', 'electrical', 'plumbing'],
      required: true,
    },
    documentId: { type: String, required: true },
    documentReference: { type: String, required: true },
    documentTitle: { type: String, required: true },
    documentRevisionNumber: { type: Number, required: true, min: 1 },
    designPackageId: { type: String, required: true },
    packageReference: { type: String, required: true },
    packageVersion: { type: Number, required: true, min: 1 },
    referencedArchitecturalDrawings: {
      type: [associatedDrawingRefSchema],
      default: [],
    },
    reviewerUserId: { type: String, required: true },
    reviewerName: { type: String, required: true },
    reviewerRole: { type: String, required: true },
    reviewerPermissionUsed: { type: String, required: true },
    reviewerCredentialRef: { type: String, trim: true },
    outcome: {
      type: String,
      enum: ['approved', 'approved_with_conditions', 'revision_required', 'rejected'],
      required: true,
    },
    remarks: { type: String, required: true, trim: true },
    conditions: { type: [String], default: [] },
    certificationDocument: { type: signOffCertDocSchema },
    status: {
      type: String,
      enum: ['active', 're_review_required', 'superseded'],
      default: 'active',
      required: true,
    },
    invalidationReason: { type: String, trim: true },
    invalidatedAt: { type: Date },
    invalidatedByEvent: { type: String, trim: true },
    supersededByRevisionNumber: { type: Number },
    signedOffAt: { type: Date, required: true },
  },
  { _id: false }
);

const historyEntrySchema = new Schema<CoordinationHistoryEntry>(
  {
    id: { type: String, required: true },
    action: { type: String, required: true },
    actorUserId: { type: String, required: true },
    actorRole: { type: String, required: true },
    remarks: { type: String, trim: true },
    occurredAt: { type: Date, required: true },
  },
  { _id: false }
);

const packageVersionLinkSchema = new Schema(
  {
    designPackageId: { type: String, required: true },
    packageVersion: { type: Number, required: true, min: 1 },
    packageStatus: { type: String, required: true },
    linkedAt: { type: Date, required: true },
    reason: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const structuralMepCoordinationSchema = new Schema<StructuralMepCoordinationDocument>(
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
    coordinationReference: { type: String, required: true, unique: true, trim: true },
    designPackageId: { type: String, required: true, index: true },
    packageReference: { type: String, required: true, trim: true },
    packageVersion: { type: Number, required: true, min: 1 },
    designStage: { type: String, required: true, trim: true },
    activeDesignPackageId: { type: String, index: true },
    activePackageVersion: { type: Number, min: 1 },
    packageVersionHistory: { type: [packageVersionLinkSchema], default: [] },
    associatedRequirementsVersion: { type: Number, required: true, min: 1 },
    associatedScopeVersion: { type: String, required: true, trim: true },
    coordinationScopeSummary: { type: String, trim: true, default: '' },
    internalCoordinationNotes: { type: String, trim: true },
    specialistAssignments: { type: [specialistAssignmentSchema], default: [] },
    technicalDocuments: { type: [technicalDocumentSchema], default: [] },
    coordinationIssues: { type: [coordinationIssueSchema], default: [] },
    professionalSignOffs: { type: [professionalSignOffSchema], default: [] },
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

structuralMepCoordinationSchema.index(
  { tenantId: 1, projectId: 1, designPackageId: 1 },
  { unique: true, name: 'uniq_coordination_per_design_package' }
);
structuralMepCoordinationSchema.index({
  'specialistAssignments.specialistUserId': 1,
  updatedAt: -1,
});
structuralMepCoordinationSchema.index({ architectUserId: 1, updatedAt: -1 });
structuralMepCoordinationSchema.index({ customerUserId: 1, updatedAt: -1 });

export const StructuralMepCoordinationModel =
  (mongoose.models
    .StructuralMepCoordination as mongoose.Model<StructuralMepCoordinationDocument>) ||
  mongoose.model<StructuralMepCoordinationDocument>(
    'StructuralMepCoordination',
    structuralMepCoordinationSchema
  );

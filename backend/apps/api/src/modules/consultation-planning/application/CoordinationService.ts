import crypto, { randomUUID } from 'node:crypto';
import type {
  ArchitecturalDesignPackageEntity,
  ArchitecturalDrawingFileFormat,
} from '../domain/architecturalDesignTypes.js';
import type {
  AssociatedArchitecturalDrawingRef,
  CoordinationDiscipline,
  CoordinationDocumentCategory,
  CoordinationIssueAttachmentEntity,
  CoordinationIssueDiscipline,
  CoordinationIssueEntity,
  CoordinationIssuePriority,
  CoordinationIssueStatus,
  CoordinationPolicyView,
  CoordinationProfessionalSignOffEntity,
  CoordinationProjectContextView,
  CoordinationReadinessSummary,
  CoordinationSignOffOutcome,
  CoordinationSpecialistAssignmentEntity,
  CoordinationTechnicalDocumentEntity,
  CoordinationTechnicalDocumentRevisionEntity,
  DisciplineReadinessSummary,
  SanitizedCoordinationIssueAttachmentView,
  SanitizedCoordinationIssueView,
  SanitizedCoordinationProfessionalSignOffView,
  SanitizedCoordinationRecordView,
  SanitizedCoordinationTechnicalDocumentRevisionView,
  SanitizedCoordinationTechnicalDocumentView,
  SpecialistAssignmentStatus,
  StructuralMepCoordinationEntity,
} from '../domain/coordinationTypes.js';
import { ConsultationPlanningDomainError } from '../domain/errors.js';
import type {
  ArchitecturalDesignCanonicalAdapterPort,
  ArchitecturalDesignRepositoryPort,
  ConsultationAuditPort,
  ConsultationDocumentStoragePort,
  ConsultationNotificationPort,
  ConsultationProjectContextPort,
  CoordinationCanonicalAdapterPort,
  CoordinationRepositoryPort,
  ResolvedConsultationProjectContext,
  SiteAssessmentRepositoryPort,
} from '../domain/ports.js';
import type {
  ConsultationAuditLogEntry,
  ConsultationNotificationItem,
} from '../domain/types.js';
import type { ArchitecturalDesignService } from './ArchitecturalDesignService.js';

const ALL_DISCIPLINES: CoordinationDiscipline[] = [
  'structural',
  'mechanical',
  'electrical',
  'plumbing',
];

const VALID_DISCIPLINES = new Set<CoordinationDiscipline>(ALL_DISCIPLINES);

const VALID_ISSUE_DISCIPLINES = new Set<CoordinationIssueDiscipline>([
  'structural',
  'mechanical',
  'electrical',
  'plumbing',
  'architectural',
  'multi_discipline',
]);

const VALID_DOC_CATEGORIES = new Set<CoordinationDocumentCategory>([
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
]);

const VALID_ISSUE_PRIORITIES = new Set<CoordinationIssuePriority>([
  'low',
  'medium',
  'high',
  'critical',
]);

const VALID_SIGN_OFF_OUTCOMES = new Set<CoordinationSignOffOutcome>([
  'approved',
  'approved_with_conditions',
  'revision_required',
  'rejected',
]);

const VALID_FORMATS = new Set<ArchitecturalDrawingFileFormat>([
  'pdf',
  'png',
  'jpg',
  'webp',
  'dwg',
  'dxf',
]);

const PREVIEWABLE_FORMATS = new Set<ArchitecturalDrawingFileFormat>([
  'pdf',
  'png',
  'jpg',
  'webp',
]);

const ELIGIBLE_DESIGN_PACKAGE_STATUSES = new Set([
  'submitted',
  'under_review',
  'revision_required',
  'approved',
]);

const ISSUE_STATUS_TRANSITIONS: Record<CoordinationIssueStatus, CoordinationIssueStatus[]> = {
  open: ['assigned'],
  assigned: ['assigned', 'in_progress', 'resolution_submitted'],
  in_progress: ['assigned', 'resolution_submitted'],
  resolution_submitted: ['under_review', 'resolved', 'reopened'],
  under_review: ['resolved', 'reopened'],
  resolved: ['closed', 'reopened'],
  reopened: ['assigned', 'in_progress', 'resolution_submitted'],
  closed: ['reopened'],
};

const SPECIALIST_ISSUE_STATUSES = new Set<CoordinationIssueStatus>([
  'in_progress',
  'resolution_submitted',
]);

const UNRESOLVED_ISSUE_STATUSES = new Set<CoordinationIssueStatus>([
  'open',
  'assigned',
  'in_progress',
  'resolution_submitted',
  'under_review',
  'reopened',
]);

function mapMimeToFormat(mimeType: string): ArchitecturalDrawingFileFormat {
  switch (mimeType.toLowerCase()) {
    case 'application/pdf':
      return 'pdf';
    case 'image/png':
      return 'png';
    case 'image/jpeg':
    case 'image/jpg':
      return 'jpg';
    case 'image/webp':
      return 'webp';
    case 'application/acad':
    case 'application/dwg':
    case 'application/x-dwg':
      return 'dwg';
    case 'application/dxf':
    case 'application/x-dxf':
      return 'dxf';
    default:
      return 'pdf';
  }
}

function generateCoordinationRef(): string {
  const year = new Date().getUTCFullYear();
  return `COORD-${year}-${randomUUID().split('-')[0].toUpperCase()}`;
}

function generateTechDocRef(discipline: CoordinationDiscipline): string {
  const codeMap: Record<CoordinationDiscipline, string> = {
    structural: 'STR',
    mechanical: 'MEC',
    electrical: 'ELC',
    plumbing: 'PLB',
  };
  const year = new Date().getUTCFullYear();
  return `${codeMap[discipline]}-${year}-${randomUUID().split('-')[0].toUpperCase()}`;
}

function generateIssueRef(): string {
  const year = new Date().getUTCFullYear();
  return `ISS-${year}-${randomUUID().split('-')[0].toUpperCase()}`;
}

function generateSignOffRef(discipline: CoordinationDiscipline): string {
  const codeMap: Record<CoordinationDiscipline, string> = {
    structural: 'SO-STR',
    mechanical: 'SO-MEC',
    electrical: 'SO-ELC',
    plumbing: 'SO-PLB',
  };
  const year = new Date().getUTCFullYear();
  return `${codeMap[discipline]}-${year}-${randomUUID().split('-')[0].toUpperCase()}`;
}

function parseRequiredDisciplines(raw?: string): CoordinationDiscipline[] {
  if (!raw) return [...ALL_DISCIPLINES];
  const parsed = raw
    .split(',')
    .map((s) => s.trim().toLowerCase() as CoordinationDiscipline)
    .filter((d) => VALID_DISCIPLINES.has(d));
  return parsed.length > 0 ? [...new Set(parsed)] : [...ALL_DISCIPLINES];
}

function parseDisciplinePermissionMap(
  raw: string | undefined,
  defaults: Record<CoordinationDiscipline, string>
): Record<CoordinationDiscipline, string> {
  const result = { ...defaults };
  if (!raw) return result;
  for (const part of raw.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const idx = trimmed.indexOf(':');
    if (idx <= 0) continue;
    const disc = trimmed.slice(0, idx).trim().toLowerCase() as CoordinationDiscipline;
    const perm = trimmed.slice(idx + 1).trim();
    if (VALID_DISCIPLINES.has(disc) && perm) {
      result[disc] = perm;
    }
  }
  return result;
}

function parseAllowedFormats(raw?: string): ArchitecturalDrawingFileFormat[] {
  if (!raw) return ['pdf', 'png', 'jpg', 'webp', 'dwg', 'dxf'];
  const parsed = raw
    .split(',')
    .map((f) => f.trim().toLowerCase() as ArchitecturalDrawingFileFormat)
    .filter((f) => VALID_FORMATS.has(f));
  return parsed.length > 0 ? [...new Set(parsed)] : ['pdf', 'png', 'jpg', 'webp', 'dwg', 'dxf'];
}

function routePrefixForRole(role: 'architect' | 'client' | 'admin'): string {
  if (role === 'client') return '/api/v1/customer/consultation-planning/coordination';
  if (role === 'admin') return '/api/v1/admin/coordination';
  return '/api/v1/architect/coordination';
}

function resolveActivePackage(
  packages: ArchitecturalDesignPackageEntity[],
  linkedDesignPackageId: string,
  packageReference: string
): ArchitecturalDesignPackageEntity | undefined {
  const linked = packages.find((p) => p.id === linkedDesignPackageId);
  const successors = packages
    .filter(
      (p) =>
        p.packageReference === packageReference &&
        p.status !== 'draft' &&
        p.status !== 'superseded'
    )
    .sort((a, b) => b.packageVersion - a.packageVersion);
  return successors[0] || linked;
}

function buildDrawingRevisionMap(
  packages: ArchitecturalDesignPackageEntity[],
  linkedDesignPackageId: string,
  packageReference: string
): Map<string, { drawingId: string; drawingReference: string; currentRevisionNumber: number }> {
  const sameRefPackages = packages
    .filter(
      (p) =>
        p.id === linkedDesignPackageId ||
        (p.packageReference === packageReference &&
          p.status !== 'draft' &&
          p.status !== 'superseded')
    )
    .sort((a, b) => b.packageVersion - a.packageVersion);

  const activePkg =
    sameRefPackages[0] || packages.find((p) => p.id === linkedDesignPackageId);
  const map = new Map<
    string,
    { drawingId: string; drawingReference: string; currentRevisionNumber: number }
  >();

  if (!activePkg) return map;
  for (const d of activePkg.drawings) {
    map.set(d.id, {
      drawingId: d.id,
      drawingReference: d.drawingReference,
      currentRevisionNumber: d.currentRevisionNumber,
    });
    map.set(d.drawingReference, {
      drawingId: d.id,
      drawingReference: d.drawingReference,
      currentRevisionNumber: d.currentRevisionNumber,
    });
  }
  return map;
}

function findOutdatedRefs(
  refs: AssociatedArchitecturalDrawingRef[],
  drawingMap: Map<
    string,
    { drawingId: string; drawingReference: string; currentRevisionNumber: number }
  >
): Array<{
  drawingId: string;
  drawingReference: string;
  referencedRevisionNumber: number;
  currentRevisionNumber: number;
}> {
  const outdated: Array<{
    drawingId: string;
    drawingReference: string;
    referencedRevisionNumber: number;
    currentRevisionNumber: number;
  }> = [];

  for (const ref of refs) {
    const current =
      drawingMap.get(ref.drawingId) || drawingMap.get(ref.drawingReference);
    if (!current && drawingMap.size > 0) {
      // Drawing no longer exists in the active package version: dependency invalid.
      outdated.push({
        drawingId: ref.drawingId,
        drawingReference: ref.drawingReference,
        referencedRevisionNumber: ref.revisionNumber,
        currentRevisionNumber: 0,
      });
      continue;
    }
    if (current && current.currentRevisionNumber > ref.revisionNumber) {
      outdated.push({
        drawingId: current.drawingId,
        drawingReference: current.drawingReference,
        referencedRevisionNumber: ref.revisionNumber,
        currentRevisionNumber: current.currentRevisionNumber,
      });
    }
  }
  return outdated;
}

export interface CoordinationServiceOptions {
  requiredDisciplinesConfig?: string;
  disciplinePolicyApprovalRef?: string;
  specialistEligibilityApprovalRef?: string;
  signOffRulesApprovalRef?: string;
  requireVerifiedCredentials?: boolean;
  enforceIndependentSignOff?: boolean;
  uploadPermissionsConfig?: string;
  signOffPermissionsConfig?: string;
  certifyPermission?: string;
  allowedFormatsConfig?: string;
  maxFileBytes?: number;
}

export interface InitiateCoordinationInput {
  projectId: string;
  tenantId?: string;
  designPackageId: string;
  coordinationScopeSummary?: string;
  internalCoordinationNotes?: string;
}

export interface RequestSpecialistInput {
  discipline: CoordinationDiscipline;
  scopeSummary: string;
  dueDate?: string;
  notes?: string;
  expectedConcurrencyVersion?: number;
}

export interface AssignSpecialistInput {
  discipline: CoordinationDiscipline;
  specialistUserId: string;
  scopeSummary: string;
  dueDate?: string;
  notes?: string;
  expectedConcurrencyVersion?: number;
}

export interface CreateTechnicalDocumentInput {
  discipline: CoordinationDiscipline;
  category: CoordinationDocumentCategory;
  title: string;
  description?: string;
  sheetNumber?: string;
  scale?: string;
  customerVisible?: boolean;
  revisionRemarks?: string;
  associatedDrawingIds?: string[];
  originalFileName: string;
  declaredMimeType: string;
  buffer: Buffer;
  expectedConcurrencyVersion?: number;
}

export interface UploadTechnicalDocumentRevisionInput {
  revisionRemarks: string;
  associatedDrawingIds?: string[];
  originalFileName: string;
  declaredMimeType: string;
  buffer: Buffer;
  expectedConcurrencyVersion?: number;
}

export interface UpdateTechnicalDocumentMetadataInput {
  title?: string;
  description?: string;
  sheetNumber?: string;
  scale?: string;
  customerVisible?: boolean;
  associatedDrawingIds?: string[];
  expectedConcurrencyVersion?: number;
}

export interface CreateCoordinationIssueInput {
  title: string;
  description: string;
  discipline: CoordinationIssueDiscipline;
  priority: CoordinationIssuePriority;
  affectedLocation: string;
  affectedTechnicalDocumentIds?: string[];
  affectedDrawingIds?: string[];
  responsibleUserId?: string;
  dueDate?: string;
  customerVisible?: boolean;
  requiresArchitecturalRevision?: boolean;
  requiresRequirementsRevision?: boolean;
  expectedConcurrencyVersion?: number;
}

export interface TransitionCoordinationIssueInput {
  status: CoordinationIssueStatus;
  responsibleUserId?: string;
  remarks?: string;
  proposedResolutionSummary?: string;
  resolutionDocumentId?: string;
  resolutionRevisionNumber?: number;
  verificationRemarks?: string;
  expectedConcurrencyVersion?: number;
}

export interface RecordSignOffInput {
  discipline: CoordinationDiscipline;
  documentId: string;
  documentRevisionNumber?: number;
  outcome: CoordinationSignOffOutcome;
  remarks: string;
  conditions?: string[];
  certificationTitle?: string;
  certificationFile?: {
    originalFileName: string;
    declaredMimeType: string;
    buffer: Buffer;
  };
  expectedConcurrencyVersion?: number;
}

export class CoordinationService {
  private readonly requiredDisciplines: CoordinationDiscipline[];
  private readonly disciplinePolicyApprovalRef: string;
  private readonly specialistEligibilityApprovalRef: string;
  private readonly signOffRulesApprovalRef: string;
  private readonly requireVerifiedCredentials: boolean;
  private readonly enforceIndependentSignOff: boolean;
  private readonly uploadPermissions: Record<CoordinationDiscipline, string>;
  private readonly signOffPermissions: Record<CoordinationDiscipline, string>;
  private readonly certifyPermission: string;
  private readonly allowedFormats: ArchitecturalDrawingFileFormat[];
  private readonly maxFileBytes: number;

  constructor(
    private readonly coordinationRepo: CoordinationRepositoryPort,
    private readonly designRepo: ArchitecturalDesignRepositoryPort,
    private readonly assessmentRepo: SiteAssessmentRepositoryPort,
    private readonly projectContext: ConsultationProjectContextPort,
    private readonly canonicalAdapter: CoordinationCanonicalAdapterPort,
    private readonly designCanonicalAdapter: ArchitecturalDesignCanonicalAdapterPort,
    private readonly architecturalDesignService: ArchitecturalDesignService,
    private readonly auditPort: ConsultationAuditPort,
    private readonly notificationPort: ConsultationNotificationPort,
    private readonly documentStorage: ConsultationDocumentStoragePort,
    options: CoordinationServiceOptions = {}
  ) {
    this.requiredDisciplines = parseRequiredDisciplines(
      options.requiredDisciplinesConfig
    );
    this.disciplinePolicyApprovalRef = (
      options.disciplinePolicyApprovalRef ?? ''
    ).trim();
    this.specialistEligibilityApprovalRef = (
      options.specialistEligibilityApprovalRef ?? ''
    ).trim();
    this.signOffRulesApprovalRef = (options.signOffRulesApprovalRef ?? '').trim();
    this.requireVerifiedCredentials =
      options.requireVerifiedCredentials ?? true;
    this.enforceIndependentSignOff = options.enforceIndependentSignOff ?? true;
    this.uploadPermissions = parseDisciplinePermissionMap(
      options.uploadPermissionsConfig,
      {
        structural: 'coordination:structural:upload',
        mechanical: 'coordination:mechanical:upload',
        electrical: 'coordination:electrical:upload',
        plumbing: 'coordination:plumbing:upload',
      }
    );
    this.signOffPermissions = parseDisciplinePermissionMap(
      options.signOffPermissionsConfig,
      {
        structural: 'coordination:structural:signoff',
        mechanical: 'coordination:mechanical:signoff',
        electrical: 'coordination:electrical:signoff',
        plumbing: 'coordination:plumbing:signoff',
      }
    );
    this.certifyPermission =
      (options.certifyPermission ?? 'specialist:certify').trim() ||
      'specialist:certify';
    this.allowedFormats = parseAllowedFormats(options.allowedFormatsConfig);
    this.maxFileBytes = options.maxFileBytes ?? 15 * 1024 * 1024;
  }

  getCoordinationPolicy(): CoordinationPolicyView {
    return {
      requiredDisciplines: [...this.requiredDisciplines],
      disciplinePolicyApproved: Boolean(this.disciplinePolicyApprovalRef),
      disciplinePolicyApprovalReference:
        this.disciplinePolicyApprovalRef || null,
      specialistEligibilityApproved: Boolean(
        this.specialistEligibilityApprovalRef
      ),
      specialistEligibilityApprovalReference:
        this.specialistEligibilityApprovalRef || null,
      signOffRulesApproved: Boolean(this.signOffRulesApprovalRef),
      signOffRulesApprovalReference: this.signOffRulesApprovalRef || null,
      requireVerifiedCredentials: this.requireVerifiedCredentials,
      enforceIndependentSignOff: this.enforceIndependentSignOff,
      uploadPermissionsByDiscipline: { ...this.uploadPermissions },
      signOffPermissionsByDiscipline: { ...this.signOffPermissions },
      certifyPermission: this.certifyPermission,
      allowedFormats: [...this.allowedFormats],
      maxFileBytes: this.maxFileBytes,
    };
  }

  private assertValidDiscipline(disc: string): CoordinationDiscipline {
    const normalized = (disc || '').trim().toLowerCase() as CoordinationDiscipline;
    if (!VALID_DISCIPLINES.has(normalized)) {
      throw new ConsultationPlanningDomainError(
        `Unsupported coordination discipline "${disc}". Allowed: ${ALL_DISCIPLINES.join(', ')}.`,
        400,
        'INVALID_DISCIPLINE'
      );
    }
    return normalized;
  }

  private assertExpectedConcurrency(
    record: StructuralMepCoordinationEntity,
    expected?: number
  ): void {
    if (expected !== undefined && expected !== record.concurrencyVersion) {
      throw new ConsultationPlanningDomainError(
        `Stale coordination concurrency version (expected ${expected}, current ${record.concurrencyVersion}). Reload and try again.`,
        409,
        'STALE_COORDINATION_REVISION'
      );
    }
  }

  private async resolveDesignDrawingRefs(
    tenantId: string,
    projectId: string,
    designPackageId: string,
    drawingIds?: string[],
    allowSupersededLinked = true
  ): Promise<{
    pkg: ArchitecturalDesignPackageEntity;
    refs: AssociatedArchitecturalDrawingRef[];
  }> {
    const packages = await this.designRepo.listByProject(tenantId, projectId);
    const pkg = packages.find((p) => p.id === designPackageId);
    if (!pkg) {
      throw new ConsultationPlanningDomainError(
        'Linked architectural design package not found.',
        404,
        'DESIGN_PACKAGE_NOT_FOUND'
      );
    }
    const activeVersion =
      packages
        .filter(
          (p) =>
            p.packageReference === pkg.packageReference &&
            p.status !== 'draft' &&
            p.status !== 'superseded'
        )
        .sort((a, b) => b.packageVersion - a.packageVersion)[0] || pkg;

    // A coordination workspace stays linked to the package version it was opened
    // for. When that version is later superseded by a newer submitted version,
    // follow-up deliverables reference the newer version's drawings so that
    // affected specialists can re-submit against the changed design.
    const supersededWithEligibleSuccessor =
      allowSupersededLinked &&
      pkg.status === 'superseded' &&
      activeVersion.id !== pkg.id &&
      ELIGIBLE_DESIGN_PACKAGE_STATUSES.has(activeVersion.status);
    if (!ELIGIBLE_DESIGN_PACKAGE_STATUSES.has(pkg.status) && !supersededWithEligibleSuccessor) {
      throw new ConsultationPlanningDomainError(
        `Architectural design package ${pkg.packageReference} v${pkg.packageVersion} is "${pkg.status}" and is not eligible for coordination.`,
        409,
        'INELIGIBLE_DESIGN_PACKAGE'
      );
    }

    if (!drawingIds || drawingIds.length === 0) {
      return {
        pkg: allowSupersededLinked ? activeVersion : pkg,
        refs: activeVersion.drawings.map((d) => ({
          drawingId: d.id,
          drawingReference: d.drawingReference,
          drawingTitle: d.title,
          revisionNumber: d.currentRevisionNumber,
        })),
      };
    }

    const refs: AssociatedArchitecturalDrawingRef[] = [];
    for (const did of drawingIds) {
      const drawing = activeVersion.drawings.find(
        (d) => d.id === did || d.drawingReference === did
      );
      if (!drawing) {
        throw new ConsultationPlanningDomainError(
          `Architectural drawing "${did}" was not found in design package ${activeVersion.packageReference}.`,
          404,
          'ARCHITECTURAL_DRAWING_NOT_FOUND'
        );
      }
      refs.push({
        drawingId: drawing.id,
        drawingReference: drawing.drawingReference,
        drawingTitle: drawing.title,
        revisionNumber: drawing.currentRevisionNumber,
      });
    }
    return { pkg: allowSupersededLinked ? activeVersion : pkg, refs };
  }

  private async reconcileDesignReferenceChanges(
    record: StructuralMepCoordinationEntity,
    packages: ArchitecturalDesignPackageEntity[],
    actorUserId: string,
    actorRole: string
  ): Promise<StructuralMepCoordinationEntity> {
    const drawingMap = buildDrawingRevisionMap(
      packages,
      record.designPackageId,
      record.packageReference
    );
    if (drawingMap.size === 0) return record;

    const now = new Date();
    const invalidatedSignOffs: CoordinationProfessionalSignOffEntity[] = [];
    let mutated = false;

    const activePkg = resolveActivePackage(packages, record.designPackageId, record.packageReference);
    const currentActiveId = record.activeDesignPackageId || record.designPackageId;
    const versionAdvanced = Boolean(activePkg && activePkg.id !== currentActiveId);
    const versionHistory = [...(record.packageVersionHistory || [])];
    if (versionHistory.length === 0) {
      versionHistory.push({
        designPackageId: record.designPackageId,
        packageVersion: record.packageVersion,
        packageStatus: 'linked',
        linkedAt: record.createdAt || now,
        reason: 'Coordination initiated against this package version.',
      });
    }
    if (versionAdvanced && activePkg) {
      versionHistory.push({
        designPackageId: activePkg.id,
        packageVersion: activePkg.packageVersion,
        packageStatus: activePkg.status,
        linkedAt: now,
        reason: `Architectural design package ${activePkg.packageReference} advanced to v${activePkg.packageVersion}; coordination is now evaluated against this version.`,
      });
    }

    const nextSignOffs = record.professionalSignOffs.map((so) => {
      if (so.status !== 'active') return so;

      const doc = record.technicalDocuments.find((d) => d.id === so.documentId);
      const outdatedOnSignOff = findOutdatedRefs(
        so.referencedArchitecturalDrawings || [],
        drawingMap
      );
      const outdatedOnDoc = doc
        ? findOutdatedRefs(doc.associatedArchitecturalDrawings || [], drawingMap)
        : [];
      const allOutdated = [...outdatedOnSignOff, ...outdatedOnDoc];

      if (allOutdated.length > 0) {
        mutated = true;
        const summary = allOutdated
          .map(
            (o) =>
              `${o.drawingReference} advanced R${o.referencedRevisionNumber} -> R${o.currentRevisionNumber}`
          )
          .join('; ');
        const updatedSo: CoordinationProfessionalSignOffEntity = {
          ...so,
          status: 're_review_required',
          invalidatedAt: now,
          invalidatedByEvent: 'architectural_drawing_revision_updated',
          invalidationReason: `Associated architectural drawing updated (${summary}). Professional re-review is required.`,
        };
        invalidatedSignOffs.push(updatedSo);
        return updatedSo;
      }
      return so;
    });

    if (!mutated && !versionAdvanced) return record;

    const nextDocs = record.technicalDocuments.map((doc) => {
      const affected = invalidatedSignOffs.some((so) => so.documentId === doc.id);
      if (!affected) return doc;
      return {
        ...doc,
        revisions: doc.revisions.map((r) =>
          r.revisionNumber === doc.currentRevisionNumber && r.status === 'signed_off'
            ? { ...r, status: 'revision_required' as const }
            : r
        ),
        updatedAt: now,
      };
    });

    const nextAssignments = record.specialistAssignments.map((a) => {
      if (
        a.status === 'signed_off' &&
        invalidatedSignOffs.some((so) => so.discipline === a.discipline)
      ) {
        return {
          ...a,
          status: 'revision_required' as const,
          updatedAt: now,
        };
      }
      return a;
    });

    const saved = await this.coordinationRepo.save({
      ...record,
      ...(activePkg
        ? { activeDesignPackageId: activePkg.id, activePackageVersion: activePkg.packageVersion }
        : {}),
      packageVersionHistory: versionHistory,
      technicalDocuments: nextDocs,
      professionalSignOffs: nextSignOffs,
      specialistAssignments: nextAssignments,
      activityHistory: [
        ...record.activityHistory,
        ...(versionAdvanced && activePkg
          ? [
              {
                id: randomUUID(),
                action: 'design_package_version_advanced',
                actorUserId,
                actorRole,
                remarks: `Coordination now evaluated against ${activePkg.packageReference} v${activePkg.packageVersion} (previously v${record.activePackageVersion ?? record.packageVersion}).`,
                occurredAt: now,
              },
            ]
          : []),
        ...(invalidatedSignOffs.length
          ? [
              {
                id: randomUUID(),
                action: 'sign_offs_invalidated_by_architectural_update',
                actorUserId,
                actorRole,
                remarks: `Marked ${invalidatedSignOffs.length} sign-off(s) as re_review_required because referenced architectural drawings changed or were removed.`,
                occurredAt: now,
              },
            ]
          : []),
      ],
    });

    if (versionAdvanced && activePkg) {
      await this.auditPort.record({
        tenantId: saved.tenantId,
        projectId: saved.projectId,
        engagementId: saved.engagementId,
        action: 'coordination_package_version_advanced',
        actorUserId,
        actorRole,
        notes: `Coordination ${saved.coordinationReference} now evaluated against ${activePkg.packageReference} v${activePkg.packageVersion}.`,
        metadata: {
          coordinationId: saved.id,
          linkedDesignPackageId: saved.designPackageId,
          activeDesignPackageId: activePkg.id,
          activePackageVersion: activePkg.packageVersion,
        },
        occurredAt: now,
      });
    }

    await Promise.all([
      ...invalidatedSignOffs.map((so) =>
        this.auditPort.record({
          tenantId: saved.tenantId,
          projectId: saved.projectId,
          engagementId: saved.engagementId,
          action: 'coordination_signoff_invalidated',
          actorUserId,
          actorRole,
          reason: so.invalidationReason,
          metadata: {
            coordinationId: saved.id,
            signOffId: so.id,
            signOffReference: so.signOffReference,
            discipline: so.discipline,
            documentId: so.documentId,
          },
          occurredAt: now,
        })
      ),
      ...invalidatedSignOffs.map((so) =>
        this.notificationPort.notify({
          recipientUserId: so.reviewerUserId,
          recipientRole: 'architect',
          type: 'COORDINATION_SIGN_OFF_RE_REVIEW_REQUIRED',
          title: `Re-review required: ${so.signOffReference} (${so.discipline})`,
          message:
            so.invalidationReason ||
            'Referenced architectural drawings changed; re-review is required.',
          metadata: {
            coordinationId: saved.id,
            signOffId: so.id,
            discipline: so.discipline,
            projectId: saved.projectId,
          },
        })
      ),
    ]);

    return saved;
  }

  private computeReadiness(
    record: StructuralMepCoordinationEntity,
    packages: ArchitecturalDesignPackageEntity[],
    externalBlockers: Array<{ id: string; message: string; correctiveAction: string }> = []
  ): CoordinationReadinessSummary {
    const activePkg = resolveActivePackage(packages, record.designPackageId, record.packageReference);
    const drawingMap = buildDrawingRevisionMap(
      packages,
      record.designPackageId,
      record.packageReference
    );

    const disciplines: DisciplineReadinessSummary[] = ALL_DISCIPLINES.map(
      (discipline) => {
        const required = this.requiredDisciplines.includes(discipline);
        const activeAssignments = record.specialistAssignments.filter(
          (a) => a.discipline === discipline && a.status !== 'revoked'
        );
        const latestAssignment =
          activeAssignments[activeAssignments.length - 1];
        const docs = record.technicalDocuments.filter(
          (d) => d.discipline === discipline
        );
        const customerVisibleDocumentCount = docs.filter(
          (d) => d.customerVisible
        ).length;

        let outdatedArchitecturalRefCount = 0;
        for (const doc of docs) {
          if (
            findOutdatedRefs(doc.associatedArchitecturalDrawings || [], drawingMap)
              .length > 0
          ) {
            outdatedArchitecturalRefCount += 1;
          }
        }

        const disciplineSignOffs = record.professionalSignOffs.filter(
          (so) => so.discipline === discipline
        );
        const reReviewRequiredCount = disciplineSignOffs.filter(
          (so) => so.status === 're_review_required'
        ).length;

        const latestSignOff = disciplineSignOffs[disciplineSignOffs.length - 1];

        const disciplineIssues = record.coordinationIssues.filter(
          (issue) =>
            (issue.discipline === discipline ||
              issue.discipline === 'multi_discipline') &&
            UNRESOLVED_ISSUE_STATUSES.has(issue.status)
        );
        const criticalOrBlockingIssuesCount = disciplineIssues.filter(
          (issue) =>
            issue.priority === 'critical' ||
            (issue.requiresArchitecturalRevision &&
              !issue.routedArchitecturalPackageId)
        ).length;

        const blockers: string[] = [];
        const pendingActions: string[] = [];

        if (required) {
          if (!latestAssignment || !latestAssignment.specialistUserId) {
            blockers.push(
              `No active ${discipline} specialist is assigned.`
            );
            pendingActions.push(
              `Assign an eligible ${discipline} specialist.`
            );
          }
          if (docs.length === 0) {
            blockers.push(
              `No ${discipline} technical deliverables have been uploaded.`
            );
            pendingActions.push(
              `Upload and submit required ${discipline} deliverables.`
            );
          }
        }

        if (outdatedArchitecturalRefCount > 0) {
          blockers.push(
            `${outdatedArchitecturalRefCount} ${discipline} document(s) reference outdated architectural drawing revisions.`
          );
          pendingActions.push(
            `Upload revised ${discipline} deliverable(s) aligned with current architectural drawings.`
          );
        }

        if (reReviewRequiredCount > 0) {
          blockers.push(
            `${reReviewRequiredCount} ${discipline} sign-off(s) require re-review after revision or architectural drawing changes.`
          );
          pendingActions.push(
            `Record fresh ${discipline} professional review sign-off on latest deliverable revisions.`
          );
        }

        // Every technical document's latest revision must have an active approved/conditional sign-off
        for (const doc of docs) {
          const docSignOffs = disciplineSignOffs.filter(
            (so) =>
              so.documentId === doc.id &&
              so.documentRevisionNumber === doc.currentRevisionNumber &&
              so.status === 'active'
          );
          const approvedSo = docSignOffs.find(
            (so) =>
              so.outcome === 'approved' ||
              so.outcome === 'approved_with_conditions'
          );
          if (!approvedSo) {
            const rejectedSo = docSignOffs.find(
              (so) =>
                so.outcome === 'revision_required' || so.outcome === 'rejected'
            );
            if (rejectedSo) {
              blockers.push(
                `${doc.documentReference} R${doc.currentRevisionNumber} sign-off outcome is "${rejectedSo.outcome}".`
              );
              pendingActions.push(
                `Resolve feedback on ${doc.documentReference} and upload a revised deliverable.`
              );
            } else if (required) {
              blockers.push(
                `${doc.documentReference} R${doc.currentRevisionNumber} lacks an active authorized ${discipline} sign-off.`
              );
              pendingActions.push(
                `Obtain authorized ${discipline} professional sign-off for ${doc.documentReference} R${doc.currentRevisionNumber}.`
              );
            }
          }
        }

        if (criticalOrBlockingIssuesCount > 0) {
          blockers.push(
            `${criticalOrBlockingIssuesCount} critical or blocking ${discipline} coordination issue(s) remain unresolved.`
          );
          pendingActions.push(
            `Resolve and verify all critical ${discipline} coordination issues.`
          );
        } else if (disciplineIssues.length > 0) {
          pendingActions.push(
            `Monitor or close ${disciplineIssues.length} non-critical ${discipline} coordination issue(s).`
          );
        }

        const ready = blockers.length === 0;

        return {
          discipline,
          required,
          assignmentStatus: latestAssignment?.status ?? 'unassigned',
          assignedSpecialistUserId: latestAssignment?.specialistUserId,
          assignedSpecialistName: latestAssignment?.specialistName,
          documentCount: docs.length,
          customerVisibleDocumentCount,
          latestSignOffOutcome: latestSignOff?.outcome,
          latestSignOffStatus: latestSignOff?.status,
          reReviewRequiredCount,
          outdatedArchitecturalRefCount,
          openIssuesCount: disciplineIssues.length,
          criticalOrBlockingIssuesCount,
          ready,
          blockers,
          pendingActions,
        };
      }
    );

    const openIssuesAll = record.coordinationIssues.filter((i) =>
      UNRESOLVED_ISSUE_STATUSES.has(i.status)
    );
    const criticalIssuesOpen = openIssuesAll.filter(
      (i) => i.priority === 'critical'
    ).length;

    const blockers: CoordinationReadinessSummary['blockers'] = [];
    for (const d of disciplines) {
      d.blockers.forEach((msg, idx) => {
        blockers.push({
          id: `${d.discipline}:${idx}`,
          discipline: d.discipline,
          message: msg,
          correctiveAction: d.pendingActions[idx] || msg,
        });
      });
    }

    const generalCriticalIssues = openIssuesAll.filter(
      (i) =>
        i.priority === 'critical' &&
        (i.discipline === 'architectural' || i.discipline === 'multi_discipline')
    );
    for (const issue of generalCriticalIssues) {
      blockers.push({
        id: `issue:${issue.id}`,
        discipline: 'general',
        message: `Critical ${issue.discipline} coordination issue ${issue.issueReference} ("${issue.title}") is ${issue.status}.`,
        correctiveAction:
          'Resolve and verify the critical coordination issue before proceeding to design approval review.',
      });
    }

    if (!activePkg || !ELIGIBLE_DESIGN_PACKAGE_STATUSES.has(activePkg.status)) {
      blockers.push({
        id: 'design_package:not_eligible',
        discipline: 'general',
        message: activePkg
          ? `Design package ${activePkg.packageReference} v${activePkg.packageVersion} is "${activePkg.status}" and cannot satisfy coordination readiness.`
          : 'The linked architectural design package could not be found.',
        correctiveAction: 'Submit a current architectural design package version for coordination.',
      });
    }
    for (const b of externalBlockers) {
      blockers.push({ id: b.id, discipline: 'general', message: b.message, correctiveAction: b.correctiveAction });
    }

    const pendingCorrectiveActions = [
      ...new Set([
        ...externalBlockers.map((b) => b.correctiveAction),
        ...disciplines.flatMap((d) => d.pendingActions),
        ...generalCriticalIssues.map(
          (i) => `Resolve critical issue ${i.issueReference}: ${i.title}`
        ),
      ]),
    ];

    const reReviewRequiredTotal = disciplines.reduce(
      (sum, d) => sum + d.reReviewRequiredCount,
      0
    );
    const outdatedArchitecturalRefTotal = disciplines.reduce(
      (sum, d) => sum + d.outdatedArchitecturalRefCount,
      0
    );

    return {
      projectId: record.projectId,
      designPackageId: activePkg?.id ?? record.designPackageId,
      packageReference: record.packageReference,
      packageVersion: activePkg?.packageVersion ?? record.packageVersion,
      linkedPackageVersion: record.packageVersion,
      activePackageStatus: activePkg?.status ?? 'missing',
      requiredDisciplines: [...this.requiredDisciplines],
      disciplines,
      openIssuesTotal: openIssuesAll.length,
      criticalIssuesOpen,
      reReviewRequiredTotal,
      outdatedArchitecturalRefTotal,
      readyForDesignApprovalReview: blockers.length === 0,
      finalDesignApprovalGranted: false,
      blockers,
      pendingCorrectiveActions,
    };
  }

  private sanitizeTechnicalRevision(
    coordinationId: string,
    documentId: string,
    rev: CoordinationTechnicalDocumentRevisionEntity,
    role: 'architect' | 'client' | 'admin'
  ): SanitizedCoordinationTechnicalDocumentRevisionView {
    const rest = { ...rev };
    delete (rest as { storageKey?: string }).storageKey;
    const downloadPath = `${routePrefixForRole(role)}/${coordinationId}/documents/${documentId}/revisions/${rev.revisionNumber}/download`;
    return {
      ...(rest as Omit<CoordinationTechnicalDocumentRevisionEntity, 'storageKey'>),
      downloadPath,
      ...(rev.previewSupported ? { previewPath: `${downloadPath}?inline=1` } : {}),
    };
  }

  private sanitizeTechnicalDocument(
    coordinationId: string,
    doc: CoordinationTechnicalDocumentEntity,
    role: 'architect' | 'client' | 'admin',
    drawingMap: Map<
      string,
      { drawingId: string; drawingReference: string; currentRevisionNumber: number }
    >
  ): SanitizedCoordinationTechnicalDocumentView {
    const revisions = doc.revisions.map((r) =>
      this.sanitizeTechnicalRevision(coordinationId, doc.id, r, role)
    );
    const latestRevision =
      revisions.find((r) => r.revisionNumber === doc.currentRevisionNumber) ??
      revisions[revisions.length - 1];
    const outdatedArchitecturalDrawings = findOutdatedRefs(
      doc.associatedArchitecturalDrawings || [],
      drawingMap
    );

    return {
      ...doc,
      revisions,
      latestRevision,
      architecturalReferenceOutdated: outdatedArchitecturalDrawings.length > 0,
      outdatedArchitecturalDrawings,
    };
  }

  private sanitizeIssueAttachment(
    coordinationId: string,
    issueId: string,
    att: CoordinationIssueAttachmentEntity,
    role: 'architect' | 'client' | 'admin'
  ): SanitizedCoordinationIssueAttachmentView {
    const rest = { ...att };
    delete (rest as { storageKey?: string }).storageKey;
    const downloadPath = `${routePrefixForRole(role)}/${coordinationId}/issues/${issueId}/attachments/${att.id}/download`;
    return {
      ...(rest as Omit<CoordinationIssueAttachmentEntity, 'storageKey'>),
      downloadPath,
      ...(att.previewSupported ? { previewPath: `${downloadPath}?inline=1` } : {}),
    };
  }

  private sanitizeIssue(
    coordinationId: string,
    issue: CoordinationIssueEntity,
    role: 'architect' | 'client' | 'admin'
  ): SanitizedCoordinationIssueView {
    const visibleAttachments =
      role === 'client'
        ? issue.attachments.filter((a) => a.customerVisible)
        : issue.attachments;
    return {
      ...issue,
      attachments: visibleAttachments.map((a) =>
        this.sanitizeIssueAttachment(coordinationId, issue.id, a, role)
      ),
    };
  }

  private sanitizeSignOff(
    coordinationId: string,
    so: CoordinationProfessionalSignOffEntity,
    role: 'architect' | 'client' | 'admin'
  ): SanitizedCoordinationProfessionalSignOffView {
    const { certificationDocument, ...rest } = so;
    if (!certificationDocument) {
      return rest;
    }
    const certRest = { ...certificationDocument };
    delete (certRest as { storageKey?: string }).storageKey;
    return {
      ...rest,
      certificationDocument: {
        ...(certRest as Omit<NonNullable<CoordinationProfessionalSignOffEntity['certificationDocument']>, 'storageKey'>),
        downloadPath: `${routePrefixForRole(role)}/${coordinationId}/sign-offs/${so.id}/certification/download`,
      },
    };
  }

  private sanitizeCoordinationRecord(
    record: StructuralMepCoordinationEntity,
    packages: ArchitecturalDesignPackageEntity[],
    role: 'architect' | 'client' | 'admin',
    externalBlockers: Array<{ id: string; message: string; correctiveAction: string }> = []
  ): SanitizedCoordinationRecordView {
    const drawingMap = buildDrawingRevisionMap(
      packages,
      record.designPackageId,
      record.packageReference
    );
    const readiness = this.computeReadiness(record, packages, externalBlockers);

    const visibleDocs =
      role === 'client'
        ? record.technicalDocuments.filter((d) => d.customerVisible)
        : record.technicalDocuments;
    const visibleIssues =
      role === 'client'
        ? record.coordinationIssues.filter((i) => i.customerVisible)
        : record.coordinationIssues;

    const { internalCoordinationNotes, ...base } = record;

    if (role === 'client') {
      // R01 customer view: authorized deliverables, review statuses and progress only.
      // Internal activity, specialist contact/credential data, RBAC grants and sign-offs
      // on restricted documents are never exposed.
      const visibleDocIds = new Set(visibleDocs.map((d) => d.id));
      // Readiness text must not reveal references or counts of restricted documents.
      const hiddenRefs = record.technicalDocuments
        .filter((d) => !d.customerVisible)
        .map((d) => d.documentReference);
      const redact = (text: string) =>
        hiddenRefs.reduce((acc, ref) => acc.split(ref).join('a restricted internal document'), text);
      const customerReadiness: CoordinationReadinessSummary = {
        ...readiness,
        disciplines: readiness.disciplines.map((d) => ({
          ...d,
          documentCount: d.customerVisibleDocumentCount,
          assignedSpecialistUserId: undefined,
          blockers: d.blockers.map(redact),
          pendingActions: d.pendingActions.map(redact),
        })),
        blockers: readiness.blockers.map((b) => ({
          ...b,
          message: redact(b.message),
          correctiveAction: redact(b.correctiveAction),
        })),
        pendingCorrectiveActions: readiness.pendingCorrectiveActions.map(redact),
      };
      return {
        ...base,
        specialistAssignments: record.specialistAssignments
          .filter((a) => a.status !== 'revoked')
          .map((a) => ({
            id: a.id,
            discipline: a.discipline,
            specialistName: a.specialistName,
            status: a.status,
            scopeSummary: a.scopeSummary,
            dueDate: a.dueDate,
            grantedPermissions: [],
            requestedByUserId: '',
            requestedAt: a.requestedAt,
            assignedAt: a.assignedAt,
            updatedAt: a.updatedAt,
          })),
        activityHistory: [],
        technicalDocuments: visibleDocs.map((d) =>
          this.sanitizeTechnicalDocument(record.id, d, role, drawingMap)
        ),
        coordinationIssues: visibleIssues.map((i) => {
          const view = this.sanitizeIssue(record.id, i, role);
          return {
            ...view,
            affectedTechnicalDocuments: view.affectedTechnicalDocuments.filter((a) =>
              visibleDocIds.has(a.documentId)
            ),
            resolutionDocumentId:
              view.resolutionDocumentId && visibleDocIds.has(view.resolutionDocumentId)
                ? view.resolutionDocumentId
                : undefined,
            resolutionRevisionNumber:
              view.resolutionDocumentId && visibleDocIds.has(view.resolutionDocumentId)
                ? view.resolutionRevisionNumber
                : undefined,
            activityHistory: view.activityHistory
              .filter((h) => h.toStatus)
              .map((h) => ({ ...h, actorUserId: '', message: '' })),
          };
        }),
        professionalSignOffs: record.professionalSignOffs
          .filter((so) => visibleDocIds.has(so.documentId))
          .map((so) => ({
            ...this.sanitizeSignOff(record.id, so, role),
            reviewerPermissionUsed: '',
          })),
        readiness: customerReadiness,
      };
    }

    return {
      ...base,
      ...(internalCoordinationNotes !== undefined ? { internalCoordinationNotes } : {}),
      technicalDocuments: visibleDocs.map((d) =>
        this.sanitizeTechnicalDocument(record.id, d, role, drawingMap)
      ),
      coordinationIssues: visibleIssues.map((i) =>
        this.sanitizeIssue(record.id, i, role)
      ),
      professionalSignOffs: record.professionalSignOffs.map((so) =>
        this.sanitizeSignOff(record.id, so, role)
      ),
      readiness,
    };
  }

  private async requireCoordinationWithContext(input: {
    actorUserId: string;
    coordinationId: string;
    requireActiveForMutation: boolean;
  }): Promise<{
    record: StructuralMepCoordinationEntity;
    ctx: ResolvedConsultationProjectContext;
  }> {
    const record = await this.coordinationRepo.findById(input.coordinationId);
    if (!record) {
      throw new ConsultationPlanningDomainError(
        'Structural & MEP coordination workspace not found.',
        404,
        'COORDINATION_NOT_FOUND'
      );
    }

    const ctx = await this.projectContext.resolveProjectContext({
      actorUserId: input.actorUserId,
      projectIdOrCanonicalId: record.projectId,
      tenantIdHint: record.tenantId,
      engagementIdHint: record.engagementId,
      requireActiveForMutation: input.requireActiveForMutation,
      allowAssignedSpecialist: true,
    });

    return { record, ctx };
  }

  /** Reuses the Checkpoint 7/8 design progression gate (holds, investigations, feasibility). */
  private async designProgressionBlockers(
    ctx: ResolvedConsultationProjectContext
  ): Promise<Array<{ id: string; message: string; correctiveAction: string }>> {
    const readiness = await this.architecturalDesignService.getDesignReadiness(
      ctx.architectUserId,
      ctx.projectId
    );
    return (readiness.unresolvedBlockers || []).map((b) => ({
      id: `design_gate:${b.id}`,
      message: b.message,
      correctiveAction: b.correctiveAction,
    }));
  }

  private assertPrimaryArchitect(ctx: ResolvedConsultationProjectContext, actorUserId: string): void {
    if (ctx.actorRole !== 'architect' || ctx.architectUserId !== actorUserId) {
      throw new ConsultationPlanningDomainError(
        'Only the primary engaged architect for this project can perform this coordination action.',
        403,
        'FORBIDDEN_PRIMARY_ARCHITECT_REQUIRED'
      );
    }
  }

  private assertCanUploadDiscipline(
    record: StructuralMepCoordinationEntity,
    ctx: ResolvedConsultationProjectContext,
    actorUserId: string,
    discipline: CoordinationDiscipline,
    mode: 'submit' | 'manage_metadata' = 'submit'
  ): void {
    if (ctx.actorRole === 'client') {
      throw new ConsultationPlanningDomainError(
        'Customers cannot upload or modify technical coordination deliverables.',
        403,
        'FORBIDDEN_ROLE'
      );
    }
    if (ctx.actorRole === 'architect' && ctx.architectUserId === actorUserId) {
      // The primary architect curates metadata (e.g. customer visibility) but must
      // never submit deliverables on behalf of a structural/MEP specialist.
      if (mode === 'manage_metadata') return;
      throw new ConsultationPlanningDomainError(
        `The primary architect cannot submit ${discipline} deliverables. Only the assigned ${discipline} specialist may upload them.`,
        403,
        'ARCHITECT_CANNOT_IMPERSONATE_SPECIALIST'
      );
    }

    const requiredUploadPerm = this.uploadPermissions[discipline];
    const hasUploadPerm = ctx.actorPermissions.includes(requiredUploadPerm);
    const hasActiveAssignment = record.specialistAssignments.some(
      (a) =>
        a.discipline === discipline &&
        a.specialistUserId === actorUserId &&
        a.status !== 'revoked'
    );

    if (!hasUploadPerm || !hasActiveAssignment) {
      throw new ConsultationPlanningDomainError(
        `Forbidden: active ${discipline} specialist assignment and "${requiredUploadPerm}" permission are required to upload ${discipline} deliverables.`,
        403,
        'FORBIDDEN_DISCIPLINE_UPLOAD'
      );
    }
  }

  private async validateUploadedFile(input: {
    projectId: string;
    originalFileName: string;
    declaredMimeType: string;
    buffer: Buffer;
    subFolder: string;
    allowedFormats?: readonly ArchitecturalDrawingFileFormat[];
  }) {
    const allowed = input.allowedFormats ?? this.allowedFormats;
    const stored = await this.documentStorage.saveFile({
      projectId: input.projectId,
      originalFileName: input.originalFileName,
      declaredMimeType: input.declaredMimeType,
      buffer: input.buffer,
      allowedFormats: allowed,
      maxBytesOverride: this.maxFileBytes,
      subFolder: input.subFolder,
    });
    const fileFormat = mapMimeToFormat(stored.mimeType);
    const previewSupported = PREVIEWABLE_FORMATS.has(fileFormat);
    return { stored, fileFormat, previewSupported };
  }

  // =========================================================================
  // A. Project Access & Context (Items 01-06)
  // =========================================================================

  async listAuthorizedCoordinationProjects(userId: string) {
    return this.projectContext.listAuthorizedCoordinationProjects(userId);
  }

  async listEligibleSpecialists(
    actorUserId: string,
    discipline?: string,
    projectIdOrCanonicalId?: string
  ) {
    const account = await this.projectContext.resolveUserAccount(actorUserId);
    if (!account || (account.role !== 'architect' && account.role !== 'admin') || account.status !== 'active') {
      throw new ConsultationPlanningDomainError(
        'Active architect or administrator account required.',
        403,
        'FORBIDDEN_ROLE'
      );
    }
    const validDiscipline = discipline
      ? this.assertValidDiscipline(discipline)
      : undefined;
    let projectScope: { tenantId: string; projectId: string } | undefined;
    let excludeUserIds: string[] = [];
    if (projectIdOrCanonicalId?.trim()) {
      const ctx = await this.projectContext.resolveProjectContext({
        actorUserId,
        projectIdOrCanonicalId: projectIdOrCanonicalId.trim(),
        requireActiveForMutation: false,
      });
      projectScope = { tenantId: ctx.tenantId, projectId: ctx.projectId };
      excludeUserIds = [ctx.architectUserId];
    }
    return this.canonicalAdapter.listEligibleSpecialists({
      discipline: validDiscipline,
      requireVerifiedCredentials: this.requireVerifiedCredentials,
      projectScope,
      uploadPermissions: this.uploadPermissions,
      excludeUserIds,
    });
  }

  async getProjectCoordinationContext(
    actorUserId: string,
    projectIdOrCanonicalId: string
  ): Promise<CoordinationProjectContextView> {
    const ctx = await this.projectContext.resolveProjectContext({
      actorUserId,
      projectIdOrCanonicalId,
      requireActiveForMutation: false,
      allowAssignedSpecialist: true,
    });

    const [canonical, assessments, packages, rawRecords, eligibleSpecialists] =
      await Promise.all([
        this.designCanonicalAdapter.getCanonicalDesignContext({
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
          architectPermissions: ctx.actorPermissions,
        }),
        this.assessmentRepo.listByProject(ctx.tenantId, ctx.projectId),
        this.designRepo.listByProject(ctx.tenantId, ctx.projectId),
        this.coordinationRepo.listByProject(ctx.tenantId, ctx.projectId),
        ctx.actorRole !== 'client'
          ? this.canonicalAdapter.listEligibleSpecialists({
              requireVerifiedCredentials: this.requireVerifiedCredentials,
              projectScope: { tenantId: ctx.tenantId, projectId: ctx.projectId },
              uploadPermissions: this.uploadPermissions,
              excludeUserIds: [ctx.architectUserId],
            })
          : Promise.resolve([]),
      ]);

    if (!canonical) {
      throw new ConsultationPlanningDomainError(
        'Canonical R01 project requirements could not be resolved for this project.',
        404,
        'PROJECT_BRIEF_NOT_FOUND'
      );
    }

    const designContext =
      await this.architecturalDesignService.getProjectArchitecturalDesignContext(
        ctx.actorRole === 'architect' && ctx.architectUserId !== actorUserId
          ? ctx.architectUserId
          : actorUserId,
        ctx.projectId
      );

    const reconciledRecords: StructuralMepCoordinationEntity[] = [];
    for (const rec of rawRecords) {
      reconciledRecords.push(
        await this.reconcileDesignReferenceChanges(
          rec,
          packages,
          actorUserId,
          ctx.actorRole
        )
      );
    }

    const designGateBlockers = (designContext.readiness?.unresolvedBlockers || []).map((b) => ({
      id: `design_gate:${b.id}`,
      message: b.message,
      correctiveAction: b.correctiveAction,
    }));

    const eligibleDesignPackages = designContext.packages.filter((p) =>
      ELIGIBLE_DESIGN_PACKAGE_STATUSES.has(p.status)
    );

    const assignedDisciplines = ALL_DISCIPLINES.filter((d) =>
      reconciledRecords.some((rec) =>
        rec.specialistAssignments.some(
          (a) =>
            a.discipline === d &&
            a.specialistUserId === actorUserId &&
            a.status !== 'revoked'
        )
      )
    );

    return {
      project: {
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        customerProjectId: canonical.customerProjectId,
        engagementId: ctx.engagementId,
        engagementCode: ctx.engagementCode,
        engagementStatus: ctx.engagementStatus,
        projectName: canonical.projectName,
        customerName: ctx.customerName,
        architectName: ctx.architectName,
        propertyAddress: canonical.formattedAddress,
        propertyType: canonical.propertyType,
        intendedUse: canonical.intendedUse,
        approvedRequirementsVersion: canonical.requirementsVersion,
        scopeVersion: canonical.scopeVersion,
        scopeApproved: canonical.scopeApproved,
      },
      actorContext: {
        userId: actorUserId,
        role: ctx.actorRole,
        isPrimaryArchitect:
          ctx.actorRole === 'architect' && ctx.architectUserId === actorUserId,
        isCustomerOwner:
          ctx.actorRole === 'client' && ctx.customerUserId === actorUserId,
        assignedDisciplines,
        permissions: ctx.actorPermissions,
      },
      approvedRequirements: canonical.brief,
      feasibility: canonical.feasibility,
      siteAssessments: assessments
        .filter((a) => a.status !== 'draft')
        .map((a) => ({
          id: a.id,
          reportReference: a.reportReference,
          revisionNumber: a.revisionNumber,
          status: a.status,
          surveyedMeasurements: a.surveyedMeasurements,
          identifiedConstraints: a.observations?.identifiedConstraints || [],
          assessmentSummary: a.assessmentSummary,
          specialistInvestigations: (a.specialistInvestigations || []).map((inv) => ({
            id: inv.id,
            discipline: inv.discipline,
            title: inv.title,
            status: inv.status,
            requiredBeforeProgression: inv.requiredBeforeProgression,
            findingsSummary: inv.findingsSummary,
          })),
        })),
      designReadiness: designContext.readiness,
      eligibleDesignPackages,
      coordinationRecords: reconciledRecords.map((rec) =>
        this.sanitizeCoordinationRecord(
          rec,
          packages,
          ctx.actorRole,
          designGateBlockers
        )
      ),
      eligibleSpecialists: eligibleSpecialists.map((s) => ({
        userId: s.userId,
        name: s.name,
        email: s.email,
        role: s.role,
        authorizedDisciplines: s.authorizedDisciplines,
        credentialStatus: s.credentialStatus,
        licenseNumber: s.licenseNumber,
        licenseExpiryDate: s.licenseExpiryDate,
        specializations: s.specializations,
        eligible: s.eligible,
        ineligibilityReason: s.ineligibilityReason,
      })),
      coordinationPolicy: this.getCoordinationPolicy(),
    };
  }

  async listCoordinationRecords(
    actorUserId: string,
    filters?: { projectId?: string; discipline?: string }
  ): Promise<{
    records: SanitizedCoordinationRecordView[];
    notifications: ConsultationNotificationItem[];
  }> {
    const account = await this.projectContext.resolveUserAccount(actorUserId);
    if (!account || account.status !== 'active') {
      throw new ConsultationPlanningDomainError(
        'Active account required.',
        401,
        'UNAUTHORIZED'
      );
    }

    let scopedProjectId = filters?.projectId?.trim() || undefined;
    if (scopedProjectId) {
      const ctx = await this.projectContext.resolveProjectContext({
        actorUserId,
        projectIdOrCanonicalId: scopedProjectId,
        requireActiveForMutation: false,
        allowAssignedSpecialist: true,
      });
      scopedProjectId = ctx.projectId;
    }

    let rawRecords: StructuralMepCoordinationEntity[] = [];
    if (account.role === 'architect') {
      const authorizedProjects =
        await this.projectContext.listAuthorizedCoordinationProjects(actorUserId);
      const authorizedEngIds = new Set(authorizedProjects.map((p) => p.engagementId));
      const all = await this.coordinationRepo.listByArchitectOrSpecialist(
        actorUserId,
        {
          projectId: scopedProjectId,
          discipline: filters?.discipline?.trim().toLowerCase() || undefined,
        }
      );
      rawRecords = all.filter((r) => authorizedEngIds.has(r.engagementId));
    } else if (account.role === 'client') {
      rawRecords = await this.coordinationRepo.listByCustomer(actorUserId, {
        projectId: scopedProjectId,
      });
    } else if (account.role === 'admin') {
      rawRecords = await this.coordinationRepo.listAll({
        projectId: scopedProjectId,
      });
    } else {
      throw new ConsultationPlanningDomainError(
        'Role is not authorized for coordination records.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    const packagesByScope = new Map<
      string,
      ArchitecturalDesignPackageEntity[]
    >();
    const results: SanitizedCoordinationRecordView[] = [];
    const actorRole =
      account.role === 'client'
        ? 'client'
        : account.role === 'admin'
          ? 'admin'
          : 'architect';

    for (const rec of rawRecords) {
      const key = `${rec.tenantId}:${rec.projectId}`;
      let pkgs = packagesByScope.get(key);
      if (!pkgs) {
        pkgs = await this.designRepo.listByProject(rec.tenantId, rec.projectId);
        packagesByScope.set(key, pkgs);
      }
      const synced = await this.reconcileDesignReferenceChanges(
        rec,
        pkgs,
        actorUserId,
        actorRole
      );
      results.push(this.sanitizeCoordinationRecord(synced, pkgs, actorRole));
    }

    const notifications =
      await this.notificationPort.listConsultationNotifications(actorUserId);

    return { records: results, notifications };
  }

  async getCoordinationDetail(
    actorUserId: string,
    coordinationId: string
  ): Promise<{
    coordination: SanitizedCoordinationRecordView;
    auditHistory: ConsultationAuditLogEntry[];
    engagementStatus: string;
  }> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: false,
    });

    const [packages, auditHistory] = await Promise.all([
      this.designRepo.listByProject(ctx.tenantId, ctx.projectId),
      ctx.actorRole !== 'client' && this.auditPort.listByCoordination
        ? this.auditPort.listByCoordination(
            ctx.tenantId,
            ctx.projectId,
            record.id
          )
        : Promise.resolve([]),
    ]);

    const synced = await this.reconcileDesignReferenceChanges(
      record,
      packages,
      actorUserId,
      ctx.actorRole
    );

    return {
      coordination: this.sanitizeCoordinationRecord(
        synced,
        packages,
        ctx.actorRole,
        await this.designProgressionBlockers(ctx)
      ),
      auditHistory,
      engagementStatus: ctx.engagementStatus,
    };
  }

  async initiateCoordination(
    architectUserId: string,
    input: InitiateCoordinationInput
  ): Promise<SanitizedCoordinationRecordView> {
    const ctx = await this.projectContext.resolveProjectContext({
      actorUserId: architectUserId,
      projectIdOrCanonicalId: input.projectId,
      tenantIdHint: input.tenantId,
      requireActiveForMutation: true,
    });

    this.assertPrimaryArchitect(ctx, architectUserId);

    await this.architecturalDesignService.assertDesignProgressionAllowed(
      architectUserId,
      ctx.projectId
    );

    const { pkg } = await this.resolveDesignDrawingRefs(
      ctx.tenantId,
      ctx.projectId,
      input.designPackageId,
      undefined,
      false
    );

    const existing =
      (await this.coordinationRepo.findByDesignPackage(ctx.tenantId, ctx.projectId, pkg.id)) ||
      (await this.coordinationRepo.listByProject(ctx.tenantId, ctx.projectId)).find(
        (r) => r.packageReference === pkg.packageReference
      ) ||
      null;
    if (existing) {
      throw new ConsultationPlanningDomainError(
        `Coordination workspace ${existing.coordinationReference} already exists for design package ${pkg.packageReference} v${pkg.packageVersion}.`,
        409,
        'DUPLICATE_COORDINATION_RECORD',
        { existingCoordinationId: existing.id }
      );
    }

    const now = new Date();
    const coordinationReference = generateCoordinationRef();

    const created = await this.coordinationRepo.create({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      customerProjectId: ctx.customerProjectId,
      engagementId: ctx.engagementId,
      engagementCode: ctx.engagementCode,
      customerUserId: ctx.customerUserId,
      customerName: ctx.customerName,
      architectUserId: ctx.architectUserId,
      architectName: ctx.architectName,
      coordinationReference,
      designPackageId: pkg.id,
      packageReference: pkg.packageReference,
      packageVersion: pkg.packageVersion,
      designStage: pkg.designStage,
      activeDesignPackageId: pkg.id,
      activePackageVersion: pkg.packageVersion,
      packageVersionHistory: [
        {
          designPackageId: pkg.id,
          packageVersion: pkg.packageVersion,
          packageStatus: pkg.status,
          linkedAt: new Date(),
          reason: 'Coordination initiated against this package version.',
        },
      ],
      associatedRequirementsVersion: pkg.associatedRequirementsVersion,
      associatedScopeVersion: pkg.associatedScopeVersion,
      coordinationScopeSummary:
        input.coordinationScopeSummary?.trim() ||
        `Structural & MEP coordination for ${pkg.packageReference} v${pkg.packageVersion} (${pkg.designStage})`,
      internalCoordinationNotes: input.internalCoordinationNotes?.trim() || undefined,
      specialistAssignments: [],
      technicalDocuments: [],
      coordinationIssues: [],
      professionalSignOffs: [],
      activityHistory: [
        {
          id: randomUUID(),
          action: 'coordination_initiated',
          actorUserId: architectUserId,
          actorRole: 'architect',
          remarks: `Initiated ${coordinationReference} for architectural design package ${pkg.packageReference} v${pkg.packageVersion}.`,
          occurredAt: now,
        },
      ],
      createdByUserId: architectUserId,
      lastUpdatedByUserId: architectUserId,
    });

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'coordination_initiated',
        actorUserId: architectUserId,
        actorRole: 'architect',
        notes: `Initiated structural & MEP coordination ${created.coordinationReference} for ${pkg.packageReference} v${pkg.packageVersion}`,
        metadata: {
          coordinationId: created.id,
          coordinationReference: created.coordinationReference,
          designPackageId: pkg.id,
        },
        occurredAt: now,
      }),
      this.notificationPort.notify({
        recipientUserId: ctx.customerUserId,
        recipientRole: 'client',
        type: 'COORDINATION_INITIATED',
        title: `Structural & MEP coordination initiated: ${ctx.projectName}`,
        message: `${ctx.architectName} initiated structural and MEP coordination (${created.coordinationReference}) for design package ${pkg.packageReference} v${pkg.packageVersion}.`,
        metadata: {
          coordinationId: created.id,
          projectId: ctx.projectId,
        },
      }),
    ]);

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return this.sanitizeCoordinationRecord(created, packages, 'architect');
  }

  // =========================================================================
  // B. Specialist Eligibility, Assignment & RBAC (Items 07-14)
  // =========================================================================

  async requestSpecialistCoordination(
    architectUserId: string,
    coordinationId: string,
    input: RequestSpecialistInput
  ): Promise<SanitizedCoordinationRecordView> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId: architectUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    this.assertPrimaryArchitect(ctx, architectUserId);
    await this.architecturalDesignService.assertDesignProgressionAllowed(
      architectUserId,
      ctx.projectId
    );
    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const discipline = this.assertValidDiscipline(input.discipline);
    const scopeSummary = (input.scopeSummary || '').trim();
    if (scopeSummary.length < 3) {
      throw new ConsultationPlanningDomainError(
        'Specialist scope summary must be at least 3 characters.',
        400,
        'INVALID_SCOPE_SUMMARY'
      );
    }

    const existingActive = record.specialistAssignments.find(
      (a) => a.discipline === discipline && a.status !== 'revoked'
    );
    if (existingActive) {
      throw new ConsultationPlanningDomainError(
        `An active ${discipline} specialist coordination request/assignment already exists (status: ${existingActive.status}).`,
        409,
        'DISCIPLINE_ASSIGNMENT_EXISTS'
      );
    }

    const now = new Date();
    const assignment: CoordinationSpecialistAssignmentEntity = {
      id: randomUUID(),
      discipline,
      status: 'requested',
      scopeSummary,
      dueDate: input.dueDate?.trim() || undefined,
      grantedPermissions: [],
      requestedByUserId: architectUserId,
      requestedAt: now,
      notes: input.notes?.trim() || undefined,
      updatedAt: now,
    };

    const updated = await this.coordinationRepo.save({
      ...record,
      specialistAssignments: [...record.specialistAssignments, assignment],
      activityHistory: [
        ...record.activityHistory,
        {
          id: randomUUID(),
          action: 'specialist_coordination_requested',
          actorUserId: architectUserId,
          actorRole: 'architect',
          remarks: `Requested ${discipline} specialist coordination: ${scopeSummary}`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: architectUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'coordination_specialist_requested',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Requested ${discipline} specialist coordination`,
      metadata: {
        coordinationId: updated.id,
        assignmentId: assignment.id,
        discipline,
      },
      occurredAt: now,
    });

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return this.sanitizeCoordinationRecord(updated, packages, 'architect');
  }

  async assignSpecialist(
    architectUserId: string,
    coordinationId: string,
    input: AssignSpecialistInput
  ): Promise<SanitizedCoordinationRecordView> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId: architectUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    this.assertPrimaryArchitect(ctx, architectUserId);
    await this.architecturalDesignService.assertDesignProgressionAllowed(
      architectUserId,
      ctx.projectId
    );
    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const discipline = this.assertValidDiscipline(input.discipline);
    const scopeSummary = (input.scopeSummary || '').trim();
    if (scopeSummary.length < 3) {
      throw new ConsultationPlanningDomainError(
        'Specialist scope summary must be at least 3 characters.',
        400,
        'INVALID_SCOPE_SUMMARY'
      );
    }

    const candidate = await this.canonicalAdapter.verifySpecialistCandidate({
      userId: input.specialistUserId,
      discipline,
      requireVerifiedCredentials: this.requireVerifiedCredentials,
    });

    if (candidate.userId === ctx.architectUserId) {
      throw new ConsultationPlanningDomainError(
        'The primary architect cannot be assigned as a structural or MEP specialist on their own project.',
        409,
        'PRIMARY_ARCHITECT_NOT_ELIGIBLE'
      );
    }
    const uploadPermission = this.uploadPermissions[discipline];
    const candidatePerms = await this.canonicalAdapter.getProjectPermissions({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      userId: candidate.userId,
    });
    if (!candidatePerms.includes(uploadPermission)) {
      throw new ConsultationPlanningDomainError(
        `${candidate.name} is not authorized for ${discipline} work on this project. An administrator must explicitly grant "${uploadPermission}" before assignment.`,
        403,
        'SPECIALIST_DISCIPLINE_NOT_AUTHORIZED'
      );
    }
    // Assignment never grants new authority — it only records responsibility.
    const grantedPerms = candidatePerms;

    const now = new Date();
    const existingRequested = record.specialistAssignments.find(
      (a) =>
        a.discipline === discipline &&
        a.status === 'requested' &&
        !a.specialistUserId
    );

    let nextAssignments: CoordinationSpecialistAssignmentEntity[];
    let assignmentId: string;

    if (existingRequested) {
      assignmentId = existingRequested.id;
      nextAssignments = record.specialistAssignments.map((a) =>
        a.id === existingRequested.id
          ? {
              ...a,
              specialistUserId: candidate.userId,
              specialistName: candidate.name,
              specialistEmail: candidate.email,
              specialistRole: candidate.role,
              status: 'assigned',
              scopeSummary,
              dueDate: input.dueDate?.trim() || a.dueDate,
              grantedPermissions: grantedPerms,
              credentialSnapshot: candidate.credentialSnapshot,
              assignedByUserId: architectUserId,
              assignedAt: now,
              notes: input.notes?.trim() || a.notes,
              updatedAt: now,
            }
          : a
      );
    } else {
      const existingActiveSameUser = record.specialistAssignments.find(
        (a) =>
          a.discipline === discipline &&
          a.specialistUserId === candidate.userId &&
          a.status !== 'revoked'
      );
      if (existingActiveSameUser) {
        throw new ConsultationPlanningDomainError(
          `${candidate.name} is already actively assigned to ${discipline} coordination.`,
          409,
          'SPECIALIST_ALREADY_ASSIGNED'
        );
      }

      const activeOther = record.specialistAssignments.find(
        (a) => a.discipline === discipline && a.status !== 'revoked'
      );
      if (activeOther) {
        throw new ConsultationPlanningDomainError(
          `Another specialist (${activeOther.specialistName || activeOther.specialistUserId}) is already assigned to ${discipline}. Revoke the prior assignment first.`,
          409,
          'DISCIPLINE_ASSIGNMENT_EXISTS'
        );
      }

      assignmentId = randomUUID();
      nextAssignments = [
        ...record.specialistAssignments,
        {
          id: assignmentId,
          discipline,
          specialistUserId: candidate.userId,
          specialistName: candidate.name,
          specialistEmail: candidate.email,
          specialistRole: candidate.role,
          status: 'assigned',
          scopeSummary,
          dueDate: input.dueDate?.trim() || undefined,
          grantedPermissions: grantedPerms,
          credentialSnapshot: candidate.credentialSnapshot,
          requestedByUserId: architectUserId,
          requestedAt: now,
          assignedByUserId: architectUserId,
          assignedAt: now,
          notes: input.notes?.trim() || undefined,
          updatedAt: now,
        },
      ];
    }

    const updated = await this.coordinationRepo.save({
      ...record,
      specialistAssignments: nextAssignments,
      activityHistory: [
        ...record.activityHistory,
        {
          id: randomUUID(),
          action: 'specialist_assigned',
          actorUserId: architectUserId,
          actorRole: 'architect',
          remarks: `Assigned ${candidate.name} to ${discipline} coordination (${uploadPermission}).`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: architectUserId,
    });

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'coordination_specialist_assigned',
        actorUserId: architectUserId,
        actorRole: 'architect',
        notes: `Assigned ${candidate.name} (${candidate.userId}) to ${discipline} coordination`,
        metadata: {
          coordinationId: updated.id,
          assignmentId,
          discipline,
          specialistUserId: candidate.userId,
          grantedPermissions: grantedPerms,
        },
        occurredAt: now,
      }),
      this.notificationPort.notify({
        recipientUserId: candidate.userId,
        recipientRole: 'architect',
        type: 'SPECIALIST_ASSIGNED',
        title: `Assigned to ${discipline} coordination: ${ctx.projectName}`,
        message: `${ctx.architectName} assigned you as the ${discipline} specialist for ${updated.coordinationReference} (${scopeSummary}).`,
        metadata: {
          coordinationId: updated.id,
          projectId: ctx.projectId,
          discipline,
          assignmentId,
        },
      }),
    ]);

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return this.sanitizeCoordinationRecord(updated, packages, 'architect');
  }

  async updateSpecialistAssignmentStatus(
    actorUserId: string,
    coordinationId: string,
    assignmentId: string,
    input: {
      status: 'in_progress' | 'submitted' | 'under_review';
      notes?: string;
      expectedConcurrencyVersion?: number;
    }
  ): Promise<SanitizedCoordinationRecordView> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    await this.architecturalDesignService.assertDesignProgressionAllowed(
      ctx.architectUserId,
      ctx.projectId
    );
    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const target = record.specialistAssignments.find((a) => a.id === assignmentId);
    if (!target) {
      throw new ConsultationPlanningDomainError(
        'Specialist assignment not found.',
        404,
        'ASSIGNMENT_NOT_FOUND'
      );
    }
    if (target.status === 'revoked') {
      throw new ConsultationPlanningDomainError(
        'Cannot update a revoked specialist assignment.',
        409,
        'ASSIGNMENT_REVOKED'
      );
    }

    const isPrimary =
      ctx.actorRole === 'architect' && ctx.architectUserId === actorUserId;
    const isAssignee = target.specialistUserId === actorUserId;
    if (!isPrimary && !isAssignee) {
      throw new ConsultationPlanningDomainError(
        'Only the primary architect or assigned specialist can update assignment progress.',
        403,
        'FORBIDDEN_ASSIGNMENT_UPDATE'
      );
    }

    const now = new Date();
    const updated = await this.coordinationRepo.save({
      ...record,
      specialistAssignments: record.specialistAssignments.map((a) =>
        a.id === assignmentId
          ? {
              ...a,
              status: input.status,
              acceptedAt:
                a.acceptedAt || (input.status === 'in_progress' ? now : undefined),
              notes: input.notes?.trim() || a.notes,
              updatedAt: now,
            }
          : a
      ),
      activityHistory: [
        ...record.activityHistory,
        {
          id: randomUUID(),
          action: 'specialist_assignment_status_updated',
          actorUserId,
          actorRole: ctx.actorRole,
          remarks: `${target.discipline} specialist assignment updated from ${target.status} to ${input.status}.`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: actorUserId,
    });

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return this.sanitizeCoordinationRecord(updated, packages, ctx.actorRole);
  }

  async revokeSpecialistAssignment(
    actorUserId: string,
    coordinationId: string,
    assignmentId: string,
    input: { reason: string; expectedConcurrencyVersion?: number }
  ): Promise<SanitizedCoordinationRecordView> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    if (
      ctx.actorRole !== 'admin' &&
      !(ctx.actorRole === 'architect' && ctx.architectUserId === actorUserId)
    ) {
      throw new ConsultationPlanningDomainError(
        'Only the primary architect or administrator can revoke specialist assignments.',
        403,
        'FORBIDDEN_REVOKE_SPECIALIST'
      );
    }

    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const reason = (input.reason || '').trim();
    if (reason.length < 5) {
      throw new ConsultationPlanningDomainError(
        'Revocation reason must be at least 5 characters.',
        400,
        'INVALID_REVOCATION_REASON'
      );
    }

    const target = record.specialistAssignments.find((a) => a.id === assignmentId);
    if (!target) {
      throw new ConsultationPlanningDomainError(
        'Specialist assignment not found.',
        404,
        'ASSIGNMENT_NOT_FOUND'
      );
    }
    if (target.status === 'revoked') {
      throw new ConsultationPlanningDomainError(
        'Specialist assignment is already revoked.',
        409,
        'ASSIGNMENT_ALREADY_REVOKED'
      );
    }

    const now = new Date();
    const nextAssignments = record.specialistAssignments.map((a) =>
      a.id === assignmentId
        ? {
            ...a,
            status: 'revoked' as SpecialistAssignmentStatus,
            revokedAt: now,
            revokedByUserId: actorUserId,
            revocationReason: reason,
            grantedPermissions: [],
            updatedAt: now,
          }
        : a
    );

    if (target.specialistUserId) {
      const remainingAcrossProject = await this.coordinationRepo.listByProject(
        ctx.tenantId,
        ctx.projectId
      );
      let remainingActiveCount = 0;
      for (const rec of remainingAcrossProject) {
        const assignments =
          rec.id === record.id ? nextAssignments : rec.specialistAssignments;
        remainingActiveCount += assignments.filter(
          (a) =>
            a.specialistUserId === target.specialistUserId &&
            a.status !== 'revoked'
        ).length;
      }

      await this.canonicalAdapter.revokeProjectSpecialistPermissions({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        userId: target.specialistUserId,
        revokePermissions: [this.uploadPermissions[target.discipline]],
        isPrimaryArchitect: ctx.architectUserId === target.specialistUserId,
        remainingActiveAssignmentsCount: remainingActiveCount,
      });
    }

    const updated = await this.coordinationRepo.save({
      ...record,
      specialistAssignments: nextAssignments,
      activityHistory: [
        ...record.activityHistory,
        {
          id: randomUUID(),
          action: 'specialist_assignment_revoked',
          actorUserId,
          actorRole: ctx.actorRole,
          remarks: `Revoked ${target.discipline} assignment (${target.specialistName || 'unassigned'}): ${reason}`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: actorUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'coordination_specialist_revoked',
      actorUserId,
      actorRole: ctx.actorRole,
      reason,
      notes: `Revoked ${target.discipline} specialist assignment`,
      metadata: {
        coordinationId: updated.id,
        assignmentId: target.id,
        discipline: target.discipline,
        specialistUserId: target.specialistUserId,
      },
      occurredAt: now,
    });

    if (target.specialistUserId) {
      await this.notificationPort.notify({
        recipientUserId: target.specialistUserId,
        recipientRole: 'architect',
        type: 'SPECIALIST_ASSIGNMENT_REVOKED',
        title: `Coordination assignment revoked: ${ctx.projectName}`,
        message: `Your ${target.discipline} specialist assignment on ${updated.coordinationReference} was revoked. Reason: ${reason}`,
        metadata: {
          coordinationId: updated.id,
          projectId: ctx.projectId,
          discipline: target.discipline,
        },
      });
    }

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return this.sanitizeCoordinationRecord(updated, packages, ctx.actorRole);
  }

  async setAdminSpecialistPermissions(
    adminUserId: string,
    projectIdOrCanonicalId: string,
    targetUserId: string,
    input: {
      grantPermissions?: string[];
      revokePermissions?: string[];
    }
  ): Promise<{
    userId: string;
    projectId: string;
    permissions: string[];
  }> {
    const ctx = await this.projectContext.resolveProjectContext({
      actorUserId: adminUserId,
      projectIdOrCanonicalId,
      requireActiveForMutation: false,
    });
    if (ctx.actorRole !== 'admin') {
      throw new ConsultationPlanningDomainError(
        'Only administrators can grant or revoke coordination sign-off or certification permissions.',
        403,
        'FORBIDDEN_ADMIN_REQUIRED'
      );
    }

    const targetAccount = await this.projectContext.resolveUserAccount(targetUserId);
    if (!targetAccount || targetAccount.status !== 'active') {
      throw new ConsultationPlanningDomainError(
        'Active target user account required.',
        404,
        'USER_NOT_FOUND'
      );
    }
    if (targetAccount.role !== 'architect' && targetAccount.role !== 'admin') {
      throw new ConsultationPlanningDomainError(
        'Only architect or admin accounts can be granted technical coordination sign-off permissions.',
        403,
        'INVALID_TARGET_ROLE'
      );
    }

    const authorityPerms = new Set([
      ...Object.values(this.uploadPermissions),
      ...Object.values(this.signOffPermissions),
      this.certifyPermission,
    ]);
    if (
      targetUserId === ctx.architectUserId &&
      (input.grantPermissions || []).some((p) => authorityPerms.has(p))
    ) {
      throw new ConsultationPlanningDomainError(
        'The primary architect of this project cannot hold structural/MEP specialist, sign-off or certification authority on it.',
        409,
        'PRIMARY_ARCHITECT_NOT_ELIGIBLE'
      );
    }

    const allowedGrants = new Set([
      'project:read',
      'coordination:read',
      ...Object.values(this.uploadPermissions),
      ...Object.values(this.signOffPermissions),
      this.certifyPermission,
    ]);

    for (const perm of [
      ...(input.grantPermissions || []),
      ...(input.revokePermissions || []),
    ]) {
      if (!allowedGrants.has(perm)) {
        throw new ConsultationPlanningDomainError(
          `Unsupported coordination permission "${perm}".`,
          400,
          'INVALID_PERMISSION'
        );
      }
    }

    const updatedPerms =
      await this.canonicalAdapter.setProjectCoordinationPermissions({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        userId: targetUserId,
        grantPermissions: input.grantPermissions,
        revokePermissions: input.revokePermissions,
      });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'coordination_specialist_permissions_updated',
      actorUserId: adminUserId,
      actorRole: 'admin',
      notes: `Updated coordination RBAC permissions for ${targetAccount.name} (${targetUserId})`,
      metadata: {
        targetUserId,
        grantPermissions: input.grantPermissions || [],
        revokePermissions: input.revokePermissions || [],
        resultingPermissions: updatedPerms,
      },
      occurredAt: new Date(),
    });

    return {
      userId: targetUserId,
      projectId: ctx.projectId,
      permissions: updatedPerms,
    };
  }

  // =========================================================================
  // C. Technical Deliverables & Revisions (Items 15-22)
  // =========================================================================

  async createTechnicalDocument(
    actorUserId: string,
    coordinationId: string,
    input: CreateTechnicalDocumentInput
  ): Promise<SanitizedCoordinationRecordView> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    await this.architecturalDesignService.assertDesignProgressionAllowed(
      ctx.architectUserId,
      ctx.projectId
    );
    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const discipline = this.assertValidDiscipline(input.discipline);
    this.assertCanUploadDiscipline(record, ctx, actorUserId, discipline);

    if (!VALID_DOC_CATEGORIES.has(input.category)) {
      throw new ConsultationPlanningDomainError(
        `Unsupported coordination document category "${input.category}".`,
        400,
        'INVALID_DOCUMENT_CATEGORY'
      );
    }

    const title = (input.title || '').trim();
    if (title.length < 2) {
      throw new ConsultationPlanningDomainError(
        'Technical document title must be at least 2 characters.',
        400,
        'INVALID_TITLE'
      );
    }

    const { pkg, refs } = await this.resolveDesignDrawingRefs(
      ctx.tenantId,
      ctx.projectId,
      record.designPackageId,
      input.associatedDrawingIds
    );

    const { stored, fileFormat, previewSupported } =
      await this.validateUploadedFile({
        projectId: ctx.projectId,
        originalFileName: input.originalFileName,
        declaredMimeType: input.declaredMimeType,
        buffer: input.buffer,
        subFolder: 'coordination-docs',
      });

    const uploader = await this.projectContext.resolveUserAccount(actorUserId);
    const now = new Date();
    const documentId = randomUUID();
    const documentReference = generateTechDocRef(discipline);

    const revision: CoordinationTechnicalDocumentRevisionEntity = {
      id: randomUUID(),
      revisionNumber: 1,
      revisionLabel: 'R1',
      originalFileName: input.originalFileName,
      mimeType: stored.mimeType,
      fileFormat,
      previewSupported,
      sizeBytes: stored.sizeBytes,
      sha256: stored.sha256,
      storageKey: stored.storageKey,
      revisionRemarks:
        input.revisionRemarks?.trim() || 'Initial discipline deliverable submission.',
      uploadedByUserId: actorUserId,
      uploadedByName: uploader?.name || 'Coordinator',
      uploadedByRole: ctx.actorRole,
      uploadedAt: now,
      associatedDesignPackageId: pkg.id,
      associatedPackageVersion: pkg.packageVersion,
      associatedArchitecturalDrawings: refs,
      status: 'submitted',
    };

    const doc: CoordinationTechnicalDocumentEntity = {
      id: documentId,
      documentReference,
      discipline,
      category: input.category,
      title,
      description: input.description?.trim() || '',
      sheetNumber: input.sheetNumber?.trim() || undefined,
      scale: input.scale?.trim() || undefined,
      customerVisible: input.customerVisible ?? true,
      associatedDesignPackageId: pkg.id,
      associatedPackageReference: pkg.packageReference,
      associatedPackageVersion: pkg.packageVersion,
      associatedArchitecturalDrawings: refs,
      currentRevisionNumber: 1,
      revisions: [revision],
      createdByUserId: actorUserId,
      createdByName: uploader?.name || 'Coordinator',
      createdAt: now,
      updatedAt: now,
    };

    const nextAssignments = record.specialistAssignments.map((a) =>
      a.discipline === discipline &&
      a.status !== 'revoked' &&
      (a.status === 'assigned' ||
        a.status === 'in_progress' ||
        a.status === 'revision_required')
        ? { ...a, status: 'submitted' as const, updatedAt: now }
        : a
    );

    const updated = await this.coordinationRepo.save({
      ...record,
      technicalDocuments: [...record.technicalDocuments, doc],
      specialistAssignments: nextAssignments,
      activityHistory: [
        ...record.activityHistory,
        {
          id: randomUUID(),
          action: 'technical_document_uploaded',
          actorUserId,
          actorRole: ctx.actorRole,
          remarks: `Uploaded ${documentReference} R1 (${discipline}: ${title}).`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: actorUserId,
    });

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'coordination_document_uploaded',
        actorUserId,
        actorRole: ctx.actorRole,
        notes: `Uploaded ${discipline} deliverable ${documentReference} R1 (${title})`,
        metadata: {
          coordinationId: updated.id,
          documentId,
          documentReference,
          discipline,
          revisionNumber: 1,
          customerVisible: doc.customerVisible,
        },
        occurredAt: now,
      }),
      ...(ctx.architectUserId !== actorUserId
        ? [
            this.notificationPort.notify({
              recipientUserId: ctx.architectUserId,
              recipientRole: 'architect',
              type: 'COORDINATION_DELIVERABLE_SUBMITTED',
              title: `${discipline} deliverable submitted: ${ctx.projectName}`,
              message: `${uploader?.name || 'Specialist'} uploaded ${documentReference} R1 ("${title}") in ${updated.coordinationReference}.`,
              metadata: {
                coordinationId: updated.id,
                documentId,
                discipline,
                projectId: ctx.projectId,
              },
            }),
          ]
        : []),
      ...(doc.customerVisible
        ? [
            this.notificationPort.notify({
              recipientUserId: ctx.customerUserId,
              recipientRole: 'client',
              type: 'COORDINATION_DELIVERABLE_SUBMITTED',
              title: `Technical deliverable available: ${ctx.projectName}`,
              message: `${discipline} deliverable ${documentReference} ("${title}") was uploaded to ${updated.coordinationReference}.`,
              metadata: {
                coordinationId: updated.id,
                documentId,
                discipline,
                projectId: ctx.projectId,
              },
            }),
          ]
        : []),
    ]);

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return this.sanitizeCoordinationRecord(updated, packages, ctx.actorRole);
  }

  async uploadTechnicalDocumentRevision(
    actorUserId: string,
    coordinationId: string,
    documentId: string,
    input: UploadTechnicalDocumentRevisionInput
  ): Promise<SanitizedCoordinationRecordView> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    await this.architecturalDesignService.assertDesignProgressionAllowed(
      ctx.architectUserId,
      ctx.projectId
    );
    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const existingDoc = record.technicalDocuments.find((d) => d.id === documentId);
    if (!existingDoc) {
      throw new ConsultationPlanningDomainError(
        'Technical coordination document not found.',
        404,
        'TECHNICAL_DOCUMENT_NOT_FOUND'
      );
    }

    this.assertCanUploadDiscipline(
      record,
      ctx,
      actorUserId,
      existingDoc.discipline
    );

    const revisionRemarks = (input.revisionRemarks || '').trim();
    if (revisionRemarks.length < 3) {
      throw new ConsultationPlanningDomainError(
        'Revision remarks must be at least 3 characters.',
        400,
        'INVALID_REVISION_REMARKS'
      );
    }

    const { pkg, refs } = await this.resolveDesignDrawingRefs(
      ctx.tenantId,
      ctx.projectId,
      record.designPackageId,
      input.associatedDrawingIds ??
        existingDoc.associatedArchitecturalDrawings.map((r) => r.drawingId)
    );

    const { stored, fileFormat, previewSupported } =
      await this.validateUploadedFile({
        projectId: ctx.projectId,
        originalFileName: input.originalFileName,
        declaredMimeType: input.declaredMimeType,
        buffer: input.buffer,
        subFolder: 'coordination-docs',
      });

    const uploader = await this.projectContext.resolveUserAccount(actorUserId);
    const now = new Date();
    const nextRevisionNumber = existingDoc.currentRevisionNumber + 1;

    const newRevision: CoordinationTechnicalDocumentRevisionEntity = {
      id: randomUUID(),
      revisionNumber: nextRevisionNumber,
      revisionLabel: `R${nextRevisionNumber}`,
      originalFileName: input.originalFileName,
      mimeType: stored.mimeType,
      fileFormat,
      previewSupported,
      sizeBytes: stored.sizeBytes,
      sha256: stored.sha256,
      storageKey: stored.storageKey,
      revisionRemarks,
      uploadedByUserId: actorUserId,
      uploadedByName: uploader?.name || 'Coordinator',
      uploadedByRole: ctx.actorRole,
      uploadedAt: now,
      associatedDesignPackageId: pkg.id,
      associatedPackageVersion: pkg.packageVersion,
      associatedArchitecturalDrawings: refs,
      status: 'submitted',
    };

    const nextDocs = record.technicalDocuments.map((d) => {
      if (d.id !== documentId) return d;
      return {
        ...d,
        associatedArchitecturalDrawings: refs,
        currentRevisionNumber: nextRevisionNumber,
        revisions: [
          ...d.revisions.map((r) => ({
            ...r,
            status: 'superseded' as const,
          })),
          newRevision,
        ],
        updatedAt: now,
      };
    });

    const invalidatedSignOffs: CoordinationProfessionalSignOffEntity[] = [];
    const nextSignOffs = record.professionalSignOffs.map((so) => {
      if (so.documentId === documentId && so.status === 'active') {
        const updatedSo: CoordinationProfessionalSignOffEntity = {
          ...so,
          status: 're_review_required',
          supersededByRevisionNumber: nextRevisionNumber,
          invalidatedAt: now,
          invalidatedByEvent: 'technical_document_revision_uploaded',
          invalidationReason: `Document ${existingDoc.documentReference} superseded by revision R${nextRevisionNumber}. Re-review required.`,
        };
        invalidatedSignOffs.push(updatedSo);
        return updatedSo;
      }
      return so;
    });

    const nextAssignments = record.specialistAssignments.map((a) =>
      a.discipline === existingDoc.discipline && a.status !== 'revoked'
        ? { ...a, status: 'submitted' as const, updatedAt: now }
        : a
    );

    const updated = await this.coordinationRepo.save({
      ...record,
      technicalDocuments: nextDocs,
      professionalSignOffs: nextSignOffs,
      specialistAssignments: nextAssignments,
      activityHistory: [
        ...record.activityHistory,
        {
          id: randomUUID(),
          action: 'technical_document_revision_uploaded',
          actorUserId,
          actorRole: ctx.actorRole,
          remarks: `Uploaded ${existingDoc.documentReference} R${nextRevisionNumber}: ${revisionRemarks}`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: actorUserId,
    });

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'coordination_document_revision_uploaded',
        actorUserId,
        actorRole: ctx.actorRole,
        notes: `Uploaded ${existingDoc.documentReference} R${nextRevisionNumber}`,
        metadata: {
          coordinationId: updated.id,
          documentId: existingDoc.id,
          documentReference: existingDoc.documentReference,
          discipline: existingDoc.discipline,
          revisionNumber: nextRevisionNumber,
          invalidatedSignOffIds: invalidatedSignOffs.map((s) => s.id),
        },
        occurredAt: now,
      }),
      ...invalidatedSignOffs.map((so) =>
        this.auditPort.record({
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
          engagementId: ctx.engagementId,
          action: 'coordination_signoff_invalidated',
          actorUserId,
          actorRole: ctx.actorRole,
          reason: so.invalidationReason,
          metadata: {
            coordinationId: updated.id,
            signOffId: so.id,
            discipline: so.discipline,
            documentId: so.documentId,
            supersededByRevisionNumber: nextRevisionNumber,
          },
          occurredAt: now,
        })
      ),
      ...invalidatedSignOffs.map((so) =>
        this.notificationPort.notify({
          recipientUserId: so.reviewerUserId,
          recipientRole: 'architect',
          type: 'COORDINATION_SIGN_OFF_RE_REVIEW_REQUIRED',
          title: `Re-review required: ${existingDoc.documentReference} R${nextRevisionNumber}`,
          message:
            so.invalidationReason ||
            'A new technical document revision requires fresh review.',
          metadata: {
            coordinationId: updated.id,
            documentId: existingDoc.id,
            signOffId: so.id,
            projectId: ctx.projectId,
          },
        })
      ),
      ...(ctx.architectUserId !== actorUserId
        ? [
            this.notificationPort.notify({
              recipientUserId: ctx.architectUserId,
              recipientRole: 'architect',
              type: 'COORDINATION_DELIVERABLE_SUBMITTED',
              title: `Revised ${existingDoc.discipline} deliverable: ${existingDoc.documentReference} R${nextRevisionNumber}`,
              message: `${uploader?.name || 'Specialist'} uploaded revision R${nextRevisionNumber} for "${existingDoc.title}".`,
              metadata: {
                coordinationId: updated.id,
                documentId: existingDoc.id,
                revisionNumber: nextRevisionNumber,
                projectId: ctx.projectId,
              },
            }),
          ]
        : []),
    ]);

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return this.sanitizeCoordinationRecord(updated, packages, ctx.actorRole);
  }

  async updateTechnicalDocumentMetadata(
    actorUserId: string,
    coordinationId: string,
    documentId: string,
    input: UpdateTechnicalDocumentMetadataInput
  ): Promise<SanitizedCoordinationRecordView> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    await this.architecturalDesignService.assertDesignProgressionAllowed(
      ctx.architectUserId,
      ctx.projectId
    );
    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const existingDoc = record.technicalDocuments.find((d) => d.id === documentId);
    if (!existingDoc) {
      throw new ConsultationPlanningDomainError(
        'Technical coordination document not found.',
        404,
        'TECHNICAL_DOCUMENT_NOT_FOUND'
      );
    }

    this.assertCanUploadDiscipline(
      record,
      ctx,
      actorUserId,
      existingDoc.discipline,
      'manage_metadata'
    );

    const nextTitle =
      input.title !== undefined ? input.title.trim() : existingDoc.title;
    if (nextTitle.length < 2) {
      throw new ConsultationPlanningDomainError(
        'Technical document title must be at least 2 characters.',
        400,
        'INVALID_TITLE'
      );
    }

    let nextRefs = existingDoc.associatedArchitecturalDrawings;
    if (input.associatedDrawingIds) {
      const resolved = await this.resolveDesignDrawingRefs(
        ctx.tenantId,
        ctx.projectId,
        record.designPackageId,
        input.associatedDrawingIds
      );
      nextRefs = resolved.refs;
    }

    const now = new Date();
    const updated = await this.coordinationRepo.save({
      ...record,
      technicalDocuments: record.technicalDocuments.map((d) =>
        d.id === documentId
          ? {
              ...d,
              title: nextTitle,
              description:
                input.description !== undefined
                  ? input.description.trim()
                  : d.description,
              sheetNumber:
                input.sheetNumber !== undefined
                  ? input.sheetNumber.trim() || undefined
                  : d.sheetNumber,
              scale:
                input.scale !== undefined
                  ? input.scale.trim() || undefined
                  : d.scale,
              customerVisible:
                input.customerVisible !== undefined
                  ? input.customerVisible
                  : d.customerVisible,
              associatedArchitecturalDrawings: nextRefs,
              updatedAt: now,
            }
          : d
      ),
      lastUpdatedByUserId: actorUserId,
    });

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return this.sanitizeCoordinationRecord(updated, packages, ctx.actorRole);
  }

  async readTechnicalDocumentFile(
    actorUserId: string,
    coordinationId: string,
    documentId: string,
    options?: { revisionNumber?: number; inline?: boolean }
  ): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: false,
    });

    const doc = record.technicalDocuments.find((d) => d.id === documentId);
    if (!doc) {
      throw new ConsultationPlanningDomainError(
        'Technical coordination document not found.',
        404,
        'TECHNICAL_DOCUMENT_NOT_FOUND'
      );
    }

    if (ctx.actorRole === 'client' && !doc.customerVisible) {
      throw new ConsultationPlanningDomainError(
        'Forbidden: restricted internal coordination documents are not accessible to customers.',
        403,
        'FORBIDDEN_INTERNAL_DOCUMENT'
      );
    }

    const targetRev = options?.revisionNumber ?? doc.currentRevisionNumber;
    const rev = doc.revisions.find((r) => r.revisionNumber === targetRev);
    if (!rev) {
      throw new ConsultationPlanningDomainError(
        `Technical document revision R${targetRev} not found.`,
        404,
        'TECHNICAL_DOCUMENT_REVISION_NOT_FOUND'
      );
    }

    if (options?.inline && !rev.previewSupported) {
      throw new ConsultationPlanningDomainError(
        `Inline preview is not supported for ${rev.fileFormat.toUpperCase()} CAD files. Download the file directly instead.`,
        415,
        'PREVIEW_NOT_SUPPORTED'
      );
    }

    const buffer = await this.documentStorage.readFile(rev.storageKey);
    const actualHash = crypto.createHash('sha256').update(buffer).digest('hex');
    if (rev.sha256 && actualHash !== rev.sha256) {
      throw new ConsultationPlanningDomainError(
        'Stored technical document failed integrity verification.',
        409,
        'INTEGRITY_CHECK_FAILED'
      );
    }

    return {
      fileName: rev.originalFileName,
      mimeType: rev.mimeType,
      buffer,
    };
  }

  // =========================================================================
  // D. Coordination Issues & Cross-Workflow Routing (Items 23-30)
  // =========================================================================

  async createCoordinationIssue(
    actorUserId: string,
    coordinationId: string,
    input: CreateCoordinationIssueInput
  ): Promise<SanitizedCoordinationRecordView> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole === 'client') {
      throw new ConsultationPlanningDomainError(
        'Only architects, specialists, or administrators can log coordination issues.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    await this.architecturalDesignService.assertDesignProgressionAllowed(
      ctx.architectUserId,
      ctx.projectId
    );
    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const title = (input.title || '').trim();
    const description = (input.description || '').trim();
    const affectedLocation = (input.affectedLocation || '').trim();
    if (title.length < 3 || description.length < 5 || affectedLocation.length < 2) {
      throw new ConsultationPlanningDomainError(
        'Issue title, description, and affected location are required.',
        400,
        'INVALID_ISSUE_INPUT'
      );
    }

    if (!VALID_ISSUE_DISCIPLINES.has(input.discipline)) {
      throw new ConsultationPlanningDomainError(
        `Unsupported issue discipline "${input.discipline}".`,
        400,
        'INVALID_DISCIPLINE'
      );
    }
    if (!VALID_ISSUE_PRIORITIES.has(input.priority)) {
      throw new ConsultationPlanningDomainError(
        `Unsupported issue priority "${input.priority}".`,
        400,
        'INVALID_PRIORITY'
      );
    }

    const affectedTechnicalDocuments = (input.affectedTechnicalDocumentIds || []).map(
      (docId) => {
        const doc = record.technicalDocuments.find((d) => d.id === docId);
        if (!doc) {
          throw new ConsultationPlanningDomainError(
            `Referenced technical document "${docId}" not found in coordination record.`,
            404,
            'TECHNICAL_DOCUMENT_NOT_FOUND'
          );
        }
        return {
          documentId: doc.id,
          documentReference: doc.documentReference,
          revisionNumber: doc.currentRevisionNumber,
        };
      }
    );

    const affectedArchitecturalDrawings =
      input.affectedDrawingIds && input.affectedDrawingIds.length > 0
        ? (
            await this.resolveDesignDrawingRefs(
              ctx.tenantId,
              ctx.projectId,
              record.designPackageId,
              input.affectedDrawingIds
            )
          ).refs
        : [];

    let responsibleUserId: string | undefined;
    let responsibleName: string | undefined;
    let responsibleRole: string | undefined;
    if (input.responsibleUserId?.trim()) {
      const uid = input.responsibleUserId.trim();
      const isParticipant =
        uid === ctx.architectUserId ||
        record.specialistAssignments.some(
          (a) => a.specialistUserId === uid && a.status !== 'revoked'
        );
      if (!isParticipant) {
        throw new ConsultationPlanningDomainError(
          'Responsible user must be the primary architect or an active assigned specialist on this project.',
          403,
          'INVALID_ISSUE_ASSIGNEE'
        );
      }
      const acc = await this.projectContext.resolveUserAccount(uid);
      if (!acc || acc.status !== 'active') {
        throw new ConsultationPlanningDomainError(
          'Responsible user account is not active.',
          404,
          'USER_NOT_FOUND'
        );
      }
      responsibleUserId = acc.id;
      responsibleName = acc.name;
      responsibleRole = acc.role;
    }

    const creator = await this.projectContext.resolveUserAccount(actorUserId);
    const now = new Date();
    const issueId = randomUUID();
    const issueReference = generateIssueRef();
    const initialStatus: CoordinationIssueStatus = responsibleUserId
      ? 'assigned'
      : 'open';

    const issue: CoordinationIssueEntity = {
      id: issueId,
      issueReference,
      title,
      description,
      discipline: input.discipline,
      priority: input.priority,
      status: initialStatus,
      affectedLocation,
      affectedTechnicalDocuments,
      affectedArchitecturalDrawings,
      responsibleUserId,
      responsibleName,
      responsibleRole,
      dueDate: input.dueDate?.trim() || undefined,
      customerVisible: input.customerVisible ?? true,
      requiresArchitecturalRevision: Boolean(input.requiresArchitecturalRevision),
      requiresRequirementsRevision: Boolean(input.requiresRequirementsRevision),
      attachments: [],
      activityHistory: [
        {
          id: randomUUID(),
          action: 'issue_created',
          toStatus: initialStatus,
          actorUserId,
          actorName: creator?.name || 'Coordinator',
          actorRole: ctx.actorRole,
          message: `Logged ${input.priority} ${input.discipline} issue ${issueReference}: ${title}`,
          occurredAt: now,
        },
      ],
      createdByUserId: actorUserId,
      createdByName: creator?.name || 'Coordinator',
      createdAt: now,
      updatedAt: now,
    };

    const updated = await this.coordinationRepo.save({
      ...record,
      coordinationIssues: [...record.coordinationIssues, issue],
      activityHistory: [
        ...record.activityHistory,
        {
          id: randomUUID(),
          action: 'coordination_issue_created',
          actorUserId,
          actorRole: ctx.actorRole,
          remarks: `Created issue ${issueReference} (${input.priority} ${input.discipline}): ${title}`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: actorUserId,
    });

    const notifyTargets = new Set<string>();
    if (responsibleUserId && responsibleUserId !== actorUserId) {
      notifyTargets.add(responsibleUserId);
    }
    if (ctx.architectUserId !== actorUserId) {
      notifyTargets.add(ctx.architectUserId);
    }

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'coordination_issue_created',
        actorUserId,
        actorRole: ctx.actorRole,
        notes: `Logged issue ${issueReference} (${input.priority} ${input.discipline})`,
        metadata: {
          coordinationId: updated.id,
          issueId,
          issueReference,
          discipline: input.discipline,
          priority: input.priority,
          responsibleUserId,
        },
        occurredAt: now,
      }),
      ...[...notifyTargets].map((uid) =>
        this.notificationPort.notify({
          recipientUserId: uid,
          recipientRole: 'architect',
          type: 'COORDINATION_ISSUE_ASSIGNED',
          title: `Coordination issue ${issueReference}: ${ctx.projectName}`,
          message: `${creator?.name || 'Coordinator'} logged ${input.priority} ${input.discipline} issue "${title}" at ${affectedLocation}.`,
          metadata: {
            coordinationId: updated.id,
            issueId,
            issueReference,
            projectId: ctx.projectId,
          },
        })
      ),
    ]);

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return this.sanitizeCoordinationRecord(updated, packages, ctx.actorRole);
  }

  async uploadIssueAttachment(
    actorUserId: string,
    coordinationId: string,
    issueId: string,
    input: {
      title?: string;
      customerVisible?: boolean;
      originalFileName: string;
      declaredMimeType: string;
      buffer: Buffer;
    }
  ): Promise<SanitizedCoordinationRecordView> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole === 'client') {
      throw new ConsultationPlanningDomainError(
        'Customers cannot upload coordination issue attachments.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    const issue = record.coordinationIssues.find((i) => i.id === issueId);
    if (!issue) {
      throw new ConsultationPlanningDomainError(
        'Coordination issue not found.',
        404,
        'ISSUE_NOT_FOUND'
      );
    }

    const { stored, fileFormat, previewSupported } =
      await this.validateUploadedFile({
        projectId: ctx.projectId,
        originalFileName: input.originalFileName,
        declaredMimeType: input.declaredMimeType,
        buffer: input.buffer,
        subFolder: 'coordination-issues',
      });

    const uploader = await this.projectContext.resolveUserAccount(actorUserId);
    const now = new Date();
    const attachment: CoordinationIssueAttachmentEntity = {
      id: randomUUID(),
      title: input.title?.trim() || input.originalFileName,
      originalFileName: input.originalFileName,
      mimeType: stored.mimeType,
      fileFormat,
      previewSupported,
      sizeBytes: stored.sizeBytes,
      sha256: stored.sha256,
      storageKey: stored.storageKey,
      uploadedByUserId: actorUserId,
      uploadedByName: uploader?.name || 'Coordinator',
      uploadedAt: now,
      customerVisible: input.customerVisible ?? issue.customerVisible,
    };

    const updated = await this.coordinationRepo.save({
      ...record,
      coordinationIssues: record.coordinationIssues.map((i) =>
        i.id === issueId
          ? {
              ...i,
              attachments: [...i.attachments, attachment],
              activityHistory: [
                ...i.activityHistory,
                {
                  id: randomUUID(),
                  action: 'issue_attachment_uploaded',
                  actorUserId,
                  actorName: uploader?.name || 'Coordinator',
                  actorRole: ctx.actorRole,
                  message: `Uploaded issue attachment "${attachment.title}" (${attachment.originalFileName}).`,
                  occurredAt: now,
                },
              ],
              updatedAt: now,
            }
          : i
      ),
      lastUpdatedByUserId: actorUserId,
    });

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return this.sanitizeCoordinationRecord(updated, packages, ctx.actorRole);
  }

  async readIssueAttachmentFile(
    actorUserId: string,
    coordinationId: string,
    issueId: string,
    attachmentId: string,
    options?: { inline?: boolean }
  ): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: false,
    });

    const issue = record.coordinationIssues.find((i) => i.id === issueId);
    if (!issue) {
      throw new ConsultationPlanningDomainError(
        'Coordination issue not found.',
        404,
        'ISSUE_NOT_FOUND'
      );
    }

    if (ctx.actorRole === 'client' && !issue.customerVisible) {
      throw new ConsultationPlanningDomainError(
        'Forbidden: internal coordination issues are not accessible to customers.',
        403,
        'FORBIDDEN_INTERNAL_DOCUMENT'
      );
    }

    const att = issue.attachments.find((a) => a.id === attachmentId);
    if (!att) {
      throw new ConsultationPlanningDomainError(
        'Issue attachment not found.',
        404,
        'ATTACHMENT_NOT_FOUND'
      );
    }

    if (ctx.actorRole === 'client' && !att.customerVisible) {
      throw new ConsultationPlanningDomainError(
        'Forbidden: internal issue attachment is not accessible to customers.',
        403,
        'FORBIDDEN_INTERNAL_DOCUMENT'
      );
    }

    if (options?.inline && !att.previewSupported) {
      throw new ConsultationPlanningDomainError(
        `Inline preview is not supported for ${att.fileFormat.toUpperCase()} CAD files.`,
        415,
        'PREVIEW_NOT_SUPPORTED'
      );
    }

    const buffer = await this.documentStorage.readFile(att.storageKey);
    const actualHash = crypto.createHash('sha256').update(buffer).digest('hex');
    if (att.sha256 && actualHash !== att.sha256) {
      throw new ConsultationPlanningDomainError(
        'Stored issue attachment failed integrity verification.',
        409,
        'INTEGRITY_CHECK_FAILED'
      );
    }

    return {
      fileName: att.originalFileName,
      mimeType: att.mimeType,
      buffer,
    };
  }

  async addIssueComment(
    actorUserId: string,
    coordinationId: string,
    issueId: string,
    input: {
      message: string;
      linkedDocumentId?: string;
      linkedRevisionNumber?: number;
      expectedConcurrencyVersion?: number;
    }
  ): Promise<SanitizedCoordinationRecordView> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole === 'client') {
      throw new ConsultationPlanningDomainError(
        'Customers cannot post internal technical coordination comments.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const message = (input.message || '').trim();
    if (message.length < 3) {
      throw new ConsultationPlanningDomainError(
        'Comment message must be at least 3 characters.',
        400,
        'INVALID_COMMENT'
      );
    }

    const issue = record.coordinationIssues.find((i) => i.id === issueId);
    if (!issue) {
      throw new ConsultationPlanningDomainError(
        'Coordination issue not found.',
        404,
        'ISSUE_NOT_FOUND'
      );
    }

    const actor = await this.projectContext.resolveUserAccount(actorUserId);
    const now = new Date();

    const updated = await this.coordinationRepo.save({
      ...record,
      coordinationIssues: record.coordinationIssues.map((i) =>
        i.id === issueId
          ? {
              ...i,
              activityHistory: [
                ...i.activityHistory,
                {
                  id: randomUUID(),
                  action: 'issue_comment',
                  actorUserId,
                  actorName: actor?.name || 'Coordinator',
                  actorRole: ctx.actorRole,
                  message,
                  linkedDocumentId: input.linkedDocumentId,
                  linkedRevisionNumber: input.linkedRevisionNumber,
                  occurredAt: now,
                },
              ],
              updatedAt: now,
            }
          : i
      ),
      lastUpdatedByUserId: actorUserId,
    });

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return this.sanitizeCoordinationRecord(updated, packages, ctx.actorRole);
  }

  async transitionCoordinationIssue(
    actorUserId: string,
    coordinationId: string,
    issueId: string,
    input: TransitionCoordinationIssueInput
  ): Promise<SanitizedCoordinationRecordView> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole === 'client') {
      throw new ConsultationPlanningDomainError(
        'Customers cannot modify coordination issue workflow states.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    await this.architecturalDesignService.assertDesignProgressionAllowed(
      ctx.architectUserId,
      ctx.projectId
    );
    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const issue = record.coordinationIssues.find((i) => i.id === issueId);
    if (!issue) {
      throw new ConsultationPlanningDomainError(
        'Coordination issue not found.',
        404,
        'ISSUE_NOT_FOUND'
      );
    }

    const nextStatus = input.status;
    const allowedNext = ISSUE_STATUS_TRANSITIONS[issue.status] || [];
    if (!allowedNext.includes(nextStatus)) {
      throw new ConsultationPlanningDomainError(
        `Invalid coordination issue transition from "${issue.status}" to "${nextStatus}". Allowed: ${allowedNext.join(', ') || 'none'}.`,
        409,
        'INVALID_ISSUE_TRANSITION'
      );
    }
    const actorIsPrimaryOrAdmin =
      ctx.actorRole === 'admin' ||
      (ctx.actorRole === 'architect' && ctx.architectUserId === actorUserId);
    if (!actorIsPrimaryOrAdmin) {
      if (issue.responsibleUserId !== actorUserId) {
        throw new ConsultationPlanningDomainError(
          'Only the specialist responsible for this coordination issue can progress it.',
          403,
          'FORBIDDEN_ISSUE_ACTOR'
        );
      }
      if (!SPECIALIST_ISSUE_STATUSES.has(nextStatus) || input.responsibleUserId?.trim()) {
        throw new ConsultationPlanningDomainError(
          'Specialists may only start work on or submit resolutions for their assigned issues; review, reassignment and closure belong to the primary architect.',
          403,
          'FORBIDDEN_ISSUE_TRANSITION'
        );
      }
    }
    let responsibleUserId = issue.responsibleUserId;
    let responsibleName = issue.responsibleName;
    let responsibleRole = issue.responsibleRole;

    if (input.responsibleUserId?.trim()) {
      const uid = input.responsibleUserId.trim();
      const isParticipant =
        uid === ctx.architectUserId ||
        record.specialistAssignments.some(
          (a) => a.specialistUserId === uid && a.status !== 'revoked'
        );
      if (!isParticipant) {
        throw new ConsultationPlanningDomainError(
          'Responsible user must be the primary architect or an active assigned specialist.',
          403,
          'INVALID_ISSUE_ASSIGNEE'
        );
      }
      const acc = await this.projectContext.resolveUserAccount(uid);
      if (!acc || acc.status !== 'active') {
        throw new ConsultationPlanningDomainError(
          'Responsible user account not found or inactive.',
          404,
          'USER_NOT_FOUND'
        );
      }
      responsibleUserId = acc.id;
      responsibleName = acc.name;
      responsibleRole = acc.role;
    }

    if (nextStatus === 'assigned' && !responsibleUserId) {
      throw new ConsultationPlanningDomainError(
        'A responsible participant must be specified to assign the issue.',
        400,
        'RESPONSIBLE_USER_REQUIRED'
      );
    }

    const nextResolutionSummary =
      input.proposedResolutionSummary?.trim() || issue.proposedResolutionSummary;
    const nextResolutionDocId =
      input.resolutionDocumentId?.trim() || issue.resolutionDocumentId;
    let nextResolutionRev =
      input.resolutionRevisionNumber ?? issue.resolutionRevisionNumber;

    if (nextResolutionDocId) {
      const doc = record.technicalDocuments.find(
        (d) => d.id === nextResolutionDocId
      );
      if (!doc) {
        throw new ConsultationPlanningDomainError(
          'Linked resolution technical document not found.',
          404,
          'TECHNICAL_DOCUMENT_NOT_FOUND'
        );
      }
      if (nextResolutionRev === undefined) {
        nextResolutionRev = doc.currentRevisionNumber;
      } else if (
        !doc.revisions.some((r) => r.revisionNumber === nextResolutionRev)
      ) {
        throw new ConsultationPlanningDomainError(
          `Revision R${nextResolutionRev} was not found on ${doc.documentReference}.`,
          404,
          'TECHNICAL_DOCUMENT_REVISION_NOT_FOUND'
        );
      }
    }

    if (nextStatus === 'resolution_submitted') {
      if (!nextResolutionSummary || nextResolutionSummary.length < 5) {
        throw new ConsultationPlanningDomainError(
          'A proposed resolution summary (at least 5 characters) is required when submitting a resolution.',
          400,
          'RESOLUTION_SUMMARY_REQUIRED'
        );
      }
    }

    const isPrimaryOrAdmin =
      ctx.actorRole === 'admin' ||
      (ctx.actorRole === 'architect' && ctx.architectUserId === actorUserId);

    if (nextStatus === 'resolved' || nextStatus === 'closed') {
      if (!isPrimaryOrAdmin) {
        throw new ConsultationPlanningDomainError(
          'Only the primary architect or authorized reviewer can verify and resolve/close coordination issues.',
          403,
          'FORBIDDEN_ISSUE_VERIFICATION'
        );
      }
      if (!nextResolutionSummary && !nextResolutionDocId) {
        throw new ConsultationPlanningDomainError(
          'Cannot resolve or close an issue before a corrective resolution summary or revised technical document is submitted.',
          409,
          'RESOLUTION_VERIFICATION_REQUIRED'
        );
      }
      const verRemarks = (
        input.verificationRemarks ||
        input.remarks ||
        ''
      ).trim();
      if (verRemarks.length < 3) {
        throw new ConsultationPlanningDomainError(
          'Verification remarks (at least 3 characters) are required before resolving or closing an issue.',
          400,
          'VERIFICATION_REMARKS_REQUIRED'
        );
      }
    }

    if (nextStatus === 'reopened' && !(input.remarks || '').trim()) {
      throw new ConsultationPlanningDomainError(
        'Remarks explaining why the issue is being reopened are required.',
        400,
        'REOPEN_REASON_REQUIRED'
      );
    }

    const actor = await this.projectContext.resolveUserAccount(actorUserId);
    const now = new Date();
    const isVerification = nextStatus === 'resolved' || nextStatus === 'closed';

    const updated = await this.coordinationRepo.save({
      ...record,
      coordinationIssues: record.coordinationIssues.map((i) =>
        i.id === issueId
          ? {
              ...i,
              status: nextStatus,
              responsibleUserId,
              responsibleName,
              responsibleRole,
              proposedResolutionSummary: nextResolutionSummary,
              resolutionDocumentId: nextResolutionDocId,
              resolutionRevisionNumber: nextResolutionRev,
              ...(isVerification
                ? {
                    verificationRemarks: (
                      input.verificationRemarks ||
                      input.remarks ||
                      ''
                    ).trim(),
                    verifiedByUserId: actorUserId,
                    verifiedAt: now,
                  }
                : {}),
              activityHistory: [
                ...i.activityHistory,
                {
                  id: randomUUID(),
                  action: `issue_${nextStatus}`,
                  fromStatus: i.status,
                  toStatus: nextStatus,
                  actorUserId,
                  actorName: actor?.name || 'Coordinator',
                  actorRole: ctx.actorRole,
                  message:
                    (input.verificationRemarks ||
                      input.remarks ||
                      nextResolutionSummary ||
                      `Issue transitioned from ${i.status} to ${nextStatus}.`).trim(),
                  linkedDocumentId: nextResolutionDocId,
                  linkedRevisionNumber: nextResolutionRev,
                  occurredAt: now,
                },
              ],
              updatedAt: now,
            }
          : i
      ),
      activityHistory: [
        ...record.activityHistory,
        {
          id: randomUUID(),
          action: 'coordination_issue_updated',
          actorUserId,
          actorRole: ctx.actorRole,
          remarks: `Issue ${issue.issueReference} moved ${issue.status} -> ${nextStatus}.`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: actorUserId,
    });

    const auditAction =
      nextStatus === 'resolved' || nextStatus === 'closed'
        ? 'coordination_issue_resolved'
        : 'coordination_issue_updated';

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: auditAction,
      actorUserId,
      actorRole: ctx.actorRole,
      notes: `Issue ${issue.issueReference} transitioned ${issue.status} -> ${nextStatus}`,
      metadata: {
        coordinationId: updated.id,
        issueId: issue.id,
        issueReference: issue.issueReference,
        fromStatus: issue.status,
        toStatus: nextStatus,
      },
      occurredAt: now,
    });

    if (
      nextStatus === 'resolution_submitted' &&
      ctx.architectUserId !== actorUserId
    ) {
      await this.notificationPort.notify({
        recipientUserId: ctx.architectUserId,
        recipientRole: 'architect',
        type: 'COORDINATION_ISSUE_RESOLUTION_SUBMITTED',
        title: `Resolution submitted for ${issue.issueReference}: ${ctx.projectName}`,
        message: `${actor?.name || 'Specialist'} submitted a resolution for "${issue.title}": ${nextResolutionSummary}`,
        metadata: {
          coordinationId: updated.id,
          issueId: issue.id,
          projectId: ctx.projectId,
        },
      });
    } else if (
      (nextStatus === 'resolved' || nextStatus === 'reopened') &&
      responsibleUserId &&
      responsibleUserId !== actorUserId
    ) {
      await this.notificationPort.notify({
        recipientUserId: responsibleUserId,
        recipientRole: 'architect',
        type:
          nextStatus === 'resolved'
            ? 'COORDINATION_ISSUE_RESOLVED'
            : 'COORDINATION_ISSUE_ASSIGNED',
        title: `Issue ${issue.issueReference} ${nextStatus}: ${ctx.projectName}`,
        message: `${actor?.name || 'Primary Architect'} marked ${issue.issueReference} as ${nextStatus}.`,
        metadata: {
          coordinationId: updated.id,
          issueId: issue.id,
          projectId: ctx.projectId,
        },
      });
    }

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return this.sanitizeCoordinationRecord(updated, packages, ctx.actorRole);
  }

  async routeIssueToArchitecturalDesign(
    actorUserId: string,
    coordinationId: string,
    issueId: string,
    input: { remarks: string; expectedConcurrencyVersion?: number }
  ) {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole === 'client') {
      throw new ConsultationPlanningDomainError(
        'Customers cannot route coordination issues to architectural design.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    await this.architecturalDesignService.assertDesignProgressionAllowed(
      ctx.architectUserId,
      ctx.projectId
    );
    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const issue = record.coordinationIssues.find((i) => i.id === issueId);
    if (!issue) {
      throw new ConsultationPlanningDomainError(
        'Coordination issue not found.',
        404,
        'ISSUE_NOT_FOUND'
      );
    }

    const remarks = (input.remarks || '').trim();
    if (remarks.length < 5) {
      throw new ConsultationPlanningDomainError(
        'Routing remarks (at least 5 characters) are required.',
        400,
        'INVALID_REMARKS'
      );
    }

    const actor = await this.projectContext.resolveUserAccount(actorUserId);
    const routedPkg = await this.canonicalAdapter.routeIssueToArchitecturalDesign(
      {
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        designPackageId: record.activeDesignPackageId || record.designPackageId,
        issueId: issue.id,
        issueReference: issue.issueReference,
        issueTitle: issue.title,
        discipline: issue.discipline,
        actorUserId,
        actorName: actor?.name || 'Coordinator',
        actorRole: ctx.actorRole,
        remarks,
      }
    );

    const now = new Date();
    const updated = await this.coordinationRepo.save({
      ...record,
      coordinationIssues: record.coordinationIssues.map((i) =>
        i.id === issueId
          ? {
              ...i,
              requiresArchitecturalRevision: true,
              routedArchitecturalPackageId: routedPkg.designPackageId,
              routedToArchitecturalDesignAt: now,
              activityHistory: [
                ...i.activityHistory,
                {
                  id: randomUUID(),
                  action: 'routed_to_architectural_design',
                  actorUserId,
                  actorName: actor?.name || 'Coordinator',
                  actorRole: ctx.actorRole,
                  message: `Routed to architectural design package ${routedPkg.packageReference} v${routedPkg.packageVersion} (status: ${routedPkg.status}): ${remarks}`,
                  occurredAt: now,
                },
              ],
              updatedAt: now,
            }
          : i
      ),
      activityHistory: [
        ...record.activityHistory,
        {
          id: randomUUID(),
          action: 'issue_routed_to_architectural_design',
          actorUserId,
          actorRole: ctx.actorRole,
          remarks: `Issue ${issue.issueReference} routed to ${routedPkg.packageReference} v${routedPkg.packageVersion}.`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: actorUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'coordination_issue_routed_to_design',
      actorUserId,
      actorRole: ctx.actorRole,
      notes: `Routed issue ${issue.issueReference} to architectural design package ${routedPkg.packageReference}`,
      reason: remarks,
      metadata: {
        coordinationId: updated.id,
        issueId: issue.id,
        issueReference: issue.issueReference,
        designPackageId: routedPkg.designPackageId,
        packageVersion: routedPkg.packageVersion,
        resultingPackageStatus: routedPkg.status,
        affectedArchitecturalDrawings: issue.affectedArchitecturalDrawings,
        affectedTechnicalDocuments: issue.affectedTechnicalDocuments,
      },
      occurredAt: now,
    });

    if (issue.responsibleUserId && issue.responsibleUserId !== actorUserId) {
      await this.notificationPort.notify({
        recipientUserId: issue.responsibleUserId,
        recipientRole: 'architect',
        type: 'COORDINATION_ARCHITECTURAL_REVISION_REQUIRED',
        title: `${issue.issueReference} routed to architectural design revision`,
        message: `Coordination issue ${issue.issueReference} was routed to ${routedPkg.packageReference} v${routedPkg.packageVersion}: ${remarks}`,
        metadata: { coordinationId: updated.id, issueId: issue.id, projectId: ctx.projectId },
      });
    }
    if (ctx.architectUserId !== actorUserId) {
      await this.notificationPort.notify({
        recipientUserId: ctx.architectUserId,
        recipientRole: 'architect',
        type: 'COORDINATION_ISSUE_ASSIGNED',
        title: `Architectural revision requested from ${issue.issueReference}`,
        message: `Coordination issue ${issue.issueReference} was routed to ${routedPkg.packageReference} v${routedPkg.packageVersion}: ${remarks}`,
        metadata: {
          coordinationId: updated.id,
          issueId: issue.id,
          designPackageId: routedPkg.designPackageId,
          projectId: ctx.projectId,
        },
      });
    }

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return {
      coordination: this.sanitizeCoordinationRecord(updated, packages, ctx.actorRole),
      routedDesignPackage: routedPkg,
    };
  }

  async routeIssueToRequirements(
    actorUserId: string,
    coordinationId: string,
    issueId: string,
    input: {
      summary: string;
      reason: string;
      impact: string;
      proposedChanges?: Record<string, unknown>;
      expectedConcurrencyVersion?: number;
    }
  ) {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    this.assertPrimaryArchitect(ctx, actorUserId);
    await this.architecturalDesignService.assertDesignProgressionAllowed(
      actorUserId,
      ctx.projectId
    );
    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const issue = record.coordinationIssues.find((i) => i.id === issueId);
    if (!issue) {
      throw new ConsultationPlanningDomainError(
        'Coordination issue not found.',
        404,
        'ISSUE_NOT_FOUND'
      );
    }

    const routed = await this.canonicalAdapter.routeIssueToRequirements({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      actorUserId,
      actorRole: ctx.actorRole,
      coordinationId: record.id,
      coordinationReference: record.coordinationReference,
      issueId: issue.id,
      issueReference: issue.issueReference,
      summary: input.summary,
      reason: input.reason,
      impact: input.impact,
      proposedChanges: input.proposedChanges,
    });

    const actor = await this.projectContext.resolveUserAccount(actorUserId);
    const now = new Date();

    const updated = await this.coordinationRepo.save({
      ...record,
      coordinationIssues: record.coordinationIssues.map((i) =>
        i.id === issueId
          ? {
              ...i,
              requiresRequirementsRevision: true,
              requirementsRevisionRequestId: routed.requestId,
              routedToRequirementsAt: now,
              activityHistory: [
                ...i.activityHistory,
                {
                  id: randomUUID(),
                  action: 'routed_to_requirements',
                  actorUserId,
                  actorName: actor?.name || 'Architect',
                  actorRole: ctx.actorRole,
                  message: `Routed to R01 requirements revision workflow (${routed.requestId}) without overwriting requirements v${routed.currentRequirementsVersion}: ${input.summary}`,
                  occurredAt: now,
                },
              ],
              updatedAt: now,
            }
          : i
      ),
      activityHistory: [
        ...record.activityHistory,
        {
          id: randomUUID(),
          action: 'issue_routed_to_requirements',
          actorUserId,
          actorRole: ctx.actorRole,
          remarks: `Issue ${issue.issueReference} routed to R01 revision workflow (${routed.requestId}).`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: actorUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'coordination_issue_routed_to_requirements',
      actorUserId,
      actorRole: ctx.actorRole,
      notes: `Routed issue ${issue.issueReference} to R01 revision request ${routed.requestId}`,
      reason: input.reason,
      metadata: {
        coordinationId: updated.id,
        issueId: issue.id,
        issueReference: issue.issueReference,
        revisionRequestId: routed.requestId,
        currentRequirementsVersion: routed.currentRequirementsVersion,
        impact: input.impact,
        affectedArchitecturalDrawings: issue.affectedArchitecturalDrawings,
        affectedTechnicalDocuments: issue.affectedTechnicalDocuments,
      },
      occurredAt: now,
    });
    if (issue.responsibleUserId && issue.responsibleUserId !== actorUserId) {
      await this.notificationPort.notify({
        recipientUserId: issue.responsibleUserId,
        recipientRole: 'architect',
        type: 'COORDINATION_ISSUE_UPDATED',
        title: `${issue.issueReference} routed to customer requirements revision`,
        message: `Coordination issue ${issue.issueReference} was referred to the R01 requirements revision workflow (${routed.requestId}). Approved requirements v${routed.currentRequirementsVersion} remain unchanged until the customer decides.`,
        metadata: { coordinationId: updated.id, issueId: issue.id, projectId: ctx.projectId },
      });
    }

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    return {
      coordination: this.sanitizeCoordinationRecord(updated, packages, ctx.actorRole),
      revisionReferral: routed,
    };
  }

  // =========================================================================
  // E. Professional Reviews, Sign-Offs & Readiness (Items 31-37)
  // =========================================================================

  async recordSignOff(
    actorUserId: string,
    coordinationId: string,
    input: RecordSignOffInput
  ): Promise<SanitizedCoordinationRecordView> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole === 'client') {
      await this.recordTamperAttempt({
        actorUserId,
        actorRole: ctx.actorRole,
        projectId: ctx.projectId,
        coordinationId: record.id,
        reason: 'Customer attempted unauthorized technical coordination sign-off.',
      });
      throw new ConsultationPlanningDomainError(
        'Customers cannot record technical coordination sign-offs.',
        403,
        'FORBIDDEN_SIGN_OFF'
      );
    }

    const discipline = this.assertValidDiscipline(input.discipline);
    if (ctx.actorRole === 'architect' && ctx.architectUserId === actorUserId) {
      await this.recordTamperAttempt({
        actorUserId,
        actorRole: ctx.actorRole,
        projectId: ctx.projectId,
        coordinationId: record.id,
        reason: `Primary architect attempted to record a ${discipline} professional sign-off.`,
      });
      throw new ConsultationPlanningDomainError(
        `The primary architect cannot record ${discipline} professional sign-offs. Sign-offs must come from an independently authorized ${discipline} professional.`,
        403,
        'ARCHITECT_CANNOT_IMPERSONATE_SPECIALIST'
      );
    }
    const requiredSignOffPerm = this.signOffPermissions[discipline];
    const hasSignOffPerm = ctx.actorPermissions.includes(requiredSignOffPerm);
    const hasCertifyPerm = ctx.actorPermissions.includes(this.certifyPermission);

    if (!hasSignOffPerm && !hasCertifyPerm) {
      await this.recordTamperAttempt({
        actorUserId,
        actorRole: ctx.actorRole,
        projectId: ctx.projectId,
        coordinationId: record.id,
        reason: `Missing required sign-off permission (${requiredSignOffPerm} or ${this.certifyPermission}).`,
      });
      throw new ConsultationPlanningDomainError(
        `Forbidden: "${requiredSignOffPerm}" or "${this.certifyPermission}" permission is required to record a ${discipline} sign-off.`,
        403,
        'FORBIDDEN_SIGN_OFF'
      );
    }

    if (!VALID_SIGN_OFF_OUTCOMES.has(input.outcome)) {
      throw new ConsultationPlanningDomainError(
        `Unsupported sign-off outcome "${input.outcome}".`,
        400,
        'INVALID_SIGN_OFF_OUTCOME'
      );
    }

    const remarks = (input.remarks || '').trim();
    if (remarks.length < 5) {
      throw new ConsultationPlanningDomainError(
        'Sign-off remarks must be at least 5 characters.',
        400,
        'INVALID_SIGN_OFF_REMARKS'
      );
    }

    await this.architecturalDesignService.assertDesignProgressionAllowed(
      ctx.architectUserId,
      ctx.projectId
    );
    this.assertExpectedConcurrency(record, input.expectedConcurrencyVersion);

    const doc = record.technicalDocuments.find((d) => d.id === input.documentId);
    if (!doc) {
      throw new ConsultationPlanningDomainError(
        'Technical coordination document not found.',
        404,
        'TECHNICAL_DOCUMENT_NOT_FOUND'
      );
    }
    if (doc.discipline !== discipline) {
      throw new ConsultationPlanningDomainError(
        `Document ${doc.documentReference} belongs to ${doc.discipline}, not ${discipline}.`,
        400,
        'DISCIPLINE_MISMATCH'
      );
    }

    const targetRevNumber =
      input.documentRevisionNumber ?? doc.currentRevisionNumber;
    if (targetRevNumber !== doc.currentRevisionNumber) {
      throw new ConsultationPlanningDomainError(
        `Stale deliverable revision R${targetRevNumber}: current revision is R${doc.currentRevisionNumber}. Sign-off must target the latest revision.`,
        409,
        'STALE_REVISION_SIGN_OFF'
      );
    }

    const targetRevision = doc.revisions.find(
      (r) => r.revisionNumber === targetRevNumber
    );
    if (!targetRevision) {
      throw new ConsultationPlanningDomainError(
        `Revision R${targetRevNumber} not found on ${doc.documentReference}.`,
        404,
        'TECHNICAL_DOCUMENT_REVISION_NOT_FOUND'
      );
    }

    if (
      this.enforceIndependentSignOff &&
      targetRevision.uploadedByUserId === actorUserId
    ) {
      throw new ConsultationPlanningDomainError(
        'Independent review policy forbids self-approval of a deliverable revision uploaded by the same user.',
        409,
        'SELF_APPROVAL_FORBIDDEN'
      );
    }

    // Check architectural reference freshness before recording approval
    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    const drawingMap = buildDrawingRevisionMap(
      packages,
      record.designPackageId,
      record.packageReference
    );
    const outdatedRefs = findOutdatedRefs(
      targetRevision.associatedArchitecturalDrawings ||
        doc.associatedArchitecturalDrawings ||
        [],
      drawingMap
    );
    if (
      outdatedRefs.length > 0 &&
      (input.outcome === 'approved' ||
        input.outcome === 'approved_with_conditions')
    ) {
      throw new ConsultationPlanningDomainError(
        `Cannot approve ${doc.documentReference} R${targetRevNumber} because it references outdated architectural drawing revision(s): ${outdatedRefs.map((o) => `${o.drawingReference} (R${o.referencedRevisionNumber} < R${o.currentRevisionNumber})`).join(', ')}.`,
        409,
        'OUTDATED_ARCHITECTURAL_REFERENCE'
      );
    }

    const duplicateActive = record.professionalSignOffs.find(
      (so) =>
        so.documentId === doc.id &&
        so.documentRevisionNumber === targetRevNumber &&
        so.reviewerUserId === actorUserId &&
        so.status === 'active'
    );
    if (duplicateActive) {
      throw new ConsultationPlanningDomainError(
        `You already have an active sign-off (${duplicateActive.signOffReference}) on ${doc.documentReference} R${targetRevNumber}.`,
        409,
        'DUPLICATE_ACTIVE_SIGN_OFF'
      );
    }

    let certificationDocument: CoordinationProfessionalSignOffEntity['certificationDocument'];
    if (input.certificationFile) {
      const { stored } = await this.validateUploadedFile({
        projectId: ctx.projectId,
        originalFileName: input.certificationFile.originalFileName,
        declaredMimeType: input.certificationFile.declaredMimeType,
        buffer: input.certificationFile.buffer,
        subFolder: 'coordination-certifications',
        allowedFormats: ['pdf', 'png', 'jpg', 'webp'],
      });
      certificationDocument = {
        id: randomUUID(),
        title:
          input.certificationTitle?.trim() ||
          input.certificationFile.originalFileName,
        originalFileName: input.certificationFile.originalFileName,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        sha256: stored.sha256,
        storageKey: stored.storageKey,
      };
    }

    const reviewer = await this.projectContext.resolveUserAccount(actorUserId);
    const now = new Date();
    const signOffId = randomUUID();
    const signOffReference = generateSignOffRef(discipline);
    const permissionUsed = hasSignOffPerm
      ? requiredSignOffPerm
      : this.certifyPermission;

    // Sign-off authority requires the admin-granted permission AND currently valid,
    // verified professional credentials (re-checked at decision time).
    const reviewerCredentials = await this.canonicalAdapter.verifySpecialistCandidate({
      userId: actorUserId,
      discipline,
      requireVerifiedCredentials: true,
    });
    const activePkg = resolveActivePackage(packages, record.designPackageId, record.packageReference);

    const newSignOff: CoordinationProfessionalSignOffEntity = {
      id: signOffId,
      signOffReference,
      discipline,
      documentId: doc.id,
      documentReference: doc.documentReference,
      documentTitle: doc.title,
      documentRevisionNumber: targetRevNumber,
      designPackageId: activePkg?.id ?? record.designPackageId,
      packageReference: record.packageReference,
      packageVersion: activePkg?.packageVersion ?? record.packageVersion,
      referencedArchitecturalDrawings: [
        ...(targetRevision.associatedArchitecturalDrawings ||
          doc.associatedArchitecturalDrawings ||
          []),
      ],
      reviewerUserId: actorUserId,
      reviewerName: reviewer?.name || 'Authorized Reviewer',
      reviewerRole: ctx.actorRole,
      reviewerPermissionUsed: permissionUsed,
      reviewerCredentialRef:
        [
          reviewerCredentials.credentialSnapshot.licensingAuthority,
          reviewerCredentials.credentialSnapshot.licenseNumber,
        ]
          .filter(Boolean)
          .join(' ') || `credential:${reviewerCredentials.credentialSnapshot.credentialStatus}`,
      outcome: input.outcome,
      remarks,
      conditions: (input.conditions || []).map((c) => c.trim()).filter(Boolean),
      certificationDocument,
      status: 'active',
      signedOffAt: now,
    };

    const nextSignOffs = [
      ...record.professionalSignOffs.map((so) =>
        so.documentId === doc.id &&
        (so.status === 'active' || so.status === 're_review_required')
          ? { ...so, status: 'superseded' as const }
          : so
      ),
      newSignOff,
    ];

    const isApprovalOutcome =
      input.outcome === 'approved' ||
      input.outcome === 'approved_with_conditions';

    const nextDocs = record.technicalDocuments.map((d) => {
      if (d.id !== doc.id) return d;
      return {
        ...d,
        revisions: d.revisions.map((r) =>
          r.revisionNumber === targetRevNumber
            ? {
                ...r,
                status: isApprovalOutcome
                  ? ('signed_off' as const)
                  : ('revision_required' as const),
              }
            : r
        ),
        updatedAt: now,
      };
    });

    const nextAssignments = record.specialistAssignments.map((a) =>
      a.discipline === discipline && a.status !== 'revoked'
        ? {
            ...a,
            status: isApprovalOutcome
              ? ('signed_off' as const)
              : ('revision_required' as const),
            updatedAt: now,
          }
        : a
    );

    const updated = await this.coordinationRepo.save({
      ...record,
      technicalDocuments: nextDocs,
      professionalSignOffs: nextSignOffs,
      specialistAssignments: nextAssignments,
      activityHistory: [
        ...record.activityHistory,
        {
          id: randomUUID(),
          action: 'professional_sign_off_recorded',
          actorUserId,
          actorRole: ctx.actorRole,
          remarks: `Recorded ${signOffReference} (${discipline}, ${input.outcome}) on ${doc.documentReference} R${targetRevNumber}.`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: actorUserId,
    });

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'coordination_signoff_recorded',
        actorUserId,
        actorRole: ctx.actorRole,
        notes: `Recorded ${discipline} sign-off ${signOffReference} (${input.outcome}) on ${doc.documentReference} R${targetRevNumber}`,
        metadata: {
          coordinationId: updated.id,
          signOffId,
          signOffReference,
          discipline,
          documentId: doc.id,
          documentRevisionNumber: targetRevNumber,
          outcome: input.outcome,
          permissionUsed,
        },
        occurredAt: now,
      }),
      ...(ctx.architectUserId !== actorUserId
        ? [
            this.notificationPort.notify({
              recipientUserId: ctx.architectUserId,
              recipientRole: 'architect',
              type: 'COORDINATION_SIGN_OFF_RECORDED',
              title: `${discipline} sign-off recorded: ${doc.documentReference} R${targetRevNumber}`,
              message: `${reviewer?.name || 'Authorized Reviewer'} recorded "${input.outcome}" (${signOffReference}) on ${doc.documentReference} R${targetRevNumber}.`,
              metadata: {
                coordinationId: updated.id,
                signOffId,
                discipline,
                outcome: input.outcome,
                projectId: ctx.projectId,
              },
            }),
          ]
        : []),
      ...(doc.customerVisible
        ? [
            this.notificationPort.notify({
              recipientUserId: ctx.customerUserId,
              recipientRole: 'client',
              type: 'COORDINATION_SIGN_OFF_RECORDED',
              title: `${discipline} professional review updated: ${ctx.projectName}`,
              message: `Professional review (${signOffReference}) for ${doc.documentReference} R${targetRevNumber} recorded outcome: ${input.outcome.replaceAll('_', ' ')}.`,
              metadata: {
                coordinationId: updated.id,
                signOffId,
                discipline,
                outcome: input.outcome,
                projectId: ctx.projectId,
              },
            }),
          ]
        : []),
    ]);

    return this.sanitizeCoordinationRecord(updated, packages, ctx.actorRole);
  }

  async readSignOffCertificationFile(
    actorUserId: string,
    coordinationId: string,
    signOffId: string
  ): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: false,
    });

    const signOff = record.professionalSignOffs.find((s) => s.id === signOffId);
    const signedDoc = signOff
      ? record.technicalDocuments.find((d) => d.id === signOff.documentId)
      : undefined;
    if (
      !signOff ||
      !signOff.certificationDocument ||
      (ctx.actorRole === 'client' && !signedDoc?.customerVisible)
    ) {
      throw new ConsultationPlanningDomainError(
        'Sign-off certification document not found.',
        404,
        'CERTIFICATION_DOCUMENT_NOT_FOUND'
      );
    }

    const cert = signOff.certificationDocument;
    const buffer = await this.documentStorage.readFile(cert.storageKey);
    const actualHash = crypto.createHash('sha256').update(buffer).digest('hex');
    if (cert.sha256 && actualHash !== cert.sha256) {
      throw new ConsultationPlanningDomainError(
        'Stored sign-off certification failed integrity verification.',
        409,
        'INTEGRITY_CHECK_FAILED'
      );
    }

    return {
      fileName: cert.originalFileName,
      mimeType: cert.mimeType,
      buffer,
    };
  }

  async checkCoordinationReadiness(
    actorUserId: string,
    coordinationId: string
  ): Promise<CoordinationReadinessSummary> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: false,
    });

    const packages = await this.designRepo.listByProject(ctx.tenantId, ctx.projectId);
    const synced = await this.reconcileDesignReferenceChanges(
      record,
      packages,
      actorUserId,
      ctx.actorRole
    );
    return this.computeReadiness(synced, packages, await this.designProgressionBlockers(ctx));
  }

  async assertCoordinationReadyForDesignReview(
    actorUserId: string,
    coordinationId: string
  ): Promise<CoordinationReadinessSummary> {
    const { record, ctx } = await this.requireCoordinationWithContext({
      actorUserId,
      coordinationId,
      requireActiveForMutation: false,
    });

    await this.architecturalDesignService.assertDesignProgressionAllowed(
      ctx.architectUserId,
      ctx.projectId
    );

    const readiness = await this.checkCoordinationReadiness(
      actorUserId,
      coordinationId
    );
    if (!readiness.readyForDesignApprovalReview) {
      throw new ConsultationPlanningDomainError(
        `Coordination ${record.coordinationReference} is not ready for design approval review: ${readiness.blockers.map((b) => b.message).join(' ')}`,
        409,
        'COORDINATION_NOT_READY',
        { readiness }
      );
    }
    return readiness;
  }

  async recordTamperAttempt(input: {
    actorUserId: string;
    actorRole: string;
    projectId?: string;
    coordinationId?: string;
    attemptedFields?: string[];
    reason?: string;
  }): Promise<void> {
    try {
      let targetProjectId = input.projectId;
      if (!targetProjectId && input.coordinationId) {
        const rec = await this.coordinationRepo.findById(input.coordinationId);
        targetProjectId = rec?.projectId;
      }
      if (targetProjectId) {
        const ctx = await this.projectContext.resolveProjectContext({
          actorUserId: input.actorUserId,
          projectIdOrCanonicalId: targetProjectId,
          requireActiveForMutation: false,
          allowAssignedSpecialist: true,
        });
        await this.auditPort.record({
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
          engagementId: ctx.engagementId,
          action: 'coordination_tamper_blocked',
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          reason:
            input.reason ||
            `Protected fields or privilege escalation rejected: ${(input.attemptedFields || []).join(', ')}`,
          metadata: {
            coordinationId: input.coordinationId,
            attemptedFields: input.attemptedFields || [],
          },
          occurredAt: new Date(),
        });
      }
    } catch {
      // Ignore context resolution failures during tamper audit logging
    }
  }
}

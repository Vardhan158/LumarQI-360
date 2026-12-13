import crypto, { randomUUID } from 'node:crypto';
import type {
  ArchitecturalDesignCompletenessCheck,
  ArchitecturalDesignPackageEntity,
  ArchitecturalDesignPackageHistoryEntry,
  ArchitecturalDesignProjectContextView,
  ArchitecturalDesignReadinessView,
  ArchitecturalDesignStagePolicy,
  ArchitecturalDrawingCategory,
  ArchitecturalDrawingEntity,
  ArchitecturalDrawingFileFormat,
  ArchitecturalDrawingRevisionEntity,
  DesignProgressionBlocker,
  SanitizedArchitecturalDesignPackageView,
  SanitizedArchitecturalDrawingRevisionView,
  SanitizedArchitecturalDrawingView,
} from '../domain/architecturalDesignTypes.js';
import { ConsultationPlanningDomainError } from '../domain/errors.js';
import type {
  ArchitecturalDesignCanonicalAdapterPort,
  ArchitecturalDesignRepositoryPort,
  CanonicalArchitecturalDesignProjectContext,
  ConsultationAppointmentRepositoryPort,
  ConsultationAuditPort,
  ConsultationDocumentStoragePort,
  ConsultationNotificationPort,
  ConsultationProjectContextPort,
  ResolvedConsultationProjectContext,
  SiteAssessmentRepositoryPort,
} from '../domain/ports.js';
import type { SiteAssessmentEntity } from '../domain/siteAssessmentTypes.js';
import type {
  ConsultationAuditLogEntry,
  ConsultationNotificationItem,
} from '../domain/types.js';

const VALID_DRAWING_CATEGORIES = new Set<ArchitecturalDrawingCategory>([
  'concept_drawing',
  'floor_plan',
  'elevation_drawing',
  'sectional_drawing',
  'site_layout_plan',
  'detail_drawing',
  'specification',
]);

const PREVIEWABLE_FORMATS = new Set<ArchitecturalDrawingFileFormat>([
  'pdf',
  'png',
  'jpg',
  'webp',
]);

const VALID_FORMATS = new Set<ArchitecturalDrawingFileFormat>([
  'pdf',
  'png',
  'jpg',
  'webp',
  'dwg',
  'dxf',
]);

const SUBMITTED_ASSESSMENT_STATUSES = new Set([
  'submitted',
  'under_review',
  'resubmitted',
  'accepted',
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

function generatePackageReference(): string {
  const year = new Date().getUTCFullYear();
  const suffix = randomUUID().split('-')[0].toUpperCase();
  return `ADP-${year}-${suffix}`;
}

function generateDrawingReference(): string {
  const year = new Date().getUTCFullYear();
  const suffix = randomUUID().split('-')[0].toUpperCase();
  return `DRW-${year}-${suffix}`;
}

function parseStages(raw: string): string[] {
  const list = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.length > 0
    ? [...new Set(list)]
    : ['concept_design', 'preliminary_design', 'detailed_design'];
}

function parseRequiredDeliverables(
  raw: string
): Record<string, ArchitecturalDrawingCategory[]> {
  const result: Record<string, ArchitecturalDrawingCategory[]> = {};
  for (const segment of raw.split(';')) {
    const trimmed = segment.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(':');
    if (colon <= 0) continue;
    const stage = trimmed.slice(0, colon).trim().toLowerCase();
    const cats = trimmed
      .slice(colon + 1)
      .split(',')
      .map((c) => c.trim() as ArchitecturalDrawingCategory)
      .filter((c) => VALID_DRAWING_CATEGORIES.has(c));
    if (stage) {
      result[stage] = [...new Set(cats)];
    }
  }
  return result;
}

function parseAllowedFormats(raw: string): ArchitecturalDrawingFileFormat[] {
  const list = raw
    .split(',')
    .map((f) => f.trim().toLowerCase() as ArchitecturalDrawingFileFormat)
    .filter((f) => VALID_FORMATS.has(f));
  return list.length > 0 ? [...new Set(list)] : ['pdf', 'png', 'jpg', 'webp', 'dwg', 'dxf'];
}

function mapBlockerCategoryAndAction(
  id: string,
  fallbackMessage: string
): { category: DesignProgressionBlocker['category']; correctiveAction: string } {
  if (id === 'ownership_evidence') {
    return {
      category: 'ownership',
      correctiveAction:
        'Submit valid property ownership documents in R01 and await administrator verification.',
    };
  }
  if (id === 'co_owner_authorization' || id.startsWith('co_owner:')) {
    return {
      category: 'co_owner',
      correctiveAction:
        'Ensure every applicable co-owner submits signed consent/authorization and is verified in R01.',
    };
  }
  if (id === 'feasibility_review' || id.startsWith('feasibility_condition:')) {
    return {
      category: 'feasibility',
      correctiveAction:
        'Complete authorized R01 feasibility review (feasible or conditionally feasible) and satisfy all open feasibility conditions.',
    };
  }
  if (id === 'scope_approval') {
    return {
      category: 'scope',
      correctiveAction:
        'Customer must approve the current project scope version in R01 before architectural design can proceed.',
    };
  }
  if (id.startsWith('site_assessment_investigation:')) {
    return {
      category: 'specialist_investigation',
      correctiveAction:
        'Complete or waive all required specialist investigations (structural, geotechnical, MEP, etc.) with authorized certification.',
    };
  }
  if (id.startsWith('site_assessment')) {
    return {
      category: 'site_assessment',
      correctiveAction:
        'Submit a complete Site Assessment & Survey report in M05 and resolve any required revisions.',
    };
  }
  return {
    category: 'other',
    correctiveAction: fallbackMessage,
  };
}

function sanitizeRevision(
  pkgId: string,
  drawingId: string,
  rev: ArchitecturalDrawingRevisionEntity,
  role: 'architect' | 'client' | 'admin'
): SanitizedArchitecturalDrawingRevisionView {
  const rest = { ...rev };
  delete (rest as { storageKey?: string }).storageKey;
  const prefix =
    role === 'client'
      ? '/api/v1/customer/consultation-planning/architectural-designs'
      : role === 'admin'
        ? '/api/v1/admin/architectural-designs'
        : '/api/v1/architect/architectural-designs';
  const downloadPath = `${prefix}/${pkgId}/drawings/${drawingId}/revisions/${rev.revisionNumber}/download`;
  return {
    ...(rest as Omit<ArchitecturalDrawingRevisionEntity, 'storageKey'>),
    downloadPath,
    ...(rev.previewSupported ? { previewPath: `${downloadPath}?inline=1` } : {}),
  };
}

function sanitizeDrawing(
  pkgId: string,
  drawing: ArchitecturalDrawingEntity,
  role: 'architect' | 'client' | 'admin'
): SanitizedArchitecturalDrawingView {
  const revisions = drawing.revisions.map((r) =>
    sanitizeRevision(pkgId, drawing.id, r, role)
  );
  const latestRevision =
    revisions.find((r) => r.revisionNumber === drawing.currentRevisionNumber) ??
    revisions[revisions.length - 1];
  const approvedRevision =
    typeof drawing.approvedRevisionNumber === 'number'
      ? revisions.find((r) => r.revisionNumber === drawing.approvedRevisionNumber)
      : undefined;

  return {
    id: drawing.id,
    drawingReference: drawing.drawingReference,
    title: drawing.title,
    category: drawing.category,
    description: drawing.description,
    sheetNumber: drawing.sheetNumber,
    scale: drawing.scale,
    currentRevisionNumber: drawing.currentRevisionNumber,
    approvedRevisionNumber: drawing.approvedRevisionNumber,
    revisions,
    latestRevision,
    approvedRevision,
    createdByUserId: drawing.createdByUserId,
    createdByName: drawing.createdByName,
    createdAt: drawing.createdAt,
    updatedAt: drawing.updatedAt,
  };
}

function sanitizeDesignPackage(
  pkg: ArchitecturalDesignPackageEntity,
  role: 'architect' | 'client' | 'admin'
): SanitizedArchitecturalDesignPackageView {
  const { architectInternalNotes, drawings, ...rest } = pkg;
  return {
    ...rest,
    ...(role !== 'client' && architectInternalNotes !== undefined
      ? { architectInternalNotes }
      : {}),
    drawings: drawings.map((d) => sanitizeDrawing(pkg.id, d, role)),
  };
}

export interface CreateDesignPackageInput {
  projectId: string;
  tenantId?: string;
  title: string;
  description?: string;
  designStage: string;
  applicableScope: string;
  designNotes?: string;
  architectInternalNotes?: string;
  linkedSiteAssessmentId?: string;
}

export interface UpdateDesignPackageInput {
  title?: string;
  description?: string;
  designStage?: string;
  applicableScope?: string;
  designNotes?: string;
  architectInternalNotes?: string;
  linkedSiteAssessmentId?: string | null;
  expectedConcurrencyVersion?: number;
}

export interface AddDrawingInput {
  title: string;
  category: ArchitecturalDrawingCategory;
  description?: string;
  sheetNumber?: string;
  scale?: string;
  revisionRemarks?: string;
  originalFileName: string;
  declaredMimeType: string;
  buffer: Buffer;
  expectedConcurrencyVersion?: number;
}

export interface UpdateDrawingMetadataInput {
  title?: string;
  category?: ArchitecturalDrawingCategory;
  description?: string;
  sheetNumber?: string;
  scale?: string;
  expectedConcurrencyVersion?: number;
}

export interface UploadDrawingRevisionInput {
  revisionRemarks: string;
  originalFileName: string;
  declaredMimeType: string;
  buffer: Buffer;
  expectedConcurrencyVersion?: number;
}

export interface ArchitecturalDesignServiceOptions {
  stagesConfig?: string;
  stagesApprovalRef?: string;
  requiredDeliverablesConfig?: string;
  deliverablesApprovalRef?: string;
  allowedFormatsConfig?: string;
  maxDrawingBytes?: number;
}

export class ArchitecturalDesignService {
  private readonly configuredStages: string[];
  private readonly stagesApprovalRef: string;
  private readonly requiredDeliverablesByStage: Record<
    string,
    ArchitecturalDrawingCategory[]
  >;
  private readonly deliverablesApprovalRef: string;
  private readonly allowedDrawingFormats: ArchitecturalDrawingFileFormat[];
  private readonly maxDrawingBytes: number;

  constructor(
    private readonly designRepo: ArchitecturalDesignRepositoryPort,
    private readonly assessmentRepo: SiteAssessmentRepositoryPort,
    private readonly consultationRepo: ConsultationAppointmentRepositoryPort,
    private readonly projectContext: ConsultationProjectContextPort,
    private readonly canonicalAdapter: ArchitecturalDesignCanonicalAdapterPort,
    private readonly auditPort: ConsultationAuditPort,
    private readonly notificationPort: ConsultationNotificationPort,
    private readonly documentStorage: ConsultationDocumentStoragePort,
    options: ArchitecturalDesignServiceOptions = {}
  ) {
    this.configuredStages = parseStages(
      options.stagesConfig ?? 'concept_design,preliminary_design,detailed_design'
    );
    this.stagesApprovalRef = (options.stagesApprovalRef ?? 'R02-CP08-BD-001').trim();
    this.requiredDeliverablesByStage = parseRequiredDeliverables(
      options.requiredDeliverablesConfig ??
        'concept_design:concept_drawing;preliminary_design:floor_plan,elevation_drawing,site_layout_plan;detailed_design:floor_plan,elevation_drawing,sectional_drawing,site_layout_plan'
    );
    this.deliverablesApprovalRef = (options.deliverablesApprovalRef ?? '').trim();
    this.allowedDrawingFormats = parseAllowedFormats(
      options.allowedFormatsConfig ?? 'pdf,png,jpg,webp,dwg,dxf'
    );
    this.maxDrawingBytes = options.maxDrawingBytes ?? 15 * 1024 * 1024;
  }

  getDesignPolicy(): ArchitecturalDesignStagePolicy {
    return {
      configuredStages: [...this.configuredStages],
      stagesApproved: Boolean(this.stagesApprovalRef),
      stagesApprovalReference: this.stagesApprovalRef || null,
      requiredDeliverablesByStage: { ...this.requiredDeliverablesByStage },
      deliverablesApproved: Boolean(this.deliverablesApprovalRef),
      deliverablesApprovalReference: this.deliverablesApprovalRef || null,
      allowedDrawingFormats: [...this.allowedDrawingFormats],
      maxDrawingBytes: this.maxDrawingBytes,
    };
  }

  private assertValidDesignStage(stage: string): string {
    const normalized = (stage || '').trim().toLowerCase();
    if (!normalized || !this.configuredStages.includes(normalized)) {
      throw new ConsultationPlanningDomainError(
        `Unsupported design stage "${stage}". Configured stages: ${this.configuredStages.join(', ')}.`,
        400,
        'INVALID_DESIGN_STAGE'
      );
    }
    return normalized;
  }

  private assertValidDrawingCategory(
    category: string
  ): ArchitecturalDrawingCategory {
    const normalized = (category || '').trim() as ArchitecturalDrawingCategory;
    if (!VALID_DRAWING_CATEGORIES.has(normalized)) {
      throw new ConsultationPlanningDomainError(
        `Unsupported drawing category "${category}".`,
        400,
        'INVALID_DRAWING_CATEGORY'
      );
    }
    return normalized;
  }

  private assertExpectedConcurrency(
    pkg: ArchitecturalDesignPackageEntity,
    expectedConcurrencyVersion?: number
  ): void {
    if (
      expectedConcurrencyVersion !== undefined &&
      expectedConcurrencyVersion !== pkg.concurrencyVersion
    ) {
      throw new ConsultationPlanningDomainError(
        `Stale design package concurrency version (expected ${expectedConcurrencyVersion}, current ${pkg.concurrencyVersion}). Reload and try again.`,
        409,
        'STALE_DESIGN_PACKAGE_REVISION'
      );
    }
  }

  private async buildDesignReadiness(
    canonical: CanonicalArchitecturalDesignProjectContext | null,
    ctx: ResolvedConsultationProjectContext,
    siteAssessments: SiteAssessmentEntity[]
  ): Promise<ArchitecturalDesignReadinessView> {
    if (!canonical) {
      return {
        projectId: ctx.projectId,
        customerProjectId: ctx.customerProjectId,
        canProceedToArchitecturalDesign: false,
        feasibilityStatus: 'not_reviewed',
        feasibilityCurrentVersionReviewed: false,
        scopeApproved: false,
        hasSubmittedSiteAssessment: false,
        outstandingInvestigationsCount: 0,
        unresolvedBlockers: [
          {
            id: 'canonical_brief_missing',
            category: 'other',
            message: 'Canonical R01 project context is unavailable.',
            correctiveAction: 'Ensure the canonical R01 project brief exists.',
          },
        ],
        progressionHolds: [],
      };
    }

    const blockersById = new Map<string, DesignProgressionBlocker>();

    for (const blocker of canonical.unresolvedBlockers) {
      const mapped = mapBlockerCategoryAndAction(blocker.id, blocker.message);
      blockersById.set(blocker.id, {
        id: blocker.id,
        category: mapped.category,
        message: blocker.message,
        correctiveAction: mapped.correctiveAction,
      });
    }

    const isFeasible =
      ['feasible', 'conditionally_feasible'].includes(canonical.feasibility.status) &&
      canonical.feasibility.isCurrentVersionReviewed;
    if (!isFeasible && !blockersById.has('feasibility_review')) {
      blockersById.set('feasibility_review', {
        id: 'feasibility_review',
        category: 'feasibility',
        message: `Authorized feasibility decision is "${canonical.feasibility.status}" (current requirements v${canonical.requirementsVersion} reviewed: ${canonical.feasibility.isCurrentVersionReviewed}).`,
        correctiveAction:
          'Obtain an authorized feasible or conditionally feasible decision on the current requirements version in R01.',
      });
    }

    if (!canonical.scopeApproved) {
      blockersById.set('scope_approval', {
        id: 'scope_approval',
        category: 'scope',
        message: `Project scope ${canonical.scopeVersion} is not approved (status: ${canonical.scopeApprovalStatus}).`,
        correctiveAction:
          'Customer must approve the project scope in R01 before architectural design can proceed.',
      });
    }

    const submittedAssessments = siteAssessments.filter((a) =>
      SUBMITTED_ASSESSMENT_STATUSES.has(a.status)
    );
    const hasSubmittedSiteAssessment = submittedAssessments.length > 0;

    if (!hasSubmittedSiteAssessment) {
      blockersById.set('site_assessment_required', {
        id: 'site_assessment_required',
        category: 'site_assessment',
        message:
          'No submitted or accepted Site Assessment & Survey report exists for this project.',
        correctiveAction:
          'Complete and submit a Site Assessment & Survey report in M05 before proceeding with architectural design.',
      });
    }

    const revisionRequiredAssessments = siteAssessments.filter(
      (a) => a.status === 'revision_required'
    );
    if (revisionRequiredAssessments.length > 0) {
      const refs = revisionRequiredAssessments
        .map((a) => `${a.reportReference} rev #${a.revisionNumber}`)
        .join(', ');
      blockersById.set('site_assessment_revision_required', {
        id: 'site_assessment_revision_required',
        category: 'site_assessment',
        message: `Site assessment report(s) ${refs} require revision before design progression.`,
        correctiveAction:
          'Create and submit a revised site assessment report addressing reviewer remarks.',
      });
    }

    let outstandingInvestigationsCount = 0;
    for (const assessment of siteAssessments) {
      if (assessment.status === 'superseded') continue;
      for (const inv of assessment.specialistInvestigations) {
        if (inv.status === 'open' || inv.status === 'in_progress') {
          outstandingInvestigationsCount += 1;
          if (inv.requiredBeforeProgression !== false) {
            const key = `site_assessment_investigation:${inv.id}`;
            if (!blockersById.has(key)) {
              blockersById.set(key, {
                id: key,
                category: 'specialist_investigation',
                message: `Required specialist investigation (${inv.discipline}) remains ${inv.status}: ${inv.title} [${assessment.reportReference}].`,
                correctiveAction:
                  'Complete or waive the required specialist investigation with authorized certification.',
              });
            }
          }
        }
      }
    }

    const unresolvedBlockers = [...blockersById.values()];
    return {
      projectId: ctx.projectId,
      customerProjectId: canonical.customerProjectId,
      canProceedToArchitecturalDesign: unresolvedBlockers.length === 0,
      feasibilityStatus: canonical.feasibility.status,
      feasibilityCurrentVersionReviewed: canonical.feasibility.isCurrentVersionReviewed,
      scopeApproved: canonical.scopeApproved,
      hasSubmittedSiteAssessment,
      outstandingInvestigationsCount,
      unresolvedBlockers,
      progressionHolds: canonical.progressionHolds,
    };
  }

  private evaluateCompleteness(
    pkg: ArchitecturalDesignPackageEntity
  ): ArchitecturalDesignCompletenessCheck {
    const requiredCategories = this.requiredDeliverablesByStage[pkg.designStage] || [];
    const presentCategories = [
      ...new Set(
        pkg.drawings
          .filter((d) => d.revisions.length > 0)
          .map((d) => d.category)
      ),
    ];
    const missingCategories = requiredCategories.filter(
      (cat) => !presentCategories.includes(cat)
    );
    const hasTitleAndScope =
      pkg.title.trim().length >= 3 && pkg.applicableScope.trim().length >= 3;
    const drawingCount = pkg.drawings.length;
    const policyApproved = Boolean(this.deliverablesApprovalRef);

    const warnings: string[] = [];
    if (!hasTitleAndScope) {
      warnings.push('Design package requires both title and applicable scope.');
    }
    if (drawingCount === 0) {
      warnings.push('At least one drawing document with an uploaded file is required.');
    }
    if (missingCategories.length > 0) {
      warnings.push(
        `Missing configured deliverables for stage "${pkg.designStage}": ${missingCategories.join(', ')}.${policyApproved ? '' : ' (Advisory checklist until ARCHITECTURAL_DESIGN_DELIVERABLES_APPROVAL_REF sign-off)'}`
      );
    }

    const complete =
      hasTitleAndScope &&
      drawingCount > 0 &&
      pkg.drawings.every((d) => d.revisions.length > 0) &&
      (!policyApproved || missingCategories.length === 0);

    return {
      packageId: pkg.id,
      packageReference: pkg.packageReference,
      packageVersion: pkg.packageVersion,
      designStage: pkg.designStage,
      complete,
      hasTitleAndScope,
      drawingCount,
      requiredCategories,
      presentCategories,
      missingCategories,
      policyApproved,
      policyApprovalReference: this.deliverablesApprovalRef || null,
      advisoryOnly: !policyApproved,
      warnings,
    };
  }

  private async requirePackageWithContext(input: {
    actorUserId: string;
    packageId: string;
    requireActiveForMutation: boolean;
    allowFeasibilityReviewer?: boolean;
  }): Promise<{
    pkg: ArchitecturalDesignPackageEntity;
    ctx: ResolvedConsultationProjectContext;
  }> {
    const pkg = await this.designRepo.findById(input.packageId);
    if (!pkg) {
      throw new ConsultationPlanningDomainError(
        'Architectural design package not found.',
        404,
        'DESIGN_PACKAGE_NOT_FOUND'
      );
    }

    const ctx = await this.projectContext.resolveProjectContext({
      actorUserId: input.actorUserId,
      projectIdOrCanonicalId: pkg.projectId,
      tenantIdHint: pkg.tenantId,
      engagementIdHint: pkg.engagementId,
      requireActiveForMutation: input.requireActiveForMutation,
      allowFeasibilityReviewer: input.allowFeasibilityReviewer,
    });

    return { pkg, ctx };
  }

  // =========================================================================
  // A. Project Access & Design Readiness (Items 01-09)
  // =========================================================================

  async listAuthorizedArchitectProjects(architectUserId: string) {
    return this.projectContext.listAuthorizedArchitectProjects(architectUserId);
  }

  async getDesignReadiness(
    actorUserId: string,
    projectIdOrCanonicalId: string
  ): Promise<ArchitecturalDesignReadinessView> {
    const ctx = await this.projectContext.resolveProjectContext({
      actorUserId,
      projectIdOrCanonicalId,
      requireActiveForMutation: false,
      allowFeasibilityReviewer: true,
    });

    const [canonical, assessments] = await Promise.all([
      this.canonicalAdapter.getCanonicalDesignContext({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        architectPermissions: ctx.actorPermissions,
      }),
      this.assessmentRepo.listByProject(ctx.tenantId, ctx.projectId),
    ]);

    return this.buildDesignReadiness(canonical, ctx, assessments);
  }

  async assertDesignProgressionAllowed(
    actorUserId: string,
    projectIdOrCanonicalId: string
  ): Promise<ArchitecturalDesignReadinessView> {
    const readiness = await this.getDesignReadiness(
      actorUserId,
      projectIdOrCanonicalId
    );
    if (!readiness.canProceedToArchitecturalDesign) {
      throw new ConsultationPlanningDomainError(
        `Architectural design progression is blocked: ${readiness.unresolvedBlockers
          .map((b) => b.message)
          .join(' ')}`,
        409,
        'PROJECT_PROGRESSION_BLOCKED',
        { blockers: readiness.unresolvedBlockers, readiness }
      );
    }
    return readiness;
  }

  async assertDesignApprovalAllowed(
    actorUserId: string,
    packageId: string
  ): Promise<{
    allowed: true;
    packageId: string;
    packageReference: string;
    packageVersion: number;
    readiness: ArchitecturalDesignReadinessView;
  }> {
    const { pkg } = await this.requirePackageWithContext({
      actorUserId,
      packageId,
      requireActiveForMutation: false,
      allowFeasibilityReviewer: true,
    });

    const readiness = await this.assertDesignProgressionAllowed(
      actorUserId,
      pkg.projectId
    );

    if (pkg.status === 'draft' || pkg.status === 'superseded') {
      throw new ConsultationPlanningDomainError(
        `Design package ${pkg.packageReference} v${pkg.packageVersion} in "${pkg.status}" status is not eligible for approval.`,
        409,
        'INVALID_DESIGN_APPROVAL_STATE'
      );
    }

    return {
      allowed: true,
      packageId: pkg.id,
      packageReference: pkg.packageReference,
      packageVersion: pkg.packageVersion,
      readiness,
    };
  }

  async getProjectArchitecturalDesignContext(
    actorUserId: string,
    projectIdOrCanonicalId: string
  ): Promise<ArchitecturalDesignProjectContextView> {
    const ctx = await this.projectContext.resolveProjectContext({
      actorUserId,
      projectIdOrCanonicalId,
      requireActiveForMutation: false,
      allowFeasibilityReviewer: true,
    });

    const [canonical, assessments, consultations, packages] = await Promise.all([
      this.canonicalAdapter.getCanonicalDesignContext({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        architectPermissions: ctx.actorPermissions,
      }),
      this.assessmentRepo.listByProject(ctx.tenantId, ctx.projectId),
      this.consultationRepo.listByProject(ctx.tenantId, ctx.projectId),
      this.designRepo.listByProject(ctx.tenantId, ctx.projectId),
    ]);

    if (!canonical) {
      throw new ConsultationPlanningDomainError(
        'Canonical R01 project requirements could not be resolved for this project.',
        404,
        'PROJECT_BRIEF_NOT_FOUND'
      );
    }

    const readiness = await this.buildDesignReadiness(canonical, ctx, assessments);

    const visibleAssessments = assessments
      .filter((a) => a.status !== 'draft')
      .map((a) => ({
        id: a.id,
        reportReference: a.reportReference,
        revisionNumber: a.revisionNumber,
        status: a.status,
        submittedAt: a.submittedAt,
        acceptedAt: a.acceptedAt,
        surveyedMeasurements: a.surveyedMeasurements,
        identifiedConstraints: a.observations?.identifiedConstraints || [],
        assessmentSummary: a.assessmentSummary,
        feasibilityRecommendation: a.feasibilityRecommendation,
        applicableConditions: a.applicableConditions || [],
        specialistInvestigations: (a.specialistInvestigations || []).map((inv) => ({
          id: inv.id,
          discipline: inv.discipline,
          title: inv.title,
          reason: inv.reason,
          requiredBeforeProgression: inv.requiredBeforeProgression,
          status: inv.status,
          findingsSummary: inv.findingsSummary,
        })),
      }));

    const outstandingSpecialistInvestigations = assessments
      .filter((a) => a.status !== 'superseded')
      .flatMap((a) =>
        (a.specialistInvestigations || [])
          .filter((inv) => inv.status === 'open' || inv.status === 'in_progress')
          .map((inv) => ({
            id: inv.id,
            assessmentId: a.id,
            reportReference: a.reportReference,
            discipline: inv.discipline,
            title: inv.title,
            reason: inv.reason,
            status: inv.status,
            requiredBeforeProgression: inv.requiredBeforeProgression,
          }))
      );

    const consultationOutcomes = consultations.map((c) => ({
      id: c.id,
      title: c.title,
      consultationDate: c.consultationDate,
      meetingMode: c.meetingMode,
      status: c.status,
      discussionSummary: c.discussionSummary,
      capturedPreferences: c.capturedPreferences || [],
      designExpectations: c.designExpectations || [],
      functionalRequirements: c.functionalRequirements || [],
      requiresBriefRevision: Boolean(c.requiresBriefRevision),
      suggestedRevisionSummary: c.suggestedRevisionSummary,
      associatedRequirementsVersion: c.associatedRequirementsVersion,
    }));

    const visiblePackages = (
      ctx.actorRole === 'client'
        ? packages.filter((p) => p.status !== 'draft')
        : packages
    ).map((p) => sanitizeDesignPackage(p, ctx.actorRole));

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
        scopeApprovalStatus: canonical.scopeApprovalStatus,
        customerPlot: canonical.customerPlot,
      },
      approvedRequirements: canonical.brief,
      consultationOutcomes,
      siteAssessments: visibleAssessments,
      feasibility: canonical.feasibility,
      outstandingSpecialistInvestigations,
      readiness,
      designPolicy: this.getDesignPolicy(),
      revisionRequests: canonical.revisionRequests,
      packages: visiblePackages,
    };
  }

  // =========================================================================
  // B. Design Package Listing, Creation & Lifecycle (Items 10-17)
  // =========================================================================

  async listArchitectPackages(
    architectUserId: string,
    filters?: { projectId?: string; status?: string; designStage?: string }
  ): Promise<{
    packages: SanitizedArchitecturalDesignPackageView[];
    notifications: ConsultationNotificationItem[];
  }> {
    const account = await this.projectContext.resolveUserAccount(architectUserId);
    if (!account || account.role !== 'architect' || account.status !== 'active') {
      throw new ConsultationPlanningDomainError(
        'Active architect account required.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    const authorizedProjects =
      await this.projectContext.listAuthorizedArchitectProjects(architectUserId);
    const authorizedEngIds = new Set(authorizedProjects.map((p) => p.engagementId));

    let scopedProjectId = filters?.projectId?.trim() || undefined;
    if (scopedProjectId) {
      const ctx = await this.projectContext.resolveProjectContext({
        actorUserId: architectUserId,
        projectIdOrCanonicalId: scopedProjectId,
        requireActiveForMutation: false,
      });
      scopedProjectId = ctx.projectId;
    }

    const [items, notifications] = await Promise.all([
      this.designRepo.listByArchitect(architectUserId, {
        projectId: scopedProjectId,
        status: filters?.status?.trim() || undefined,
        designStage: filters?.designStage?.trim().toLowerCase() || undefined,
      }),
      this.notificationPort.listConsultationNotifications(architectUserId),
    ]);

    return {
      packages: items
        .filter((p) => authorizedEngIds.has(p.engagementId))
        .map((p) => sanitizeDesignPackage(p, 'architect')),
      notifications,
    };
  }

  async listCustomerPackages(
    customerUserId: string,
    filters?: { projectId?: string; status?: string; designStage?: string }
  ): Promise<{
    packages: SanitizedArchitecturalDesignPackageView[];
    notifications: ConsultationNotificationItem[];
  }> {
    const account = await this.projectContext.resolveUserAccount(customerUserId);
    if (!account || account.role !== 'client' || account.status !== 'active') {
      throw new ConsultationPlanningDomainError(
        'Active customer account required.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    let scopedProjectId = filters?.projectId?.trim() || undefined;
    if (scopedProjectId) {
      const ctx = await this.projectContext.resolveProjectContext({
        actorUserId: customerUserId,
        projectIdOrCanonicalId: scopedProjectId,
        requireActiveForMutation: false,
      });
      scopedProjectId = ctx.projectId;
    }

    const [items, notifications] = await Promise.all([
      this.designRepo.listByCustomer(customerUserId, {
        projectId: scopedProjectId,
        status: filters?.status?.trim() || undefined,
        designStage: filters?.designStage?.trim().toLowerCase() || undefined,
      }),
      this.notificationPort.listConsultationNotifications(customerUserId),
    ]);

    return {
      packages: items.map((p) => sanitizeDesignPackage(p, 'client')),
      notifications,
    };
  }

  async listAdminPackages(
    adminUserId: string,
    filters?: { projectId?: string; status?: string }
  ): Promise<{ packages: SanitizedArchitecturalDesignPackageView[] }> {
    const account = await this.projectContext.resolveUserAccount(adminUserId);
    if (!account || account.role !== 'admin' || account.status !== 'active') {
      throw new ConsultationPlanningDomainError(
        'Active administrator account required.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    const items = await this.designRepo.listForReviewer(filters);
    return {
      packages: items.map((p) => sanitizeDesignPackage(p, 'admin')),
    };
  }

  async getDesignPackageDetail(
    actorUserId: string,
    packageId: string
  ): Promise<{
    designPackage: SanitizedArchitecturalDesignPackageView;
    revisions: SanitizedArchitecturalDesignPackageView[];
    completeness: ArchitecturalDesignCompletenessCheck;
    readiness: ArchitecturalDesignReadinessView;
    auditHistory: ConsultationAuditLogEntry[];
    engagementStatus: string;
    currentRequirementsVersion: number;
  }> {
    const { pkg, ctx } = await this.requirePackageWithContext({
      actorUserId,
      packageId,
      requireActiveForMutation: false,
      allowFeasibilityReviewer: true,
    });

    if (ctx.actorRole === 'client' && pkg.status === 'draft') {
      throw new ConsultationPlanningDomainError(
        'Forbidden: draft architectural design packages are not accessible until submitted.',
        403,
        'FORBIDDEN_DRAFT_ACCESS'
      );
    }

    const [canonical, assessments, revisions, auditHistory] = await Promise.all([
      this.canonicalAdapter.getCanonicalDesignContext({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        architectPermissions: ctx.actorPermissions,
      }),
      this.assessmentRepo.listByProject(ctx.tenantId, ctx.projectId),
      this.designRepo.listByPackageReference(
        ctx.tenantId,
        ctx.projectId,
        pkg.packageReference
      ),
      this.auditPort.listByDesignPackage
        ? this.auditPort.listByDesignPackage(ctx.tenantId, ctx.projectId, pkg.id)
        : Promise.resolve([]),
    ]);

    const readiness = await this.buildDesignReadiness(canonical, ctx, assessments);
    const visibleRevisions = (
      ctx.actorRole === 'client'
        ? revisions.filter((r) => r.status !== 'draft')
        : revisions
    ).map((r) => sanitizeDesignPackage(r, ctx.actorRole));

    return {
      designPackage: sanitizeDesignPackage(pkg, ctx.actorRole),
      revisions: visibleRevisions,
      completeness: this.evaluateCompleteness(pkg),
      readiness,
      auditHistory,
      engagementStatus: ctx.engagementStatus,
      currentRequirementsVersion:
        canonical?.requirementsVersion ?? ctx.currentRequirementsVersion,
    };
  }

  async createDesignPackage(
    architectUserId: string,
    input: CreateDesignPackageInput
  ): Promise<SanitizedArchitecturalDesignPackageView> {
    const ctx = await this.projectContext.resolveProjectContext({
      actorUserId: architectUserId,
      projectIdOrCanonicalId: input.projectId,
      tenantIdHint: input.tenantId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can create architectural design packages.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    await this.assertDesignProgressionAllowed(architectUserId, ctx.projectId);

    const canonical = await this.canonicalAdapter.getCanonicalDesignContext({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      architectPermissions: ctx.actorPermissions,
    });
    if (!canonical) {
      throw new ConsultationPlanningDomainError(
        'Canonical R01 project requirements must exist before creating a design package.',
        404,
        'PROJECT_BRIEF_NOT_FOUND'
      );
    }

    const title = (input.title || '').trim();
    const applicableScope = (input.applicableScope || '').trim();
    if (title.length < 3) {
      throw new ConsultationPlanningDomainError(
        'Design package title must be at least 3 characters.',
        400,
        'INVALID_TITLE'
      );
    }
    if (applicableScope.length < 3) {
      throw new ConsultationPlanningDomainError(
        'Applicable scope must be at least 3 characters.',
        400,
        'INVALID_SCOPE'
      );
    }

    const designStage = this.assertValidDesignStage(input.designStage);

    let linkedAssessment: SiteAssessmentEntity | null = null;
    if (input.linkedSiteAssessmentId?.trim()) {
      linkedAssessment = await this.assessmentRepo.findById(
        input.linkedSiteAssessmentId.trim()
      );
      if (
        !linkedAssessment ||
        linkedAssessment.tenantId !== ctx.tenantId ||
        linkedAssessment.projectId !== ctx.projectId ||
        linkedAssessment.status === 'draft'
      ) {
        throw new ConsultationPlanningDomainError(
          'Referenced submitted site assessment report was not found for this project.',
          404,
          'SITE_ASSESSMENT_NOT_FOUND'
        );
      }
    }

    const now = new Date();
    const packageReference = generatePackageReference();
    const historyEntry: ArchitecturalDesignPackageHistoryEntry = {
      id: randomUUID(),
      action: 'package_draft_created',
      toStatus: 'draft',
      actorUserId: architectUserId,
      actorRole: 'architect',
      remarks: `Draft package ${packageReference} v1 (${designStage}) created for requirements v${canonical.requirementsVersion}.`,
      occurredAt: now,
    };

    const created = await this.designRepo.create({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      customerProjectId: canonical.customerProjectId,
      engagementId: ctx.engagementId,
      engagementCode: ctx.engagementCode,
      customerUserId: ctx.customerUserId,
      customerName: ctx.customerName,
      architectUserId: ctx.architectUserId,
      architectName: ctx.architectName,
      packageReference,
      packageVersion: 1,
      associatedRequirementsVersion: canonical.requirementsVersion,
      associatedScopeVersion: canonical.scopeVersion,
      linkedSiteAssessmentId: linkedAssessment?.id,
      linkedSiteAssessmentReference: linkedAssessment
        ? `${linkedAssessment.reportReference} rev #${linkedAssessment.revisionNumber}`
        : undefined,
      title,
      description: input.description?.trim() || '',
      designStage,
      applicableScope,
      designNotes: input.designNotes?.trim() || undefined,
      architectInternalNotes: input.architectInternalNotes?.trim() || undefined,
      status: 'draft',
      projectSnapshot: {
        projectName: canonical.projectName,
        customerName: ctx.customerName,
        propertyAddress: canonical.formattedAddress,
        propertyType: canonical.propertyType,
        intendedUse: canonical.intendedUse,
        requirementsVersion: canonical.requirementsVersion,
        scopeVersion: canonical.scopeVersion,
        feasibilityStatus: canonical.feasibility.status,
      },
      drawings: [],
      activityHistory: [historyEntry],
      createdByUserId: architectUserId,
      lastUpdatedByUserId: architectUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'architectural_design_package_created',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Created draft design package ${created.packageReference} v1 (${created.designStage})`,
      metadata: {
        designPackageId: created.id,
        packageReference: created.packageReference,
        packageVersion: created.packageVersion,
        designStage: created.designStage,
      },
      occurredAt: now,
    });

    return sanitizeDesignPackage(created, 'architect');
  }

  async updateDesignPackage(
    architectUserId: string,
    packageId: string,
    input: UpdateDesignPackageInput
  ): Promise<SanitizedArchitecturalDesignPackageView> {
    const { pkg, ctx } = await this.requirePackageWithContext({
      actorUserId: architectUserId,
      packageId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can update draft design packages.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    await this.assertDesignProgressionAllowed(architectUserId, ctx.projectId);

    if (pkg.status !== 'draft') {
      throw new ConsultationPlanningDomainError(
        `Design package ${pkg.packageReference} v${pkg.packageVersion} is in "${pkg.status}" status and cannot be modified. Create a new package revision instead.`,
        409,
        'IMMUTABLE_DESIGN_PACKAGE'
      );
    }

    this.assertExpectedConcurrency(pkg, input.expectedConcurrencyVersion);

    const nextTitle =
      input.title !== undefined ? input.title.trim() : pkg.title;
    if (nextTitle.length < 3) {
      throw new ConsultationPlanningDomainError(
        'Design package title must be at least 3 characters.',
        400,
        'INVALID_TITLE'
      );
    }

    const nextScope =
      input.applicableScope !== undefined
        ? input.applicableScope.trim()
        : pkg.applicableScope;
    if (nextScope.length < 3) {
      throw new ConsultationPlanningDomainError(
        'Applicable scope must be at least 3 characters.',
        400,
        'INVALID_SCOPE'
      );
    }

    const nextStage =
      input.designStage !== undefined
        ? this.assertValidDesignStage(input.designStage)
        : pkg.designStage;

    let linkedSiteAssessmentId = pkg.linkedSiteAssessmentId;
    let linkedSiteAssessmentReference = pkg.linkedSiteAssessmentReference;
    if (input.linkedSiteAssessmentId === null) {
      linkedSiteAssessmentId = undefined;
      linkedSiteAssessmentReference = undefined;
    } else if (
      typeof input.linkedSiteAssessmentId === 'string' &&
      input.linkedSiteAssessmentId.trim()
    ) {
      const linked = await this.assessmentRepo.findById(
        input.linkedSiteAssessmentId.trim()
      );
      if (
        !linked ||
        linked.tenantId !== ctx.tenantId ||
        linked.projectId !== ctx.projectId ||
        linked.status === 'draft'
      ) {
        throw new ConsultationPlanningDomainError(
          'Referenced submitted site assessment report was not found for this project.',
          404,
          'SITE_ASSESSMENT_NOT_FOUND'
        );
      }
      linkedSiteAssessmentId = linked.id;
      linkedSiteAssessmentReference = `${linked.reportReference} rev #${linked.revisionNumber}`;
    }

    const now = new Date();
    const updated = await this.designRepo.save({
      ...pkg,
      title: nextTitle,
      description:
        input.description !== undefined ? input.description.trim() : pkg.description,
      designStage: nextStage,
      applicableScope: nextScope,
      designNotes:
        input.designNotes !== undefined
          ? input.designNotes.trim() || undefined
          : pkg.designNotes,
      architectInternalNotes:
        input.architectInternalNotes !== undefined
          ? input.architectInternalNotes.trim() || undefined
          : pkg.architectInternalNotes,
      linkedSiteAssessmentId,
      linkedSiteAssessmentReference,
      activityHistory: [
        ...pkg.activityHistory,
        {
          id: randomUUID(),
          action: 'package_draft_updated',
          fromStatus: 'draft',
          toStatus: 'draft',
          actorUserId: architectUserId,
          actorRole: 'architect',
          remarks: `Updated draft ${pkg.packageReference} v${pkg.packageVersion}.`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: architectUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'architectural_design_package_updated',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Updated draft design package ${updated.packageReference} v${updated.packageVersion}`,
      metadata: { designPackageId: updated.id },
      occurredAt: now,
    });

    return sanitizeDesignPackage(updated, 'architect');
  }

  async createDesignPackageRevision(
    architectUserId: string,
    packageId: string
  ): Promise<SanitizedArchitecturalDesignPackageView> {
    const { pkg, ctx } = await this.requirePackageWithContext({
      actorUserId: architectUserId,
      packageId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can create design package revisions.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    await this.assertDesignProgressionAllowed(architectUserId, ctx.projectId);

    if (pkg.status === 'draft' || pkg.status === 'superseded') {
      throw new ConsultationPlanningDomainError(
        `Cannot branch a new revision from a "${pkg.status}" package.`,
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    const allVersions = await this.designRepo.listByPackageReference(
      ctx.tenantId,
      ctx.projectId,
      pkg.packageReference
    );
    const existingDraft = allVersions.find((v) => v.status === 'draft');
    if (existingDraft) {
      throw new ConsultationPlanningDomainError(
        `Draft revision v${existingDraft.packageVersion} already exists for ${pkg.packageReference}.`,
        409,
        'DRAFT_REVISION_ALREADY_EXISTS',
        { existingDraftId: existingDraft.id }
      );
    }

    const canonical = await this.canonicalAdapter.getCanonicalDesignContext({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      architectPermissions: ctx.actorPermissions,
    });

    const nextVersion =
      allVersions.reduce((max, item) => Math.max(max, item.packageVersion), 0) + 1;
    const now = new Date();

    const clonedDrawings: ArchitecturalDrawingEntity[] = pkg.drawings.map((d) => ({
      ...d,
      revisions: d.revisions.map((r) => ({ ...r })),
    }));

    const created = await this.designRepo.create({
      tenantId: pkg.tenantId,
      projectId: pkg.projectId,
      customerProjectId: pkg.customerProjectId,
      engagementId: pkg.engagementId,
      engagementCode: pkg.engagementCode,
      customerUserId: pkg.customerUserId,
      customerName: pkg.customerName,
      architectUserId: pkg.architectUserId,
      architectName: pkg.architectName,
      packageReference: pkg.packageReference,
      packageVersion: nextVersion,
      parentPackageId: pkg.id,
      associatedRequirementsVersion:
        canonical?.requirementsVersion ?? pkg.associatedRequirementsVersion,
      associatedScopeVersion: canonical?.scopeVersion ?? pkg.associatedScopeVersion,
      linkedSiteAssessmentId: pkg.linkedSiteAssessmentId,
      linkedSiteAssessmentReference: pkg.linkedSiteAssessmentReference,
      title: pkg.title,
      description: pkg.description,
      designStage: pkg.designStage,
      applicableScope: pkg.applicableScope,
      designNotes: pkg.designNotes,
      architectInternalNotes: pkg.architectInternalNotes,
      status: 'draft',
      projectSnapshot: {
        ...pkg.projectSnapshot,
        requirementsVersion:
          canonical?.requirementsVersion ?? pkg.projectSnapshot.requirementsVersion,
        scopeVersion: canonical?.scopeVersion ?? pkg.projectSnapshot.scopeVersion,
        feasibilityStatus:
          canonical?.feasibility.status ?? pkg.projectSnapshot.feasibilityStatus,
      },
      drawings: clonedDrawings,
      activityHistory: [
        {
          id: randomUUID(),
          action: 'package_revision_draft_created',
          fromStatus: pkg.status,
          toStatus: 'draft',
          actorUserId: architectUserId,
          actorRole: 'architect',
          remarks: `Created draft v${nextVersion} from ${pkg.packageReference} v${pkg.packageVersion}.`,
          occurredAt: now,
        },
      ],
      createdByUserId: architectUserId,
      lastUpdatedByUserId: architectUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'architectural_design_package_revision_created',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Created revision draft ${created.packageReference} v${created.packageVersion} from v${pkg.packageVersion}`,
      metadata: {
        designPackageId: created.id,
        parentPackageId: pkg.id,
        packageReference: created.packageReference,
        packageVersion: created.packageVersion,
      },
      occurredAt: now,
    });

    return sanitizeDesignPackage(created, 'architect');
  }

  // =========================================================================
  // C & D. Drawing Management & Version History (Items 18-35)
  // =========================================================================

  async addDrawingToPackage(
    architectUserId: string,
    packageId: string,
    input: AddDrawingInput
  ): Promise<SanitizedArchitecturalDesignPackageView> {
    const { pkg, ctx } = await this.requirePackageWithContext({
      actorUserId: architectUserId,
      packageId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can add drawings to a design package.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    await this.assertDesignProgressionAllowed(architectUserId, ctx.projectId);

    if (pkg.status !== 'draft') {
      throw new ConsultationPlanningDomainError(
        `Cannot add drawings to a "${pkg.status}" design package. Create a new package revision first.`,
        409,
        'IMMUTABLE_DESIGN_PACKAGE'
      );
    }

    this.assertExpectedConcurrency(pkg, input.expectedConcurrencyVersion);

    const title = (input.title || '').trim();
    if (title.length < 2) {
      throw new ConsultationPlanningDomainError(
        'Drawing title must be at least 2 characters.',
        400,
        'INVALID_DRAWING_TITLE'
      );
    }

    const category = this.assertValidDrawingCategory(input.category);

    const stored = await this.documentStorage.saveFile({
      projectId: ctx.projectId,
      originalFileName: input.originalFileName,
      declaredMimeType: input.declaredMimeType,
      buffer: input.buffer,
      allowedFormats: this.allowedDrawingFormats,
      maxBytesOverride: this.maxDrawingBytes,
      subFolder: 'architectural-designs',
    });

    const fileFormat = mapMimeToFormat(stored.mimeType);
    const previewSupported = PREVIEWABLE_FORMATS.has(fileFormat);
    const now = new Date();
    const drawingId = randomUUID();
    const drawingReference = generateDrawingReference();

    const firstRevision: ArchitecturalDrawingRevisionEntity = {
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
        input.revisionRemarks?.trim() || 'Initial drawing upload',
      uploadedByUserId: architectUserId,
      uploadedByName: ctx.architectName,
      uploadedByRole: 'architect',
      uploadedAt: now,
      associatedRequirementsVersion: pkg.associatedRequirementsVersion,
      status: 'draft',
    };

    const newDrawing: ArchitecturalDrawingEntity = {
      id: drawingId,
      drawingReference,
      title,
      category,
      description: input.description?.trim() || '',
      sheetNumber: input.sheetNumber?.trim() || undefined,
      scale: input.scale?.trim() || undefined,
      currentRevisionNumber: 1,
      approvedRevisionNumber: undefined,
      revisions: [firstRevision],
      createdByUserId: architectUserId,
      createdByName: ctx.architectName,
      createdAt: now,
      updatedAt: now,
    };

    const updated = await this.designRepo.save({
      ...pkg,
      drawings: [...pkg.drawings, newDrawing],
      activityHistory: [
        ...pkg.activityHistory,
        {
          id: randomUUID(),
          action: 'drawing_added',
          actorUserId: architectUserId,
          actorRole: 'architect',
          remarks: `Added drawing ${drawingReference} "${title}" (${category}, ${fileFormat.toUpperCase()} R1).`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: architectUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'architectural_drawing_added',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Added drawing ${drawingReference} (${category}) to ${updated.packageReference} v${updated.packageVersion}`,
      metadata: {
        designPackageId: updated.id,
        drawingId,
        drawingReference,
        category,
        fileFormat,
        revisionNumber: 1,
      },
      occurredAt: now,
    });

    return sanitizeDesignPackage(updated, 'architect');
  }

  async updateDraftDrawingMetadata(
    architectUserId: string,
    packageId: string,
    drawingId: string,
    input: UpdateDrawingMetadataInput
  ): Promise<SanitizedArchitecturalDesignPackageView> {
    const { pkg, ctx } = await this.requirePackageWithContext({
      actorUserId: architectUserId,
      packageId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can edit drawing metadata.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    await this.assertDesignProgressionAllowed(architectUserId, ctx.projectId);

    if (pkg.status !== 'draft') {
      throw new ConsultationPlanningDomainError(
        `Cannot modify drawings on a "${pkg.status}" design package.`,
        409,
        'IMMUTABLE_DESIGN_PACKAGE'
      );
    }

    this.assertExpectedConcurrency(pkg, input.expectedConcurrencyVersion);

    const idx = pkg.drawings.findIndex((d) => d.id === drawingId);
    if (idx < 0) {
      throw new ConsultationPlanningDomainError(
        'Architectural drawing not found in package.',
        404,
        'DRAWING_NOT_FOUND'
      );
    }

    const existing = pkg.drawings[idx];
    const nextTitle =
      input.title !== undefined ? input.title.trim() : existing.title;
    if (nextTitle.length < 2) {
      throw new ConsultationPlanningDomainError(
        'Drawing title must be at least 2 characters.',
        400,
        'INVALID_DRAWING_TITLE'
      );
    }

    const nextCategory =
      input.category !== undefined
        ? this.assertValidDrawingCategory(input.category)
        : existing.category;

    const now = new Date();
    const updatedDrawing: ArchitecturalDrawingEntity = {
      ...existing,
      title: nextTitle,
      category: nextCategory,
      description:
        input.description !== undefined
          ? input.description.trim()
          : existing.description,
      sheetNumber:
        input.sheetNumber !== undefined
          ? input.sheetNumber.trim() || undefined
          : existing.sheetNumber,
      scale:
        input.scale !== undefined
          ? input.scale.trim() || undefined
          : existing.scale,
      updatedAt: now,
    };

    const nextDrawings = pkg.drawings.map((d, i) => (i === idx ? updatedDrawing : d));
    const updated = await this.designRepo.save({
      ...pkg,
      drawings: nextDrawings,
      activityHistory: [
        ...pkg.activityHistory,
        {
          id: randomUUID(),
          action: 'drawing_metadata_updated',
          actorUserId: architectUserId,
          actorRole: 'architect',
          remarks: `Updated metadata for drawing ${existing.drawingReference}.`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: architectUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'architectural_drawing_updated',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Updated metadata for drawing ${existing.drawingReference}`,
      metadata: {
        designPackageId: updated.id,
        drawingId: existing.id,
        drawingReference: existing.drawingReference,
      },
      occurredAt: now,
    });

    return sanitizeDesignPackage(updated, 'architect');
  }

  async uploadDrawingRevision(
    architectUserId: string,
    packageId: string,
    drawingId: string,
    input: UploadDrawingRevisionInput
  ): Promise<SanitizedArchitecturalDesignPackageView> {
    const { pkg, ctx } = await this.requirePackageWithContext({
      actorUserId: architectUserId,
      packageId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can upload drawing revisions.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    await this.assertDesignProgressionAllowed(architectUserId, ctx.projectId);

    if (pkg.status !== 'draft') {
      throw new ConsultationPlanningDomainError(
        `Design package ${pkg.packageReference} v${pkg.packageVersion} is in "${pkg.status}" status and immutable. Create a new package revision draft before uploading a new drawing revision.`,
        409,
        'IMMUTABLE_DESIGN_PACKAGE'
      );
    }

    this.assertExpectedConcurrency(pkg, input.expectedConcurrencyVersion);

    const idx = pkg.drawings.findIndex((d) => d.id === drawingId);
    if (idx < 0) {
      throw new ConsultationPlanningDomainError(
        'Architectural drawing not found in package.',
        404,
        'DRAWING_NOT_FOUND'
      );
    }

    const remarks = (input.revisionRemarks || '').trim();
    if (remarks.length < 3) {
      throw new ConsultationPlanningDomainError(
        'Revision remarks (at least 3 characters) are required when uploading a new drawing revision.',
        400,
        'REVISION_REMARKS_REQUIRED'
      );
    }

    const stored = await this.documentStorage.saveFile({
      projectId: ctx.projectId,
      originalFileName: input.originalFileName,
      declaredMimeType: input.declaredMimeType,
      buffer: input.buffer,
      allowedFormats: this.allowedDrawingFormats,
      maxBytesOverride: this.maxDrawingBytes,
      subFolder: 'architectural-designs',
    });

    const existing = pkg.drawings[idx];
    const nextRevisionNumber =
      existing.revisions.reduce((m, r) => Math.max(m, r.revisionNumber), 0) + 1;
    const fileFormat = mapMimeToFormat(stored.mimeType);
    const previewSupported = PREVIEWABLE_FORMATS.has(fileFormat);
    const now = new Date();

    const newRevision: ArchitecturalDrawingRevisionEntity = {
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
      revisionRemarks: remarks,
      uploadedByUserId: architectUserId,
      uploadedByName: ctx.architectName,
      uploadedByRole: 'architect',
      uploadedAt: now,
      associatedRequirementsVersion: pkg.associatedRequirementsVersion,
      status: 'draft',
    };

    // Preserve all historical revisions immutably without overwriting/deleting prior files or auto-approving
    const updatedDrawing: ArchitecturalDrawingEntity = {
      ...existing,
      currentRevisionNumber: nextRevisionNumber,
      revisions: [...existing.revisions, newRevision],
      updatedAt: now,
    };

    const nextDrawings = pkg.drawings.map((d, i) => (i === idx ? updatedDrawing : d));
    const updated = await this.designRepo.save({
      ...pkg,
      drawings: nextDrawings,
      activityHistory: [
        ...pkg.activityHistory,
        {
          id: randomUUID(),
          action: 'drawing_revision_uploaded',
          actorUserId: architectUserId,
          actorRole: 'architect',
          remarks: `Uploaded ${existing.drawingReference} R${nextRevisionNumber} (${fileFormat.toUpperCase()}): ${remarks}`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: architectUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'architectural_drawing_revision_uploaded',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Uploaded revision R${nextRevisionNumber} for ${existing.drawingReference}`,
      metadata: {
        designPackageId: updated.id,
        drawingId: existing.id,
        drawingReference: existing.drawingReference,
        revisionNumber: nextRevisionNumber,
        fileFormat,
      },
      occurredAt: now,
    });

    return sanitizeDesignPackage(updated, 'architect');
  }

  async deleteDraftDrawing(
    architectUserId: string,
    packageId: string,
    drawingId: string
  ): Promise<SanitizedArchitecturalDesignPackageView> {
    const { pkg, ctx } = await this.requirePackageWithContext({
      actorUserId: architectUserId,
      packageId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can remove draft drawings.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    await this.assertDesignProgressionAllowed(architectUserId, ctx.projectId);

    if (pkg.status !== 'draft') {
      throw new ConsultationPlanningDomainError(
        `Cannot delete drawings from a "${pkg.status}" design package.`,
        409,
        'IMMUTABLE_DESIGN_PACKAGE'
      );
    }

    const drawing = pkg.drawings.find((d) => d.id === drawingId);
    if (!drawing) {
      throw new ConsultationPlanningDomainError(
        'Architectural drawing not found in package.',
        404,
        'DRAWING_NOT_FOUND'
      );
    }

    // Never allow deleting a drawing whose revision history was already submitted in a prior version
    const hasSubmittedHistory = drawing.revisions.some((r) => r.status !== 'draft');
    if (hasSubmittedHistory || typeof drawing.approvedRevisionNumber === 'number') {
      throw new ConsultationPlanningDomainError(
        `Drawing ${drawing.drawingReference} contains submitted or approved historical revisions that cannot be deleted.`,
        409,
        'IMMUTABLE_DRAWING_HISTORY'
      );
    }

    const now = new Date();
    const updated = await this.designRepo.save({
      ...pkg,
      drawings: pkg.drawings.filter((d) => d.id !== drawingId),
      activityHistory: [
        ...pkg.activityHistory,
        {
          id: randomUUID(),
          action: 'drawing_deleted',
          actorUserId: architectUserId,
          actorRole: 'architect',
          remarks: `Removed draft drawing ${drawing.drawingReference} "${drawing.title}".`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: architectUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'architectural_drawing_deleted',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Removed draft drawing ${drawing.drawingReference}`,
      metadata: {
        designPackageId: updated.id,
        drawingId: drawing.id,
        drawingReference: drawing.drawingReference,
      },
      occurredAt: now,
    });

    return sanitizeDesignPackage(updated, 'architect');
  }

  async checkPackageCompleteness(
    actorUserId: string,
    packageId: string
  ): Promise<ArchitecturalDesignCompletenessCheck> {
    const { pkg, ctx } = await this.requirePackageWithContext({
      actorUserId,
      packageId,
      requireActiveForMutation: false,
      allowFeasibilityReviewer: true,
    });

    if (ctx.actorRole === 'client' && pkg.status === 'draft') {
      throw new ConsultationPlanningDomainError(
        'Draft design packages are not accessible to customers.',
        403,
        'FORBIDDEN_DRAFT_ACCESS'
      );
    }

    return this.evaluateCompleteness(pkg);
  }

  // =========================================================================
  // E. Submission, Customer Integration & Security (Items 36-40)
  // =========================================================================

  async submitDesignPackage(
    architectUserId: string,
    packageId: string,
    options?: { expectedConcurrencyVersion?: number }
  ): Promise<SanitizedArchitecturalDesignPackageView> {
    const { pkg, ctx } = await this.requirePackageWithContext({
      actorUserId: architectUserId,
      packageId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can submit architectural design packages.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    await this.assertDesignProgressionAllowed(architectUserId, ctx.projectId);

    if (pkg.status !== 'draft') {
      throw new ConsultationPlanningDomainError(
        `Only a draft design package can be submitted (current status: "${pkg.status}").`,
        409,
        'INVALID_STATE_TRANSITION'
      );
    }

    this.assertExpectedConcurrency(pkg, options?.expectedConcurrencyVersion);

    if (pkg.drawings.length === 0) {
      throw new ConsultationPlanningDomainError(
        'At least one drawing document must be attached before submitting the design package.',
        400,
        'NO_DRAWINGS_IN_PACKAGE'
      );
    }

    if (pkg.drawings.some((d) => d.revisions.length === 0)) {
      throw new ConsultationPlanningDomainError(
        'All drawings in the design package must have at least one uploaded file revision.',
        400,
        'DRAWING_FILE_MISSING'
      );
    }

    const completeness = this.evaluateCompleteness(pkg);
    if (
      completeness.policyApproved &&
      completeness.missingCategories.length > 0
    ) {
      throw new ConsultationPlanningDomainError(
        `Design package is missing required deliverables for "${pkg.designStage}": ${completeness.missingCategories.join(', ')}.`,
        400,
        'INCOMPLETE_STAGE_DELIVERABLES',
        { completeness }
      );
    }

    const now = new Date();

    // Mark prior non-draft packages with the same packageReference as superseded without mutating their drawings
    if (pkg.packageVersion > 1) {
      const priorPackages = await this.designRepo.listByPackageReference(
        ctx.tenantId,
        ctx.projectId,
        pkg.packageReference
      );
      for (const prior of priorPackages) {
        if (
          prior.id !== pkg.id &&
          prior.status !== 'draft' &&
          prior.status !== 'superseded'
        ) {
          await this.designRepo.save({
            ...prior,
            status: 'superseded',
            supersededByPackageId: pkg.id,
            activityHistory: [
              ...prior.activityHistory,
              {
                id: randomUUID(),
                action: 'package_superseded',
                fromStatus: prior.status,
                toStatus: 'superseded',
                actorUserId: architectUserId,
                actorRole: 'architect',
                remarks: `Superseded by ${pkg.packageReference} v${pkg.packageVersion}.`,
                occurredAt: now,
              },
            ],
          });
        }
      }
    }

    // Promote draft revisions inside this package to 'submitted' — NEVER auto-approve
    const submittedDrawings: ArchitecturalDrawingEntity[] = pkg.drawings.map((d) => ({
      ...d,
      revisions: d.revisions.map((r) => ({
        ...r,
        status: r.status === 'draft' ? 'submitted' : r.status,
      })),
    }));

    const updated = await this.designRepo.save({
      ...pkg,
      drawings: submittedDrawings,
      completenessSnapshot: completeness,
      status: 'submitted',
      submittedAt: now,
      submittedByUserId: architectUserId,
      activityHistory: [
        ...pkg.activityHistory,
        {
          id: randomUUID(),
          action: 'package_submitted',
          fromStatus: 'draft',
          toStatus: 'submitted',
          actorUserId: architectUserId,
          actorRole: 'architect',
          remarks: `Submitted ${pkg.packageReference} v${pkg.packageVersion} (${pkg.designStage}) with ${submittedDrawings.length} drawing(s) for customer review.`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: architectUserId,
    });

    const hasRevisedDrawings =
      updated.packageVersion > 1 ||
      updated.drawings.some((d) => d.currentRevisionNumber > 1);

    await Promise.all([
      this.auditPort.record({
        tenantId: ctx.tenantId,
        projectId: ctx.projectId,
        engagementId: ctx.engagementId,
        action: 'architectural_design_submitted',
        actorUserId: architectUserId,
        actorRole: 'architect',
        notes: `Submitted design package ${updated.packageReference} v${updated.packageVersion} (${updated.drawings.length} drawings)`,
        metadata: {
          designPackageId: updated.id,
          packageReference: updated.packageReference,
          packageVersion: updated.packageVersion,
          drawingCount: updated.drawings.length,
        },
        occurredAt: now,
      }),
      this.notificationPort.notify({
        recipientUserId: ctx.customerUserId,
        recipientRole: 'client',
        type: 'ARCHITECTURAL_DESIGN_SUBMITTED',
        title: `Architectural design submitted: ${ctx.projectName}`,
        message: `${ctx.architectName} submitted ${updated.packageReference} v${updated.packageVersion} (${updated.title}, ${updated.designStage.replaceAll('_', ' ')}) with ${updated.drawings.length} drawing(s) for review.`,
        metadata: {
          designPackageId: updated.id,
          packageReference: updated.packageReference,
          packageVersion: updated.packageVersion,
          projectId: ctx.projectId,
        },
      }),
      ...(hasRevisedDrawings
        ? [
            this.notificationPort.notify({
              recipientUserId: ctx.customerUserId,
              recipientRole: 'client',
              type: 'ARCHITECTURAL_DRAWING_REVISION_UPLOADED',
              title: `Updated architectural drawing revisions available: ${ctx.projectName}`,
              message: `New drawing revisions were included in submitted package ${updated.packageReference} v${updated.packageVersion}.`,
              metadata: {
                designPackageId: updated.id,
                packageReference: updated.packageReference,
                packageVersion: updated.packageVersion,
                projectId: ctx.projectId,
              },
            }),
          ]
        : []),
    ]);

    return sanitizeDesignPackage(updated, 'architect');
  }

  async readDrawingFile(
    actorUserId: string,
    packageId: string,
    drawingId: string,
    options?: { revisionNumber?: number; inline?: boolean }
  ): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const { pkg, ctx } = await this.requirePackageWithContext({
      actorUserId,
      packageId,
      requireActiveForMutation: false,
      allowFeasibilityReviewer: true,
    });

    if (ctx.actorRole === 'client' && pkg.status === 'draft') {
      throw new ConsultationPlanningDomainError(
        'Forbidden: draft design package drawings are not accessible to customers.',
        403,
        'FORBIDDEN_DRAFT_ACCESS'
      );
    }

    const drawing = pkg.drawings.find((d) => d.id === drawingId);
    if (!drawing) {
      throw new ConsultationPlanningDomainError(
        'Architectural drawing not found.',
        404,
        'DRAWING_NOT_FOUND'
      );
    }

    const targetRevNumber =
      options?.revisionNumber ?? drawing.currentRevisionNumber;
    const revision = drawing.revisions.find(
      (r) => r.revisionNumber === targetRevNumber
    );
    if (!revision) {
      throw new ConsultationPlanningDomainError(
        `Drawing revision R${targetRevNumber} not found.`,
        404,
        'DRAWING_REVISION_NOT_FOUND'
      );
    }

    if (options?.inline && !revision.previewSupported) {
      throw new ConsultationPlanningDomainError(
        `Inline preview is not supported for ${revision.fileFormat.toUpperCase()} CAD files. Download the file directly instead.`,
        415,
        'PREVIEW_NOT_SUPPORTED'
      );
    }

    const buffer = await this.documentStorage.readFile(revision.storageKey);
    const actualHash = crypto.createHash('sha256').update(buffer).digest('hex');
    if (revision.sha256 && actualHash !== revision.sha256) {
      throw new ConsultationPlanningDomainError(
        'Stored architectural drawing failed integrity verification.',
        409,
        'INTEGRITY_CHECK_FAILED'
      );
    }

    return {
      fileName: revision.originalFileName,
      mimeType: revision.mimeType,
      buffer,
    };
  }

  async routeScopeRevisionToR01(
    architectUserId: string,
    packageId: string,
    input: {
      summary: string;
      reason: string;
      impact: string;
      proposedChanges?: Record<string, unknown>;
    }
  ) {
    const { pkg, ctx } = await this.requirePackageWithContext({
      actorUserId: architectUserId,
      packageId,
      requireActiveForMutation: true,
    });

    if (ctx.actorRole !== 'architect') {
      throw new ConsultationPlanningDomainError(
        'Only the assigned architect can route design scope/requirement revisions.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    const routed = await this.canonicalAdapter.routeRequirementsRevision({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      architectUserId,
      designPackageId: pkg.id,
      packageReference: pkg.packageReference,
      summary: input.summary,
      reason: input.reason,
      impact: input.impact,
      proposedChanges: input.proposedChanges,
    });

    const now = new Date();
    const updated = await this.designRepo.save({
      ...pkg,
      requirementsRevisionRequestId: routed.requestId,
      activityHistory: [
        ...pkg.activityHistory,
        {
          id: randomUUID(),
          action: 'requirements_revision_routed',
          actorUserId: architectUserId,
          actorRole: 'architect',
          remarks: `Routed to R01 revision workflow (${routed.requestId}): ${input.summary}`,
          occurredAt: now,
        },
      ],
      lastUpdatedByUserId: architectUserId,
    });

    await this.auditPort.record({
      tenantId: ctx.tenantId,
      projectId: ctx.projectId,
      engagementId: ctx.engagementId,
      action: 'architectural_design_requirements_revision_routed',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Routed scope/requirements revision ${routed.requestId} to R01 without mutating requirements v${routed.currentRequirementsVersion}`,
      metadata: {
        designPackageId: updated.id,
        revisionRequestId: routed.requestId,
      },
      occurredAt: now,
    });

    return {
      designPackage: sanitizeDesignPackage(updated, 'architect'),
      revisionReferral: routed,
    };
  }

  async recordTamperAttempt(input: {
    actorUserId: string;
    actorRole: string;
    projectId?: string;
    designPackageId?: string;
    attemptedFields: string[];
  }): Promise<void> {
    try {
      let targetProjectId = input.projectId;
      if (!targetProjectId && input.designPackageId) {
        const pkg = await this.designRepo.findById(input.designPackageId);
        targetProjectId = pkg?.projectId;
      }
      if (targetProjectId) {
        const ctx = await this.projectContext.resolveProjectContext({
          actorUserId: input.actorUserId,
          projectIdOrCanonicalId: targetProjectId,
          requireActiveForMutation: false,
        });
        await this.auditPort.record({
          tenantId: ctx.tenantId,
          projectId: ctx.projectId,
          engagementId: ctx.engagementId,
          action: 'architectural_design_tamper_blocked',
          actorUserId: input.actorUserId,
          actorRole: input.actorRole,
          reason: `Protected fields rejected: ${input.attemptedFields.join(', ')}`,
          metadata: {
            designPackageId: input.designPackageId,
            attemptedFields: input.attemptedFields,
          },
          occurredAt: new Date(),
        });
      }
    } catch {
      // Ignore context lookup errors during tamper audit
    }
  }
}

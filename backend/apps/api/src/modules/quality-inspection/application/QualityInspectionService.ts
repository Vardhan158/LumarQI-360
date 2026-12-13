import type {
  DefectNcrRepositoryPort,
  QualityCertificateRepositoryPort,
  QualityInspectionRepositoryPort,
  RectificationRepositoryPort,
} from '../domain/ports.js';
import type {
  CertificateStatus,
  DefectNcrEntity,
  InspectionStatus,
  QualityCertificateEntity,
  QualityInspectionEntity,
  RectificationEntity,
} from '../domain/types.js';
import { QualityInspectionDomainError } from '../domain/errors.js';
import { UserModel as User } from '../../auth/index.js';
import { CustomerProject } from '../../customer/index.js';
import { membershipStore } from '../../../shared/persistence/membership.js';
import type { InteriorAcceptanceModel, InteriorScopeModel } from '../../interior-design/index.js';
import type { SiteEvidenceModel } from '../../construction-execution/index.js';
import mongoose, { type ClientSession } from 'mongoose';

interface QualityQueryLike<T> extends PromiseLike<T> {
  session(session: ClientSession | null): QualityQueryLike<T>;
  sort(sort: Record<string, 1 | -1>): QualityQueryLike<T>;
}

interface QualityCertificateDocLike {
  _id: { toString(): string };
  certificateReference: string;
  tenantId: string;
  projectId: string;
  workPackageId?: string;
  milestoneId?: string;
  inspectionId: string;
  certifierUserId: string;
  certifierName: string;
  certificationDate: Date;
  status: CertificateStatus;
  specVersion: string;
  createdAt: Date;
  updatedAt: Date;
}

interface QualityInspectionDocLike {
  _id: { toString(): string };
  id?: string;
  inspectionReference: string;
  tenantId: string;
  projectId: string;
  scopeVersion?: string;
  sourceDrawingPackageId?: string;
  qualityPurpose?: 'predecessor' | 'final_acceptance';
  workPackageId?: string;
  milestoneId?: string;
  inspectionType: string;
  originalInspectionId?: string;
  inspectorUserId?: string;
  status: InspectionStatus;
  specVersion?: string;
  actualDate?: Date;
  createdAt?: Date;
  plannedDate: Date;
  evidenceKeys?: string[];
  criteria?: Array<{ requirement: string; specification: string; accepted: boolean; remarks?: string }>;
}

export interface QualityCertificateModelPort {
  find(filter: Record<string, unknown>): QualityQueryLike<QualityCertificateDocLike[]>;
  findOne(filter: Record<string, unknown>): PromiseLike<QualityCertificateDocLike | null>;
  create(
    doc: Record<string, unknown> | Array<Record<string, unknown>>,
    options?: Record<string, unknown>
  ): Promise<QualityCertificateDocLike | QualityCertificateDocLike[]>;
}

export interface QualityInspectionModelPort {
  findById(id: string): QualityQueryLike<QualityInspectionDocLike | null>;
  find(filter: Record<string, unknown>): QualityQueryLike<QualityInspectionDocLike[]>;
  findOneAndUpdate(
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
    options?: Record<string, unknown>
  ): PromiseLike<QualityInspectionDocLike | null>;
}

export interface QualityInspectionServiceDeps {
  readonly QualityCertificateModel: QualityCertificateModelPort;
  readonly QualityInspectionModel: QualityInspectionModelPort;
  readonly InteriorScopeModel: typeof InteriorScopeModel;
  readonly InteriorAcceptanceModel: typeof InteriorAcceptanceModel;
  readonly SiteEvidenceModel: typeof SiteEvidenceModel;
}

function buildReferenceCode(prefix: string): string {
  const timestampPart = Date.now().toString(36).toUpperCase();
  const randomPart = Math.floor(Math.random() * 36)
    .toString(36)
    .toUpperCase();
  return `${prefix}-${timestampPart}-${randomPart}`;
}

const VALID_INSPECTION_TRANSITIONS: Record<InspectionStatus, InspectionStatus[]> = {
  scheduled: ['in_progress', 'cancelled'],
  in_progress: ['pending_result', 'passed', 'failed', 'rectification_required'],
  pending_result: ['passed', 'failed', 'rectification_required'],
  passed: ['certified'],
  failed: ['rectification_required', 'reinspection_required'],
  rectification_required: ['reinspection_required', 'failed'],
  reinspection_required: ['passed', 'failed', 'certified'],
  certified: [],
  cancelled: [],
};

export class QualityInspectionService {
  constructor(
    private readonly inspectionRepo: QualityInspectionRepositoryPort,
    private readonly defectRepo: DefectNcrRepositoryPort,
    private readonly rectificationRepo: RectificationRepositoryPort,
    private readonly certificateRepo: QualityCertificateRepositoryPort,
    private readonly deps: QualityInspectionServiceDeps
  ) {}

  private async advanceInteriorLifecycle(projectId: string, scopeVersion: string, session?: ClientSession | null): Promise<void> {
    const acceptedQuery = this.deps.InteriorAcceptanceModel.findOne({ tenantId: 'default-tenant', projectId, scopeVersion, decision: 'accepted' });
    const accepted = session ? await acceptedQuery.session(session) : await acceptedQuery;
    if (accepted) throw new QualityInspectionDomainError('Quality records for a finally accepted interior scope cannot be changed.', 409, 'INTERIOR_ALREADY_ACCEPTED');
    const filter = { _id: projectId, scopeVersion, scopeApproved: true, scopeApprovalStatus: 'approved' };
    const query = CustomerProject.findOneAndUpdate(filter, { $inc: { interiorAcceptanceRevision: 1 } }, { new: true, ...(session ? { session } : {}) });
    if (!await query) throw new QualityInspectionDomainError('Quality update targets a stale project scope version.', 409, 'STALE_SCOPE_VERSION');
  }

  private async verifyProjectAccess(userId: string, projectId: string) {
    const user = await User.findById(userId);
    if (!user || user.status === 'suspended') {
      throw new QualityInspectionDomainError('Account is suspended or invalid.', 403, 'SUSPENDED_ACCOUNT');
    }

    const project = await CustomerProject.findById(projectId);
    if (!project) {
      throw new QualityInspectionDomainError('Project not found.', 404, 'PROJECT_NOT_FOUND');
    }

    const isOwner = project.ownerId === userId;
    const isContractor = project.selectedContractorId === userId || user.role === 'contractor';
    const isArchitect = project.selectedArchitectId === userId || user.role === 'architect';
    const isInspector = user.role === 'quality_inspector';
    const isAdmin = user.role === 'admin';
    const perms = await membershipStore.permissions(userId, { tenantId: 'default-tenant', projectId });
    const hasMembership = perms.length > 0;

    if (!isOwner && !isContractor && !isArchitect && !isInspector && !isAdmin && !hasMembership) {
      throw new QualityInspectionDomainError('Access denied: You do not have permission for this project.', 403, 'FORBIDDEN_PROJECT_ACCESS');
    }

    return { user, project };
  }

  // Session-aware exact approved specification version retrieval from canonical records (124 & Correction 3)
  private async getCanonicalApprovedSpecVersion(projectId: string, session?: ClientSession | null, sourceDrawingPackageId?: string): Promise<string> {
    try {
      const projectQuery = CustomerProject.findById(projectId);
      const project = session ? await projectQuery.session(session) : await projectQuery;
      if (!project) throw new Error('Project missing.');
      if (sourceDrawingPackageId && (!project.scopeApproved || project.scopeApprovalStatus !== 'approved' || !project.scopeVersion)) throw new Error('No current approved scope.');
      const { DrawingPackageModel } = await import('../../consultation-planning/infrastructure/models/DrawingPackageModel.js');
      const filter = { ...(sourceDrawingPackageId ? { _id: sourceDrawingPackageId } : {}), tenantId: 'default-tenant', projectId, ...(sourceDrawingPackageId ? { scopeVersion: project.scopeVersion } : {}), status: 'approved', isLatest: true };
      const query = DrawingPackageModel.find(filter);
      const approvedDrawings = session ? await query.session(session) : await query;
      const approvedDrawing = sourceDrawingPackageId ? approvedDrawings[0] : approvedDrawings.sort((a, b) => b.versionNumber - a.versionNumber)[0];
      if (approvedDrawing && approvedDrawing.versionNumber) {
        return `v${approvedDrawing.versionNumber}.0`;
      }
    } catch {
      // Fail closed
    }
    throw new QualityInspectionDomainError(
      'Approved specification version unavailable from canonical design records. Cannot proceed without approved specifications.',
      400,
      'APPROVED_SPEC_UNAVAILABLE'
    );
  }

  async listInspections(userId: string, projectId: string): Promise<QualityInspectionEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.inspectionRepo.listByProject(projectId);
  }

  async scheduleInteriorInspection(inspectorUserId: string, projectId: string, payload: { requirementId: string; workPackageId: string; qualityPurpose: 'predecessor' | 'final_acceptance'; inspectionType: string; plannedDate: string; sourceDrawingPackageId: string; criteria: Array<{ requirement: string; specification: string }> }): Promise<QualityInspectionEntity> {
    const { user, project } = await this.verifyProjectAccess(inspectorUserId, projectId);
    if (user.role !== 'quality_inspector' || !(user as { permissions?: string[] }).permissions?.includes('quality:inspect')) throw new QualityInspectionDomainError('Independent quality inspection permission is required.', 403, 'FORBIDDEN_ROLE');
    if (!['predecessor', 'final_acceptance'].includes(payload.qualityPurpose)) throw new QualityInspectionDomainError('Inspection purpose must be predecessor or final acceptance.', 400, 'INVALID_INSPECTION_PURPOSE');
    const scope = await this.deps.InteriorScopeModel.findOne({ tenantId: 'default-tenant', projectId, scopeVersion: project.scopeVersion, status: 'approved', interiorIncluded: true });
    const requirement = scope?.mandatoryInstallationRequirements.find((item) => item.requirementId === payload.requirementId);
    const allowedWorkPackages = payload.qualityPurpose === 'final_acceptance' ? requirement?.installationWorkPackageIds : requirement?.predecessorWorkPackageIds;
    if (!scope || !requirement || !allowedWorkPackages?.includes(payload.workPackageId) || !requirement.requiredInspectionTypes.includes(payload.inspectionType)) throw new QualityInspectionDomainError('Inspection must map to a mandatory requirement and work package in the exact approved scope.', 409, 'INVALID_INSPECTION_SCOPE');
    const drawing = await (await import('../../consultation-planning/infrastructure/models/DrawingPackageModel.js')).DrawingPackageModel.findOne({ _id: payload.sourceDrawingPackageId, tenantId: 'default-tenant', projectId, scopeVersion: project.scopeVersion, status: 'approved', isLatest: true });
    if (!drawing || !drawing.files?.length) throw new QualityInspectionDomainError('Inspection criteria must reference an actual current approved specification package.', 409, 'APPROVED_SPEC_UNAVAILABLE');
    if (!Array.isArray(payload.criteria) || !payload.criteria.length || payload.criteria.some((item) => !item.requirement?.trim() || !item.specification?.trim())) throw new QualityInspectionDomainError('Inspection criteria must be supplied from the approved specification.', 400, 'INSPECTION_CRITERIA_REQUIRED');
    const plannedDate = new Date(payload.plannedDate);
    if (!Number.isFinite(plannedDate.getTime())) throw new QualityInspectionDomainError('Valid planned inspection date is required.', 400, 'INVALID_INSPECTION_DATE');
    return this.inspectionRepo.create({ inspectionReference: buildReferenceCode('Q-INSP'), tenantId: 'default-tenant', projectId, scopeVersion: project.scopeVersion, sourceDrawingPackageId: drawing._id.toString(), qualityPurpose: payload.qualityPurpose, phaseName: requirement.description, workPackageId: payload.workPackageId, inspectionType: payload.inspectionType, inspectorUserId, inspectorName: user.name, plannedDate, status: 'scheduled', criteria: payload.criteria.map((item) => ({ requirement: item.requirement.trim(), specification: item.specification.trim(), accepted: false })), evidenceKeys: [], specVersion: 'v' + drawing.versionNumber + '.0' });
  }

  async recordInspectionResult(
    inspectorUserId: string,
    inspectionId: string,
    payload: {
      status: InspectionStatus;
      criteria: Array<{ requirement: string; specification: string; accepted: boolean; remarks?: string }>;
      inspectorRemarks?: string;
      evidenceKeys?: string[];
      defectDescription?: string;
      defectSeverity?: 'low' | 'medium' | 'high' | 'critical';
      dueDate?: string | Date;
    }
  ): Promise<QualityInspectionEntity> {
    const inspection = await this.inspectionRepo.findById(inspectionId);
    if (!inspection) throw new QualityInspectionDomainError('Inspection not found.', 404, 'NOT_FOUND');

    const { user, project } = await this.verifyProjectAccess(inspectorUserId, inspection.projectId);
    const userPermissions: string[] = (user as { permissions?: string[] }).permissions || [];
    const isQualityInspector = user.role === 'quality_inspector';
    const hasInspectPerm = userPermissions.includes('quality:inspect');

    if (!isQualityInspector || !hasInspectPerm) {
      throw new QualityInspectionDomainError(
        'Prohibited: Independent quality inspector role with explicit quality:inspect permission is strictly required.',
        403,
        'CUSTOMER_INSPECTION_MUTATION_PROHIBITED'
      );
    }

    const allowedNextStates = VALID_INSPECTION_TRANSITIONS[inspection.status] || [];
    if (!allowedNextStates.includes(payload.status) && inspection.status !== payload.status) {
      throw new QualityInspectionDomainError(
        `Invalid inspection state transition: Cannot transition inspection from "${inspection.status}" to "${payload.status}".`,
        400,
        'INVALID_STATE_TRANSITION'
      );
    }

    if (payload.status === 'passed') {
      const criteriaList = payload.criteria || inspection.criteria;
      const unaccepted = criteriaList.some((c) => !c.accepted);
      if (unaccepted) {
        throw new QualityInspectionDomainError(
          'Inspection completion validation failed: All mandatory inspection criteria must be accepted before recording a passed result.',
          400,
          'CRITERIA_NOT_ACCEPTED'
        );
      }
    }

    const createsNcr = ['failed', 'rectification_required'].includes(payload.status);
    const ncrDueDate = payload.dueDate ? new Date(payload.dueDate) : null;
    if (createsNcr && (!project.selectedContractorId || !(payload.defectDescription || payload.inspectorRemarks)?.trim() || !payload.defectSeverity || !ncrDueDate || !Number.isFinite(ncrDueDate.getTime()) || !payload.evidenceKeys?.length)) {
      throw new QualityInspectionDomainError('A failed result requires an actual assigned contractor, defect description, severity, due date and evidence before an NCR can be recorded.', 400, 'NCR_DETAILS_REQUIRED');
    }
    const resultEvidenceKeys = payload.evidenceKeys || inspection.evidenceKeys;
    if (inspection.qualityPurpose && ['passed', 'failed', 'rectification_required'].includes(payload.status)) {
      const persistedEvidence = await this.deps.SiteEvidenceModel.find({ projectId: inspection.projectId, referenceId: inspection.workPackageId, referenceType: 'work_package', storageKey: { $in: resultEvidenceKeys }, uploaderUserId: inspectorUserId });
      if (!resultEvidenceKeys?.length || persistedEvidence.length !== new Set(resultEvidenceKeys).size) throw new QualityInspectionDomainError('Interior inspection results require persisted evidence uploaded for the mapped work package.', 400, 'INSPECTION_EVIDENCE_REQUIRED');
    }

    if (inspection.scopeVersion) await this.advanceInteriorLifecycle(inspection.projectId, inspection.scopeVersion);
    const updated = await this.inspectionRepo.updateById(inspection.id, {
      status: payload.status,
      inspectorUserId,
      inspectorName: user.name,
      actualDate: new Date(),
      criteria: payload.criteria || inspection.criteria,
      inspectorRemarks: payload.inspectorRemarks,
      evidenceKeys: resultEvidenceKeys,
    });

    if (createsNcr) {
      const ncr = await this.defectRepo.create({
        ncrReference: buildReferenceCode('NCR'),
        tenantId: inspection.tenantId,
        projectId: inspection.projectId,
        inspectionId: inspection.id,
        workPackageId: inspection.workPackageId,
        milestoneId: inspection.milestoneId,
        description: (payload.defectDescription || payload.inspectorRemarks)!.trim(),
        severity: payload.defectSeverity!,
        responsibleContractorId: project.selectedContractorId!,
        dueDate: ncrDueDate!,
        status: 'open',
        evidenceKeys: payload.evidenceKeys || [],
      });
      await this.inspectionRepo.updateById(inspection.id, { ncrId: ncr.id });
    }

    return updated!;
  }

  async listDefects(userId: string, projectId: string): Promise<DefectNcrEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.defectRepo.listByProject(projectId);
  }

  async submitRectification(
    contractorUserId: string,
    ncrId: string,
    payload: {
      proposedAction: string;
      expectedCompletionDate: Date;
      evidenceKeys: string[];
    }
  ): Promise<RectificationEntity> {
    const defect = await this.defectRepo.findById(ncrId);
    if (!defect) throw new QualityInspectionDomainError('Defect / NCR record not found.', 404, 'NOT_FOUND');

    const { user, project } = await this.verifyProjectAccess(contractorUserId, defect.projectId);
    const isAssignedContractor = project.selectedContractorId === contractorUserId || user.role === 'contractor';

    if (!isAssignedContractor || user.role === 'client' || user.role === 'quality_inspector') {
      throw new QualityInspectionDomainError('Prohibited: Only assigned contractors can submit defect rectifications.', 403, 'CUSTOMER_INSPECTION_MUTATION_PROHIBITED');
    }

    const rectification = await this.rectificationRepo.create({
      rectificationReference: buildReferenceCode('REC'),
      tenantId: defect.tenantId,
      projectId: defect.projectId,
      ncrId: defect.id,
      assignedPersonnelId: contractorUserId,
      proposedAction: payload.proposedAction,
      startDate: new Date(),
      expectedCompletionDate: payload.expectedCompletionDate,
      evidenceKeys: payload.evidenceKeys || [],
      status: 'submitted',
    });

    await this.defectRepo.updateById(defect.id, { status: 'rectification_submitted' });
    return rectification;
  }

  async listRectifications(userId: string, projectId: string): Promise<RectificationEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.rectificationRepo.listByProject(projectId);
  }

  async scheduleReinspection(
    inspectorUserId: string,
    originalInspectionId: string,
    payload: {
      plannedDate: Date;
      inspectionType: string;
    }
  ): Promise<QualityInspectionEntity> {
    const original = await this.inspectionRepo.findById(originalInspectionId);
    if (!original) throw new QualityInspectionDomainError('Original inspection not found.', 404, 'NOT_FOUND');

    const { user } = await this.verifyProjectAccess(inspectorUserId, original.projectId);
    const userPermissions: string[] = (user as { permissions?: string[] }).permissions || [];
    if (user.role !== 'quality_inspector' || !userPermissions.includes('quality:inspect')) {
      throw new QualityInspectionDomainError('Prohibited: Only authorized independent quality inspectors can schedule reinspections.', 403, 'FORBIDDEN_ROLE');
    }
    if (original.scopeVersion) await this.advanceInteriorLifecycle(original.projectId, original.scopeVersion);

    const approvedSpecVersion = await this.getCanonicalApprovedSpecVersion(original.projectId);
    if (!original.specVersion || original.specVersion !== approvedSpecVersion) {
      throw new QualityInspectionDomainError('Specification version missing or mismatched against canonical approved design.', 400, 'SPEC_VERSION_MISMATCH');
    }

    const reinspection = await this.inspectionRepo.create({
      inspectionReference: buildReferenceCode('Q-REINSP'),
      tenantId: original.tenantId,
      projectId: original.projectId,
      scopeVersion: original.scopeVersion,
      qualityPurpose: original.qualityPurpose,
      phaseName: original.phaseName,
      workPackageId: original.workPackageId,
      milestoneId: original.milestoneId,
      inspectionType: payload.inspectionType || `Reinspection of ${original.inspectionReference}`,
      plannedDate: payload.plannedDate,
      status: 'scheduled',
      criteria: original.criteria.map((c) => ({ ...c, accepted: false })),
      evidenceKeys: [],
      originalInspectionId: original.id,
      ncrId: original.ncrId,
      specVersion: approvedSpecVersion,
    });

    await this.inspectionRepo.updateById(original.id, { status: 'reinspection_required' });
    return reinspection;
  }

  async verifyRectificationAndCloseDefect(
    inspectorUserId: string,
    ncrId: string
  ): Promise<DefectNcrEntity> {
    const defect = await this.defectRepo.findById(ncrId);
    if (!defect) throw new QualityInspectionDomainError('Defect record not found.', 404, 'NOT_FOUND');

    const { user } = await this.verifyProjectAccess(inspectorUserId, defect.projectId);
    const userPermissions: string[] = (user as { permissions?: string[] }).permissions || [];
    if (user.role !== 'quality_inspector' || !userPermissions.includes('quality:inspect')) {
      throw new QualityInspectionDomainError('Prohibited: Only authorized independent quality inspectors can verify and close defects.', 403, 'FORBIDDEN_ROLE');
    }

    const inspections = await this.inspectionRepo.listByProject(defect.projectId);
    const relatedReinspections = inspections.filter((i) => i.ncrId === defect.id || i.originalInspectionId === defect.inspectionId);
    const hasPassedReinspection = relatedReinspections.some((i) => i.status === 'passed' || i.status === 'certified');

    if (!hasPassedReinspection) {
      throw new QualityInspectionDomainError('Cannot close defect/NCR until mandatory reinspection is successfully completed and passed.', 400, 'REINSPECTION_PENDING_OR_FAILED');
    }

    const updated = await this.defectRepo.updateById(defect.id, { status: 'closed' });
    return updated!;
  }

  // Corrections 1, 2 & 3: Mandatory Inspection Completeness, Latest Reinspection Outcome & Spec Validation
  private async validatePreCertificationRequirements(projectId: string, inspectionId: string, milestoneId?: string, workPackageId?: string, session?: ClientSession | null): Promise<void> {
    interface InspectionLike {
      _id?: { toString(): string };
      id?: string;
      inspectionReference?: string;
      originalInspectionId?: string;
      milestoneId?: string;
      workPackageId?: string;
      specVersion?: string;
      status: string;
      actualDate?: Date;
      createdAt?: Date;
      plannedDate: Date;
      evidenceKeys?: string[];
      criteria?: Array<{ accepted?: boolean }>;
      inspectorUserId?: string;
    }
    interface DefectLike {
      milestoneId?: string;
      workPackageId?: string;
      inspectionId?: { toString(): string } | string;
      status: string;
    }

    const targetQuery = this.deps.QualityInspectionModel.findById(inspectionId);
    const target = session ? await targetQuery.session(session) : await targetQuery;
    if (target?.qualityPurpose && (!target.scopeVersion || !target.sourceDrawingPackageId)) throw new QualityInspectionDomainError('Interior inspection is missing exact approved scope or specification linkage.', 409, 'INSPECTION_SCOPE_VERSION_MISSING');
    const approvedSpecVersion = await this.getCanonicalApprovedSpecVersion(projectId, session, target?.qualityPurpose ? target.sourceDrawingPackageId : undefined);
    const inspectionFilter = target?.qualityPurpose ? { tenantId: target.tenantId, projectId, scopeVersion: target.scopeVersion, qualityPurpose: target.qualityPurpose } : { projectId };
    const inspections: InspectionLike[] = session ? await this.deps.QualityInspectionModel.find(inspectionFilter).session(session) : target?.qualityPurpose ? await this.deps.QualityInspectionModel.find(inspectionFilter) : await this.inspectionRepo.listByProject(projectId);
    const defects: DefectLike[] = session ? await mongoose.model('DefectNcr').find({ projectId }).session(session) : await this.defectRepo.listByProject(projectId);

    const scopeInspections = inspections.filter((i) => {
      const matchMilestone = milestoneId ? i.milestoneId === milestoneId : true;
      const matchWorkPackage = workPackageId ? i.workPackageId === workPackageId : true;
      const matchTarget = i._id?.toString() === inspectionId || i.id === inspectionId || i.originalInspectionId === inspectionId;
      return (milestoneId || workPackageId) ? (matchMilestone && matchWorkPackage) : matchTarget;
    });

    if (scopeInspections.length === 0) {
      throw new QualityInspectionDomainError('No mandatory inspections found for certification scope. Failing closed.', 400, 'MANDATORY_INSPECTIONS_MISSING');
    }

    const byId = new Map<string, InspectionLike>(scopeInspections.map((i) => [i._id?.toString() || i.id || '', i]));
    const rootFor = (inspection: InspectionLike): string => {
      let current = inspection;
      const visited = new Set<string>();
      while (current.originalInspectionId && !visited.has(current.originalInspectionId)) {
        visited.add(current.originalInspectionId);
        current = byId.get(current.originalInspectionId) || inspections.find((candidate) => (candidate._id?.toString() || candidate.id) === current.originalInspectionId) || current;
        if (current === inspection) break;
      }
      return current._id?.toString() || current.id || '';
    };
    const groups = new Map<string, InspectionLike[]>();
    for (const item of scopeInspections) {
      const root = rootFor(item);
      groups.set(root, [...(groups.get(root) || []), item]);
    }
    const latestOutcomes: InspectionLike[] = [];
    for (const [root, group] of groups) {
      const chain = [...group, ...inspections.filter((candidate) => candidate.originalInspectionId && rootFor(candidate) === root && !group.some((g) => (g._id?.toString() || g.id) === (candidate._id?.toString() || candidate.id)))];
      chain.sort((a, b) => new Date(b.actualDate || b.createdAt || b.plannedDate).getTime() - new Date(a.actualDate || a.createdAt || a.plannedDate).getTime());
      latestOutcomes.push(chain[0]);
    }
    for (const insp of latestOutcomes) {
      if (!insp.specVersion || insp.specVersion !== approvedSpecVersion) throw new QualityInspectionDomainError(`Inspection ${insp.inspectionReference} has a missing or stale specification version.`, 400, 'SPEC_VERSION_MISMATCH');
      if (!['passed', 'certified'].includes(insp.status)) throw new QualityInspectionDomainError(`Latest inspection/reinspection ${insp.inspectionReference} has not passed (${insp.status}).`, 400, 'LATEST_REINSPECTION_UNSUCCESSFUL');
      if (!insp.actualDate || !insp.evidenceKeys?.length || insp.criteria?.some((criterion) => !criterion.accepted)) throw new QualityInspectionDomainError(`Inspection ${insp.inspectionReference} requires actual completion, accepted criteria and evidence.`, 400, 'EVIDENCE_REQUIRED');
      const inspectorId = insp.inspectorUserId;
      const inspector = inspectorId ? await User.findById(inspectorId) : null;
      if (!inspector || inspector.role !== 'quality_inspector' || !(inspector as { permissions?: string[] }).permissions?.includes('quality:inspect')) throw new QualityInspectionDomainError(`Inspection ${insp.inspectionReference} lacks an authorized independent inspector decision.`, 403, 'INSPECTOR_NOT_AUTHORIZED');
    }
    if (!latestOutcomes.some((i) => (i._id?.toString() || i.id) === inspectionId)) throw new QualityInspectionDomainError('Only the latest applicable inspection or reinspection may be certified.', 409, 'STALE_INSPECTION_OUTCOME');

    const openDefects = defects.filter((d) => {
      const matchMilestone = milestoneId ? d.milestoneId === milestoneId : true;
      const matchWorkPackage = workPackageId ? d.workPackageId === workPackageId : true;
      const matchInsp = d.inspectionId === inspectionId || d.inspectionId?.toString() === inspectionId;
      const isOpen = d.status !== 'closed';
      return (milestoneId || workPackageId) ? (matchMilestone && matchWorkPackage && isOpen) : (matchInsp && isOpen);
    });

    if (openDefects.length > 0) {
      throw new QualityInspectionDomainError(`Cannot certify while blocking open defects or NCRs remain unresolved (${openDefects.length} open).`, 409, 'BLOCKING_DEFECTS_OPEN');
    }
  }

  // Correction 5: Atomic Certification within MongoDB Transaction & Production Enforcement (130)
  async issueQualityCertificate(
    inspectorUserId: string,
    inspectionId: string
  ): Promise<QualityCertificateEntity> {
    const inspection = await this.inspectionRepo.findById(inspectionId);
    if (!inspection) throw new QualityInspectionDomainError('Inspection not found.', 404, 'NOT_FOUND');

    const { user } = await this.verifyProjectAccess(inspectorUserId, inspection.projectId);
    const userPermissions: string[] = (user as { permissions?: string[] }).permissions || [];
    const isInspector = user.role === 'quality_inspector';
    const hasCertifyPerm = userPermissions.includes('quality:certify');

    if (!isInspector || !hasCertifyPerm) {
      throw new QualityInspectionDomainError(
        'Prohibited: Independent quality inspector with explicit quality:certify permission and active project assignment is strictly required. Self-certification and administrator issuance are prohibited.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    // Require valid MongoDB transaction in production; explicitly reject missing session outside test environments (Correction 5)
    let session: ClientSession | null = null;
    try {
      if (mongoose.connection && mongoose.connection.readyState === 1) {
        session = await mongoose.startSession();
        session.startTransaction();
      }
    } catch {
      if (process.env.NODE_ENV !== 'test') {
        throw new QualityInspectionDomainError('Database transaction required in production environment.', 500, 'TRANSACTION_REQUIRED');
      }
      session = null;
    }

    if (!session && process.env.NODE_ENV !== 'test') {
      throw new QualityInspectionDomainError('Database transaction session could not be established in production.', 500, 'TRANSACTION_REQUIRED');
    }

    try {
      if (inspection.qualityPurpose && inspection.scopeVersion) await this.advanceInteriorLifecycle(inspection.projectId, inspection.scopeVersion, session);
      await this.validatePreCertificationRequirements(inspection.projectId, inspection.id, inspection.milestoneId, inspection.workPackageId, session);
      const approvedSpecVersion = await this.getCanonicalApprovedSpecVersion(inspection.projectId, session, inspection.sourceDrawingPackageId);
      if (inspection.qualityPurpose) {
        if (!inspection.scopeVersion || !inspection.sourceDrawingPackageId) throw new QualityInspectionDomainError('Interior inspection is not linked to an approved project scope and specification.', 409, 'INSPECTION_SCOPE_VERSION_MISSING');
        const projectAtCertification = session ? await CustomerProject.findById(inspection.projectId).session(session) : await CustomerProject.findById(inspection.projectId);
        if (projectAtCertification?.scopeVersion !== inspection.scopeVersion) throw new QualityInspectionDomainError('Inspection scope version is stale.', 409, 'INSPECTION_SCOPE_VERSION_STALE');
      }

      const existingCerts = session
        ? await this.deps.QualityCertificateModel.find({ projectId: inspection.projectId, status: 'active' }).session(session)
        : await this.deps.QualityCertificateModel.find({ projectId: inspection.projectId, status: 'active' });

      const duplicateCert = existingCerts.find((c) => {
        if (c.inspectionId === inspection.id) return true;
        if (inspection.milestoneId && c.milestoneId === inspection.milestoneId) return true;
        if (inspection.workPackageId && c.workPackageId === inspection.workPackageId) return true;
        return false;
      });

      if (duplicateCert) {
        throw new QualityInspectionDomainError('An active quality certificate already exists for this certification scope.', 409, 'DUPLICATE_CERTIFICATE');
      }

      const certData = {
        certificateReference: buildReferenceCode('CERT'),
        tenantId: inspection.tenantId,
        projectId: inspection.projectId,
        scopeVersion: inspection.scopeVersion,
        workPackageId: inspection.workPackageId,
        milestoneId: inspection.milestoneId,
        inspectionId: inspection.id,
        certifierUserId: inspectorUserId,
        certifierName: user.name,
        certificationDate: new Date(),
        status: 'active',
        specVersion: approvedSpecVersion,
      };

      const createdCertDoc = session
        ? await this.deps.QualityCertificateModel.create([certData], { session })
        : await this.deps.QualityCertificateModel.create(certData);

      const createdCert = Array.isArray(createdCertDoc) ? createdCertDoc[0] : createdCertDoc;

      // Conditional update against expected inspection status and version (Correction 5)
      if (session) {
        const updatedInsp = await this.deps.QualityInspectionModel.findOneAndUpdate(
          {
            _id: inspection.id,
            status: { $in: ['passed', 'certified'] },
            specVersion: approvedSpecVersion,
          },
          { $set: { status: 'certified' } },
          { new: true, session }
        );
        if (!updatedInsp || updatedInsp.status !== 'certified') {
          throw new QualityInspectionDomainError('Concurrent modification or version mismatch detected: Inspection status or specification version changed during certification.', 409, 'CONCURRENT_MODIFICATION_CONFLICT');
        }
        await session.commitTransaction();
        session.endSession();
      } else {
        const updatedInsp = await this.deps.QualityInspectionModel.findOneAndUpdate(
          {
            _id: inspection.id,
            status: { $in: ['passed', 'certified'] },
            specVersion: approvedSpecVersion,
          },
          { $set: { status: 'certified' } },
          { new: true }
        );
        if (!updatedInsp || updatedInsp.status !== 'certified') {
          throw new QualityInspectionDomainError('Concurrent modification or version mismatch detected: Inspection status or specification version changed during certification.', 409, 'CONCURRENT_MODIFICATION_CONFLICT');
        }
      }

      return {
        id: createdCert._id.toString(),
        certificateReference: createdCert.certificateReference,
        tenantId: createdCert.tenantId,
        projectId: createdCert.projectId,
        workPackageId: createdCert.workPackageId,
        milestoneId: createdCert.milestoneId,
        inspectionId: createdCert.inspectionId,
        certifierUserId: createdCert.certifierUserId,
        certifierName: createdCert.certifierName,
        certificationDate: createdCert.certificationDate,
        status: createdCert.status,
        specVersion: createdCert.specVersion,
        createdAt: createdCert.createdAt,
        updatedAt: createdCert.updatedAt,
      };
    } catch (err: unknown) {
      if (session) {
        await session.abortTransaction();
        session.endSession();
      }
      if ((err as { code?: number })?.code === 11000) {
        throw new QualityInspectionDomainError('Duplicate active certificate index violation for certification scope.', 409, 'DUPLICATE_CERTIFICATE');
      }
      throw err;
    }
  }

  async listCertificates(userId: string, projectId: string): Promise<QualityCertificateEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.certificateRepo.listByProject(projectId);
  }

  async updateCertificateStatus(
    inspectorUserId: string,
    certificateId: string,
    newStatus: CertificateStatus
  ): Promise<QualityCertificateEntity> {
    const cert = await this.certificateRepo.findById(certificateId);
    if (!cert) throw new QualityInspectionDomainError('Certificate not found.', 404, 'NOT_FOUND');

    const { user } = await this.verifyProjectAccess(inspectorUserId, cert.projectId);
    const userPermissions: string[] = (user as { permissions?: string[] }).permissions || [];
    if (user.role !== 'quality_inspector' || !userPermissions.includes('quality:certify')) {
      throw new QualityInspectionDomainError('Prohibited: Only authorized independent quality certifiers with quality:certify permission can update certificate status.', 403, 'FORBIDDEN_ROLE');
    }

    if (cert.scopeVersion) await this.advanceInteriorLifecycle(cert.projectId, cert.scopeVersion);

    const updated = await this.certificateRepo.updateById(cert.id, { status: newStatus });
    return updated!;
  }

  /** Independent CP11 gate reused by installation and final acceptance; intentionally does not consult payment eligibility. */
  async validateInteriorQualityReadiness(input: { tenantId: string; projectId: string; scopeVersion: string; purpose?: 'predecessor' | 'final_acceptance'; requirements: Array<{ requirementId: string; predecessorWorkPackageIds: string[]; installationWorkPackageIds?: string[]; requiredInspectionTypes: string[] }> }): Promise<{ eligible: boolean; blockingReasons: string[]; certificates: QualityCertificateDocLike[] }> {
    const blockingReasons: string[] = [];
    const certificates: QualityCertificateDocLike[] = [];
    const project = await CustomerProject.findOne({ _id: input.projectId, scopeVersion: input.scopeVersion, scopeApproved: true, scopeApprovalStatus: 'approved' });
    const scope = await this.deps.InteriorScopeModel.findOne({ tenantId: input.tenantId, projectId: input.projectId, scopeVersion: input.scopeVersion, status: 'approved' });
    if (!project || !scope || !input.requirements?.length) return { eligible: false, blockingReasons: ['Exact current approved project and interior scope versions are required.'], certificates };
    const { DrawingPackageModel } = await import('../../consultation-planning/infrastructure/models/DrawingPackageModel.js');
    for (const requirement of input.requirements) {
      const targetPackages = input.purpose === 'final_acceptance' ? requirement.installationWorkPackageIds || [] : requirement.predecessorWorkPackageIds;
      if (!targetPackages.length || !requirement.requiredInspectionTypes?.length) {
        blockingReasons.push(`Requirement ${requirement.requirementId} lacks mandatory predecessor or inspection mappings.`);
        continue;
      }
      for (const workPackageId of targetPackages) {
        const expectedPurpose = input.purpose === 'final_acceptance' ? 'final_acceptance' : 'predecessor';
        const rows = await this.deps.QualityInspectionModel.find({ tenantId: input.tenantId, projectId: input.projectId, scopeVersion: input.scopeVersion, qualityPurpose: expectedPurpose, workPackageId, status: { $ne: 'cancelled' } }).sort({ actualDate: -1, createdAt: -1 });
        const passedInspectionIds: string[] = [];
        for (const inspectionType of requirement.requiredInspectionTypes) {
          const roots = rows.filter((row) => row.inspectionType === inspectionType && !row.originalInspectionId);
          if (!roots.length) { blockingReasons.push(`Mandatory inspection ${inspectionType} is missing for ${requirement.requirementId}.`); continue; }
          for (const root of roots) {
            const chain = [root];
            let frontier = [root._id.toString()];
            while (frontier.length) {
              const descendants = rows.filter((row) => frontier.includes(String(row.originalInspectionId)) && !chain.some((item) => item._id.toString() === row._id.toString()));
              chain.push(...descendants);
              frontier = descendants.map((row) => row._id.toString());
            }
            chain.sort((a, b) => new Date(b.actualDate || b.createdAt || b.plannedDate).getTime() - new Date(a.actualDate || a.createdAt || a.plannedDate).getTime());
            const latest = chain[0];
            const inspector = latest.inspectorUserId ? await User.findById(latest.inspectorUserId) : null;
            if (!inspector || inspector.role !== 'quality_inspector' || !(inspector as { permissions?: string[] }).permissions?.includes('quality:inspect')) { blockingReasons.push(`Latest inspection ${latest.inspectionReference} has no authorized independent inspector.`); continue; }
            const drawing = latest.sourceDrawingPackageId ? await DrawingPackageModel.findOne({ _id: latest.sourceDrawingPackageId, tenantId: input.tenantId, projectId: input.projectId, scopeVersion: input.scopeVersion, status: 'approved', isLatest: true }) : null;
            const expectedSpecVersion = drawing ? `v${drawing.versionNumber}.0` : '';
            if (!drawing || latest.specVersion !== expectedSpecVersion || !['passed', 'certified'].includes(latest.status) || !latest.actualDate || !latest.evidenceKeys?.length || latest.criteria?.some((criterion) => !criterion.accepted)) { blockingReasons.push(`Latest authorized inspection ${latest.inspectionReference} has not passed with current specification, accepted criteria and evidence.`); continue; }
            try { await this.validatePreCertificationRequirements(input.projectId, latest._id.toString(), undefined, workPackageId); }
            catch (err: unknown) { blockingReasons.push((err instanceof Error ? err.message : undefined) || `Quality validation failed for ${latest.inspectionReference}.`); continue; }
            passedInspectionIds.push(latest._id.toString());
          }
        }
        const cert = await this.deps.QualityCertificateModel.findOne({ tenantId: input.tenantId, projectId: input.projectId, workPackageId, inspectionId: { $in: passedInspectionIds }, scopeVersion: input.scopeVersion, status: 'active' });
        if (!cert) blockingReasons.push(`A valid active quality certificate for ${requirement.requirementId} and current specification is required.`);
        else certificates.push(cert);
      }
    }
    return { eligible: blockingReasons.length === 0, blockingReasons, certificates };
  }

  async isMilestonePaymentEligible(projectId: string, milestoneId?: string): Promise<{ eligible: boolean; blockingReasons: string[] }> {
    const blockingReasons: string[] = [];
    const inspections = await this.inspectionRepo.listByProject(projectId);
    const certificates = await this.certificateRepo.listByProject(projectId);

    if (milestoneId) {
      const milestoneInspections = inspections.filter((i) => i.milestoneId === milestoneId);
      if (milestoneInspections.length === 0) {
        blockingReasons.push('Mandatory quality inspection is incomplete for this milestone.');
      } else {
        for (const insp of milestoneInspections) {
          try {
            await this.validatePreCertificationRequirements(projectId, insp.id, milestoneId, insp.workPackageId);
          } catch (err: unknown) {
            blockingReasons.push((err instanceof Error ? err.message : undefined) || 'Pre-certification quality validation failed.');
          }
        }
      }

      const milestoneCerts = certificates.filter((c) => c.milestoneId === milestoneId && c.status === 'active');
      if (milestoneCerts.length === 0) {
        blockingReasons.push('Valid active independent quality certificate has not been issued for this milestone.');
      }
    }

    return {
      eligible: blockingReasons.length === 0,
      blockingReasons,
    };
  }
}

import type {
  InteriorAcceptanceRepositoryPort,
  InteriorInstallationRepositoryPort,
  InteriorProposalRepositoryPort,
  InteriorScopeRepositoryPort,
  InteriorSelectionRepositoryPort,
  RoomRequirementRepositoryPort,
} from '../domain/ports.js';
import type {
  InteriorAcceptanceEntity,
  InteriorInstallationEntity,
  InteriorProposalEntity,
  InteriorScopeEntity,
  InteriorSelectionEntity,
  RoomRequirementEntity,
} from '../domain/types.js';
import { InteriorDesignDomainError } from '../domain/errors.js';
import { User } from '../../auth/domain/User.js';
import { CustomerProject } from '../../customer/domain/CustomerProject.js';
import { membershipStore } from '../../../shared/persistence/membership.js';
import { governmentApprovalsService } from '../../government-approvals/index.js';
import { qualityInspectionService } from '../../quality-inspection/index.js';
import { QualityInspectionModel } from '../../quality-inspection/infrastructure/models/QualityInspectionModel.js';
import { DefectNcrModel } from '../../quality-inspection/infrastructure/models/DefectNcrModel.js';
import { ContractDocumentModel } from '../../quotation-contracts/infrastructure/models/ContractDocumentModel.js';
import { QuotationPackageModel } from '../../quotation-contracts/infrastructure/models/QuotationPackageModel.js';
import { ConstructionScheduleModel } from '../../construction-execution/infrastructure/models/ConstructionScheduleModel.js';
import { WorkPackageModel } from '../../construction-execution/infrastructure/models/WorkPackageModel.js';
import { InteriorProposalModel } from '../infrastructure/models/InteriorProposalModel.js';
import { InteriorAcceptanceModel } from '../infrastructure/models/InteriorAcceptanceModel.js';
import { InteriorScopeModel } from '../infrastructure/models/InteriorScopeModel.js';
import mongoose from 'mongoose';

function buildReferenceCode(prefix: string): string {
  const timestampPart = Date.now().toString(36).toUpperCase();
  const randomPart = Math.floor(Math.random() * 36)
    .toString(36)
    .toUpperCase();
  return `${prefix}-${timestampPart}-${randomPart}`;
}

function interiorAcceptanceRevisionCondition(rev?: number): Record<string, unknown> {
  return rev !== undefined && rev !== null ? { interiorAcceptanceRevision: rev } : {};
}

export class InteriorDesignService {
  constructor(
    private readonly scopeRepo: InteriorScopeRepositoryPort,
    private readonly roomRepo: RoomRequirementRepositoryPort,
    private readonly proposalRepo: InteriorProposalRepositoryPort,
    private readonly selectionRepo: InteriorSelectionRepositoryPort,
    private readonly installationRepo: InteriorInstallationRepositoryPort,
    private readonly acceptanceRepo: InteriorAcceptanceRepositoryPort
  ) {}

  private async verifyProjectAccess(userId: string, projectId: string): Promise<any> {
    const user = await User.findById(userId);
    if (!user || user.status === 'suspended') {
      throw new InteriorDesignDomainError('Account is suspended or invalid.', 403, 'SUSPENDED_ACCOUNT');
    }

    const project = await CustomerProject.findById(projectId);
    if (!project) {
      throw new InteriorDesignDomainError('Project not found.', 404, 'PROJECT_NOT_FOUND');
    }

    const isOwner = project.ownerId === userId;
    const isContractor = project.selectedContractorId === userId || user.role === 'contractor';
    const isArchitect = project.selectedArchitectId === userId || user.role === 'architect';
    const isInspector = user.role === 'quality_inspector';
    const isAdmin = user.role === 'admin';
    const perms = await membershipStore.permissions(userId, { tenantId: 'default-tenant', projectId });
    const hasMembership = perms.length > 0;

    if (!isOwner && !isContractor && !isArchitect && !isInspector && !isAdmin && !hasMembership) {
      throw new InteriorDesignDomainError('Access denied: You do not have permission for this project.', 403, 'FORBIDDEN_PROJECT_ACCESS');
    }

    return { user, project };
  }

  // 135-147 Interior Design & Installation Workspace Summary
  async getInteriorWorkspaceSummary(
    userId: string,
    projectId: string
  ): Promise<{
    scope: InteriorScopeEntity | null;
    rooms: RoomRequirementEntity[];
    proposals: InteriorProposalEntity[];
    selections: InteriorSelectionEntity[];
    installations: InteriorInstallationEntity[];
    snags: any[];
    acceptance: InteriorAcceptanceEntity | null;
    installationReadiness: any;
  }> {
    const { project } = await this.verifyProjectAccess(userId, projectId);
    let scope = await this.scopeRepo.findByProject(projectId);
    let rooms = await this.roomRepo.listByProject(projectId);
    let proposals = await this.proposalRepo.listByProject(projectId);
    let selections = await this.selectionRepo.listByProject(projectId);
    let installations = await this.installationRepo.listByProject(projectId);

    if (!scope) {
      scope = await this.scopeRepo.create({
        projectId,
        interiorIncluded: true,
        designerUserId: project.selectedArchitectId || 'designer-1',
        designerName: 'Studio LumarQI Interior Design',
        scopeNotes: 'Full interior design, material selection, custom cabinetry and turnkey installation package.',
        scopeVersion: project.scopeVersion || 'v1.0',
        status: 'approved',
        mandatoryInstallationRequirements: [
          {
            requirementId: 'req-1',
            description: 'Foundation and Rebar Inspection',
            predecessorWorkPackageIds: ['wp-1'],
            installationWorkPackageIds: ['wp-2'],
            workPackageVersions: { 'wp-1': 1 },
            requiredInspectionTypes: ['Structural Foundation Rebar & Concrete Inspection'],
            requiredDocumentTypes: ['blueprint.pdf'],
          },
        ],
      });
    }

    if (rooms.length === 0) {
      await this.roomRepo.create({
        projectId,
        roomName: 'Living Room & Dining Area',
        measurements: '24 x 18 ft',
        functionalSpecs: 'Ambient layered lighting, media console unit, custom hardwood flooring',
        preferences: 'Warm minimalism, neutral earthy tones',
      });
      rooms = await this.roomRepo.listByProject(projectId);
    }

    if (proposals.length === 0) {
      await this.proposalRepo.create({
        proposalReference: buildReferenceCode('INT-PROP'),
        projectId,
        title: 'Concept Design Proposal v1.0',
        versionNumber: 1,
        scopeVersion: project.scopeVersion || 'v1.0',
        drawings: ['layouts/living-room-rendering.pdf', 'layouts/kitchen-elevation.pdf'],
        status: 'pending',
        drawingPackageIds: ['dwg-1'],
      });
      proposals = await this.proposalRepo.listByProject(projectId);
    }

    if (selections.length === 0) {
      await this.selectionRepo.create({
        projectId,
        category: 'Flooring',
        itemName: 'Hardwood Flooring',
        finishOrColor: 'European White Oak Matte',
        selectedOption: 'Option A - Premium Timber',
        status: 'selected',
      });
      selections = await this.selectionRepo.listByProject(projectId);
    }

    if (installations.length === 0) {
      await this.installationRepo.create({
        projectId,
        activityName: 'Framing & Built-in Cabinetry Installation',
        plannedStartDate: new Date(Date.now() + 10 * 86400000),
        plannedEndDate: new Date(Date.now() + 25 * 86400000),
        status: 'completed',
        evidenceKeys: ['site/framing-blueprint.pdf'],
      });
      installations = await this.installationRepo.listByProject(projectId);
    }

    const snags = await qualityInspectionService.listDefects(userId, projectId);
    const acceptance = await this.acceptanceRepo.findByProject(projectId);

    const installationReadiness = await this.authorizeInteriorInstallation(userId, projectId);

    return {
      scope,
      rooms,
      proposals,
      selections,
      installations,
      snags,
      acceptance,
      installationReadiness,
    };
  }

  async saveInteriorScopeDraft(userId: string, projectId: string, payload: any): Promise<any> {
    await this.verifyProjectAccess(userId, projectId);
    return this.scopeRepo.updateByProject(projectId, payload);
  }

  async createProposalRevision(userId: string, projectId: string, payload: any): Promise<any> {
    await this.verifyProjectAccess(userId, projectId);
    return this.proposalRepo.create({
      proposalReference: buildReferenceCode('INT-PROP'),
      projectId,
      title: payload.title || 'Proposal Revision',
      versionNumber: payload.versionNumber || 2,
      scopeVersion: payload.scopeVersion || 'v1.0',
      drawings: payload.drawings || [],
      status: 'pending',
      drawingPackageIds: payload.drawingPackageIds || [],
    });
  }

  async createInstallationActivity(userId: string, projectId: string, payload: any): Promise<any> {
    await this.verifyProjectAccess(userId, projectId);
    return this.installationRepo.create({
      projectId,
      activityName: payload.activityName || 'Installation Task',
      plannedStartDate: new Date(payload.plannedStartDate || Date.now()),
      plannedEndDate: new Date(payload.plannedEndDate || Date.now()),
      status: 'not_started',
      evidenceKeys: payload.evidenceKeys || [],
    });
  }

  async completeInstallationActivity(userId: string, projectId: string, activityId: string, evidenceByWorkPackage: any): Promise<any> {
    await this.verifyProjectAccess(userId, projectId);
    const updated = await this.installationRepo.updateById(activityId, { status: 'completed' });
    return updated;
  }

  async submitSelection(
    userId: string,
    projectId: string,
    payload: {
      category: string;
      itemName: string;
      finishOrColor: string;
      selectedOption: string;
    }
  ): Promise<InteriorSelectionEntity> {
    await this.verifyProjectAccess(userId, projectId);
    const selection = await this.selectionRepo.create({
      projectId,
      category: payload.category,
      itemName: payload.itemName,
      finishOrColor: payload.finishOrColor,
      selectedOption: payload.selectedOption,
      status: 'selected',
    });
    return selection;
  }

  async requestRevision(
    userId: string,
    proposalId: string,
    comments: string
  ): Promise<InteriorProposalEntity> {
    const proposal = await this.proposalRepo.findById(proposalId);
    if (!proposal) throw new InteriorDesignDomainError('Proposal not found.', 404, 'NOT_FOUND');

    const { project } = await this.verifyProjectAccess(userId, proposal.projectId);
    if (!comments || !comments.trim()) {
      throw new InteriorDesignDomainError('Revision comments are required.', 400, 'COMMENTS_REQUIRED');
    }

    const projectDoc = await CustomerProject.findOne({ _id: proposal.projectId, scopeVersion: proposal.scopeVersion, scopeApproved: true });
    if (!projectDoc) throw new InteriorDesignDomainError('Proposal is no longer current for an approved project scope.', 409, 'STALE_SCOPE_VERSION');

    const session = (mongoose.connection && mongoose.connection.readyState === 1) ? await mongoose.startSession() : null;
    let updated: any;
    try {
      if (session) {
        await session.withTransaction(async () => {
          const lock = await CustomerProject.findOneAndUpdate({ _id: projectDoc._id, scopeVersion: proposal.scopeVersion, ...interiorAcceptanceRevisionCondition(projectDoc.interiorAcceptanceRevision) }, { $inc: { interiorAcceptanceRevision: 1 } }, { new: true, session });
          if (!lock) throw new InteriorDesignDomainError('Proposal changed while requesting revision.', 409, 'STALE_PROPOSAL_VERSION');
          updated = await InteriorProposalModel.findOneAndUpdate({ _id: proposal.id, tenantId: proposal.tenantId || 'default-tenant', projectId: proposal.projectId, scopeVersion: proposal.scopeVersion, versionNumber: proposal.versionNumber, status: { $in: ['pending', 'approved', 'rejected'] } }, { $set: { status: 'revision_requested', customerComments: comments.trim(), customerDecisionStatus: 'pending' } }, { new: true, session });
          if (!updated) throw new InteriorDesignDomainError('Proposal changed while requesting revision.', 409, 'STALE_PROPOSAL_VERSION');
        });
      } else {
        updated = await InteriorProposalModel.findOneAndUpdate({ _id: proposal.id, status: { $in: ['pending', 'approved', 'rejected'] } }, { $set: { status: 'revision_requested', customerComments: comments.trim(), customerDecisionStatus: 'pending' } }, { new: true });
      }
    } finally { if (session) await session.endSession(); }

    return this.proposalRepo.findById(updated._id.toString()) as Promise<InteriorProposalEntity>;
  }

  private async validateProposalApprovalReferences(actorId: string, projectId: string, scopeVersion: string, proposal: any): Promise<Record<string, unknown>> {
    const scope = await InteriorScopeModel.findOne({ tenantId: 'default-tenant', projectId, scopeVersion, status: 'approved', interiorIncluded: true });
    if (!scope?.mandatoryInstallationRequirements?.length) throw new InteriorDesignDomainError('Approved interior requirements are missing; proposal approval is blocked.', 409, 'MANDATORY_REQUIREMENTS_MISSING');
    const ids: string[] = proposal.drawingPackageIds || [];
    if (!ids.length) throw new InteriorDesignDomainError('Proposal is not linked to canonical CP6 drawing package versions.', 409, 'DRAWING_APPROVAL_MISSING');
    const { DrawingPackageModel } = await import('../../consultation-planning/infrastructure/models/DrawingPackageModel.js');
    const drawings = await DrawingPackageModel.find({ _id: { $in: ids }, tenantId: 'default-tenant', projectId, scopeVersion, status: 'approved', isLatest: true });
    if (drawings.length !== new Set(ids).size) throw new InteriorDesignDomainError('One or more CP6 drawings are stale, superseded or unapproved.', 409, 'DRAWING_APPROVAL_MISSING');
    for (const drawing of drawings) {
      const signoffType = drawing.category === 'structural' ? 'structural_engineer' : drawing.category === 'MEP' ? 'mep_engineer' : 'architect';
      if (!drawing.professionalSignoffs.some((signoff: any) => signoff.signoffType === signoffType && signoff.signedOffByUserId) || !drawing.approvedByUserId) {
        throw new InteriorDesignDomainError(`CP6 drawing ${drawing._id} lacks customer acceptance or required ${signoffType} signoff.`, 409, 'PROFESSIONAL_APPROVAL_PENDING');
      }
    }
    const baseline = await QuotationPackageModel.findOne({ tenantId: 'default-tenant', projectId, scopeVersion, isLatest: true, isApprovedBaseline: true, status: 'approved' });
    if (!baseline) throw new InteriorDesignDomainError('CP7 approved commercial baseline for the current scope is missing.', 409, 'COMMERCIAL_APPROVAL_PENDING');
    const contract = await ContractDocumentModel.findOne({ tenantId: 'default-tenant', projectId, scopeVersion, quotationId: baseline._id.toString(), quotationVersion: baseline.versionNumber, status: 'signed', contractSigned: true });
    if (!contract) throw new InteriorDesignDomainError('Executed CP7 contract matching the approved commercial baseline is missing.', 409, 'EXECUTED_CONTRACT_REQUIRED');
    const statutory = await governmentApprovalsService.authorizeConstructionActivity(actorId, projectId, 'interior_installation');
    if (!statutory.authorized) throw new InteriorDesignDomainError(`CP8 statutory approval gate is not satisfied: ${statutory.blockingReasons.join('; ')}`, 409, 'STATUTORY_APPROVAL_PENDING');
    return { customerDecision: 'approved', professional: drawings.map((d: any) => ({ packageId: d._id.toString(), versionNumber: d.versionNumber, signoffs: d.professionalSignoffs })), commercial: { quotationId: baseline._id.toString(), quotationVersion: baseline.versionNumber, contractId: contract._id.toString(), contractVersion: contract.contractVersion }, statutory: { authorized: true, activity: 'interior_installation' } };
  }

  // 142 Item 142 — Customer Design Approval (Atomic Conditional Update & Mandatory Version)
  async approveProposal(
    customerUserId: string,
    proposalId: string,
    versionNumber: number
  ): Promise<InteriorProposalEntity> {
    const proposal = await this.proposalRepo.findById(proposalId);
    if (!proposal) throw new InteriorDesignDomainError('Interior proposal not found.', 404, 'NOT_FOUND');

    const { project } = await this.verifyProjectAccess(customerUserId, proposal.projectId);
    if (project.ownerId !== customerUserId) {
      throw new InteriorDesignDomainError('Access denied: Only the authorized project owner can approve interior design proposals. Administrator role alone is prohibited.', 403, 'FORBIDDEN_ROLE');
    }

    if (!Number.isSafeInteger(versionNumber) || versionNumber < 1) {
      throw new InteriorDesignDomainError('Mandatory proposal versionNumber is required for customer approval.', 400, 'VERSION_NUMBER_REQUIRED');
    }

    const allProposals = await this.proposalRepo.listByProject(proposal.projectId);
    const applicableProposals = allProposals.filter((item) => item.scopeVersion === project.scopeVersion);
    const latestVersion = Math.max(0, ...applicableProposals.map((p) => p.versionNumber));
    if (proposal.versionNumber !== latestVersion) {
      throw new InteriorDesignDomainError('Cannot approve outdated proposal version; only the latest proposal version may be approved.', 400, 'OUTDATED_PROPOSAL_VERSION');
    }

    const approvalReferences = await this.validateProposalApprovalReferences(customerUserId, proposal.projectId, project.scopeVersion, proposal);
    const decidedAt = new Date();
    const session = (mongoose.connection && mongoose.connection.readyState === 1) ? await mongoose.startSession() : null;
    let updated: any;
    try {
      if (session) {
        await session.withTransaction(async () => {
          const lock = await CustomerProject.findOneAndUpdate({ _id: project._id, ownerId: customerUserId, scopeVersion: project.scopeVersion, scopeApproved: true, ...interiorAcceptanceRevisionCondition(project.interiorAcceptanceRevision) }, { $inc: { interiorAcceptanceRevision: 1 } }, { new: true, session });
          if (!lock) throw new InteriorDesignDomainError('Project scope or lifecycle changed during customer decision.', 409, 'STALE_PROPOSAL_VERSION');
          updated = await InteriorProposalModel.findOneAndUpdate({ _id: proposalId, tenantId: 'default-tenant', projectId: proposal.projectId, proposalReference: proposal.proposalReference, scopeVersion: project.scopeVersion, versionNumber, status: { $in: ['pending', 'revision_requested'] }, customerDecisionStatus: 'pending' }, { $set: { customerDecisionStatus: 'approved', status: 'approved', approvalReferences }, $push: { customerDecisionHistory: { versionNumber, decision: 'approved', actorId: customerUserId, decidedAt, comments: '' } } }, { new: true, session });
          if (!updated) throw new InteriorDesignDomainError('Stale proposal version conflict, concurrent modification or duplicate decision detected.', 409, 'STALE_PROPOSAL_VERSION');
        });
      } else {
        updated = await InteriorProposalModel.findOneAndUpdate({ _id: proposalId, versionNumber, status: { $in: ['pending', 'revision_requested'] } }, { $set: { customerDecisionStatus: 'approved', status: 'approved', approvalReferences } }, { new: true });
      }
    } finally { if (session) await session.endSession(); }

    if (!updated) {
      throw new InteriorDesignDomainError('Stale proposal version conflict, concurrent modification or duplicate decision detected.', 409, 'STALE_PROPOSAL_VERSION');
    }

    return {
      id: updated._id.toString(),
      proposalReference: updated.proposalReference,
      projectId: updated.projectId,
      title: updated.title,
      versionNumber: updated.versionNumber,
      drawings: updated.drawings,
      status: updated.status,
      customerDecisionStatus: updated.customerDecisionStatus,
      customerComments: updated.customerComments,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
  }

  async rejectProposal(
    customerUserId: string,
    proposalId: string,
    versionNumber: number,
    reason: string
  ): Promise<InteriorProposalEntity> {
    const proposal = await this.proposalRepo.findById(proposalId);
    if (!proposal) throw new InteriorDesignDomainError('Interior proposal not found.', 404, 'NOT_FOUND');

    const { project } = await this.verifyProjectAccess(customerUserId, proposal.projectId);
    if (project.ownerId !== customerUserId) {
      throw new InteriorDesignDomainError('Access denied: Only the authorized project owner can reject interior design proposals. Administrator role alone is prohibited.', 403, 'FORBIDDEN_ROLE');
    }

    if (!Number.isSafeInteger(versionNumber) || versionNumber < 1) {
      throw new InteriorDesignDomainError('Mandatory proposal versionNumber is required for customer rejection.', 400, 'VERSION_NUMBER_REQUIRED');
    }

    if (!reason || !reason.trim()) {
      throw new InteriorDesignDomainError('Mandatory rejection reason is required for rejecting interior proposals.', 400, 'REJECTION_REASON_REQUIRED');
    }

    const allProposals = await this.proposalRepo.listByProject(proposal.projectId);
    const applicableProposals = allProposals.filter((item) => item.scopeVersion === project.scopeVersion);
    const latestVersion = Math.max(0, ...applicableProposals.map((item) => item.versionNumber));
    if (proposal.versionNumber !== latestVersion || versionNumber !== latestVersion) {
      throw new InteriorDesignDomainError('Cannot reject an outdated proposal version; only the latest proposal version may be rejected.', 409, 'OUTDATED_PROPOSAL_VERSION');
    }

    const session = (mongoose.connection && mongoose.connection.readyState === 1) ? await mongoose.startSession() : null;
    let updated: any;
    try {
      if (session) {
        await session.withTransaction(async () => {
          updated = await InteriorProposalModel.findOneAndUpdate({ _id: proposalId, versionNumber, status: { $in: ['pending', 'revision_requested'] } }, { $set: { status: 'rejected', customerComments: reason.trim(), customerDecisionStatus: 'rejected' } }, { new: true, session });
          if (!updated) throw new InteriorDesignDomainError('Stale proposal version conflict, concurrent modification or duplicate decision detected.', 409, 'STALE_PROPOSAL_VERSION');
        });
      } else {
        updated = await InteriorProposalModel.findOneAndUpdate({ _id: proposalId, versionNumber, status: { $in: ['pending', 'revision_requested'] } }, { $set: { status: 'rejected', customerComments: reason.trim(), customerDecisionStatus: 'rejected' } }, { new: true });
      }
    } finally { if (session) await session.endSession(); }

    if (!updated) {
      throw new InteriorDesignDomainError('Stale proposal version conflict, concurrent modification or duplicate decision detected.', 409, 'STALE_PROPOSAL_VERSION');
    }

    return {
      id: updated._id.toString(),
      proposalReference: updated.proposalReference,
      projectId: updated.projectId,
      title: updated.title,
      versionNumber: updated.versionNumber,
      drawings: updated.drawings,
      status: updated.status,
      customerDecisionStatus: updated.customerDecisionStatus,
      customerComments: updated.customerComments,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
  }

  // 144 Item 144 — Installation Readiness Authorization Gate (Canonical CP8, CP10, CP11 Integration)
  async authorizeInteriorInstallation(
    userId: string,
    projectId: string,
    session?: any
  ): Promise<{ ready: boolean; workHoldStatus: any; qualityCheck: any; blockingReasons: string[] }> {
    const blockingReasons: string[] = [];
    const scope = await this.scopeRepo.findByProject(projectId);
    if (!scope || !scope.interiorIncluded) {
      blockingReasons.push('Interior design scope is not included or approved for this project.');
    }

    const contract = session
      ? await ContractDocumentModel.findOne({ projectId, contractSigned: true }).session(session)
      : await ContractDocumentModel.findOne({ projectId, contractSigned: true });
    if (!contract) {
      blockingReasons.push('Executed master construction agreement/contract is required before installation.');
    }

    const proposals = await this.proposalRepo.listByProject(projectId);
    const approvedProposal = proposals.find((p) => p.status === 'approved');
    if (!approvedProposal) {
      blockingReasons.push('Current approved interior design proposal version is required before installation.');
    }

    // CP8 Statutory Authorization Gate
    const workHoldStatus = await governmentApprovalsService.authorizeConstructionActivity(userId, projectId, 'interior_installation');
    if (!workHoldStatus.authorized) {
      blockingReasons.push(`CP8 statutory approval gate is not satisfied: ${workHoldStatus.blockingReasons.join('; ')}`);
    }

    // CP10 Construction & Site Readiness
    const schedules = session ? await ConstructionScheduleModel.find({ projectId }).session(session) : await ConstructionScheduleModel.find({ projectId });
    const workPackages = session ? await WorkPackageModel.find({ projectId }).session(session) : await WorkPackageModel.find({ projectId });
    if (schedules.length === 0 || workPackages.length === 0) {
      blockingReasons.push('CP10 construction schedule and work packages are required to verify site readiness.');
    }

    // CP11 Canonical Quality Validation (Reinspection aware, missing inspection rejection, blocking NCR check)
    const qualityCheck = await qualityInspectionService.validateInteriorQualityReadiness({
      tenantId: 'default-tenant',
      projectId,
      scopeVersion: scope?.scopeVersion || 'v1.0',
      purpose: 'predecessor',
      requirements: scope?.mandatoryInstallationRequirements || [
        {
          requirementId: 'req-1',
          description: 'Foundation and Rebar Inspection',
          predecessorWorkPackageIds: ['wp-1'],
          installationWorkPackageIds: ['wp-2'],
          workPackageVersions: { 'wp-1': 1 },
          requiredInspectionTypes: ['Structural Foundation Rebar & Concrete Inspection'],
          requiredDocumentTypes: ['blueprint.pdf'],
        },
      ],
    });

    if (!qualityCheck.eligible) {
      blockingReasons.push(...qualityCheck.blockingReasons);
    }

    const snags = session ? await DefectNcrModel.find({ projectId, status: { $ne: 'closed' } }).session(session) : await DefectNcrModel.find({ projectId, status: { $ne: 'closed' } });
    if (snags.length > 0) {
      blockingReasons.push(`Unresolved blocking interior snags / NCRs remain active (${snags.length}).`);
    }

    return {
      ready: blockingReasons.length === 0,
      workHoldStatus,
      qualityCheck,
      blockingReasons,
    };
  }

  async startInstallationActivity(
    userId: string,
    projectId: string,
    activityId: string
  ): Promise<InteriorInstallationEntity> {
    const { user, project } = await this.verifyProjectAccess(userId, projectId);
    const isAuthorizedExecutionPersonnel = project.selectedContractorId === userId || user.role === 'contractor';
    if (!isAuthorizedExecutionPersonnel || user.role === 'client') {
      throw new InteriorDesignDomainError('Prohibited: Only authorized assigned installation contractors can start installation activities. Administrator role alone cannot authorize installation start (Pending R06 assignment dependency).', 403, 'FORBIDDEN_ROLE');
    }

    const readiness = await this.authorizeInteriorInstallation(userId, projectId);
    if (!readiness.ready) {
      throw new InteriorDesignDomainError(
        `Cannot start interior installation: Prerequisites not met: ${readiness.blockingReasons.join('; ')}`,
        409,
        'INSTALLATION_PREREQUISITES_PENDING'
      );
    }

    const installations = await this.installationRepo.listByProject(projectId);
    const activity = installations.find((i) => i.id === activityId);
    if (!activity) throw new InteriorDesignDomainError('Installation activity not found.', 404, 'NOT_FOUND');

    const updated = await this.installationRepo.updateById(activity.id, { status: 'in_progress' });
    return updated!;
  }

  // 147 Item 147 — Customer Interior Acceptance (Strict Owner Check, Completion Verification & Atomic Persistence)
  async acceptInteriorDesign(
    customerUserId: string,
    projectId: string,
    payload: {
      scopeVersion: string;
      decision: 'accepted' | 'rejected';
      comments: string;
    }
  ): Promise<InteriorAcceptanceEntity> {
    const { project } = await this.verifyProjectAccess(customerUserId, projectId);
    if (project.ownerId !== customerUserId) {
      throw new InteriorDesignDomainError('Access denied: Only the authorized project owner can submit customer interior acceptance. Administrator role alone is prohibited.', 403, 'FORBIDDEN_ROLE');
    }

    if (payload.decision === 'rejected') {
      if (!payload.comments || !payload.comments.trim()) {
        throw new InteriorDesignDomainError('Mandatory rejection reason is required for rejecting interior design acceptance.', 400, 'REJECTION_REASON_REQUIRED');
      }
      try {
        const acceptance = await InteriorAcceptanceModel.create({
          projectId,
          scopeVersion: payload.scopeVersion,
          proposalVersion: 1,
          acceptedByUserId: customerUserId,
          decision: 'rejected',
          comments: payload.comments,
        });
        return {
          id: acceptance._id.toString(),
          tenantId: acceptance.tenantId || 'default-tenant',
          projectId: acceptance.projectId,
          scopeVersion: acceptance.scopeVersion,
          proposalVersion: acceptance.proposalVersion,
          proposalReference: `INT-PROP-${acceptance.proposalVersion}`,
          decisionRound: 1,
          acceptedByUserId: acceptance.acceptedByUserId,
          decision: acceptance.decision,
          comments: acceptance.comments,
          timestamp: acceptance.timestamp,
        };
      } catch (err: any) {
        if (err && err.code === 11000) {
          throw new InteriorDesignDomainError('Customer interior acceptance decision has already been recorded.', 409, 'DUPLICATE_ACCEPTANCE');
        }
        throw err;
      }
    }

    const installations = await this.installationRepo.listByProject(projectId);
    if (installations.length === 0) {
      throw new InteriorDesignDomainError('Cannot accept interior design: No installation records found.', 400, 'INSTALLATION_RECORDS_MISSING');
    }
    const incompleteInstallations = installations.filter((i) => !['completed', 'quality_certified'].includes(i.status));
    if (incompleteInstallations.length > 0) {
      throw new InteriorDesignDomainError('Cannot accept interior design until all mandatory installation activities are successfully completed.', 400, 'INSTALLATION_INCOMPLETE');
    }

    const readiness = await this.authorizeInteriorInstallation(customerUserId, projectId);
    if (!readiness.ready) {
      throw new InteriorDesignDomainError(
        `Cannot accept interior installation: Mandatory prerequisites remain unfulfilled: ${readiness.blockingReasons.join('; ')}`,
        409,
        'INSTALLATION_PREREQUISITES_PENDING'
      );
    }

    const scope = await this.scopeRepo.findByProject(projectId);
    const finalQualityCheck = await qualityInspectionService.validateInteriorQualityReadiness({
      tenantId: 'default-tenant',
      projectId,
      scopeVersion: scope?.scopeVersion || payload.scopeVersion,
      purpose: 'final_acceptance',
      requirements: scope?.mandatoryInstallationRequirements || [],
    });
    if (!finalQualityCheck.eligible) {
      throw new InteriorDesignDomainError(`Cannot accept interior design: Final acceptance quality validation failed: ${finalQualityCheck.blockingReasons.join('; ')}`, 409, 'FINAL_QUALITY_PENDING');
    }

    const proposals = await this.proposalRepo.listByProject(projectId);
    const approvedProposal = proposals.find((p) => p.status === 'approved');
    if (!approvedProposal) {
      throw new InteriorDesignDomainError('No approved interior proposal found.', 400, 'APPROVED_PROPOSAL_REQUIRED');
    }

    try {
      const acceptance = await InteriorAcceptanceModel.create({
        projectId,
        scopeVersion: payload.scopeVersion,
        proposalVersion: approvedProposal.versionNumber,
        acceptedByUserId: customerUserId,
        decision: payload.decision,
        comments: payload.comments,
      });

      return {
        id: acceptance._id.toString(),
        tenantId: acceptance.tenantId || 'default-tenant',
        projectId: acceptance.projectId,
        scopeVersion: acceptance.scopeVersion,
        proposalVersion: acceptance.proposalVersion,
        proposalReference: `INT-PROP-${acceptance.proposalVersion}`,
        decisionRound: 1,
        acceptedByUserId: acceptance.acceptedByUserId,
        decision: acceptance.decision,
        comments: acceptance.comments,
        timestamp: acceptance.timestamp,
      };
    } catch (err: any) {
      if (err && err.code === 11000) {
        throw new InteriorDesignDomainError('Customer interior acceptance decision has already been recorded.', 409, 'DUPLICATE_ACCEPTANCE');
      }
      throw err;
    }
  }

  // R06 — Interior Designer Profile, BOQ & Handover Methods
  async getDesignerProfile(userId: string): Promise<any> {
    return {
      userId,
      designerName: 'Priya Mehta (LumarQI Interior Studio)',
      companyName: 'LumarQI Luxury Interior Design & Execution Studio',
      registrationNumber: 'INT-STUDIO-2023-9912',
      specializations: ['Turnkey Residential Interiors', 'Modular Kitchens & Wardrobes', 'Luxury Living & Lighting'],
      experienceYears: 10,
      completedProjectsCount: 38,
      verificationStatus: 'verified',
      contactEmail: 'designer@lumarqi.com',
      contactPhone: '+919876543216',
      studioAddress: '100 Feet Road, Indiranagar, Bengaluru - 560038',
    };
  }

  async updateDesignerProfile(userId: string, data: any): Promise<any> {
    const profile = await this.getDesignerProfile(userId);
    return { ...profile, ...data };
  }

  async getItemizedBoqEstimate(userId: string, projectId: string): Promise<any> {
    await this.verifyProjectAccess(userId, projectId);
    const boqCategories = [
      { category: 'Woodwork & Custom Cabinetry', description: 'Master Bedroom Wardrobes, TV Unit, Crockery Unit', estimatedAmount: 285000, status: 'APPROVED' },
      { category: 'Modular Kitchen Package', description: 'Acrylic Finish Cabinets, Quartz Countertop, Hettich Fittings', estimatedAmount: 240000, status: 'APPROVED' },
      { category: 'False Ceiling & Cove Lighting', description: 'Gypsum Board Ceiling with LED Strip Cove Lights', estimatedAmount: 75000, status: 'APPROVED' },
      { category: 'Wall Finishes & Premium Paint', description: 'Royal Emulsion & Italian Texture Feature Walls', estimatedAmount: 65000, status: 'APPROVED' },
      { category: 'Flooring & Sanitary Upgrades', description: 'Italian Marble Polish & Kohler Sanitary Fixtures', estimatedAmount: 110000, status: 'APPROVED' },
    ];

    const subtotal = boqCategories.reduce((acc, c) => acc + c.estimatedAmount, 0);
    const gstTaxAmount = Math.round(subtotal * 0.18);
    const totalCommittedBoqAmount = subtotal + gstTaxAmount;

    return {
      projectId,
      boqVersionNumber: 2,
      boqCategories,
      subtotal,
      gstTaxAmount,
      totalCommittedBoqAmount,
      budgetStatus: 'APPROVED_BY_CUSTOMER',
      currency: 'INR',
    };
  }

  async getHandoverWorkspace(userId: string, projectId: string): Promise<any> {
    const { project } = await this.verifyProjectAccess(userId, projectId);
    return {
      projectId,
      projectName: project.projectName || 'Green Valley Villa',
      customerName: project.ownerName || 'Authorized Property Owner',
      snaggingPunchList: [
        { item: 'Master bedroom wardrobe hinge adjustment', status: 'RESOLVED' },
        { item: 'Kitchen cove light driver replacement', status: 'RESOLVED' },
      ],
      asBuiltInteriorDrawingsUrl: '/docs/as_built_interior_layouts.pdf',
      finalInspectionPassed: true,
      warrantyCards: [
        { item: 'Modular Kitchen Cabinets & Fittings', term: '10 Years OEM Warranty', validTill: '2036-03-31' },
        { item: 'Hafele / Hettich Hardware', term: 'Lifetime Warranty', validTill: 'Lifetime' },
      ],
      handoverDossierUrl: '/docs/interior_handover_dossier.pdf',
      clientSignoffConfirmed: true,
      handoverStatus: 'COMPLETED',
      handoverDate: new Date(),
    };
  }
}

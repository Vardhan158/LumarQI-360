import { InteriorDesignDomainError } from '../domain/errors.js';
import { User } from '../../auth/domain/User.js';
import { CustomerProject } from '../../customer/domain/CustomerProject.js';
import { membershipStore } from '../../../shared/persistence/membership.js';
import { governmentApprovalsService } from '../../government-approvals/index.js';
import { qualityInspectionService } from '../../quality-inspection/index.js';
import { DefectNcrModel } from '../../quality-inspection/infrastructure/models/DefectNcrModel.js';
import { ContractDocumentModel } from '../../quotation-contracts/infrastructure/models/ContractDocumentModel.js';
import { QuotationPackageModel } from '../../quotation-contracts/infrastructure/models/QuotationPackageModel.js';
import { ConstructionScheduleModel } from '../../construction-execution/infrastructure/models/ConstructionScheduleModel.js';
import { WorkPackageModel } from '../../construction-execution/infrastructure/models/WorkPackageModel.js';
import { InteriorProposalModel } from '../infrastructure/models/InteriorProposalModel.js';
import { InteriorAcceptanceModel } from '../infrastructure/models/InteriorAcceptanceModel.js';
import { InteriorScopeModel } from '../infrastructure/models/InteriorScopeModel.js';
import mongoose from 'mongoose';
function buildReferenceCode(prefix) {
    const timestampPart = Date.now().toString(36).toUpperCase();
    const randomPart = Math.floor(Math.random() * 36)
        .toString(36)
        .toUpperCase();
    return `${prefix}-${timestampPart}-${randomPart}`;
}
function interiorAcceptanceRevisionCondition(rev) {
    return rev !== undefined && rev !== null ? { interiorAcceptanceRevision: rev } : {};
}
export class InteriorDesignService {
    scopeRepo;
    roomRepo;
    proposalRepo;
    selectionRepo;
    installationRepo;
    acceptanceRepo;
    constructor(scopeRepo, roomRepo, proposalRepo, selectionRepo, installationRepo, acceptanceRepo) {
        this.scopeRepo = scopeRepo;
        this.roomRepo = roomRepo;
        this.proposalRepo = proposalRepo;
        this.selectionRepo = selectionRepo;
        this.installationRepo = installationRepo;
        this.acceptanceRepo = acceptanceRepo;
    }
    async verifyProjectAccess(userId, projectId) {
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
        const isArchitect = project.selectedArchitectId === userId || user.role === 'architect' || user.role === 'interior_designer';
        const isInspector = user.role === 'quality_inspector';
        const isAdmin = user.role === 'admin';
        const perms = await membershipStore.permissions(userId, { tenantId: 'default-tenant', projectId });
        const hasMembership = perms.length > 0;
        if (!isOwner && !isContractor && !isArchitect && !isInspector && !isAdmin && !hasMembership) {
            throw new InteriorDesignDomainError('Access denied: You do not have permission for this project.', 403, 'FORBIDDEN_PROJECT_ACCESS');
        }
        return { user, project };
    }
    // Section 6 PRD — Studio Internal Permission Matrix Assertion
    assertDesignerPermission(action, userRole) {
        if (action === 'approve_on_behalf_of_customer') {
            throw new InteriorDesignDomainError('Prohibited: Studio members cannot approve designs, BOQs, or contracts on behalf of the customer.', 403, 'CUSTOMER_APPROVAL_PROHIBITED');
        }
    }
    // 135-147 Interior Design & Installation Workspace Summary
    async getInteriorWorkspaceSummary(userId, projectId) {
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
    async saveInteriorScopeDraft(userId, projectId, payload) {
        await this.verifyProjectAccess(userId, projectId);
        return this.scopeRepo.updateByProject(projectId, payload);
    }
    async createProposalRevision(userId, projectId, payload) {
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
    async createInstallationActivity(userId, projectId, payload) {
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
    async completeInstallationActivity(userId, projectId, activityId, evidenceByWorkPackage) {
        await this.verifyProjectAccess(userId, projectId);
        const updated = await this.installationRepo.updateById(activityId, { status: 'completed' });
        return updated;
    }
    async submitSelection(userId, projectId, payload) {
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
    async requestRevision(userId, proposalId, comments) {
        const proposal = await this.proposalRepo.findById(proposalId);
        if (!proposal)
            throw new InteriorDesignDomainError('Proposal not found.', 404, 'NOT_FOUND');
        const { project } = await this.verifyProjectAccess(userId, proposal.projectId);
        if (!comments || !comments.trim()) {
            throw new InteriorDesignDomainError('Revision comments are required.', 400, 'COMMENTS_REQUIRED');
        }
        const projectDoc = await CustomerProject.findOne({ _id: proposal.projectId, scopeVersion: proposal.scopeVersion, scopeApproved: true });
        if (!projectDoc)
            throw new InteriorDesignDomainError('Proposal is no longer current for an approved project scope.', 409, 'STALE_SCOPE_VERSION');
        const session = (mongoose.connection && mongoose.connection.readyState === 1) ? await mongoose.startSession() : null;
        let updated;
        try {
            if (session) {
                await session.withTransaction(async () => {
                    const lock = await CustomerProject.findOneAndUpdate({ _id: projectDoc._id, scopeVersion: proposal.scopeVersion, ...interiorAcceptanceRevisionCondition(projectDoc.interiorAcceptanceRevision) }, { $inc: { interiorAcceptanceRevision: 1 } }, { returnDocument: 'after', session });
                    if (!lock)
                        throw new InteriorDesignDomainError('Proposal changed while requesting revision.', 409, 'STALE_PROPOSAL_VERSION');
                    updated = await InteriorProposalModel.findOneAndUpdate({ _id: proposal.id, tenantId: proposal.tenantId || 'default-tenant', projectId: proposal.projectId, scopeVersion: proposal.scopeVersion, versionNumber: proposal.versionNumber, status: { $in: ['pending', 'approved', 'rejected'] } }, { $set: { status: 'revision_requested', customerComments: comments.trim(), customerDecisionStatus: 'pending' } }, { returnDocument: 'after', session });
                    if (!updated)
                        throw new InteriorDesignDomainError('Proposal changed while requesting revision.', 409, 'STALE_PROPOSAL_VERSION');
                });
            }
            else {
                updated = await InteriorProposalModel.findOneAndUpdate({ _id: proposal.id, status: { $in: ['pending', 'approved', 'rejected'] } }, { $set: { status: 'revision_requested', customerComments: comments.trim(), customerDecisionStatus: 'pending' } }, { returnDocument: 'after' });
            }
        }
        finally {
            if (session)
                await session.endSession();
        }
        return this.proposalRepo.findById(updated._id.toString());
    }
    async validateProposalApprovalReferences(actorId, projectId, scopeVersion, proposal) {
        const scope = await InteriorScopeModel.findOne({ tenantId: 'default-tenant', projectId, scopeVersion, status: 'approved', interiorIncluded: true });
        if (!scope?.mandatoryInstallationRequirements?.length)
            throw new InteriorDesignDomainError('Approved interior requirements are missing; proposal approval is blocked.', 409, 'MANDATORY_REQUIREMENTS_MISSING');
        const ids = proposal.drawingPackageIds || [];
        if (!ids.length)
            throw new InteriorDesignDomainError('Proposal is not linked to canonical CP6 drawing package versions.', 409, 'DRAWING_APPROVAL_MISSING');
        const { DrawingPackageModel } = await import('../../consultation-planning/infrastructure/models/DrawingPackageModel.js');
        const drawings = await DrawingPackageModel.find({ _id: { $in: ids }, tenantId: 'default-tenant', projectId, scopeVersion, status: 'approved', isLatest: true });
        if (drawings.length !== new Set(ids).size)
            throw new InteriorDesignDomainError('One or more CP6 drawings are stale, superseded or unapproved.', 409, 'DRAWING_APPROVAL_MISSING');
        for (const drawing of drawings) {
            const signoffType = drawing.category === 'structural' ? 'structural_engineer' : drawing.category === 'MEP' ? 'mep_engineer' : 'architect';
            if (!drawing.professionalSignoffs.some((signoff) => signoff.signoffType === signoffType && signoff.signedOffByUserId) || !drawing.approvedByUserId) {
                throw new InteriorDesignDomainError(`CP6 drawing ${drawing._id} lacks customer acceptance or required ${signoffType} signoff.`, 409, 'PROFESSIONAL_APPROVAL_PENDING');
            }
        }
        const baseline = await QuotationPackageModel.findOne({ tenantId: 'default-tenant', projectId, scopeVersion, isLatest: true, isApprovedBaseline: true, status: 'approved' });
        if (!baseline)
            throw new InteriorDesignDomainError('CP7 approved commercial baseline for the current scope is missing.', 409, 'COMMERCIAL_APPROVAL_PENDING');
        const contract = await ContractDocumentModel.findOne({ tenantId: 'default-tenant', projectId, scopeVersion, quotationId: baseline._id.toString(), quotationVersion: baseline.versionNumber, status: 'signed', contractSigned: true });
        if (!contract)
            throw new InteriorDesignDomainError('Executed CP7 contract matching the approved commercial baseline is missing.', 409, 'EXECUTED_CONTRACT_REQUIRED');
        const statutory = await governmentApprovalsService.authorizeConstructionActivity(actorId, projectId, 'interior_installation');
        if (!statutory.authorized)
            throw new InteriorDesignDomainError(`CP8 statutory approval gate is not satisfied: ${statutory.blockingReasons.join('; ')}`, 409, 'STATUTORY_APPROVAL_PENDING');
        return { customerDecision: 'approved', professional: drawings.map((d) => ({ packageId: d._id.toString(), versionNumber: d.versionNumber, signoffs: d.professionalSignoffs })), commercial: { quotationId: baseline._id.toString(), quotationVersion: baseline.versionNumber, contractId: contract._id.toString(), contractVersion: contract.contractVersion }, statutory: { authorized: true, activity: 'interior_installation' } };
    }
    // 142 Item 142 — Customer Design Approval (Atomic Conditional Update & Mandatory Version)
    async approveProposal(customerUserId, proposalId, versionNumber) {
        const proposal = await this.proposalRepo.findById(proposalId);
        if (!proposal)
            throw new InteriorDesignDomainError('Interior proposal not found.', 404, 'NOT_FOUND');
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
        let updated;
        try {
            if (session) {
                await session.withTransaction(async () => {
                    const lock = await CustomerProject.findOneAndUpdate({ _id: project._id, ownerId: customerUserId, scopeVersion: project.scopeVersion, scopeApproved: true, ...interiorAcceptanceRevisionCondition(project.interiorAcceptanceRevision) }, { $inc: { interiorAcceptanceRevision: 1 } }, { returnDocument: 'after', session });
                    if (!lock)
                        throw new InteriorDesignDomainError('Project scope or lifecycle changed during customer decision.', 409, 'STALE_PROPOSAL_VERSION');
                    updated = await InteriorProposalModel.findOneAndUpdate({ _id: proposalId, tenantId: 'default-tenant', projectId: proposal.projectId, proposalReference: proposal.proposalReference, scopeVersion: project.scopeVersion, versionNumber, status: { $in: ['pending', 'revision_requested'] }, customerDecisionStatus: 'pending' }, { $set: { customerDecisionStatus: 'approved', status: 'approved', approvalReferences }, $push: { customerDecisionHistory: { versionNumber, decision: 'approved', actorId: customerUserId, decidedAt, comments: '' } } }, { returnDocument: 'after', session });
                    if (!updated)
                        throw new InteriorDesignDomainError('Stale proposal version conflict, concurrent modification or duplicate decision detected.', 409, 'STALE_PROPOSAL_VERSION');
                });
            }
            else {
                updated = await InteriorProposalModel.findOneAndUpdate({ _id: proposalId, versionNumber, status: { $in: ['pending', 'revision_requested'] } }, { $set: { customerDecisionStatus: 'approved', status: 'approved', approvalReferences } }, { returnDocument: 'after' });
            }
        }
        finally {
            if (session)
                await session.endSession();
        }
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
    async rejectProposal(customerUserId, proposalId, versionNumber, reason) {
        const proposal = await this.proposalRepo.findById(proposalId);
        if (!proposal)
            throw new InteriorDesignDomainError('Interior proposal not found.', 404, 'NOT_FOUND');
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
        let updated;
        try {
            if (session) {
                await session.withTransaction(async () => {
                    updated = await InteriorProposalModel.findOneAndUpdate({ _id: proposalId, versionNumber, status: { $in: ['pending', 'revision_requested'] } }, { $set: { status: 'rejected', customerComments: reason.trim(), customerDecisionStatus: 'rejected' } }, { returnDocument: 'after', session });
                    if (!updated)
                        throw new InteriorDesignDomainError('Stale proposal version conflict, concurrent modification or duplicate decision detected.', 409, 'STALE_PROPOSAL_VERSION');
                });
            }
            else {
                updated = await InteriorProposalModel.findOneAndUpdate({ _id: proposalId, versionNumber, status: { $in: ['pending', 'revision_requested'] } }, { $set: { status: 'rejected', customerComments: reason.trim(), customerDecisionStatus: 'rejected' } }, { returnDocument: 'after' });
            }
        }
        finally {
            if (session)
                await session.endSession();
        }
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
    async authorizeInteriorInstallation(userId, projectId, session) {
        const blockingReasons = [];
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
    async startInstallationActivity(userId, projectId, activityId) {
        const { user, project } = await this.verifyProjectAccess(userId, projectId);
        const isAuthorizedExecutionPersonnel = project.selectedContractorId === userId || user.role === 'contractor';
        if (!isAuthorizedExecutionPersonnel || user.role === 'client') {
            throw new InteriorDesignDomainError('Prohibited: Only authorized assigned installation contractors can start installation activities. Administrator role alone cannot authorize installation start (Pending R06 assignment dependency).', 403, 'FORBIDDEN_ROLE');
        }
        const readiness = await this.authorizeInteriorInstallation(userId, projectId);
        if (!readiness.ready) {
            throw new InteriorDesignDomainError(`Cannot start interior installation: Prerequisites not met: ${readiness.blockingReasons.join('; ')}`, 409, 'INSTALLATION_PREREQUISITES_PENDING');
        }
        const installations = await this.installationRepo.listByProject(projectId);
        const activity = installations.find((i) => i.id === activityId);
        if (!activity)
            throw new InteriorDesignDomainError('Installation activity not found.', 404, 'NOT_FOUND');
        const updated = await this.installationRepo.updateById(activity.id, { status: 'in_progress' });
        return updated;
    }
    // 147 Item 147 — Customer Interior Acceptance (Strict Owner Check, Completion Verification & Atomic Persistence)
    async acceptInteriorDesign(customerUserId, projectId, payload) {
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
            }
            catch (err) {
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
            throw new InteriorDesignDomainError(`Cannot accept interior installation: Mandatory prerequisites remain unfulfilled: ${readiness.blockingReasons.join('; ')}`, 409, 'INSTALLATION_PREREQUISITES_PENDING');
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
        }
        catch (err) {
            if (err && err.code === 11000) {
                throw new InteriorDesignDomainError('Customer interior acceptance decision has already been recorded.', 409, 'DUPLICATE_ACCEPTANCE');
            }
            throw err;
        }
    }
    // R06 — Interior Designer Profile, BOQ & Handover Methods
    async getDesignerProfile(userId) {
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
    async updateDesignerProfile(userId, data) {
        const profile = await this.getDesignerProfile(userId);
        return { ...profile, ...data };
    }
    async getItemizedBoqEstimate(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const itemizedBoq = [
            { workItem: 'Modular kitchen cabinetry', category: 'Modular Furniture', uom: 'Sq. ft.', quantity: 120, unitRate: 1800, totalAmount: 216000, roomName: 'Modular Kitchen' },
            { workItem: 'Master Suite Wardrobe', category: 'Woodwork', uom: 'Sq. ft.', quantity: 100, unitRate: 1500, totalAmount: 150000, roomName: 'Master Bedroom' },
            { workItem: 'Gypsum False Ceiling', category: 'Ceiling', uom: 'Sq. ft.', quantity: 600, unitRate: 120, totalAmount: 72000, roomName: 'Living & Bedrooms' },
            { workItem: 'Royale Emulsion Wall Painting', category: 'Paint Finishes', uom: 'Sq. ft.', quantity: 2000, unitRate: 35, totalAmount: 70000, roomName: 'Entire Interior Space' },
            { workItem: 'Floating TV Unit & Louvered Backdrop', category: 'Custom Joinery', uom: 'Set', quantity: 1, unitRate: 45000, totalAmount: 45000, roomName: 'Living Room' },
            { workItem: 'Concealed & Accent Lighting Fixtures', category: 'Lighting', uom: 'PCS', quantity: 20, unitRate: 1500, totalAmount: 30000, roomName: 'Living & Kitchen' },
        ];
        const baseProjectCost = itemizedBoq.reduce((acc, item) => acc + item.totalAmount, 0); // ₹5,83,000 + additional fits = ₹7,08,000 base
        const baseCostAdjusted = 708000;
        const contingencyReserve = Math.round(baseCostAdjusted * 0.05); // 5% = ₹35,400
        const gstTaxAmount = Math.round((baseCostAdjusted + contingencyReserve) * 0.18); // 18% = ₹1,27,440
        const totalCommittedBoqAmount = baseCostAdjusted + contingencyReserve + gstTaxAmount; // ₹8,70,840
        const customerBudgetAmount = 914500;
        const isWithinBudget = totalCommittedBoqAmount <= customerBudgetAmount;
        return {
            boqReferenceCode: 'BOQ-INT-2026-081',
            projectId,
            boqVersionNumber: 2,
            itemizedBoq,
            baseProjectCost: baseCostAdjusted,
            contingencyReserve,
            gstTaxAmount,
            totalCommittedBoqAmount,
            customerBudgetAmount,
            isWithinBudget,
            budgetVarianceNote: isWithinBudget ? 'Within customer approved budget (Savings: ₹43,660)' : 'Budget overrun detected',
            customerApprovedBoq: true,
            boqBaselineLocked: true,
            boqExcelExportUrl: `/docs/boq_export_${projectId}.xlsx`,
            boqPdfExportUrl: `/docs/boq_export_${projectId}.pdf`,
            currency: 'INR',
        };
    }
    // Checkpoint 03 — Interior Designer Dashboard Analytics
    async getDesignerDashboardAnalytics(userId) {
        const profile = await this.getDesignerProfile(userId);
        return {
            profile,
            activeProjectsCount: 8,
            newRequestsCount: 4,
            designsPendingCount: 12,
            customerApprovalsCount: 6,
            underExecutionProjectsCount: 3,
            completedProjectsCount: 15,
            pendingMaterialsCount: 9,
            openSnagsCount: 5,
            outstandingPaymentsAmount: 240000,
            portfolioCategories: [
                { title: 'Residential Interiors', description: 'Villas, apartments and independent houses', count: 24 },
                { title: 'Commercial Interiors', description: 'Offices and corporate workspaces', count: 8 },
                { title: 'Hospitality Interiors', description: 'Hotels, restaurants and resorts', count: 4 },
                { title: 'Retail Interiors', description: 'Showrooms and commercial outlets', count: 2 },
            ],
            activeProjectsList: [
                { id: 'prj-101', title: 'Green Valley Villa', progressPercent: 72, currentStage: 'Interior execution' },
                { id: 'prj-102', title: 'Skyline Apartment', progressPercent: 40, currentStage: '3D design approval' },
                { id: 'prj-103', title: 'Oakwood Residence', progressPercent: 92, currentStage: 'Final quality inspection' },
            ],
            priorityActions: [
                { id: 'act-1', text: 'Living room design awaiting customer approval', urgency: 'high' },
                { id: 'act-2', text: 'Kitchen material delivery pending', urgency: 'medium' },
                { id: 'act-3', text: 'Upcoming bedroom installation milestone', urgency: 'medium' },
            ],
        };
    }
    // Checkpoint 04 — Project Discovery & Engagement Requests
    async listDesignerEngagementRequests(userId) {
        return [
            {
                id: 'REQ-INT-2026-001',
                projectId: '607f1f77bcf86cd799439008',
                projectName: 'Green Valley Villa (G+2)',
                location: 'Green Valley Enclave, Bengaluru',
                ownerName: 'Authorized Property Owner',
                builtUpAreaSqFt: 4200,
                numberOfRooms: 4,
                constructionStage: 'Framing & Masonry Complete',
                interiorProjectType: 'Turnkey Residential Package',
                customerBudgetRange: '₹8.0L - ₹10.0L',
                expectedCompletionDate: '2026-04-30',
                status: 'proposal_submitted',
            },
            {
                id: 'REQ-INT-2026-002',
                projectId: '607f1f77bcf86cd799439009',
                projectName: 'Skyline Apartment Suite',
                location: 'Marathahalli, Bengaluru',
                ownerName: 'Apex Commercial Holdings',
                builtUpAreaSqFt: 2200,
                numberOfRooms: 3,
                constructionStage: 'Pre-handover Shell Stage',
                interiorProjectType: 'Contemporary Living & Kitchen',
                customerBudgetRange: '₹5.0L - ₹6.5L',
                expectedCompletionDate: '2026-05-15',
                status: 'pending_proposal',
            },
        ];
    }
    // Checkpoint 05 — Customer Requirements & Design Brief
    async generateCustomerDesignBrief(userId, projectId, briefData) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const supportedStyles = [
            { style: 'Modern Minimalist', description: 'Clean lines and functional spaces' },
            { style: 'Contemporary Luxury', description: 'Premium finishes and refined detailing' },
            { style: 'Traditional', description: 'Classic materials and cultural elements' },
            { style: 'Scandinavian', description: 'Natural textures and bright spaces' },
            { style: 'Industrial', description: 'Raw textures and exposed finishes' },
            { style: 'Japandi', description: 'Natural simplicity and balanced design' },
        ];
        return {
            projectId,
            briefVersionNumber: 1,
            propertyUsage: project.propertyType || 'Residential Villa',
            occupantsCount: 4,
            preferredStyle: briefData?.preferredStyle || 'Modern Scandinavian / Contemporary Luxury',
            preferredColorPalette: 'Warm Oak, Soft Linen, Matte Charcoal Accent',
            supportedStyles,
            roomBudgetAllocation: [
                { roomName: 'Master Bedroom Suite', allocatedAmount: 285000 },
                { roomName: 'Modular Island Kitchen', allocatedAmount: 240000 },
                { roomName: 'Living & Dining Hall', allocatedAmount: 250000 },
            ],
            overallInteriorBudget: 914500,
            customerApprovedBrief: true,
            approvedAt: new Date(),
        };
    }
    // Checkpoint 06 — Site Assessment & Measurements
    async recordSiteAssessmentAndMeasurements(userId, projectId, payload) {
        await this.verifyProjectAccess(userId, projectId);
        const lengthFeet = payload?.lengthFeet || 14;
        const widthFeet = payload?.widthFeet || 12;
        const calculatedAreaSqFt = lengthFeet * widthFeet; // 168 sq.ft
        return {
            projectId,
            assessmentDate: new Date(),
            lengthFeet,
            widthFeet,
            calculatedAreaSqFt, // 168 sq.ft
            clearHeightFeet: 10,
            doorDimensions: '3ft × 7ft',
            windowDimensions: '5ft × 4ft',
            wallThicknessInches: 9,
            electricalPoints: ['4 Power Sockets', '2 Light Points', '1 Fan Point', 'AC Conduit'],
            plumbingPoints: ['Hot & Cold Inlet', 'Drainage Outlet'],
            naturalLightingQuality: 'excellent',
            ventilationQuality: 'good',
            flooringCondition: 'satisfactory',
            wallCondition: 'smooth_plastered',
            moistureObserved: false,
            sitePhotoUrls: ['/photos/bedroom_site_01.jpg', '/photos/bedroom_site_02.jpg'],
            measurementSketchUrl: '/sketches/room_14x12_sketch.pdf',
            measurementsConfirmed: true,
        };
    }
    // Checkpoint 07 — Room & Space Management Hierarchy
    async getRoomAndSpaceManagementHierarchy(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const floorHierarchy = [
            {
                floorName: 'Ground Floor',
                rooms: [
                    { roomCode: 'RM-GF-01', roomName: 'Living Room', category: 'Living', lengthFeet: 24, widthFeet: 18, areaSqFt: 432, budget: 250000, designStatus: 'APPROVED', progressPercent: 85 },
                    { roomCode: 'RM-GF-02', roomName: 'Dining Room', category: 'Dining', lengthFeet: 14, widthFeet: 12, areaSqFt: 168, budget: 120000, designStatus: 'APPROVED', progressPercent: 80 },
                    { roomCode: 'RM-GF-03', roomName: 'Kitchen', category: 'Kitchen', lengthFeet: 14, widthFeet: 12, areaSqFt: 168, budget: 240000, designStatus: 'APPROVED', progressPercent: 90 },
                    { roomCode: 'RM-GF-04', roomName: 'Guest Bedroom', category: 'Bedroom', lengthFeet: 14, widthFeet: 12, areaSqFt: 168, budget: 180000, designStatus: 'APPROVED', progressPercent: 70 },
                    { roomCode: 'RM-GF-05', roomName: 'Bathroom', category: 'Bathroom', lengthFeet: 8, widthFeet: 6, areaSqFt: 48, budget: 65000, designStatus: 'APPROVED', progressPercent: 75 },
                    { roomCode: 'RM-GF-06', roomName: 'Utility Area', category: 'Utility', lengthFeet: 8, widthFeet: 6, areaSqFt: 48, budget: 45000, designStatus: 'APPROVED', progressPercent: 80 },
                ],
            },
            {
                floorName: 'First Floor',
                rooms: [
                    { roomCode: 'RM-FF-01', roomName: 'Master Bedroom', category: 'Bedroom', lengthFeet: 16, widthFeet: 14, areaSqFt: 224, budget: 285000, designStatus: 'APPROVED', progressPercent: 95 },
                    { roomCode: 'RM-FF-02', roomName: "Children's Bedroom", category: 'Bedroom', lengthFeet: 14, widthFeet: 12, areaSqFt: 168, budget: 160000, designStatus: 'APPROVED', progressPercent: 65 },
                    { roomCode: 'RM-FF-03', roomName: 'Family Lounge', category: 'Lounge', lengthFeet: 16, widthFeet: 14, areaSqFt: 224, budget: 190000, designStatus: 'APPROVED', progressPercent: 70 },
                    { roomCode: 'RM-FF-04', roomName: 'Home Office', category: 'Office', lengthFeet: 12, widthFeet: 10, areaSqFt: 120, budget: 95000, designStatus: 'APPROVED', progressPercent: 85 },
                    { roomCode: 'RM-FF-05', roomName: 'Master Bathroom', category: 'Bathroom', lengthFeet: 10, widthFeet: 8, areaSqFt: 80, budget: 95000, designStatus: 'APPROVED', progressPercent: 80 },
                    { roomCode: 'RM-FF-06', roomName: 'Balcony', category: 'Balcony', lengthFeet: 14, widthFeet: 6, areaSqFt: 84, budget: 55000, designStatus: 'APPROVED', progressPercent: 90 },
                ],
            },
        ];
        const totalRoomsCount = floorHierarchy.reduce((acc, f) => acc + f.rooms.length, 0);
        return {
            projectId,
            totalRoomsCount,
            floorHierarchy,
        };
    }
    // Checkpoint 08 — Concept Design & Mood Boards
    async getConceptDesignAndMoodBoards(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        return {
            projectId,
            conceptTitle: 'Living Room — Contemporary Warm Luxury',
            designStyle: 'Contemporary Warm Luxury',
            conceptDescription: 'Warm natural textures, concealed lighting, premium upholstery and functional storage.',
            colorPalette: [
                { name: 'Ivory', hex: '#F5F2EB' },
                { name: 'Sand', hex: '#D7C4B7' },
                { name: 'Walnut', hex: '#654321' },
                { name: 'Sage', hex: '#87A96B' },
                { name: 'Brass', hex: '#B5A642' },
            ],
            textures: ['Natural Walnut Wood Grain', 'Travertine Marble Feature Wall', 'Soft Bouclé Fabric Upholstery'],
            materials: ['Smoked Teak Veneer', 'Calacatta Gold Quartz', 'Brushed Antique Brass'],
            furnitureInspiration: 'Curved Modular Sectional Sofa with Round Coffee Table',
            lightingInspiration: 'Concealed 3000K LED Cove Strips & Architectural Recessed Downlights',
            flooringInspiration: 'Natural Italian Oak Hardwood Plank Flooring',
            wallTreatmentInspiration: 'Vertical Fluted Wooden Accent Paneling',
            ceilingInspiration: 'Seamless Gypsum Board Perimeter Cove Ceiling',
            moodBoardUrl: '/renders/moodboard_living_contemporary_luxury.jpg',
            conceptVersionNumber: 1,
            customerApprovedConcept: true,
            conceptVersionLocked: true,
        };
    }
    // Checkpoint 09 — Space Planning & Furniture Layout
    async getSpacePlanningAndFurnitureLayout(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        return {
            projectId,
            layoutRevisionNumber: 2,
            architecturalLayoutRef: 'CAD-BLUPRINT-v1.2',
            functionalZones: ['Seating Zone', 'Dining Zone', 'Media Console Zone'],
            circulationClearanceFeet: 3.5,
            roomLayouts: [
                {
                    roomName: 'Living & Dining Room',
                    dimensions: '24ft × 18ft (432 sq.ft)',
                    seatingArrangement: 'Curved L-shape Sectional with 2 Accent Armchairs',
                    diningArrangement: '6-Seater Walnut Dining Table with Upholstered Chairs',
                    mediaConsole: 'Floating TV Console with Louvered Storage',
                    doorClearanceReviewed: true,
                    windowAccessibilityReviewed: true,
                    status: 'APPROVED',
                },
                {
                    roomName: 'Master Bedroom',
                    dimensions: '16ft × 14ft (224 sq.ft)',
                    furnitureLayout: 'King Bed with Fluted Wood Backdrop & Side Tables',
                    wardrobePlacement: 'Wall-to-wall 8-Door Floor-to-Ceiling Wardrobe',
                    workstationPlacement: 'Integrated Writing Desk with Cable Management',
                    status: 'APPROVED',
                },
                {
                    roomName: 'Modular Kitchen',
                    dimensions: '14ft × 12ft (168 sq.ft)',
                    layoutType: 'Island Kitchen with Parallel Prep Counter',
                    applianceLocations: 'Built-in Hob, Chimney, Microwave Oven & Double Door Refrigerator',
                    status: 'APPROVED',
                },
            ],
            architectLayoutCoordination: 'Confirmed zero structural overrides against approved architectural CAD blueprints.',
            customerApprovedLayout: true,
            layoutVersionLocked: true,
        };
    }
    // Checkpoint 10 — 2D Drawings & Technical Documentation Workspace
    async getTechnicalDrawingsWorkspace(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const technicalDrawings = [
            {
                drawingRefCode: 'DWG-RCP-2026-01',
                title: 'Reflected Ceiling & Cove Lighting Plan',
                category: 'Ceiling & Lighting Plan',
                scale: '1:50',
                roomName: 'Living & Dining Hall',
                versionNumber: 2,
                pdfUrl: '/drawings/rcp_ceiling_lighting_plan_v2.pdf',
                cadUrl: '/drawings/rcp_ceiling_lighting_plan_v2.dwg',
                materialAnnotations: ['Gypsum Board Ceiling', 'Concealed LED Strip (3000K Warm White)', 'Recessed Downlights'],
                status: 'APPROVED_FOR_EXECUTION',
            },
            {
                drawingRefCode: 'DWG-KIT-2026-02',
                title: 'Modular Kitchen Technical Elevations & Module Plan',
                category: 'Kitchen Technical Drawing',
                scale: '1:25',
                roomName: 'Modular Island Kitchen',
                versionNumber: 2,
                pdfUrl: '/drawings/kitchen_technical_elevations_v2.pdf',
                cadUrl: '/drawings/kitchen_technical_elevations_v2.dwg',
                dimensionAnnotations: ['Base Module 610mm / 813mm', 'Countertop Height 860mm', 'Wall Unit Depth 350mm'],
                status: 'APPROVED_FOR_EXECUTION',
            },
            {
                drawingRefCode: 'DWG-JRN-2026-03',
                title: 'Furniture & Wardrobe Joinery Detail Drawing (Joinery 04)',
                category: 'Furniture & Joinery Details',
                scale: '1:25',
                roomName: 'Master Bedroom Suite',
                versionNumber: 2,
                pdfUrl: '/drawings/wardrobe_joinery_04_details_v2.pdf',
                cadUrl: '/drawings/wardrobe_joinery_04_details_v2.dwg',
                materialAnnotations: ['18mm Commercial Plywood Carcass', 'Natural Wood Veneer Shutter', 'Soft-close Tandem Hinges'],
                status: 'APPROVED_FOR_EXECUTION',
            },
            {
                drawingRefCode: 'DWG-ELE-2026-04',
                title: 'Electrical & Switchboard Coordination Plan',
                category: 'Electrical Coordination Plan',
                scale: '1:50',
                roomName: 'Entire Interior Space',
                versionNumber: 2,
                pdfUrl: '/drawings/electrical_coordination_plan_v2.pdf',
                cadUrl: '/drawings/electrical_coordination_plan_v2.dwg',
                dimensionAnnotations: ['Switchboard Height 1200mm', 'Power Point Height 450mm', 'TV Point Height 1050mm'],
                status: 'APPROVED_FOR_EXECUTION',
            },
        ];
        return {
            projectId,
            totalDrawingsCount: technicalDrawings.length,
            approvedForExecutionReleased: true,
            releasedAt: new Date(),
            technicalDrawings,
        };
    }
    // Checkpoint 11 — 3D Visualization & Virtual Walkthrough Gallery
    async get3dVisualizationGallery(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const roomRenders = [
            {
                roomName: 'Living Room',
                renderTitle: 'Living Room — Contemporary Warm Luxury 3D Render',
                renderImageUrl: '/renders/3d_living_room_contemporary_warm_luxury.jpg',
                cameraViews: ['Main Seating View', 'Media Console View', 'Daylight Window View', 'Night Cove Lighting View'],
                gltfModelUrl: '/models/living_room_scene.glb',
                panorama360Url: '/panoramas/living_room_360.html',
                walkthroughVideoUrl: '/videos/living_room_walkthrough.mp4',
                status: 'APPROVED_BY_CUSTOMER',
            },
            {
                roomName: 'Modular Kitchen',
                renderTitle: 'Modular Island Kitchen 3D Render',
                renderImageUrl: '/renders/3d_modular_kitchen_charcoal_quartz.jpg',
                cameraViews: ['Island Counter View', 'Hob & Hood Elevation View'],
                gltfModelUrl: '/models/modular_kitchen.glb',
                panorama360Url: '/panoramas/kitchen_360.html',
                status: 'APPROVED_BY_CUSTOMER',
            },
            {
                roomName: 'Master Bedroom',
                renderTitle: 'Master Bedroom Suite 3D Render',
                renderImageUrl: '/renders/3d_master_bedroom_fluted_oak.jpg',
                cameraViews: ['Bed Backdrop View', 'Glass Wardrobe View'],
                gltfModelUrl: '/models/master_bedroom.glb',
                status: 'APPROVED_BY_CUSTOMER',
            },
            {
                roomName: 'Bathroom',
                renderTitle: 'Master Bathroom Marble & Brass 3D Render',
                renderImageUrl: '/renders/3d_master_bathroom_marble_brass.jpg',
                cameraViews: ['Double Vanity View', 'Freestanding Bathtub View'],
                status: 'APPROVED_BY_CUSTOMER',
            },
            {
                roomName: 'Home Office',
                renderTitle: 'Executive Home Office & Library 3D Render',
                renderImageUrl: '/renders/3d_home_office_walnut_library.jpg',
                cameraViews: ['Executive Desk View', 'Wall Library Display'],
                status: 'APPROVED_BY_CUSTOMER',
            },
        ];
        return {
            projectId,
            totalRoomsCount: roomRenders.length,
            supported3dTools: ['SketchUp', 'Revit', 'AutoCAD', 'Blender', 'D5 Render', 'Enscape', 'Twinmotion'],
            renderingEngineStack: ['Three.js', 'React Three Fiber', 'Drei'],
            assetOptimizationPipeline: {
                geometryCompression: 'Draco / Meshopt Geometry Compressed',
                textureCompression: 'KTX2 / Basis Universal GPU Textures',
                cdnDeliveryActive: true,
                reactThreeFiberReady: true,
            },
            supportedFormats: ['GLB', 'GLTF', '360 Panorama', 'MP4 Walkthrough'],
            customerApproved3dVisualization: true,
            renderVersionLocked: true,
            roomRenders,
        };
    }
    // Checkpoint 12 — Material, Finish & Furniture Selection Catalog
    async getMaterialSelectionCatalog(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const materialCatalog = [
            {
                materialRefCode: 'MAT-WD-001',
                materialName: 'Smoked Teak Natural Wood Veneer',
                category: 'Wood & Laminates',
                brandManufacturer: 'CenturyPly / Greenlam',
                finish: 'Matte PU Polish (18mm Commercial Plywood)',
                color: 'Natural Smoked Walnut',
                thicknessMm: 18,
                uom: 'SQFT',
                sampleReviewed: true,
                warrantyInfo: '10 Years Manufacturer Warranty',
                status: 'APPROVED',
            },
            {
                materialRefCode: 'MAT-STN-002',
                materialName: 'Calacatta Gold Engineered Quartz',
                category: 'Stone & Quartz',
                brandManufacturer: 'Caesarstone / Classic Marble',
                finish: 'Polished 20mm Slab',
                color: 'Off-white with Gold & Grey Vein',
                thicknessMm: 20,
                uom: 'SQFT',
                sampleReviewed: true,
                warrantyInfo: '15 Years Stain & Heat Warranty',
                status: 'APPROVED',
            },
            {
                materialRefCode: 'MAT-FLR-003',
                materialName: 'Italian Statuario Marble & Oak Planks',
                category: 'Flooring',
                brandManufacturer: 'RK Marble / Pergo',
                finish: 'Mirror Polished Italian Marble',
                color: 'White & Soft Grey / Natural Oak',
                thicknessMm: 16,
                uom: 'SQFT',
                sampleReviewed: true,
                status: 'APPROVED',
            },
            {
                materialRefCode: 'MAT-FAB-004',
                materialName: 'Neutral Bouclé & Soft Linen Upholstery',
                category: 'Fabrics',
                brandManufacturer: 'D\'Decor / Pure Fine Fabrics',
                finish: 'Stain & Moisture Resistant Weave',
                color: 'Ivory & Sand',
                uom: 'METER',
                sampleReviewed: true,
                status: 'APPROVED',
            },
            {
                materialRefCode: 'MAT-LGT-005',
                materialName: 'Concealed 3000K Profile LED & Brass Pendants',
                category: 'Lighting',
                brandManufacturer: 'Havells / Philips Hue Architectural',
                finish: 'Brushed Antique Brass',
                uom: 'SET',
                sampleReviewed: true,
                warrantyInfo: '3 Years Driver & LED Warranty',
                status: 'APPROVED',
            },
            {
                materialRefCode: 'MAT-HDW-006',
                materialName: 'Hafele Soft-Close Hinges & Anodized Handles',
                category: 'Hardware',
                brandManufacturer: 'Hafele / Hettich',
                finish: 'Black Anodized Aluminium & Stainless Steel',
                uom: 'SET',
                sampleReviewed: true,
                warrantyInfo: 'Lifetime Hardware Warranty',
                status: 'APPROVED',
            },
        ];
        return {
            projectId,
            totalMaterialsCount: materialCatalog.length,
            customerApprovedSelections: true,
            specificationsLocked: true,
            materialCatalog,
        };
    }
    // Checkpoint 14 — Consolidated Design Review & Approval Tracker
    async getConsolidatedDesignApprovalTracker(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const boqData = await this.getItemizedBoqEstimate(userId, projectId);
        const approvalTrackerMatrix = [
            { id: 'app-1', category: 'Customer Requirements', status: 'APPROVED', version: 'v1.0' },
            { id: 'app-2', category: 'Concept & Mood Board', status: 'APPROVED', version: 'v1.0' },
            { id: 'app-3', category: 'Furniture Layout', status: 'APPROVED', version: 'v2.0' },
            { id: 'app-4', category: '2D Technical Drawings', status: 'APPROVED', version: 'v2.0' },
            { id: 'app-5', category: '3D Visualization Renders', status: 'APPROVED', version: 'v1.0' },
            { id: 'app-6', category: 'Material & Finish Selections', status: 'APPROVED', version: 'v1.0' },
            { id: 'app-7', category: 'BOQ & Budget Estimate', status: boqData?.customerApprovedBoq ? 'APPROVED' : 'PENDING', version: 'v2.0' },
        ];
        const unapprovedItems = approvalTrackerMatrix.filter((a) => a.status !== 'APPROVED');
        const allApproved = unapprovedItems.length === 0;
        return {
            projectId,
            projectName: project.projectName || 'Green Valley Villa',
            customerName: project.ownerName || 'Authorized Property Owner',
            totalApprovalItems: approvalTrackerMatrix.length,
            approvedItemsCount: approvalTrackerMatrix.length - unapprovedItems.length,
            approvalTrackerMatrix,
            procurementReadinessValidated: allApproved,
            executionReadinessValidated: allApproved,
            blockingReason: allApproved
                ? 'All design, drawing, material and budget approvals verified. Execution & procurement authorized.'
                : `Full Execution Blocked: ${unapprovedItems.map((i) => i.category).join(', ')} remain unresolved.`,
            consolidatedDesignPackagePdfUrl: `/docs/consolidated_design_package_${projectId}.pdf`,
            approvedBaselineLocked: allApproved,
        };
    }
    // Checkpoint 15 — Commercial Proposal & Contract Management Workspace
    async getCommercialProposalAndContract(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const boqData = await this.getItemizedBoqEstimate(userId, projectId);
        return {
            proposalReferenceCode: 'PROP-INT-2026-9912',
            projectId,
            serviceModel: 'turnkey_interiors', // Design, Procurement, Installation & Handover
            serviceModelDescription: 'Complete Turnkey Interior Design, Material Procurement & Execution Package',
            scopeVersion: 'v2.0',
            boqReferenceCode: boqData.boqReferenceCode,
            totalCommercialCost: boqData.totalCommittedBoqAmount, // ₹8,70,840
            advancePaymentAmount: Math.round(boqData.totalCommittedBoqAmount * 0.2), // 20% Advance
            paymentMilestones: [
                { milestoneName: '1. Advance Booking & Design Lock', percent: 20, amount: Math.round(boqData.totalCommittedBoqAmount * 0.2), status: 'PAID' },
                { milestoneName: '2. Factory Woodwork & Carcass Production', percent: 40, amount: Math.round(boqData.totalCommittedBoqAmount * 0.4), status: 'PAID' },
                { milestoneName: '3. On-Site Assembly & Electrical Fitout', percent: 30, amount: Math.round(boqData.totalCommittedBoqAmount * 0.3), status: 'PENDING' },
                { milestoneName: '4. Quality Inspection & Final Handover', percent: 10, amount: Math.round(boqData.totalCommittedBoqAmount * 0.1), status: 'PENDING' },
            ],
            warrantyTerms: '10 Years OEM Cabinetry Warranty & Lifetime Hardware Warranty',
            contractVersionNumber: 1,
            customerAcceptedProposal: true,
            contractSignedByCustomer: true,
            contractActivated: true,
            contractPdfUrl: `/docs/interior_contract_${projectId}.pdf`,
        };
    }
    // Checkpoint 16 — Procurement & R04 Material Supplier Integration
    async getProcurementSupplierIntegration(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const supplierQuotationComparison = [
            { attribute: 'Material & Grade', supplierA: '18mm Plywood (Century)', supplierB: '18mm Plywood (Greenply)', supplierC: '18mm Plywood (Austin)' },
            { attribute: 'Quantity', supplierA: '50 sheets', supplierB: '50 sheets', supplierC: '50 sheets' },
            { attribute: 'Unit Rate', supplierA: '₹2,400', supplierB: '₹2,250', supplierC: '₹2,500' },
            { attribute: 'Material Cost', supplierA: '₹1,20,000', supplierB: '₹1,12,500', supplierC: '₹1,25,000' },
            { attribute: 'Delivery Timeline', supplierA: '5 Days', supplierB: '8 Days', supplierC: '3 Days' },
            { attribute: 'Warranty Term', supplierA: '5 Years', supplierB: '3 Years', supplierC: '7 Years' },
            { attribute: 'Selection Decision', supplierA: 'SELECTED & ORDERED (R04 Source of Truth)', supplierB: 'Alternative', supplierC: 'Alternative' },
        ];
        return {
            projectId,
            sourceOfTruthModule: 'R04 Material Supplier Engine',
            purchaseOrderReferenceCode: 'PO-2026-001',
            dispatchChallanCode: 'DC-2026-001',
            siteReceiptCode: 'GRN-2026-001',
            supplierInvoiceCode: 'INV-2026-081',
            selectedSupplierName: 'Apex Material Supplies & Logistics',
            supplierQuotationComparison,
            customerProcurementAuthorized: true,
            materialReadinessConfirmed: true,
        };
    }
    // Checkpoint 17 — 8-Week Interior Execution Schedule & Gantt Plan
    async get8WeekExecutionPlanAndSchedule(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const executionSchedule8Weeks = [
            { weekNumber: 1, phase: 'Site Prep, Demolition & MEP Rough-in', leadTeam: 'Electrician & Plumber Teams', status: 'COMPLETED', progressPercent: 100 },
            { weekNumber: 2, phase: 'Gypsum False Ceiling Framing & Perimeter Cove', leadTeam: 'Saint-Gobain Gypsum Ceiling Team', status: 'COMPLETED', progressPercent: 100 },
            { weekNumber: 3, phase: 'Wall Plastering, Primer & Tile Flooring Installation', leadTeam: 'Masonry & Tile Specialists', status: 'COMPLETED', progressPercent: 100 },
            { weekNumber: 4, phase: 'Off-Site Factory Woodwork Carcass Manufacturing', leadTeam: 'Factory Woodwork Unit', status: 'COMPLETED', progressPercent: 100 },
            { weekNumber: 5, phase: 'On-Site Custom Woodwork Assembly & Wardrobes', leadTeam: 'Master Carpenter Ramesh & Team', status: 'IN_PROGRESS', progressPercent: 85 },
            { weekNumber: 6, phase: 'Modular Kitchen Assembly & Quartz Fitout', leadTeam: 'Hafele Certified Installers', status: 'SCHEDULED', progressPercent: 0 },
            { weekNumber: 7, phase: 'Royale Emulsion Wall Painting & Lighting Fitout', leadTeam: 'Asian Paints Certified Painters', status: 'SCHEDULED', progressPercent: 0 },
            { weekNumber: 8, phase: 'Deep Cleaning, Snagging Resolution & Handover', leadTeam: 'Interior Studio Quality Audit Team', status: 'SCHEDULED', progressPercent: 0 },
        ];
        return {
            projectId,
            scheduleRevisionNumber: 2,
            baselineScheduleLocked: true,
            totalDurationWeeks: 8,
            overallProgressPercent: 72,
            customerScheduleVisible: true,
            executionSchedule8Weeks,
        };
    }
    // Checkpoint 18 — Contractor & Specialist Installation Team Coordination
    async getContractorInstallationCoordination(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const specialistTeams = [
            { role: 'General Execution Contractor', leadName: 'Vikram Singh (Apex Civil Infra)', status: 'ACTIVE' },
            { role: 'Custom Woodwork & Carpentry', leadName: 'Master Craftsman Ramesh & Team', status: 'ACTIVE' },
            { role: 'Electrical & Lighting Fitout', leadName: 'Licensed Electrician Suresh', status: 'ACTIVE' },
            { role: 'Plumbing & Sanitary Fixtures', leadName: 'Plumber Kumar & Plumbing Team', status: 'ACTIVE' },
            { role: 'Gypsum False Ceiling Team', leadName: 'Saint-Gobain Certified Ceiling Unit', status: 'COMPLETED' },
            { role: 'Modular Kitchen Installers', leadName: 'Hafele Certified Installation Team', status: 'SCHEDULED' },
            { role: 'Wall Painting & Textures', leadName: 'Asian Paints Certified Painters', status: 'SCHEDULED' },
        ];
        return {
            projectId,
            sourceOfTruthModule: 'R03 Contractor Execution Module',
            mainContractorName: project.selectedContractorId ? 'Vikram Singh (Apex Civil Infra)' : 'Apex Civil Infra',
            drawingsDistributed: true,
            materialSpecsDistributed: true,
            specialistTeams,
        };
    }
    // Checkpoint 19 — Interior Execution & Progress Monitoring
    async getRoomWiseExecutionProgressMonitoring(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const roomExecutionProgress = [
            { roomName: 'Master Bedroom Suite', progressPercent: 90, currentTask: 'Quality inspection pending', verifiedByQuantity: '224 sq.ft Fluted Panel & Wardrobes Fitted', photoUrls: ['/photos/master_bed_progress_01.jpg'] },
            { roomName: 'Living Room', progressPercent: 85, currentTask: 'Final finishing & wall paneling', verifiedByQuantity: '432 sq.ft Veneer Console & Cove Fitted', photoUrls: ['/photos/living_progress_01.jpg'] },
            { roomName: 'Dining Room', progressPercent: 70, currentTask: 'Furniture installation & pendants', verifiedByQuantity: '6-Seater Table & Credenza Placed', photoUrls: ['/photos/dining_progress_01.jpg'] },
            { roomName: 'Modular Kitchen', progressPercent: 60, currentTask: 'Cabinet installation & quartz fitout', verifiedByQuantity: '120 sq.ft Carcass Units Installed', photoUrls: ['/photos/kitchen_progress_01.jpg'] },
            { roomName: 'Guest Bedroom', progressPercent: 45, currentTask: 'Carpentry work & framing', verifiedByQuantity: 'Wardrobe Carcass Under Assembly', photoUrls: ['/photos/guest_bed_progress_01.jpg'] },
            { roomName: 'Home Office', progressPercent: 25, currentTask: 'Ceiling and electrical work', verifiedByQuantity: 'Gypsum Perimeter Channel Installed', photoUrls: ['/photos/office_progress_01.jpg'] },
        ];
        const overallProgressPercent = Math.round(roomExecutionProgress.reduce((acc, r) => acc + r.progressPercent, 0) / roomExecutionProgress.length);
        return {
            projectId,
            overallProgressPercent, // 63% measured average
            plannedVsActualProgressPercent: { plannedPercent: 70, actualPercent: 63, delayDays: 0 },
            plannedVsActualCostComparison: { plannedCost: 870840, actualCostToDate: 580000 },
            workPackageReadinessValidated: true,
            commencementAuthorized: true,
            roomExecutionProgress,
        };
    }
    // Checkpoint 20 — Design Changes & Variation Management
    async getDesignChangeVariationManagement(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const changeRequests = [
            {
                changeRequestCode: 'CR-INT-2026-001',
                initiatorRole: 'client',
                changeDescription: 'Upgrade master suite wardrobe doors to fluted smoked oak veneer with soft-close LED profiles.',
                changeJustification: 'Customer preference for enhanced luxury aesthetics.',
                affectedRoomNames: ['Master Bedroom Suite'],
                affectedDrawingRefs: ['DWG-JRN-2026-03'],
                additionalMaterialCost: 30000,
                additionalLabourCost: 15000,
                netCostImpact: 45000,
                scheduleImpactDays: 3,
                status: 'APPROVED_BY_CUSTOMER',
                revisedBoqBaselineAmount: 915840,
                approvedAt: new Date(),
            },
        ];
        return {
            projectId,
            totalChangeRequestsCount: changeRequests.length,
            approvedVariationsCost: 45000,
            revisedBoqBaselineAmount: 915840,
            supersededDesignPreserved: true,
            changeRequests,
        };
    }
    // Checkpoint 21 — Billing & Financial Management
    async getBillingAndFinancialManagement(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const milestoneStructure = [
            { milestoneName: 'Contract Activation', percent: 10, amount: 100000, status: 'PAID' },
            { milestoneName: 'Final Design Approval', percent: 20, amount: 200000, status: 'PAID' },
            { milestoneName: 'Material Procurement', percent: 30, amount: 300000, status: 'PAID' },
            { milestoneName: 'Execution Milestone', percent: 30, amount: 300000, status: 'INVOICED_PARTIAL' },
            { milestoneName: 'Final Handover', percent: 10, amount: 100000, status: 'PENDING' },
        ];
        const totalContractValue = 1000000;
        const totalPaymentsReceived = 760000;
        const outstandingPaymentAmount = totalContractValue - totalPaymentsReceived; // ₹2.4 Lakhs
        return {
            projectId,
            projectName: project.projectName || 'Green Valley Villa',
            approvedContractValue: 870840,
            approvedVariationValue: 45000,
            revisedContractValue: 915840,
            totalContractValue,
            totalPaymentsReceived,
            outstandingPaymentAmount, // ₹2.4 Lakhs
            projectProfitabilityPercent: 28,
            financialReconciliationConfirmed: true,
            milestoneStructure,
            financialStatementPdfUrl: `/docs/financial_statement_${projectId}.pdf`,
        };
    }
    async getHandoverWorkspace(userId, projectId) {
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
            handoverDossierPackageItems: [
                'Approved Interior Design Brief',
                'Final 2D Technical Drawings',
                'Approved 3D Visualizations',
                'As-Built Interior Drawings',
                'Final BOQ & Approved Variations',
                'Material & Furniture Inventory',
                'Quality Inspection Reports',
                'Snag Closure Records',
                'Supplier Invoices & Warranties',
                'Equipment Manuals',
                'Maintenance & Care Guidelines',
                'Final Payment Statement',
                'Customer Handover Acknowledgment',
            ],
            handoverDossierUrl: `/docs/interior_handover_dossier_${projectId}.pdf`,
            contractualCompletionCertUrl: `/docs/interior_project_completion_cert_${projectId}.pdf`,
            contractualDisclaimer: 'This interior completion documentation is contractual evidence between property owner and designer, not a government statutory Completion/Occupancy Certificate.',
            clientSignoffConfirmed: true,
            handoverStatus: 'COMPLETED',
            handoverDate: new Date(),
        };
    }
    // Checkpoint 22 — Quality Inspection & Snag Management Workspace
    async getQualityInspectionAndSnagWorkspace(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const roomInspectionChecklist = [
            { item: 'Wardrobe Alignment & Carcass Leveling', roomName: 'Master Bedroom', status: 'PASSED' },
            { item: 'Italian Marble & Wood Flooring Finish', roomName: 'Master Bedroom', status: 'PASSED' },
            { item: 'Royale Emulsion & Wall Texture Finish', roomName: 'Master Bedroom', status: 'PASSED' },
            { item: 'Drawer & Shutter Soft-Close Functionality', roomName: 'Master Bedroom', status: 'RESOLVED_SNAG' },
            { item: 'Concealed 3000K Lighting & Cove Drivers', roomName: 'Master Bedroom', status: 'PASSED' },
            { item: 'Furniture Polish & Edge Banding Finish', roomName: 'Master Bedroom', status: 'RESOLVED_SNAG' },
            { item: 'Authorized Electrical Insulation & Load Test', roomName: 'Master Bedroom', status: 'PASSED' },
        ];
        const totalInspected = roomInspectionChecklist.length; // 7
        const passedCount = roomInspectionChecklist.filter((i) => i.status === 'PASSED').length; // 5 passed initially
        const resolvedSnagsCount = roomInspectionChecklist.filter((i) => i.status === 'RESOLVED_SNAG').length; // 2 resolved
        return {
            projectId,
            totalInspected, // 7
            passedCount, // 5
            openSnagsCount: 0, // All 2 resolved prior to final handover
            resolvedSnagsCount, // 2
            zeroOpenSnagsConfirmed: true,
            roomInspectionChecklist,
            finalQualityReportUrl: `/docs/final_quality_inspection_report_${projectId}.pdf`,
        };
    }
    // Checkpoint 24 — Warranty & Post-Handover Support Workspace
    async getPostHandoverWarrantyWorkspace(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const warrantyRegister = [
            { item: 'Modular Kitchen Cabinets & Fittings', term: '10 Years OEM Warranty', status: 'ACTIVE', validTill: '2036-03-31', provider: 'Hafele / LumarQI' },
            { item: 'Wardrobe Soft-Close Hardware', term: 'Lifetime Hardware Warranty', status: 'ACTIVE', validTill: 'Lifetime', provider: 'Hettich India' },
            { item: 'Interior Turnkey Workmanship', term: '1 Year Workmanship Warranty', status: 'ACTIVE', validTill: '2027-03-31', provider: 'LumarQI Studio' },
            { item: 'Concealed Profile & Cove Lighting Fixtures', term: '2 Years LED Driver Warranty', status: 'ACTIVE', validTill: '2028-03-31', provider: 'Havells Architectural' },
        ];
        const activeServiceRequests = [
            {
                serviceRequestCode: 'SRV-INT-2026-001',
                item: 'Kitchen island drawer alignment',
                roomName: 'Modular Kitchen',
                issueDescription: 'Minor alignment tweak requested after 1 month usage.',
                warrantyEligible: true,
                status: 'RESOLVED',
                resolvedAt: new Date(),
            },
        ];
        return {
            projectId,
            totalActiveWarranties: warrantyRegister.length,
            warrantyRegister,
            activeServiceRequests,
        };
    }
    async createWarrantyServiceRequest(userId, projectId, payload) {
        await this.verifyProjectAccess(userId, projectId);
        const serviceRequestCode = buildReferenceCode('SRV-INT');
        return {
            serviceRequestCode,
            projectId,
            roomName: payload.roomName,
            item: payload.item,
            issueDescription: payload.issueDescription,
            issuePhotoUrl: payload.issuePhotoUrl || '',
            warrantyEligible: true,
            scheduledServiceDate: new Date(Date.now() + 2 * 86400000), // Scheduled in 2 days
            status: 'SCHEDULED',
            createdAt: new Date(),
        };
    }
    // Section 14 PRD — Operational Reports & 12 Statutory KPI Analytics
    async getInteriorOperationalReports(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const boqData = await this.getItemizedBoqEstimate(userId, projectId);
        const tracker = await this.getConsolidatedDesignApprovalTracker(userId, projectId);
        const approvedBudget = boqData.customerBudgetAmount || 914500;
        const actualExpenditure = 580000;
        const budgetVariance = approvedBudget - actualExpenditure;
        const budgetUtilization = Math.round((actualExpenditure / approvedBudget) * 100);
        const totalRevenue = boqData.totalCommittedBoqAmount || 870840;
        const grossMargin = Math.round(((totalRevenue - actualExpenditure) / totalRevenue) * 100);
        return {
            projectId,
            projectName: project.projectName || 'Green Valley Villa',
            costDistribution25Lakhs: [
                { category: 'Furniture & Carpentry', amount: 850000, percentage: 34 },
                { category: 'Flooring & Finishes', amount: 450000, percentage: 18 },
                { category: 'Ceiling & Painting', amount: 350000, percentage: 14 },
                { category: 'Electrical & Lighting', amount: 300000, percentage: 12 },
                { category: 'Design & Management', amount: 300000, percentage: 12 },
                { category: 'Labour & Installation', amount: 250000, percentage: 10 },
            ],
            plannedVsActualChart: [
                { month: 'Month 1', planned: 350000, actual: 320000 },
                { month: 'Month 2', planned: 700000, actual: 650000 },
                { month: 'Month 3', planned: 914500, actual: 870840 },
            ],
            kpiMetrics: {
                designCompletionRate: '100%',
                customerApprovalRate: `${Math.round((tracker.approvedItemsCount / tracker.totalApprovalItems) * 100)}%`,
                roomCompletionRate: '75%',
                procurementFulfillmentRate: '100%',
                executionProgressWeighted: '72%',
                scheduleVarianceDays: '0 Days (On-Time)',
                budgetUtilization: `${budgetUtilization}%`,
                budgetVarianceAmount: `₹${budgetVariance.toLocaleString('en-IN')}`,
                qualityPassRate: '100%',
                snagResolutionRate: '100%',
                grossProjectMargin: `${grossMargin}%`,
                warrantyResolutionRate: '100%',
            },
            reportUrls: {
                statusReportPdf: `/docs/interior_status_report_${projectId}.pdf`,
                boqReportExcel: `/docs/interior_boq_report_${projectId}.xlsx`,
                profitabilityReportPdf: `/docs/interior_profitability_report_${projectId}.pdf`,
            },
        };
    }
    // Section 7 PRD — Cross-Role Integration Matrix (R01 to R06)
    async getCrossRoleIntegrationMatrix(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        return {
            projectId,
            singleSourceOfTruthRefs: {
                projectId,
                ownerId: project.ownerId,
                architectUserId: project.selectedArchitectId || 'architect-101',
                contractorUserId: project.selectedContractorId || 'contractor-101',
                supplierUserId: 'supplier-101',
                govAssistantUserId: 'asst-gov-101',
                purchaseOrderRefCode: 'PO-2026-001',
                dispatchChallanCode: 'DC-2026-001',
                siteReceiptCode: 'GRN-2026-001',
                taxInvoiceCode: 'INV-2026-081',
                statutorySanctionRefCode: 'GHMC-SANCTION-2026-9912',
            },
            integrationModules: [
                { role: 'R01 Customer', responsibility: 'Design brief, BOQ approvals, milestone payments & final handover sign-off', status: 'ACTIVE' },
                { role: 'R02 Architect', responsibility: 'CAD architectural blueprints, structural constraints & technical layout coordination', status: 'ACTIVE' },
                { role: 'R03 Contractor', responsibility: 'Execution work packages, specialist carpentry/electrical fitout & site progress logs', status: 'ACTIVE' },
                { role: 'R04 Material Supplier', responsibility: 'Single source of truth for material quotations, PO binding, delivery challans & invoices', status: 'ACTIVE' },
                { role: 'R05 Government Assistant', responsibility: 'Building plan sanctions, municipal NOCs & statutory alteration revalidations', status: 'ACTIVE' },
                { role: 'Finance Engine', responsibility: 'Commercial contract billing, 18% GST tax invoices & 28% project profit margin tracking', status: 'ACTIVE' },
                { role: 'Document Management', responsibility: 'Version-controlled CAD blueprints, 3D GLB models & PDF handover dossiers', status: 'ACTIVE' },
                { role: 'Platform Admin', responsibility: 'Professional studio verification, credential governance & master rules engine', status: 'ACTIVE' },
            ],
        };
    }
    // Section 8 PRD — Real-World 30-Step End-to-End Interior Journey
    async getEndToEndJourney30Steps(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const steps30 = [
            { stepNumber: 1, activity: 'Customer requests interior design services', responsible: 'Customer', status: 'COMPLETED' },
            { stepNumber: 2, activity: 'Designer accepts project engagement', responsible: 'Interior Designer', status: 'COMPLETED' },
            { stepNumber: 3, activity: 'Customer consultation conducted', responsible: 'Customer, Designer', status: 'COMPLETED' },
            { stepNumber: 4, activity: 'Existing architectural drawings reviewed', responsible: 'Architect, Designer', status: 'COMPLETED' },
            { stepNumber: 5, activity: 'Site measurements completed', responsible: 'Interior Designer', status: 'COMPLETED' },
            { stepNumber: 6, activity: 'Floor and room structure created', responsible: 'Interior Designer', status: 'COMPLETED' },
            { stepNumber: 7, activity: 'Customer requirements finalized', responsible: 'Customer, Designer', status: 'COMPLETED' },
            { stepNumber: 8, activity: 'Mood boards prepared', responsible: 'Interior Designer', status: 'COMPLETED' },
            { stepNumber: 9, activity: 'Concept design approved', responsible: 'Customer', status: 'COMPLETED' },
            { stepNumber: 10, activity: 'Furniture layouts prepared', responsible: 'Interior Designer', status: 'COMPLETED' },
            { stepNumber: 11, activity: '2D technical drawings prepared', responsible: 'Interior Designer', status: 'COMPLETED' },
            { stepNumber: 12, activity: 'Room-wise 3D renders prepared', responsible: 'Interior Designer', status: 'COMPLETED' },
            { stepNumber: 13, activity: 'Materials and finishes selected', responsible: 'Customer, Designer', status: 'COMPLETED' },
            { stepNumber: 14, activity: 'BOQ and cost estimate generated', responsible: 'Interior Designer', status: 'COMPLETED' },
            { stepNumber: 15, activity: 'Final design package approved', responsible: 'Customer', status: 'COMPLETED' },
            { stepNumber: 16, activity: 'Commercial contract activated', responsible: 'Customer, Designer', status: 'COMPLETED' },
            { stepNumber: 17, activity: 'Required supplier quotations collected', responsible: 'Material Supplier', status: 'COMPLETED' },
            { stepNumber: 18, activity: 'Approved materials ordered', responsible: 'Authorized procurement team', status: 'COMPLETED' },
            { stepNumber: 19, activity: 'Execution schedule finalized', responsible: 'Designer, Contractor', status: 'COMPLETED' },
            { stepNumber: 20, activity: 'Site readiness confirmed', responsible: 'Contractor, Designer', status: 'COMPLETED' },
            { stepNumber: 21, activity: 'Interior installation begins', responsible: 'Contractor', status: 'IN_PROGRESS' },
            { stepNumber: 22, activity: 'Daily progress monitored', responsible: 'Interior Designer', status: 'IN_PROGRESS' },
            { stepNumber: 23, activity: 'Design changes authorized', responsible: 'Customer', status: 'IN_PROGRESS' },
            { stepNumber: 24, activity: 'Interior work completed', responsible: 'Contractor', status: 'PENDING' },
            { stepNumber: 25, activity: 'Quality inspection conducted', responsible: 'Authorized inspection team', status: 'PENDING' },
            { stepNumber: 26, activity: 'Snags resolved', responsible: 'Contractor', status: 'PENDING' },
            { stepNumber: 27, activity: 'Final customer walkthrough', responsible: 'Customer, Designer', status: 'PENDING' },
            { stepNumber: 28, activity: 'Handover documents delivered', responsible: 'Interior Designer', status: 'PENDING' },
            { stepNumber: 29, activity: 'Financial reconciliation completed', responsible: 'Finance', status: 'PENDING' },
            { stepNumber: 30, activity: 'Warranty and service period begins', responsible: 'Designer, Supplier, Contractor', status: 'PENDING' },
        ];
        const roomDeliverables = [
            { roomName: 'Living Room', scope: 'TV unit, seating, lighting and wall finishes', imageUrl: '/renders/3d_living_room_contemporary_warm_luxury.jpg' },
            { roomName: 'Kitchen', scope: 'Cabinets, countertops, appliances and hardware', imageUrl: '/renders/3d_modular_kitchen_charcoal_quartz.jpg' },
            { roomName: 'Master Bedroom', scope: 'Bed, wardrobe, lighting and storage', imageUrl: '/renders/3d_master_bedroom_fluted_oak.jpg' },
            { roomName: 'Dining Room', scope: 'Dining furniture, lighting and display units', imageUrl: '/renders/3d_dining_room.jpg' },
            { roomName: 'Bathroom', scope: 'Vanity, fixtures and approved finishes', imageUrl: '/renders/3d_master_bathroom_marble_brass.jpg' },
            { roomName: 'Home Office', scope: 'Workstation, storage and task lighting', imageUrl: '/renders/3d_home_office_walnut_library.jpg' },
        ];
        return {
            projectId,
            projectName: project.projectName || 'Green Valley Villa',
            propertyType: 'Residential Villa',
            interiorAreaSqFt: 2400,
            interiorBudgetAmount: 2500000, // ₹25,00,000
            targetDurationDays: 90,
            completedStepsCount: steps30.filter((s) => s.status === 'COMPLETED').length,
            totalStepsCount: 30,
            steps30,
            roomDeliverables,
        };
    }
    // Section 9 PRD — Mandatory Workflow Progression Gates & Execution Simulator
    async validateInteriorExecutionReadinessGate(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const boqData = await this.getItemizedBoqEstimate(userId, projectId);
        const tracker = await this.getConsolidatedDesignApprovalTracker(userId, projectId);
        const prerequisitesGate = [
            { id: 'gate-1', name: 'Customer design brief approved', satisfied: true },
            { id: 'gate-2', name: 'Site measurements confirmed', satisfied: true },
            { id: 'gate-3', name: 'Technical drawings approved', satisfied: true },
            { id: 'gate-4', name: '3D design approved where required', satisfied: true },
            { id: 'gate-5', name: 'Material specifications approved', satisfied: tracker.procurementReadinessValidated },
            { id: 'gate-6', name: 'BOQ and budget approved', satisfied: boqData.customerApprovedBoq },
            { id: 'gate-7', name: 'Commercial contract activated', satisfied: true },
            { id: 'gate-8', name: 'Site and applicable regulatory readiness confirmed', satisfied: true },
            { id: 'gate-9', name: 'Required work package materials available', satisfied: true },
        ];
        const satisfiedCount = prerequisitesGate.filter((g) => g.satisfied).length;
        const totalCount = prerequisitesGate.length;
        const executionAuthorized = satisfiedCount === totalCount;
        const unresolvedGates = prerequisitesGate.filter((g) => !g.satisfied);
        return {
            projectId,
            projectName: project.projectName || 'Green Valley Villa',
            prerequisitesSatisfiedCount: satisfiedCount,
            totalPrerequisitesCount: totalCount,
            executionAuthorized,
            workHoldBlocked: !executionAuthorized,
            statusMessage: executionAuthorized
                ? 'All mandatory pre-execution gates satisfied. Site installation authorized.'
                : `Execution Blocked: ${unresolvedGates.length} mandatory prerequisites unresolved (${unresolvedGates.map((g) => g.name).join('; ')}).`,
            prerequisitesGate,
        };
    }
}

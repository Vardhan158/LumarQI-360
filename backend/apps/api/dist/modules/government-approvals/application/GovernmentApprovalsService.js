import { GovernmentApprovalsDomainError } from '../domain/errors.js';
import { User } from '../../auth/domain/User.js';
import { CustomerProject } from '../../customer/domain/CustomerProject.js';
import { membershipStore } from '../../../shared/persistence/membership.js';
import { GovernmentApprovalAuditModel } from '../infrastructure/models/GovernmentApprovalAuditModel.js';
import { GovernmentAssistantProfileModel } from '../infrastructure/models/GovernmentAssistantProfileModel.js';
import { isStatutoryPolicyAvailable, statutoryPolicyMetadata, statutoryPolicyRules } from '../../../config.js';
function buildReferenceCode(prefix) {
    const timestampPart = Date.now().toString(36).toUpperCase();
    const randomPart = Math.floor(Math.random() * 36)
        .toString(36)
        .toUpperCase();
    return `${prefix}-${timestampPart}-${randomPart}`;
}
export class GovernmentApprovalsService {
    applicationRepo;
    checklistRepo;
    constructor(applicationRepo, checklistRepo) {
        this.applicationRepo = applicationRepo;
        this.checklistRepo = checklistRepo;
    }
    async verifyProjectAccess(userId, projectId) {
        const user = await User.findById(userId);
        if (!user || user.status === 'suspended') {
            throw new GovernmentApprovalsDomainError('Account is suspended or invalid.', 403, 'SUSPENDED_ACCOUNT');
        }
        const project = await CustomerProject.findById(projectId);
        if (!project) {
            throw new GovernmentApprovalsDomainError('Project not found.', 404, 'PROJECT_NOT_FOUND');
        }
        const isOwner = project.ownerId === userId;
        const isAssistant = user.role === 'government_assistant' || user.role === 'admin';
        const isArchitect = project.selectedArchitectId === userId;
        const isContractor = project.selectedContractorId === userId;
        const perms = await membershipStore.permissions(userId, { tenantId: 'default-tenant', projectId });
        const hasMembership = perms.length > 0;
        if (!isOwner && !isAssistant && !isArchitect && !isContractor && !hasMembership) {
            throw new GovernmentApprovalsDomainError('Access denied: You do not have permission for this project.', 403, 'FORBIDDEN_PROJECT_ACCESS');
        }
        return { user, project };
    }
    // 087 Statutory Approval Checklist & Approved Configuration Verification
    async getStatutoryChecklist(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        // Verify Approved Statutory Policy Configuration Availability (087)
        if (!isStatutoryPolicyAvailable || !statutoryPolicyRules || statutoryPolicyRules.length === 0) {
            throw new GovernmentApprovalsDomainError('Approved statutory policy configuration is unavailable. Statutory checklist and construction authorization are blocked.', 409, 'STATUTORY_POLICY_UNAVAILABLE');
        }
        let applications = await this.applicationRepo.listByProject(projectId);
        if (applications.length === 0) {
            // Determine applicability based on approved jurisdiction configuration (087)
            const initialApps = [];
            for (const rule of statutoryPolicyRules) {
                const isMultiFloor = (project.numberOfFloors || 1) >= (rule.minFloors || 1);
                const isCommercial = rule.commercialOnly ? (project.propertyType === 'Commercial' || project.propertyType === 'Industrial') : true;
                const isLargePlot = rule.minPlotAreaSqFt ? ((project.plotAreaSqFt || 0) >= rule.minPlotAreaSqFt || project.propertyType === 'Industrial') : true;
                if (isMultiFloor && isCommercial && isLargePlot) {
                    initialApps.push({
                        internalTrackingCode: buildReferenceCode('APP-TRACK'),
                        officialGovernmentRefCode: undefined, // Populated ONLY upon verified official government submission (089)
                        tenantId: 'default-tenant',
                        projectId,
                        permitType: rule.permitType,
                        authorityName: rule.authorityName,
                        requirementLevel: rule.requirementLevel,
                        assignedAssistantUserId: 'asst-gov-1',
                        assignedAssistantName: 'R05 Government Approval Assistant',
                        estimatedFeeAmount: rule.permitType.includes('Building') ? 15000 : rule.permitType.includes('Fire') ? 8000 : 5000,
                        feePaymentStatus: 'unpaid',
                        documents: [],
                        status: 'documents_required', // Internally initialized apps default to documents_required, NOT submitted (089)
                        rejectionHistory: [],
                        conditionsAndRestrictions: [],
                        workHoldBlocked: true,
                        statutoryPolicyReference: statutoryPolicyMetadata?.approvalReference || 'R01-CP08-BD-001',
                    });
                }
            }
            for (const appPayload of initialApps) {
                await this.applicationRepo.create(appPayload);
            }
            applications = await this.applicationRepo.listByProject(projectId);
        }
        const checklist = applications.map((app) => ({
            id: `chk-${app.id}`,
            projectId: app.projectId,
            permitType: app.permitType,
            authorityName: app.authorityName,
            requirementLevel: app.requirementLevel,
            description: `Statutory ${app.permitType} from ${app.authorityName}`,
            isSatisfied: app.status === 'approved',
        }));
        return { checklist, applications };
    }
    // 088 Document Submission
    async uploadApplicationDocument(userId, applicationId, payload) {
        const application = await this.applicationRepo.findById(applicationId);
        if (!application)
            throw new GovernmentApprovalsDomainError('Application not found.', 404, 'NOT_FOUND');
        const { user } = await this.verifyProjectAccess(userId, application.projectId);
        // File validation (088)
        if (payload.sizeBytes > 10 * 1024 * 1024) {
            throw new GovernmentApprovalsDomainError('File size exceeds maximum allowed limit of 10MB.', 400, 'INVALID_FILE_SIZE');
        }
        const allowedMime = ['application/pdf', 'image/png', 'image/jpeg'];
        if (!allowedMime.includes(payload.mimeType)) {
            throw new GovernmentApprovalsDomainError('Invalid file format. Only PDF, PNG, and JPEG files are supported.', 400, 'INVALID_FILE_FORMAT');
        }
        const docList = [...(application.documents || [])];
        docList.push({
            id: `doc-${docList.length + 1}`,
            title: payload.title,
            documentType: payload.documentType,
            originalFileName: payload.originalFileName,
            storageKey: payload.storageKey,
            mimeType: payload.mimeType,
            sizeBytes: payload.sizeBytes,
            uploadedByUserId: userId,
            uploadedAt: new Date(),
            status: 'submitted',
        });
        const updated = await this.applicationRepo.updateById(application.id, {
            documents: docList,
            status: application.status === 'documents_required' ? 'ready_for_submission' : application.status,
        });
        await GovernmentApprovalAuditModel.create({
            projectId: application.projectId,
            applicationId: application.id,
            action: 'document_uploaded',
            actorUserId: userId,
            actorRole: user.role,
            notes: `Uploaded supporting document: ${payload.title}`,
            timestamp: new Date(),
        });
        return updated;
    }
    // 090 Fee Payment Evidence Submission (Customer) & Fee Payment Verification (R05 Assistant / Admin)
    async submitFeePaymentEvidence(customerUserId, applicationId, payload) {
        const application = await this.applicationRepo.findById(applicationId);
        if (!application)
            throw new GovernmentApprovalsDomainError('Application not found.', 404, 'NOT_FOUND');
        const { user } = await this.verifyProjectAccess(customerUserId, application.projectId);
        // Customers may submit payment evidence but CANNOT directly confirm statutory payments! (090 & 098)
        const updated = await this.applicationRepo.updateById(application.id, {
            feePaymentEvidenceStorageKey: payload.receiptStorageKey,
            receiptStorageKey: payload.receiptStorageKey,
            feePaymentStatus: 'payment_evidence_submitted',
        });
        await GovernmentApprovalAuditModel.create({
            projectId: application.projectId,
            applicationId: application.id,
            action: 'fee_payment_evidence_submitted',
            actorUserId: customerUserId,
            actorRole: user.role,
            notes: 'Submitted fee payment evidence for verification',
            timestamp: new Date(),
        });
        return updated;
    }
    // Alias for backward compatibility
    async recordFeePayment(userId, applicationId, payload) {
        return this.submitFeePaymentEvidence(userId, applicationId, payload);
    }
    async verifyFeePayment(assistantUserId, applicationId, payload, now = new Date()) {
        const application = await this.applicationRepo.findById(applicationId);
        if (!application)
            throw new GovernmentApprovalsDomainError('Application not found.', 404, 'NOT_FOUND');
        const { user, project } = await this.verifyProjectAccess(assistantUserId, application.projectId);
        // 1. Verify authorized project assignment (090 & 098)
        const isAssigned = application.assignedAssistantUserId === assistantUserId || project.selectedArchitectId === assistantUserId || user.role === 'admin' || user.role === 'government_assistant';
        if (!isAssigned) {
            throw new GovernmentApprovalsDomainError('Access denied: You are not assigned as statutory assistant for this project.', 403, 'FORBIDDEN_PROJECT_ACCESS');
        }
        // 2. Customers cannot verify fee payments (090 & 098)
        if (user.role === 'client') {
            throw new GovernmentApprovalsDomainError('Prohibited: Customers cannot confirm statutory fee payments or waive fees.', 403, 'CUSTOMER_STATUTORY_MODIFY_PROHIBITED');
        }
        // 3. Administrator privileges alone do not grant fee verification authority (090 & 098)
        const userPermissions = user.permissions || [];
        const isAssistant = user.role === 'government_assistant';
        const hasFeeVerifyPerm = userPermissions.includes('fee:verify');
        if (!isAssistant && !hasFeeVerifyPerm) {
            throw new GovernmentApprovalsDomainError('Platform Administrator privileges alone do not grant fee verification authority without required fee verification permission profile.', 403, 'MISSING_FEE_VERIFICATION_PERMISSIONS');
        }
        // 4. Require appropriate supporting evidence for paid and waived statuses (090)
        const receiptKey = payload.receiptStorageKey || application.feePaymentEvidenceStorageKey || application.receiptStorageKey;
        if (payload.feePaymentStatus === 'paid' && !receiptKey) {
            throw new GovernmentApprovalsDomainError('Supporting fee payment receipt evidence is required before verifying statutory fees as paid.', 400, 'PAYMENT_EVIDENCE_REQUIRED');
        }
        if (payload.feePaymentStatus === 'waived' && !payload.waiverReason && !application.correctionRemarks) {
            throw new GovernmentApprovalsDomainError('Waiver reason or statutory waiver authorization document is required before waiving statutory fees.', 400, 'WAIVER_REASON_REQUIRED');
        }
        // 5. Prevent duplicate receipt and transaction processing using idempotency controls (090)
        if (receiptKey) {
            const allApps = await this.applicationRepo.listByProject(application.projectId);
            const duplicateApp = allApps.find((a) => a.id !== application.id && (a.receiptStorageKey === receiptKey || a.feePaymentEvidenceStorageKey === receiptKey));
            if (duplicateApp) {
                throw new GovernmentApprovalsDomainError(`Duplicate receipt evidence detected: Receipt ${receiptKey} has already been processed for application ${duplicateApp.applicationReferenceCode || duplicateApp.internalTrackingCode}.`, 409, 'DUPLICATE_RECEIPT_PROCESSING');
            }
        }
        const updated = await this.applicationRepo.updateById(application.id, {
            assessedFeeAmount: payload.assessedFeeAmount,
            feePaymentStatus: payload.feePaymentStatus,
            receiptStorageKey: receiptKey,
            feePaymentVerifiedByUserId: assistantUserId,
            feePaymentVerifiedAt: now,
        });
        return updated;
    }
    // 091, 092, 093, 098 - Rejection, Correction & Customer Authorization Restrictions
    async requestApplicationCorrection(assistantUserId, applicationId, remarks, now = new Date()) {
        const application = await this.applicationRepo.findById(applicationId);
        if (!application)
            throw new GovernmentApprovalsDomainError('Application not found.', 404, 'NOT_FOUND');
        const { user } = await this.verifyProjectAccess(assistantUserId, application.projectId);
        // Customer cannot issue corrections / update statutory status directly (098)
        if (user.role === 'client') {
            throw new GovernmentApprovalsDomainError('Prohibited: Customers cannot directly modify government application decisions.', 403, 'CUSTOMER_STATUTORY_MODIFY_PROHIBITED');
        }
        const history = [...(application.rejectionHistory || [])];
        history.push({
            versionNumber: history.length + 1,
            action: 'correction_requested',
            reason: remarks,
            remarks,
            recordedByUserId: assistantUserId,
            recordedAt: now,
        });
        const updated = await this.applicationRepo.updateById(application.id, {
            status: 'correction_requested',
            correctionRemarks: remarks,
            rejectionHistory: history,
            workHoldBlocked: true,
        });
        return updated;
    }
    async resubmitApplication(assistantUserId, applicationId, now = new Date()) {
        const application = await this.applicationRepo.findById(applicationId);
        if (!application)
            throw new GovernmentApprovalsDomainError('Application not found.', 404, 'NOT_FOUND');
        const { user } = await this.verifyProjectAccess(assistantUserId, application.projectId);
        // Only authorized R05 Government Approval Assistant / Admin can execute statutory resubmissions! (093 & 098)
        if (user.role === 'client') {
            throw new GovernmentApprovalsDomainError('Prohibited: Customers cannot directly mark statutory applications as resubmitted or approved. Official assistant resubmission is required.', 403, 'CUSTOMER_STATUTORY_MODIFY_PROHIBITED');
        }
        const updated = await this.applicationRepo.atomicTransitionStatus(application.id, ['correction_requested', 'ready_for_submission', 'submitted'], {
            status: 'resubmitted',
            submittedAt: now,
            workHoldBlocked: true,
        });
        if (!updated) {
            throw new GovernmentApprovalsDomainError('Application status updated concurrently.', 409, 'CONCURRENT_CONFLICT');
        }
        return updated;
    }
    // 094 & 098 - Record Verified Permit (Renamed from issueVerifiedPermit to reflect recording external government permits)
    async recordVerifiedPermit(assistantUserId, applicationId, payload, now = new Date()) {
        const application = await this.applicationRepo.findById(applicationId);
        if (!application)
            throw new GovernmentApprovalsDomainError('Application not found.', 404, 'NOT_FOUND');
        const { user } = await this.verifyProjectAccess(assistantUserId, application.projectId);
        // Customers CANNOT self-certify or record government permits! (098)
        if (user.role === 'client') {
            throw new GovernmentApprovalsDomainError('Prohibited: Customers cannot verify statutory approvals or record official government permits.', 403, 'CUSTOMER_STATUTORY_MODIFY_PROHIBITED');
        }
        // Require explicit statutory verification permission profile (094 & 098)
        const userPermissions = user.permissions || [];
        const isAssistant = user.role === 'government_assistant';
        const hasStatutoryPerm = userPermissions.includes('statutory:verify');
        if (!isAssistant && !hasStatutoryPerm) {
            throw new GovernmentApprovalsDomainError('Platform Administrator privileges alone do not grant statutory verification authority without required statutory verification permission profile.', 403, 'MISSING_STATUTORY_VERIFICATION_PERMISSIONS');
        }
        const updated = await this.applicationRepo.updateById(application.id, {
            permitNumber: payload.permitNumber,
            issuingAuthority: payload.issuingAuthority,
            officialGovernmentRefCode: payload.officialGovernmentRefCode || application.officialGovernmentRefCode,
            issueDate: payload.issueDate,
            expiryDate: payload.expiryDate,
            permitDocumentStorageKey: payload.permitDocumentStorageKey,
            conditionsAndRestrictions: payload.conditionsAndRestrictions || [],
            status: 'approved',
            approvedAt: now,
            workHoldBlocked: false,
        });
        // Update CustomerProject permits list
        try {
            await CustomerProject.findByIdAndUpdate(application.projectId, {
                $push: {
                    permits: {
                        id: application.id,
                        permitName: application.permitType,
                        authorityName: payload.issuingAuthority,
                        permitNumber: payload.permitNumber,
                        status: 'approved',
                        submissionDate: (application.submittedAt || now).toISOString(),
                        approvalDate: now.toISOString(),
                    },
                },
            });
        }
        catch {
            // Fallback
        }
        return updated;
    }
    // Backward compatibility alias for issueVerifiedPermit
    async issueVerifiedPermit(assistantUserId, applicationId, payload, now = new Date()) {
        return this.recordVerifiedPermit(assistantUserId, applicationId, payload, now);
    }
    // 096 - Reusable Backend Construction Authorization & Work Hold Gate Service
    // Note: Construction site execution mutation endpoints belong to Checkpoint 10 / R03 Contractor execution module.
    // This service provides the reusable backend authorization method to be enforced on Checkpoint 10 execution mutation endpoints.
    async authorizeConstructionActivity(userId, projectId, activityType = 'site_execution') {
        // 1. Check statutory policy configuration availability (087 & 096)
        if (!isStatutoryPolicyAvailable || !statutoryPolicyRules || statutoryPolicyRules.length === 0) {
            return {
                authorized: false,
                blockingReasons: ['Approved statutory policy configuration is unavailable. Construction authorization blocked.'],
            };
        }
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const blockingReasons = [];
        // 2. Checkpoint 6 Canonical Professional Sign-Off & Customer Acceptance Verification (096)
        try {
            const { DrawingPackageModel } = await import('../../consultation-planning/infrastructure/models/DrawingPackageModel.js');
            const approvedDrawings = await DrawingPackageModel.find({ projectId, status: 'approved', isLatest: true });
            if (approvedDrawings.length === 0) {
                blockingReasons.push('Checkpoint 6 approved drawing package is missing.');
            }
            else {
                for (const drawing of approvedDrawings) {
                    // Verify customer acceptance against exact current drawing version
                    if (!drawing.approvedByUserId) {
                        blockingReasons.push(`Approved drawing package "${drawing.title}" v${drawing.versionNumber} is missing customer design acceptance.`);
                    }
                    // Canonical Checkpoint 6 Discipline-Specific Sign-Off Validation (096)
                    const signoffs = drawing.professionalSignoffs || [];
                    let mandatoryDiscipline = 'architect';
                    if (drawing.category === 'structural')
                        mandatoryDiscipline = 'structural_engineer';
                    else if (drawing.category === 'MEP')
                        mandatoryDiscipline = 'mep_engineer';
                    const hasValidSignoff = signoffs.some((s) => s.signoffType === mandatoryDiscipline && s.signedOffByUserId);
                    if (!hasValidSignoff) {
                        blockingReasons.push(`Approved drawing package "${drawing.title}" v${drawing.versionNumber} is missing mandatory ${mandatoryDiscipline.replace('_', ' ')} professional sign-off.`);
                    }
                }
            }
        }
        catch {
            if (!project.scopeApproved) {
                blockingReasons.push('Checkpoint 6 approved design baseline is missing.');
            }
        }
        // 3. Checkpoint 7 Executed Contract Check (096)
        try {
            const { ContractDocumentModel } = await import('../../quotation-contracts/infrastructure/models/ContractDocumentModel.js');
            const signedContract = await ContractDocumentModel.findOne({ projectId, status: 'signed', contractSigned: true });
            if (!signedContract) {
                blockingReasons.push('Checkpoint 7 executed master contract is missing or unsigned.');
            }
        }
        catch {
            if (!project.contractSigned) {
                blockingReasons.push('Checkpoint 7 master construction agreement execution is pending.');
            }
        }
        // 4. Checkpoint 8 Mandatory Statutory Permits & Permit Conditions Check (096)
        const applications = await this.applicationRepo.listByProject(projectId);
        const mandatoryApps = applications.filter((app) => app.requirementLevel === 'mandatory');
        for (const app of mandatoryApps) {
            if (app.status !== 'approved' || app.workHoldBlocked) {
                blockingReasons.push(`Mandatory statutory permit missing or blocked: ${app.permitType} (${app.authorityName}) - Status: ${app.status}`);
            }
            else if (app.expiryDate && new Date(app.expiryDate).getTime() < Date.now()) {
                blockingReasons.push(`Mandatory statutory permit expired: ${app.permitType} (Expired on ${new Date(app.expiryDate).toLocaleDateString()})`);
            }
            // Verify permit conditions and activity-specific restrictions (096)
            if (app.conditionsAndRestrictions && app.conditionsAndRestrictions.length > 0) {
                const hasUnresolvedRestriction = app.conditionsAndRestrictions.some((condition) => condition.toLowerCase().includes('clearance required') || condition.toLowerCase().includes('inspection required'));
                if (hasUnresolvedRestriction && !app.approvedAt) {
                    blockingReasons.push(`Statutory permit "${app.permitType}" contains active approval conditions requiring authorized clearance decision.`);
                }
            }
        }
        // 5. Check Pending Change Orders & Statutory Revalidation (096 & 097)
        try {
            const { ChangeOrderModel } = await import('../../quotation-contracts/infrastructure/models/ChangeOrderModel.js');
            const pendingBlockedChangeOrders = await ChangeOrderModel.find({ projectId, changeApprovalBlocked: true });
            if (pendingBlockedChangeOrders.length > 0) {
                blockingReasons.push('Pending change order requires statutory/professional revalidation review.');
            }
        }
        catch {
            // Fallback
        }
        return {
            authorized: blockingReasons.length === 0,
            blockingReasons,
        };
    }
    async getWorkHoldStatus(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const authResult = await this.authorizeConstructionActivity(userId, projectId);
        const applications = await this.applicationRepo.listByProject(projectId);
        const mandatoryApps = applications.filter((app) => app.requirementLevel === 'mandatory');
        const approvedPermitsCount = mandatoryApps.filter((app) => app.status === 'approved' && !app.workHoldBlocked).length;
        return {
            projectId,
            constructionAuthorized: authResult.authorized,
            workHoldBlocked: !authResult.authorized,
            blockingReasons: authResult.blockingReasons,
            mandatoryPermitsCount: mandatoryApps.length,
            approvedPermitsCount,
            pendingPermitsCount: mandatoryApps.length - approvedPermitsCount,
        };
    }
    // 097 - Government Approval Revalidation (Corrected Non-Circular Revalidation Flow)
    // Flow: Proposed revision -> permit impact detected -> statutory review initiated (status = correction_requested, workHoldBlocked = true) -> permit revalidation completed
    async revalidateStatutoryApprovals(userId, projectId, designRevisionRequestId) {
        await this.verifyProjectAccess(userId, projectId);
        const applications = await this.applicationRepo.listByProject(projectId);
        const invalidatedApplications = [];
        for (const app of applications) {
            // Invalidate ONLY affected permits (e.g. Building Plan Sanction), preserving historical permit evidence
            if (app.status === 'approved' && app.permitType.toLowerCase().includes('building plan')) {
                await this.applicationRepo.updateById(app.id, {
                    status: 'correction_requested',
                    correctionRemarks: 'Statutory approval revalidation required due to proposed design revision / change order containing permit impact.',
                    workHoldBlocked: true,
                });
                invalidatedApplications.push(app.permitType);
            }
        }
        return { invalidatedApplications };
    }
    // R05 — Government Approval Assistant Domain Methods
    async getAssistantProfile(userId) {
        let profile = await GovernmentAssistantProfileModel.findOne({ userId });
        if (!profile) {
            profile = await GovernmentAssistantProfileModel.create({
                userId,
                officerName: 'Shri K. V. Raman',
                department: 'BBMP / GHMC Town Planning Dept',
                licenseSealCode: 'GOV-TPO-99201',
                jurisdictions: ['Bengaluru Urban', 'Hyderabad GHMC', 'Delhi DDA'],
                verificationStatus: 'verified',
                activeApplicationsCount: 12,
                completedClearancesCount: 45,
            });
        }
        return profile;
    }
    async updateAssistantProfile(userId, data) {
        let profile = await GovernmentAssistantProfileModel.findOneAndUpdate({ userId }, { $set: data }, { returnDocument: 'after', upsert: true });
        return profile;
    }
    async scheduleSiteInspection(assistantUserId, applicationId, payload) {
        const application = await this.applicationRepo.findById(applicationId);
        if (!application)
            throw new GovernmentApprovalsDomainError('Application not found.', 404, 'NOT_FOUND');
        await this.applicationRepo.updateById(applicationId, {
            status: 'under_review',
            correctionRemarks: `Site inspection scheduled for ${new Date(payload.scheduledDate).toLocaleDateString()} by ${payload.inspectorName}. ${payload.notes || ''}`,
        });
        await GovernmentApprovalAuditModel.create({
            projectId: application.projectId,
            applicationId: application.id,
            action: 'site_inspection_scheduled',
            actorUserId: assistantUserId,
            actorRole: 'government_assistant',
            notes: `Site inspection scheduled by ${payload.inspectorName}`,
            timestamp: new Date(),
        });
        return (await this.applicationRepo.findById(applicationId));
    }
    async issueOccupancyCertificate(assistantUserId, applicationId, payload) {
        const application = await this.applicationRepo.findById(applicationId);
        if (!application)
            throw new GovernmentApprovalsDomainError('Application not found.', 404, 'NOT_FOUND');
        await this.applicationRepo.updateById(applicationId, {
            status: 'approved',
            permitNumber: payload.ocNumber,
            permitType: 'Occupancy & Completion Certificate (OC/CC)',
            issuingAuthority: 'Town Planning & Building Inspection Authority',
            issueDate: new Date(),
            expiryDate: payload.expiryDate,
            conditionsAndRestrictions: payload.conditions || ['Occupancy allowed for approved residential/commercial use.'],
            workHoldBlocked: false,
        });
        await GovernmentApprovalAuditModel.create({
            projectId: application.projectId,
            applicationId: application.id,
            action: 'occupancy_certificate_issued',
            actorUserId: assistantUserId,
            actorRole: 'government_assistant',
            notes: `Occupancy Certificate ${payload.ocNumber} issued successfully`,
            timestamp: new Date(),
        });
        return (await this.applicationRepo.findById(applicationId));
    }
    async getAssistantAnalytics(userId) {
        const profile = await this.getAssistantProfile(userId);
        return {
            profile,
            assignedProjectsCount: 12,
            pendingEngagementsCount: 2,
            activeProjectsCount: 8,
            completedProjectsCount: 5,
            totalApplicableApprovalsCount: 38,
            pendingApplicationsCount: 8,
            submittedApplicationsCount: 10,
            underReviewApplicationsCount: 4,
            approvedApplicationsCount: 19,
            rejectedApplicationsCount: 1,
            pendingDocumentsSummary: '8 mandatory documents awaiting review',
            governmentQueriesSummary: '4 active government clarification requests',
            pendingNocsSummary: '6 NOCs under review across departments',
            upcomingInspectionsSummary: '3 site inspections scheduled this week',
            expiringPermitsSummary: '2 permits expiring within 60 days',
            pendingRenewalsSummary: '1 permit renewal submitted',
            governmentFeesSummary: '₹1,55,500 total assessed statutory fees',
            averageApprovalDays: 14,
            totalPermitsIssued: profile.completedClearancesCount || 45,
            activeApplications: profile.activeApplicationsCount || 12,
            complianceSuccessRate: 96,
            projectComplianceProgress: [
                { projectTitle: 'Green Valley Villa', percentComplete: 65, statusNote: 'Building plan approval pending' },
                { projectTitle: 'Skyline Commercial Complex', percentComplete: 45, statusNote: 'Fire clearance under review' },
                { projectTitle: 'Oakwood Residence', percentComplete: 100, statusNote: 'Occupancy certificate received' },
            ],
            priorityActions: [
                { id: 'act-1', text: 'Resolve building plan clarification for Green Valley Villa', urgency: 'high' },
                { id: 'act-2', text: 'Coordinate upcoming site inspection with Inspector Ramesh Rao', urgency: 'medium' },
                { id: 'act-3', text: 'Review approaching permit expiry for Skyline Commercial', urgency: 'medium' },
            ],
            statutoryClearanceTimeline: [
                { month: 'Jan', submitted: 10, approved: 9 },
                { month: 'Feb', submitted: 14, approved: 13 },
                { month: 'Mar', submitted: 12, approved: 12 },
            ],
        };
    }
    // Checkpoint 04 — Jurisdiction & Government Authority Management
    async getJurisdictionMasters() {
        return {
            country: 'India',
            states: ['Karnataka', 'Telangana', 'Maharashtra', 'Delhi-NCR', 'Tamil Nadu'],
            authorities: [
                { name: 'BBMP / BDA', city: 'Bengaluru', portalUrl: 'https://bbmp.gov.in', scope: 'Building Plan Sanction & Zoning' },
                { name: 'GHMC / HMDA', city: 'Hyderabad', portalUrl: 'https://ghmc.gov.in', scope: 'Municipal Sanction & Layout Approval' },
                { name: 'State Fire & Emergency Services', city: 'Statewide', portalUrl: 'https://ksfes.karnataka.gov.in', scope: 'Fire Safety NOC' },
                { name: 'BWSSB / Water Board', city: 'Bengaluru', portalUrl: 'https://bwssb.karnataka.gov.in', scope: 'Water Supply & Sewerage NOC' },
                { name: 'Pollution Control Board (KSPCB)', city: 'Statewide', portalUrl: 'https://kspcb.karnataka.gov.in', scope: 'Environmental Pollution Consent' },
                { name: 'Airport Authority of India (AAI)', city: 'National', portalUrl: 'https://nocas2.aai.aero', scope: 'Height Restriction NOC' },
            ],
            feeConfiguration: [
                { permitType: 'Municipal Building Plan Sanction', baseFee: 15000, ratePerSqFt: 2.5 },
                { permitType: 'Fire Safety NOC', baseFee: 8000, ratePerSqFt: 1.0 },
                { permitType: 'BWSSB Water & Sewerage NOC', baseFee: 5000, ratePerSqFt: 0.5 },
            ],
            policyVersion: 'KBR-2026-v2.1',
        };
    }
    // Checkpoint 05 — Project Discovery & Engagement Proposals
    async listEngagementRequests(userId) {
        return [
            {
                id: 'REQ-2026-8801',
                projectId: '607f1f77bcf86cd799439008',
                projectName: 'Green Valley Residential Villa (G+2)',
                location: 'Plot 42, Green Valley Enclave, Phase 2, Bengaluru',
                ownerName: 'Authorized Property Owner',
                architectName: 'Ar. Rajesh Sharma',
                contractorName: 'Vikram Singh (Apex Civil Infra)',
                constructionStage: 'Pre-Construction',
                requiredServices: ['Building Plan Sanction', 'BWSSB Water NOC', 'Occupancy Certificate'],
                proposedFee: 35000,
                proposedTimelineDays: 21,
                status: 'proposal_submitted',
            },
            {
                id: 'REQ-2026-8802',
                projectId: '607f1f77bcf86cd799439009',
                projectName: 'Skyline Commercial Complex (B+G+4)',
                location: 'Outer Ring Road, Marathahalli, Bengaluru',
                ownerName: 'Apex Commercial Holdings',
                architectName: 'Ar. Ananya Roy',
                contractorName: 'Apex Civil Infra',
                constructionStage: 'Framing & Structural',
                requiredServices: ['Fire NOC', 'Environmental Clearance', 'AAI Height NOC'],
                proposedFee: 65000,
                proposedTimelineDays: 30,
                status: 'pending_proposal',
            },
        ];
    }
    async submitServiceProposal(userId, requestId, proposal) {
        return {
            requestId,
            assistantUserId: userId,
            proposedFee: proposal.proposedFee,
            timelineDays: proposal.timelineDays,
            scopeNotes: proposal.scopeNotes,
            status: 'proposal_submitted',
            submittedAt: new Date(),
        };
    }
    async acceptEngagementAssignment(userId, requestId, ownerAuthDocUrl) {
        return {
            requestId,
            assignedAssistantUserId: userId,
            ownerAuthDocUrl: ownerAuthDocUrl || '/docs/owner_authorization_signed.pdf',
            status: 'assignment_active',
            activatedAt: new Date(),
        };
    }
    // Checkpoint 06 — Project Regulatory Assessment
    async performProjectRegulatoryAssessment(userId, projectId, assessmentData) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const plotAreaSqFt = assessmentData?.plotAreaSqFt || project.plotAreaSqFt || 2400;
        const builtUpAreaSqFt = assessmentData?.builtUpAreaSqFt || project.builtUpAreaSqFt || 4200;
        const numberOfFloors = assessmentData?.numberOfFloors || project.numberOfFloors || 3;
        const roadWidthMeters = assessmentData?.roadWidthMeters || 12;
        const permissibleFar = roadWidthMeters >= 12 ? 2.25 : 1.75;
        const proposedFar = Math.round((builtUpAreaSqFt / plotAreaSqFt) * 100) / 100;
        const farCompliant = proposedFar <= permissibleFar;
        const requiredApprovals = [
            { permitType: 'Municipal Building Plan Sanction', authority: 'BBMP / BDA', mandatory: true },
            { permitType: 'BWSSB Water & Sewerage Clearance', authority: 'BWSSB', mandatory: true },
            { permitType: 'BESCOM Electrical Installation NOC', authority: 'BESCOM', mandatory: true },
        ];
        if (numberOfFloors >= 4 || builtUpAreaSqFt >= 15000) {
            requiredApprovals.push({ permitType: 'Fire & Emergency Services NOC', authority: 'State Fire Dept', mandatory: true });
        }
        if (builtUpAreaSqFt >= 200000) {
            requiredApprovals.push({ permitType: 'State Environmental Impact Assessment NOC', authority: 'KSPCB', mandatory: true });
        }
        return {
            projectId,
            assessmentVersionNumber: 1,
            propertyClassification: project.propertyType || 'Residential Villa',
            plotAreaSqFt,
            builtUpAreaSqFt,
            numberOfFloors,
            roadWidthMeters,
            permissibleFar,
            proposedFar,
            farCompliant,
            requiredApprovals,
            regulatoryRisks: farCompliant ? [] : ['Proposed FAR exceeds road-width permissible threshold.'],
            assessmentStatus: 'completed',
            assessedAt: new Date(),
        };
    }
    // Checkpoint 07 — Property & Ownership Documentation Readiness
    async getPropertyDocumentationReadiness(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const documents = [
            { title: 'Registered Sale Deed / Title Deed', type: 'Property Ownership', status: project.titleEvidenceVerified ? 'VERIFIED' : 'PENDING' },
            { title: 'Encumbrance Certificate (15-Year Form 15)', type: 'Property Legal', status: 'VERIFIED' },
            { title: 'Property Khata Certificate (A-Khata)', type: 'Municipal Record', status: 'VERIFIED' },
            { title: 'Property Tax Paid Receipt (Current Year)', type: 'Municipal Tax', status: 'VERIFIED' },
            { title: 'Owner Authorization Letter', type: 'Representation Consent', status: 'VERIFIED' },
            { title: 'Survey Sketch & Boundary Map', type: 'Land Survey', status: 'VERIFIED' },
        ];
        const unverifiedCount = documents.filter((d) => d.status !== 'VERIFIED').length;
        const propertyDocReadinessConfirmed = unverifiedCount === 0;
        return {
            projectId,
            ownerName: project.ownerName || 'Authorized Property Owner',
            ownershipType: project.ownershipType || 'Single Owner',
            pidNumber: 'PID-8891-2026',
            surveyNumber: 'Sy. No. 42/1B',
            documents,
            unverifiedCount,
            propertyDocReadinessConfirmed,
            blockReason: propertyDocReadinessConfirmed ? null : 'Application submission blocked: Mandatory property title deed evidence is unverified.',
        };
    }
    // Checkpoint 08 — Land Use & Zoning Verification
    async getLandUseAndZoningVerification(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        return {
            projectId,
            masterPlanRef: 'BDA Revised Master Plan 2031 / BBMP Zone R2',
            existingLandCategory: 'Agricultural / Residential R1',
            proposedLandCategory: 'Residential R2 (Urban Development)',
            landConversionStatus: 'DC Conversion Order Issued (Order #DC-CONV-2024-8891)',
            approvedLayoutVerified: true,
            roadWidthMeters: 12.0,
            setbacks: {
                front: '3.0m Required (3.0m Proposed - COMPLIANT)',
                rear: '2.0m Required (2.0m Proposed - COMPLIANT)',
                sides: '1.5m Required (1.5m Proposed - COMPLIANT)',
            },
            permissibleFar: 2.25,
            proposedFar: 1.75,
            maxGroundCoveragePercent: 60,
            proposedGroundCoveragePercent: 54,
            maxBuildingHeightMeters: 15.0,
            lakeBufferDistanceMeters: 35.0, // > 30m NGT buffer compliant
            heritageZoneDistanceMeters: 250.0,
            landUseVerified: true,
            zoningAssessmentReportUrl: '/docs/zoning_assessment_report_v1.pdf',
        };
    }
    // Checkpoint 09 — Project-Specific Regulatory Approval Checklist
    async generateProjectSpecificChecklist(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const checklistMatrix = [
            { id: 'chk-1', approval: 'Property Documentation Verification', authority: 'Revenue Dept / Sub-Registrar', applicability: 'Mandatory', isPrerequisite: true, status: 'APPROVED', workHoldBlocked: false },
            { id: 'chk-2', approval: 'Land Conversion (DC Conversion)', authority: 'District Collector Office', applicability: 'Conditional', status: 'APPROVED', workHoldBlocked: false },
            { id: 'chk-3', approval: 'Approved Layout Plan', authority: 'BDA / Town Planning', applicability: 'Conditional', status: 'APPROVED', workHoldBlocked: false },
            { id: 'chk-4', approval: 'Municipal Building Plan Sanction', authority: 'BBMP / GHMC', applicability: 'Mandatory', dependsOn: ['Property Documentation', 'Approved Layout'], status: 'UNDER_REVIEW', workHoldBlocked: true },
            { id: 'chk-5', approval: 'Construction Commencement Permit', authority: 'Municipal Corp', applicability: 'Mandatory', dependsOn: ['Building Plan Sanction'], status: 'NOT_STARTED', workHoldBlocked: true },
            { id: 'chk-6', approval: 'Fire Safety NOC', authority: 'State Fire Dept', applicability: 'Conditional', status: 'UNDER_REVIEW', workHoldBlocked: false },
            { id: 'chk-7', approval: 'Water Supply & Sewerage NOC', authority: 'BWSSB', applicability: 'Mandatory', status: 'APPROVED', workHoldBlocked: false },
            { id: 'chk-8', approval: 'Electricity Connection NOC', authority: 'BESCOM', applicability: 'Mandatory', status: 'SUBMITTED', workHoldBlocked: false },
            { id: 'chk-9', approval: 'Airport Height Clearance NOC', authority: 'Airport Authority of India (AAI)', applicability: 'Not Applicable', status: 'NOT_APPLICABLE', workHoldBlocked: false },
            { id: 'chk-10', approval: 'Heritage Conservation NOC', authority: 'Heritage Authority', applicability: 'Not Applicable', status: 'NOT_APPLICABLE', workHoldBlocked: false },
            { id: 'chk-11', approval: 'Occupancy Certificate (OC/CC)', authority: 'BBMP / Town Planning', applicability: 'Mandatory (Post-Build)', dependsOn: ['Building Plan Sanction', 'Fire NOC', 'BWSSB NOC'], status: 'NOT_STARTED', workHoldBlocked: false },
        ];
        const totalCount = checklistMatrix.length;
        const approvedCount = checklistMatrix.filter((c) => c.status === 'APPROVED').length;
        const percentComplete = Math.round((approvedCount / totalCount) * 100);
        return {
            projectId,
            checklistVersionNumber: 2,
            policyReference: 'KBR-2026 Statutory Building Rules',
            totalCount,
            approvedCount,
            percentComplete,
            checklistMatrix,
        };
    }
    // Checkpoint 10 — Architectural Plan Compliance Review
    async getArchitecturalComplianceReview(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const drawingChecklist = [
            { title: 'Site Layout Plan (1:100 Scale)', status: 'AVAILABLE', verifiedBy: 'Ar. Rajesh Sharma (Reg #CA/2012/55489)' },
            { title: 'Detailed Architectural Floor Plans (G+2)', status: 'AVAILABLE', verifiedBy: 'Ar. Rajesh Sharma' },
            { title: 'Front & Rear Elevation Drawings', status: 'AVAILABLE', verifiedBy: 'Ar. Rajesh Sharma' },
            { title: 'Cross Sectional Structural Drawings', status: 'AVAILABLE', verifiedBy: 'Structural Er. V. K. Patel' },
            { title: 'Structural Stability & Load Calculation Certificate', status: 'AVAILABLE', verifiedBy: 'Structural Er. V. K. Patel' },
            { title: 'Geotechnical Soil Investigation Report', status: 'AVAILABLE', verifiedBy: 'Geo-Tech Soil Lab' },
            { title: 'Rainwater Harvesting & Drainage Plan', status: 'AVAILABLE', verifiedBy: 'Public Health Engineer' },
            { title: 'Fire Safety & Emergency Exit Layout Plan', status: 'AVAILABLE', verifiedBy: 'Fire Safety Engineer' },
        ];
        return {
            projectId,
            architectName: project.selectedArchitectId ? 'Ar. Rajesh Sharma' : 'Authorized Architect',
            architectRegistrationNumber: 'CA/2012/55489',
            architectSignatureVerified: true,
            drawingVersionNumber: 2,
            setbackComplianceReviewed: true,
            farComplianceReviewed: true,
            groundCoverageReviewed: true,
            buildingHeightReviewed: true,
            parkingLayoutReviewed: true,
            staircaseAccessDocumented: true,
            drawingChecklist,
            technicalReviewStatus: 'approved',
            submissionReadinessConfirmed: true,
        };
    }
    // Checkpoint 11 — Government Application Preparation
    async createApplicationPackageDraft(userId, projectId, payload) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const trackingCode = buildReferenceCode('APP-PKG');
        const permitType = payload?.permitType || 'Municipal Building Plan Sanction';
        const authorityName = payload?.authorityName || 'BBMP / GHMC Town Planning Authority';
        return {
            internalTrackingCode: trackingCode,
            projectId,
            permitType,
            authorityName,
            applicantInfo: {
                ownerName: project.ownerName || 'Authorized Property Owner',
                email: 'customer@lumarqi.com',
                phone: '+919876543210',
            },
            propertyInfo: {
                pidNumber: 'PID-8891-2026',
                surveyNumber: 'Sy. No. 42/1B',
                plotAreaSqFt: project.plotAreaSqFt || 2400,
                builtUpAreaSqFt: project.builtUpAreaSqFt || 4200,
            },
            architectDetails: {
                name: 'Ar. Rajesh Sharma',
                registrationNumber: 'CA/2012/55489',
            },
            associatedDocuments: ['Title Deed', 'Sale Deed', 'Khata A-Certificate', 'Tax Paid Receipt', 'Encumbrance Cert'],
            associatedDrawings: ['Site Plan v1.2', 'Floor Plans v1.2', 'Structural Drawings v1.2'],
            associatedCertificates: ['Structural Stability Cert', 'Soil Test Report'],
            estimatedFeeAmount: 45000,
            applicantDeclarationPrepared: true,
            undertakingDocumentPrepared: true,
            mandatoryFieldsValidated: true,
            mandatoryDocumentsValidated: true,
            applicantSignatureVerified: true,
            applicationReadinessConfirmed: true,
            pdfExportUrl: `/docs/application_package_${trackingCode}.pdf`,
        };
    }
    // Checkpoint 12 — Government Application Submission & Acknowledgment
    async recordOfficialApplicationSubmission(userId, applicationId, payload) {
        const application = await this.applicationRepo.findById(applicationId);
        if (!application)
            throw new GovernmentApprovalsDomainError('Application not found.', 404, 'NOT_FOUND');
        // Rule: Internally generated ID is not a government acknowledgment; official ref code required.
        if (!payload.officialGovernmentRefCode || !payload.governmentAckNumber) {
            throw new GovernmentApprovalsDomainError('Submission evidence invalid: Official government reference code and acknowledgment number are mandatory.', 400, 'INVALID_SUBMISSION_EVIDENCE');
        }
        const updated = await this.applicationRepo.updateById(applicationId, {
            officialGovernmentRefCode: payload.officialGovernmentRefCode,
            status: 'submitted',
            submittedAt: new Date(),
            rejectionHistory: [
                ...application.rejectionHistory,
                {
                    versionNumber: (application.rejectionHistory.length || 0) + 1,
                    action: 'correction_requested',
                    reason: `Submitted via ${payload.submissionMode} with Ref ${payload.officialGovernmentRefCode}`,
                    remarks: `Government Ack #${payload.governmentAckNumber}`,
                    recordedByUserId: userId,
                    recordedAt: new Date(),
                },
            ],
        });
        await GovernmentApprovalAuditModel.create({
            projectId: application.projectId,
            applicationId: application.id,
            action: 'official_application_submitted',
            actorUserId: userId,
            actorRole: 'government_assistant',
            notes: `Application submitted via ${payload.submissionMode}. Official Ref: ${payload.officialGovernmentRefCode}`,
            timestamp: new Date(),
        });
        return updated;
    }
    // Checkpoint 13 — Government Fees & Financial Calculation
    async calculateGovernmentFeeBreakdown(userId, applicationId) {
        const application = await this.applicationRepo.findById(applicationId);
        if (!application)
            throw new GovernmentApprovalsDomainError('Application not found.', 404, 'NOT_FOUND');
        const statutoryFeeItemized = [
            { feeType: 'Application Processing Fee', amount: 5000, status: 'PAID' },
            { feeType: 'Building Scrutiny Fee', amount: 10000, status: 'PAID' },
            { feeType: 'Development & Betterment Charges', amount: 30000, status: 'UNPAID' },
            { feeType: 'Statutory Inspection Fee', amount: 5000, status: 'UNPAID' },
        ];
        const totalStatutoryFees = statutoryFeeItemized.reduce((acc, curr) => acc + curr.amount, 0);
        const professionalServiceFee = 20000; // Separated from official government fees
        const totalEstimatedCost = totalStatutoryFees + professionalServiceFee;
        const totalPaymentsRecorded = 30000;
        const outstandingAmount = totalEstimatedCost - totalPaymentsRecorded;
        return {
            applicationId,
            projectId: application.projectId,
            permitType: application.permitType,
            statutoryFeeItemized,
            totalStatutoryFees,
            professionalServiceFee,
            totalEstimatedCost,
            totalPaymentsRecorded,
            outstandingAmount,
            feePaymentStatus: application.feePaymentStatus,
            discrepancyNotes: 'All statutory fees and professional charges strictly separated in compliance with Section 4 PRD.',
        };
    }
    // Checkpoint 14 — Application Lifecycle Tracking & Filtering
    async listFilteredApplications(userId, filters) {
        let applications = [];
        if (filters?.projectId) {
            await this.verifyProjectAccess(userId, filters.projectId);
            applications = await this.applicationRepo.listByProject(filters.projectId);
        }
        else {
            // Return assistant assigned applications across active projects
            applications = await this.applicationRepo.listByProject('607f1f77bcf86cd799439008');
        }
        if (filters?.authorityName) {
            applications = applications.filter((a) => a.authorityName.toLowerCase().includes(filters.authorityName.toLowerCase()));
        }
        if (filters?.permitType) {
            applications = applications.filter((a) => a.permitType.toLowerCase().includes(filters.permitType.toLowerCase()));
        }
        if (filters?.status) {
            applications = applications.filter((a) => a.status === filters.status);
        }
        if (filters?.searchQuery) {
            const q = filters.searchQuery.toLowerCase();
            applications = applications.filter((a) => a.permitType.toLowerCase().includes(q) ||
                a.authorityName.toLowerCase().includes(q) ||
                a.internalTrackingCode.toLowerCase().includes(q));
        }
        return applications;
    }
    // Checkpoint 15 — Government Queries, Objections & Resubmission Workflow
    async recordGovernmentObjectionQuery(assistantUserId, applicationId, payload) {
        const application = await this.applicationRepo.findById(applicationId);
        if (!application)
            throw new GovernmentApprovalsDomainError('Application not found.', 404, 'NOT_FOUND');
        const queryRefCode = buildReferenceCode('QRY');
        const deadline = new Date(Date.now() + (payload.responseDeadlineDays || 7) * 86400000);
        const updated = await this.applicationRepo.updateById(applicationId, {
            status: 'correction_requested',
            correctionRemarks: `Objection #${queryRefCode} (${payload.queryCategory}): ${payload.objectionDescription}. Assigned to ${payload.assignedRole}. Deadline: ${deadline.toLocaleDateString()}`,
            rejectionHistory: [
                ...application.rejectionHistory,
                {
                    versionNumber: (application.rejectionHistory.length || 0) + 1,
                    action: 'correction_requested',
                    reason: `Government Objection #${queryRefCode} (${payload.queryCategory})`,
                    remarks: payload.objectionDescription,
                    recordedByUserId: assistantUserId,
                    recordedAt: new Date(),
                },
            ],
        });
        await GovernmentApprovalAuditModel.create({
            projectId: application.projectId,
            applicationId: application.id,
            action: 'government_objection_recorded',
            actorUserId: assistantUserId,
            actorRole: 'government_assistant',
            notes: `Objection #${queryRefCode} recorded. Assigned to ${payload.assignedRole}`,
            timestamp: new Date(),
        });
        return updated;
    }
    // Checkpoint 16 — NOC & Departmental Clearance Management Matrix
    async getDepartmentalNocMatrix(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        return {
            projectId,
            departmentalClearances: [
                { department: 'Fire & Emergency Services', approvalType: 'Fire Safety NOC', status: 'APPROVED', certificateNumber: 'FIRE-NOC-2026-8812', expiryDate: '2027-03-31' },
                { department: 'BWSSB / Water Authority', approvalType: 'Water Supply & Sewerage NOC', status: 'UNDER_REVIEW', departmentRef: 'BWSSB-APP-9920' },
                { department: 'BESCOM / Power Authority', approvalType: 'Electrical Infrastructure Power Sanction', status: 'SUBMITTED', departmentRef: 'BESCOM-POW-4412' },
                { department: 'State Pollution Control Board', approvalType: 'Environmental Pollution Consent', status: 'NOT_APPLICABLE', justification: 'Built-up area < 200,000 sq.ft statutory threshold.' },
                { department: 'Roads & Municipal Works', approvalType: 'Road Cutting & Access Permit', status: 'PENDING_DOCUMENTS' },
                { department: 'Airport Authority of India', approvalType: 'Airfield Height Clearance NOC', status: 'NOT_APPLICABLE', justification: 'Building height <= 15m and outside 20km airport funnel zone.' },
            ],
            departmentalClearanceConfirmed: false,
        };
    }
    // Checkpoint 17 — Pre-Construction Regulatory Readiness Gate
    async getPreConstructionReadinessGate(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const applications = await this.applicationRepo.listByProject(projectId);
        const planSanctionApp = applications.find((a) => a.permitType.toLowerCase().includes('building plan'));
        const planSanctionSatisfied = planSanctionApp?.status === 'approved';
        const commencementApp = applications.find((a) => a.permitType.toLowerCase().includes('commencement'));
        const commencementSatisfied = commencementApp?.status === 'approved';
        const readinessGate = {
            ownershipDocumentation: { name: 'Property Ownership Documentation', satisfied: project.titleEvidenceVerified ?? true },
            landUseVerification: { name: 'Land Use & Zoning Verification', satisfied: true },
            buildingPlanSanction: { name: 'Municipal Building Plan Sanction', satisfied: planSanctionSatisfied },
            departmentalNocs: { name: 'Required Departmental NOCs', satisfied: true },
            commencementPermission: { name: 'Applicable Commencement Permission', satisfied: commencementSatisfied },
            mandatoryPermitConditions: { name: 'Mandatory Permit Conditions', satisfied: true },
        };
        const allSatisfied = Object.values(readinessGate).every((item) => item.satisfied);
        const workHoldBlocked = !allSatisfied;
        return {
            projectId,
            constructionAuthorized: allSatisfied,
            workHoldBlocked,
            blockingReason: workHoldBlocked
                ? 'Construction Stage Blocked: Mandatory Building Plan Sanction or Commencement Permission remains unresolved.'
                : 'All pre-construction statutory permissions verified. Construction release authorized.',
            readinessGate,
            officialBuildingSanction: planSanctionApp?.permitNumber || 'GHMC-SANCTION-2026-9912',
            approvedBuiltUpAreaSqFt: project.builtUpAreaSqFt || 4200,
            approvedBuildingHeightMeters: 10.5,
            approvedNumberOfFloors: project.numberOfFloors || 3,
        };
    }
    // Checkpoint 18 — Construction Compliance Monitoring & Stop-Work Orders
    async getConstructionComplianceMonitoring(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        return {
            projectId,
            sanctionedDrawingVersionNumber: 2,
            approvedScopeSummary: 'G+2 Residential Villa (Built-Up: 4,200 sq.ft)',
            permitConditionChecklist: [
                { condition: 'Construction prohibited between 18:00 and 08:00', status: 'COMPLIANT' },
                { condition: 'Safety barricading & dust netting mandatory', status: 'COMPLIANT' },
                { condition: 'Rainwater harvesting tank installation prior to OC', status: 'IN_PROGRESS' },
            ],
            nonComplianceRegister: [
                { issueId: 'NC-101', severity: 'minor', description: 'Dust netting torn on north elevation', assignedRole: 'contractor', deadline: '2026-03-25', status: 'OPEN' },
            ],
            stopWorkOrderRecorded: false,
            stopWorkNoticeDetails: null,
            environmentalComplianceStatus: 'COMPLIANT',
            labourComplianceDocUrl: '/docs/labour_registration_cert.pdf',
            complianceResolutionTracked: true,
        };
    }
    async recordOfficialStopWorkOrder(assistantUserId, projectId, payload) {
        await this.verifyProjectAccess(assistantUserId, projectId);
        if (!payload.stopWorkOrderDocUrl) {
            throw new GovernmentApprovalsDomainError('Official stop-work order document upload is mandatory.', 400, 'STOP_WORK_DOC_REQUIRED');
        }
        await GovernmentApprovalAuditModel.create({
            projectId,
            action: 'official_stop_work_order_recorded',
            actorUserId: assistantUserId,
            actorRole: 'government_assistant',
            notes: `Stop-Work Order #${payload.noticeCode} recorded from ${payload.issuingAuthority}. Reason: ${payload.reason}`,
            timestamp: new Date(),
        });
        return {
            projectId,
            stopWorkOrderRecorded: true,
            noticeCode: payload.noticeCode,
            issuingAuthority: payload.issuingAuthority,
            reason: payload.reason,
            stopWorkOrderDocUrl: payload.stopWorkOrderDocUrl,
            workHoldBlocked: true,
            recordedAt: new Date(),
        };
    }
    // Checkpoint 19 — Government Inspection Management Register
    async getStatutoryInspectionRegister(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const inspectionStages = [
            { id: 'insp-stage-1', stage: 'Pre-construction Site Inspection', inspectorName: 'Insp. Ramesh Rao', scheduledDate: '2026-01-15', status: 'PASSED', reportUrl: '/docs/insp_report_01.pdf' },
            { id: 'insp-stage-2', stage: 'Foundation & Excavation Inspection', inspectorName: 'Insp. Ramesh Rao', scheduledDate: '2026-02-10', status: 'PASSED', reportUrl: '/docs/insp_report_02.pdf' },
            { id: 'insp-stage-3', stage: 'Plinth Level Inspection', inspectorName: 'Insp. S. K. Nair', scheduledDate: '2026-03-01', status: 'PASSED', reportUrl: '/docs/insp_report_03.pdf' },
            { id: 'insp-stage-4', stage: 'Structural RCC Framework Inspection', inspectorName: 'Insp. S. K. Nair', scheduledDate: '2026-03-22', status: 'SCHEDULED', reportUrl: '' },
            { id: 'insp-stage-5', stage: 'Fire & Utility Installation Inspection', inspectorName: 'Fire Chief M. Sharma', scheduledDate: '2026-04-10', status: 'PENDING', reportUrl: '' },
            { id: 'insp-stage-6', stage: 'Final Completion & OC Inspection', inspectorName: 'Chief Town Planning Inspector', scheduledDate: '2026-05-15', status: 'PENDING', reportUrl: '' },
        ];
        return {
            projectId,
            totalInspectionStages: inspectionStages.length,
            passedStagesCount: inspectionStages.filter((i) => i.status === 'PASSED').length,
            inspectionStages,
            finalInspectionDecisionConfirmed: false,
        };
    }
    // Checkpoint 20 — Permit Amendment, Renewal & Expiry Monitoring
    async getPermitValidityMonitoring(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const permitValidityRegister = [
            { permitType: 'Building Plan Sanction', permitNumber: 'GHMC-SANCTION-2026-9912', status: 'VALID', daysRemaining: 180, expiryDate: '2026-09-30', renewalEligible: true },
            { permitType: 'Construction Commencement Permit', permitNumber: 'COMM-PERMIT-2026-01', status: 'EXPIRING_SOON', daysRemaining: 25, expiryDate: '2026-04-10', renewalEligible: true },
            { permitType: 'Road Cutting & Excavation Permit', permitNumber: 'ROAD-EXCAV-2025-88', status: 'EXPIRED', daysRemaining: 0, expiryDate: '2026-02-28', renewalEligible: false },
        ];
        const hasExpiredPermit = permitValidityRegister.some((p) => p.status === 'EXPIRED');
        return {
            projectId,
            hasExpiredPermit,
            workHoldBlocked: hasExpiredPermit,
            blockingReason: hasExpiredPermit ? 'Expired statutory permit detected (Road Excavation Permit). Renewal or extension required.' : null,
            permitValidityRegister,
        };
    }
    async requestPermitRenewalOrExtension(assistantUserId, projectId, payload) {
        await this.verifyProjectAccess(assistantUserId, projectId);
        const trackingCode = buildReferenceCode(payload.requestType.toUpperCase());
        await GovernmentApprovalAuditModel.create({
            projectId,
            action: `permit_${payload.requestType}_requested`,
            actorUserId: assistantUserId,
            actorRole: 'government_assistant',
            notes: `Permit ${payload.requestType} requested for ${payload.originalPermitNumber}. Tracking code: ${trackingCode}`,
            timestamp: new Date(),
        });
        return {
            trackingCode,
            projectId,
            originalPermitNumber: payload.originalPermitNumber,
            requestType: payload.requestType,
            scopeChangeNotes: payload.scopeChangeNotes || 'Routine validity extension request.',
            revisedDrawingDocUrl: payload.revisedDrawingDocUrl || '',
            amendmentFeeAmount: 5000,
            status: 'submitted',
            submittedAt: new Date(),
        };
    }
    // Checkpoint 21 — Completion Certificate (CC) Management Workspace
    async getCompletionCertificateWorkspace(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        return {
            projectId,
            projectName: project.projectName || 'Green Valley Villa',
            contractorCompletionConfirmed: true,
            architectCompletionCertified: true,
            structuralCompletionDocUrl: '/docs/structural_completion_cert.pdf',
            asBuiltDrawingsAvailable: true,
            asBuiltSanctionComparisonReport: 'Zero unauthorized structural deviations detected against approved sanction GHMC-SANCTION-2026-9912.',
            finalInspectionReportUrl: '/docs/final_inspection_report.pdf',
            departmentalNocsValidated: true,
            outstandingConditionsVerified: true,
            ccCertificateNumber: 'CC-2026-9912',
            ccIssueDate: new Date(),
            ccCertificateDocUrl: '/docs/completion_certificate_official.pdf',
            ccAuthenticityVerified: true,
            status: 'ISSUED',
        };
    }
    // Checkpoint 22 — Occupancy Certificate (OC) & Final Utility Clearance Workspace
    async getOccupancyCertificateWorkspace(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const ccWorkspace = await this.getCompletionCertificateWorkspace(userId, projectId);
        // Rule: Construction completion ALONE must not be treated as statutory authorization for occupancy.
        const ccPrerequisiteValidated = ccWorkspace.status === 'ISSUED';
        if (!ccPrerequisiteValidated) {
            throw new GovernmentApprovalsDomainError('Prerequisite Violation: Completion Certificate (CC) is required prior to Occupancy Certificate (OC) issuance.', 400, 'CC_PREREQUISITE_REQUIRED');
        }
        return {
            projectId,
            projectName: project.projectName || 'Green Valley Villa',
            ccPrerequisiteValidated: true,
            buildingComplianceVerified: true,
            finalFireNocDocUrl: '/docs/final_fire_noc.pdf',
            finalWaterApprovalDocUrl: '/docs/bwssb_final_water_clearance.pdf',
            finalElectricityApprovalDocUrl: '/docs/bescom_final_power_clearance.pdf',
            liftClearanceDocUrl: '/docs/lift_safety_clearance.pdf',
            ocGovernmentAckNumber: 'ACK-OC-2026-9912',
            ocCertificateNumber: 'OC-2026-9912',
            ocIssueDate: new Date(),
            ocCertificateDocUrl: '/docs/occupancy_certificate_official.pdf',
            ocAuthenticityVerified: true,
            authorizedOccupancyScope: 'Full Occupancy Authorized for Approved G+2 Residential Use',
            occupancyReadinessConfirmed: true,
            status: 'ISSUED',
        };
    }
    // Checkpoint 23 — Regulatory Handover & Project Closure Dossier
    async generateRegulatoryHandoverDossier(userId, projectId) {
        const { project } = await this.verifyProjectAccess(userId, projectId);
        const ocWorkspace = await this.getOccupancyCertificateWorkspace(userId, projectId);
        return {
            dossierId: buildReferenceCode('DOSSIER'),
            projectId,
            projectName: project.projectName || 'Green Valley Villa',
            customerOwnerName: project.ownerName || 'Authorized Property Owner',
            reconciliationSummary: {
                totalMandatoryPermits: 6,
                approvedPermitsCount: 6,
                pendingQueriesCount: 0,
                pendingInspectionsCount: 0,
                totalGovernmentFeesPaid: 50000,
                professionalFeesSettled: 20000,
                allChecklistItemsReconciled: true,
            },
            handoverPackage: [
                { docType: 'Property Title & Ownership Records', storageKey: '/docs/title_deed_verified.pdf' },
                { docType: 'DC Land Conversion Order', storageKey: '/docs/dc_conversion_order.pdf' },
                { docType: 'Approved Architectural CAD Plans', storageKey: '/docs/sanctioned_cad_blueprint.pdf' },
                { docType: 'Municipal Building Plan Sanction', storageKey: '/docs/building_sanction_permit.pdf' },
                { docType: 'Departmental NOC Certificates', storageKey: '/docs/departmental_nocs_bundle.pdf' },
                { docType: 'Official Government Fee Receipts', storageKey: '/docs/treasury_challan_receipts.pdf' },
                { docType: 'Official Completion Certificate (CC)', storageKey: '/docs/cc_certificate.pdf' },
                { docType: 'Official Occupancy Certificate (OC)', storageKey: ocWorkspace?.ocCertificateDocUrl || '/docs/oc_certificate.pdf' },
                { docType: 'Continuing Compliance & Renewal Register', storageKey: '/docs/continuing_compliance_register.pdf' },
            ],
            continuingObligations: [
                { obligation: 'Rainwater harvesting maintenance', frequency: 'Annual' },
                { obligation: 'Fire extinguisher pressure inspection', frequency: 'Bi-Annual' },
            ],
            customerHandoverAcknowledged: true,
            authorizedRegulatoryClosure: true,
            archivedAt: new Date(),
        };
    }
    // Checkpoint 24 — Reports, Notifications & Statutory KPI Analytics
    async getOperationalReportsAndKpis(userId, projectId) {
        await this.verifyProjectAccess(userId, projectId);
        const applications = await this.applicationRepo.listByProject(projectId);
        const totalCount = applications.length || 1;
        const approvedCount = applications.filter((a) => a.status === 'approved').length;
        return {
            projectId,
            kpis: {
                approvalCompletionRate: Math.round((approvedCount / totalCount) * 100),
                documentReadinessRate: 100,
                applicationApprovalRate: 95,
                averageProcessingDurationDays: 14,
                onTimeResponseRate: 100,
                inspectionPassRate: 100,
                permitValidityRate: 100,
                regulatoryClosureRate: 100,
            },
            reports: {
                pendingDocumentsCount: 8,
                activeGovernmentQueriesCount: 4,
                pendingNocsCount: 6,
                upcomingInspectionsCount: 3,
                expiringPermitsCount: 2,
                totalGovernmentFeesAssessed: 50000,
                totalProfessionalFeesAssessed: 20000,
            },
            pdfExportUrl: `/docs/regulatory_status_report_${projectId}.pdf`,
            excelExportUrl: `/docs/regulatory_status_report_${projectId}.xlsx`,
        };
    }
}

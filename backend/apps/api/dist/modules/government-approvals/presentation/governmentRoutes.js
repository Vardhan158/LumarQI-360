import { Router } from 'express';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { GovernmentApprovalsDomainError } from '../domain/errors.js';
function handleControllerError(res, err, defaultMessage) {
    // Handle MongoDB E11000 Duplicate Key Error specifically for receiptStorageKey (090)
    if (err && typeof err === 'object' && err.code === 11000 && String(err.errmsg || err.message || '').includes('receiptStorageKey')) {
        res.status(409).json({
            error: 'Duplicate receipt evidence detected: Receipt storage key has already been processed for another application.',
            code: 'DUPLICATE_RECEIPT_PROCESSING',
        });
        return;
    }
    if (err instanceof GovernmentApprovalsDomainError || (err && typeof err === 'object' && err.name === 'GovernmentApprovalsDomainError')) {
        const domainErr = err;
        res.status(domainErr.statusCode || 400).json({
            error: domainErr.message,
            code: domainErr.code,
            details: domainErr.details,
        });
        return;
    }
    const msg = err instanceof Error ? err.message : defaultMessage;
    res.status(500).json({ error: msg });
}
export function createGovernmentApprovalsRouter(service) {
    const router = Router();
    router.use(authenticate);
    // 087 Statutory Checklist & Applications
    router.get('/projects/:projectId/checklist', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const data = await service.getStatutoryChecklist(userId, projectId);
            res.json({ status: 'success', data });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load statutory checklist.');
        }
    });
    // 088 Upload Application Document
    router.post('/applications/:applicationId/documents', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const applicationId = req.params.applicationId;
            const updated = await service.uploadApplicationDocument(userId, applicationId, req.body);
            res.status(201).json({ status: 'success', message: 'Supporting document uploaded.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to upload document.');
        }
    });
    // 090 Fee Payment Record
    router.post('/applications/:applicationId/pay-fee', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const applicationId = req.params.applicationId;
            const updated = await service.recordFeePayment(userId, applicationId, req.body);
            res.json({ status: 'success', message: 'Statutory fee payment recorded.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to record fee payment.');
        }
    });
    // 092 Request Correction (Restricted to Government Assistant / Admin)
    router.post('/applications/:applicationId/request-correction', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const applicationId = req.params.applicationId;
            const { remarks } = req.body || {};
            const updated = await service.requestApplicationCorrection(userId, applicationId, remarks);
            res.json({ status: 'success', message: 'Correction requested for statutory application.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to request correction.');
        }
    });
    // 093 Resubmit Application (Restricted to Government Assistant / Admin)
    router.post('/applications/:applicationId/resubmit', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const applicationId = req.params.applicationId;
            const updated = await service.resubmitApplication(userId, applicationId);
            res.json({ status: 'success', message: 'Application resubmitted to government authority.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to resubmit application.');
        }
    });
    // 094 Verified Permit Issuance (Restricted to Government Assistant / Admin)
    router.post('/applications/:applicationId/issue-permit', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const applicationId = req.params.applicationId;
            const updated = await service.issueVerifiedPermit(userId, applicationId, req.body);
            res.json({ status: 'success', message: 'Official government permit verified and issued.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to issue permit.');
        }
    });
    // 096 Work Hold & Construction Authorization Status
    router.get('/projects/:projectId/work-hold-status', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const report = await service.getWorkHoldStatus(userId, projectId);
            res.json({ status: 'success', data: report });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load work hold status.');
        }
    });
    // 097 Statutory Approval Revalidation
    router.post('/projects/:projectId/revalidate', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const { designRevisionRequestId } = req.body || {};
            const result = await service.revalidateStatutoryApprovals(userId, projectId, designRevisionRequestId);
            res.json({ status: 'success', message: 'Statutory approvals revalidated.', data: result });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to revalidate statutory approvals.');
        }
    });
    // R05 — Government Approval Assistant Profile & Inspection Routes
    router.get('/assistant/profile', async (_req, res) => {
        try {
            const userId = res.locals.subject;
            const profile = await service.getAssistantProfile(userId);
            res.json({ status: 'success', data: profile });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load government assistant profile.');
        }
    });
    router.patch('/assistant/profile', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const profile = await service.updateAssistantProfile(userId, req.body);
            res.json({ status: 'success', message: 'Profile updated.', data: profile });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to update assistant profile.');
        }
    });
    router.post('/applications/:applicationId/inspect', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const applicationId = req.params.applicationId;
            const updated = await service.scheduleSiteInspection(userId, applicationId, req.body);
            res.json({ status: 'success', message: 'Site inspection scheduled.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to schedule site inspection.');
        }
    });
    router.post('/applications/:applicationId/occupancy-certificate', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const applicationId = req.params.applicationId;
            const updated = await service.issueOccupancyCertificate(userId, applicationId, req.body);
            res.json({ status: 'success', message: 'Occupancy Certificate issued.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to issue occupancy certificate.');
        }
    });
    router.get('/assistant/analytics', async (_req, res) => {
        try {
            const userId = res.locals.subject;
            const analytics = await service.getAssistantAnalytics(userId);
            res.json({ status: 'success', data: analytics });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load assistant analytics.');
        }
    });
    // Checkpoint 04 & 05 Routes — Jurisdiction & Project Engagement Proposals
    router.get('/jurisdiction-masters', async (_req, res) => {
        try {
            const masters = await service.getJurisdictionMasters();
            res.json({ status: 'success', data: masters });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load jurisdiction masters.');
        }
    });
    router.get('/assistant/engagements', async (_req, res) => {
        try {
            const userId = res.locals.subject;
            const engagements = await service.listEngagementRequests(userId);
            res.json({ status: 'success', data: engagements });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load engagement requests.');
        }
    });
    router.post('/assistant/engagements/:requestId/proposal', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const requestId = req.params.requestId;
            const proposal = await service.submitServiceProposal(userId, requestId, req.body);
            res.json({ status: 'success', message: 'Professional service proposal submitted.', data: proposal });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to submit service proposal.');
        }
    });
    router.post('/assistant/engagements/:requestId/accept', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const requestId = req.params.requestId;
            const { ownerAuthDocUrl } = req.body || {};
            const assignment = await service.acceptEngagementAssignment(userId, requestId, ownerAuthDocUrl);
            res.json({ status: 'success', message: 'Project engagement accepted and activated.', data: assignment });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to accept engagement.');
        }
    });
    // Checkpoint 06 & 07 Routes — Project Regulatory Assessment & Property Readiness
    router.get('/projects/:projectId/regulatory-assessment', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const assessment = await service.performProjectRegulatoryAssessment(userId, projectId);
            res.json({ status: 'success', data: assessment });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to perform project regulatory assessment.');
        }
    });
    router.post('/projects/:projectId/regulatory-assessment', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const assessment = await service.performProjectRegulatoryAssessment(userId, projectId, req.body);
            res.json({ status: 'success', message: 'Project regulatory assessment updated.', data: assessment });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to update regulatory assessment.');
        }
    });
    router.get('/projects/:projectId/property-readiness', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const readiness = await service.getPropertyDocumentationReadiness(userId, projectId);
            res.json({ status: 'success', data: readiness });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load property documentation readiness.');
        }
    });
    // Checkpoint 08 & 09 Routes — Zoning Verification & Statutory Checklist
    router.get('/projects/:projectId/zoning-verification', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const zoning = await service.getLandUseAndZoningVerification(userId, projectId);
            res.json({ status: 'success', data: zoning });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load land use and zoning verification.');
        }
    });
    router.get('/projects/:projectId/regulatory-checklist', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const checklist = await service.generateProjectSpecificChecklist(userId, projectId);
            res.json({ status: 'success', data: checklist });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to generate project-specific regulatory checklist.');
        }
    });
    // Checkpoint 10 & 11 Routes — Architectural Compliance & Application Package Draft
    router.get('/projects/:projectId/architectural-review', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const review = await service.getArchitecturalComplianceReview(userId, projectId);
            res.json({ status: 'success', data: review });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to perform architectural compliance review.');
        }
    });
    router.post('/projects/:projectId/application-package', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const pkg = await service.createApplicationPackageDraft(userId, projectId, req.body);
            res.json({ status: 'success', message: 'Government application package prepared.', data: pkg });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to create application package.');
        }
    });
    // Checkpoint 12 & 13 Routes — Official Application Submission & Fee Calculation
    router.post('/applications/:applicationId/submit-official', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const applicationId = req.params.applicationId;
            const updated = await service.recordOfficialApplicationSubmission(userId, applicationId, req.body);
            res.json({ status: 'success', message: 'Official government submission recorded.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to record official submission.');
        }
    });
    router.get('/applications/:applicationId/fee-breakdown', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const applicationId = req.params.applicationId;
            const fee = await service.calculateGovernmentFeeBreakdown(userId, applicationId);
            res.json({ status: 'success', data: fee });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load government fee breakdown.');
        }
    });
    // Checkpoint 14 & 15 Routes — Application Lifecycle Search & Objection Resolution
    router.get('/applications/search', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const filters = {
                projectId: req.query.projectId,
                authorityName: req.query.authorityName,
                permitType: req.query.permitType,
                status: req.query.status,
                searchQuery: req.query.searchQuery,
            };
            const applications = await service.listFilteredApplications(userId, filters);
            res.json({ status: 'success', data: applications });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to filter applications.');
        }
    });
    router.post('/applications/:applicationId/queries', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const applicationId = req.params.applicationId;
            const updated = await service.recordGovernmentObjectionQuery(userId, applicationId, req.body);
            res.json({ status: 'success', message: 'Government objection query recorded.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to record objection query.');
        }
    });
    // Checkpoint 16 & 17 Routes — Departmental NOC Matrix & Pre-Construction Readiness Gate
    router.get('/projects/:projectId/departmental-nocs', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const nocs = await service.getDepartmentalNocMatrix(userId, projectId);
            res.json({ status: 'success', data: nocs });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load departmental NOC matrix.');
        }
    });
    router.get('/projects/:projectId/readiness-gate', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const gate = await service.getPreConstructionReadinessGate(userId, projectId);
            res.json({ status: 'success', data: gate });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load pre-construction readiness gate.');
        }
    });
    // Checkpoint 18 & 19 Routes — Construction Compliance & Inspection Register
    router.get('/projects/:projectId/compliance-monitoring', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const compliance = await service.getConstructionComplianceMonitoring(userId, projectId);
            res.json({ status: 'success', data: compliance });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load construction compliance monitoring.');
        }
    });
    router.post('/projects/:projectId/stop-work-order', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const order = await service.recordOfficialStopWorkOrder(userId, projectId, req.body);
            res.json({ status: 'success', message: 'Official stop-work order recorded.', data: order });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to record stop-work order.');
        }
    });
    router.get('/projects/:projectId/inspections-register', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const inspections = await service.getStatutoryInspectionRegister(userId, projectId);
            res.json({ status: 'success', data: inspections });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load statutory inspection register.');
        }
    });
    // Checkpoint 20 & 21 Routes — Permit Amendments, Renewals & Completion Certificates
    router.get('/projects/:projectId/permit-validity', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const validity = await service.getPermitValidityMonitoring(userId, projectId);
            res.json({ status: 'success', data: validity });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load permit validity monitoring.');
        }
    });
    router.post('/projects/:projectId/permit-renewal', requireRole('government_assistant', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const requestData = await service.requestPermitRenewalOrExtension(userId, projectId, req.body);
            res.json({ status: 'success', message: 'Permit renewal/extension request submitted.', data: requestData });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to submit permit renewal request.');
        }
    });
    router.get('/projects/:projectId/completion-certificate', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const ccData = await service.getCompletionCertificateWorkspace(userId, projectId);
            res.json({ status: 'success', data: ccData });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load completion certificate workspace.');
        }
    });
    // Checkpoint 22 & 23 Routes — Occupancy Certificate & Regulatory Handover Dossier
    router.get('/projects/:projectId/occupancy-certificate', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const ocData = await service.getOccupancyCertificateWorkspace(userId, projectId);
            res.json({ status: 'success', data: ocData });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load occupancy certificate workspace.');
        }
    });
    router.get('/projects/:projectId/regulatory-dossier', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const dossier = await service.generateRegulatoryHandoverDossier(userId, projectId);
            res.json({ status: 'success', data: dossier });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to generate regulatory handover dossier.');
        }
    });
    // Checkpoint 24 & 25 Routes — Operational Reports & Statutory KPI Analytics
    router.get('/projects/:projectId/operational-reports', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const reports = await service.getOperationalReportsAndKpis(userId, projectId);
            res.json({ status: 'success', data: reports });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load operational reports.');
        }
    });
    return router;
}

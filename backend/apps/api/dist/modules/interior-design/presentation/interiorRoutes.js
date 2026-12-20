import { Router } from 'express';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { InteriorDesignDomainError } from '../domain/errors.js';
function handleControllerError(res, err, defaultMessage) {
    console.error('HANDLE CONTROLLER ERROR:', err);
    if (err instanceof InteriorDesignDomainError || (err && typeof err === 'object' && err.name === 'InteriorDesignDomainError')) {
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
export function createInteriorDesignRouter(service) {
    const router = Router();
    router.use(authenticate);
    router.put('/projects/:projectId/scope-draft', requireRole('architect'), async (req, res) => {
        try {
            const data = await service.saveInteriorScopeDraft(res.locals.subject, req.params.projectId, req.body);
            res.json({ status: 'success', message: 'Interior scope draft saved against the current project scope version.', data });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to save interior scope draft.');
        }
    });
    router.post('/projects/:projectId/proposals', requireRole('architect'), async (req, res) => {
        try {
            const data = await service.createProposalRevision(res.locals.subject, req.params.projectId, req.body);
            res.status(201).json({ status: 'success', message: 'Interior proposal submitted against the current approved scope.', data });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to submit interior proposal.');
        }
    });
    // 135-147 Interior Workspace Summary
    router.get('/projects/:projectId/summary', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const data = await service.getInteriorWorkspaceSummary(userId, projectId);
            res.json({ status: 'success', data });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load interior design workspace summary.');
        }
    });
    // 139 Material & Finish Selection
    router.post('/projects/:projectId/selections', requireRole('client', 'contractor', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const created = await service.submitSelection(userId, projectId, req.body);
            res.status(201).json({ status: 'success', message: 'Material and finish selection submitted.', data: created });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to submit selection.');
        }
    });
    // 141 Design Revision Request
    router.post('/proposals/:proposalId/revision-request', requireRole('client', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const proposalId = req.params.proposalId;
            const { comments } = req.body;
            const updated = await service.requestRevision(userId, proposalId, comments);
            res.json({ status: 'success', message: 'Design revision request submitted.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to request design revision.');
        }
    });
    // 142 Approve Proposal
    router.post('/proposals/:proposalId/approve', requireRole('client', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const proposalId = req.params.proposalId;
            const { versionNumber } = req.body;
            const updated = await service.approveProposal(userId, proposalId, versionNumber);
            res.json({ status: 'success', message: 'Customer design decision recorded separately from final approvals.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to approve interior proposal.');
        }
    });
    // 142 Reject Proposal
    router.post('/proposals/:proposalId/reject', requireRole('client', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const proposalId = req.params.proposalId;
            const { versionNumber, reason } = req.body;
            const updated = await service.rejectProposal(userId, proposalId, versionNumber, reason);
            res.json({ status: 'success', message: 'Customer proposal decision recorded.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to reject interior proposal.');
        }
    });
    // 144 Start Installation Activity (Guarded by installation authorization gate)
    router.post('/projects/:projectId/installations/:activityId/start', requireRole('contractor', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const activityId = req.params.activityId;
            const updated = await service.startInstallationActivity(userId, projectId, activityId);
            res.json({ status: 'success', message: 'Interior installation activity started.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to start installation activity.');
        }
    });
    router.post('/projects/:projectId/installations', requireRole('contractor'), async (req, res) => {
        try {
            const data = await service.createInstallationActivity(res.locals.subject, req.params.projectId, req.body);
            res.status(201).json({ status: 'success', message: 'Installation activity scheduled from the approved mandatory scope.', data });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to schedule installation activity.');
        }
    });
    router.post('/projects/:projectId/installations/:activityId/complete', requireRole('contractor'), async (req, res) => {
        try {
            const data = await service.completeInstallationActivity(res.locals.subject, req.params.projectId, req.params.activityId, req.body?.evidenceByWorkPackage || {});
            res.json({ status: 'success', message: 'Installation completion and evidence recorded.', data });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to complete installation activity.');
        }
    });
    // 147 Customer Interior Acceptance
    router.post('/projects/:projectId/acceptance', requireRole('client', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const created = await service.acceptInteriorDesign(userId, projectId, req.body);
            res.status(201).json({ status: 'success', message: 'Customer interior acceptance recorded.', data: created });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to record interior acceptance.');
        }
    });
    // R06 — Interior Designer Profile, BOQ & Handover Routes
    router.get('/designer/profile', async (_req, res) => {
        try {
            const userId = res.locals.subject;
            const profile = await service.getDesignerProfile(userId);
            res.json({ status: 'success', data: profile });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load designer profile.');
        }
    });
    router.patch('/designer/profile', requireRole('architect', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const profile = await service.updateDesignerProfile(userId, req.body);
            res.json({ status: 'success', message: 'Profile updated.', data: profile });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to update designer profile.');
        }
    });
    router.get('/projects/:projectId/boq', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const boq = await service.getItemizedBoqEstimate(userId, projectId);
            res.json({ status: 'success', data: boq });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load itemized interior BOQ.');
        }
    });
    router.get('/projects/:projectId/handover', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const handover = await service.getHandoverWorkspace(userId, projectId);
            res.json({ status: 'success', data: handover });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load interior handover workspace.');
        }
    });
    router.get('/designer/analytics', async (_req, res) => {
        try {
            const userId = res.locals.subject;
            const analytics = await service.getDesignerDashboardAnalytics(userId);
            res.json({ status: 'success', data: analytics });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load designer dashboard analytics.');
        }
    });
    // Checkpoint 04 & 05 Routes — Engagements & Design Brief
    router.get('/designer/engagements', async (_req, res) => {
        try {
            const userId = res.locals.subject;
            const engagements = await service.listDesignerEngagementRequests(userId);
            res.json({ status: 'success', data: engagements });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load interior engagement requests.');
        }
    });
    router.get('/projects/:projectId/design-brief', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const brief = await service.generateCustomerDesignBrief(userId, projectId);
            res.json({ status: 'success', data: brief });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to generate customer design brief.');
        }
    });
    // Checkpoint 06 & 07 Routes — Site Measurements & Room Hierarchy
    router.get('/projects/:projectId/site-measurements', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const measurements = await service.recordSiteAssessmentAndMeasurements(userId, projectId);
            res.json({ status: 'success', data: measurements });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load site measurements.');
        }
    });
    router.post('/projects/:projectId/site-measurements', requireRole('architect', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const measurements = await service.recordSiteAssessmentAndMeasurements(userId, projectId, req.body);
            res.json({ status: 'success', message: 'Site measurements recorded.', data: measurements });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to record site measurements.');
        }
    });
    router.get('/projects/:projectId/room-hierarchy', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const hierarchy = await service.getRoomAndSpaceManagementHierarchy(userId, projectId);
            res.json({ status: 'success', data: hierarchy });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load room hierarchy.');
        }
    });
    // Checkpoint 08 & 09 Routes — Concept Design Mood Boards & Space Planning
    router.get('/projects/:projectId/concept-moodboard', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const moodboard = await service.getConceptDesignAndMoodBoards(userId, projectId);
            res.json({ status: 'success', data: moodboard });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load concept design mood board.');
        }
    });
    router.get('/projects/:projectId/space-planning', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const planning = await service.getSpacePlanningAndFurnitureLayout(userId, projectId);
            res.json({ status: 'success', data: planning });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load space planning layout.');
        }
    });
    // Checkpoint 10 Route — 2D Technical Drawings Workspace
    router.get('/projects/:projectId/technical-drawings', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const drawings = await service.getTechnicalDrawingsWorkspace(userId, projectId);
            res.json({ status: 'success', data: drawings });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load 2D technical drawings workspace.');
        }
    });
    // Checkpoint 11 Route — 3D Visualization & Virtual Walkthrough Gallery
    router.get('/projects/:projectId/3d-visualizations', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const gallery = await service.get3dVisualizationGallery(userId, projectId);
            res.json({ status: 'success', data: gallery });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load 3D visualization gallery.');
        }
    });
    // Checkpoint 12 Route — Material, Finish & Hardware Selection Catalog
    router.get('/projects/:projectId/material-selections', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const catalog = await service.getMaterialSelectionCatalog(userId, projectId);
            res.json({ status: 'success', data: catalog });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load material selection catalog.');
        }
    });
    // Checkpoint 14 Route — Consolidated Design Review & Approval Tracker
    router.get('/projects/:projectId/approval-tracker', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const tracker = await service.getConsolidatedDesignApprovalTracker(userId, projectId);
            res.json({ status: 'success', data: tracker });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load consolidated design approval tracker.');
        }
    });
    // Checkpoint 15 & 16 Routes — Commercial Contract & R04 Supplier Procurement
    router.get('/projects/:projectId/commercial-contract', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const contract = await service.getCommercialProposalAndContract(userId, projectId);
            res.json({ status: 'success', data: contract });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load commercial proposal and contract.');
        }
    });
    router.get('/projects/:projectId/supplier-procurement', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const procurement = await service.getProcurementSupplierIntegration(userId, projectId);
            res.json({ status: 'success', data: procurement });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load supplier procurement integration.');
        }
    });
    // Checkpoint 17 & 18 Routes — Execution Planning & Contractor Coordination
    router.get('/projects/:projectId/execution-schedule', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const schedule = await service.get8WeekExecutionPlanAndSchedule(userId, projectId);
            res.json({ status: 'success', data: schedule });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load 8-week execution plan and schedule.');
        }
    });
    router.get('/projects/:projectId/contractor-coordination', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const coordination = await service.getContractorInstallationCoordination(userId, projectId);
            res.json({ status: 'success', data: coordination });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load contractor coordination.');
        }
    });
    // Checkpoint 19 Route — Room-Wise Execution Progress Monitoring
    router.get('/projects/:projectId/room-execution-progress', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const progress = await service.getRoomWiseExecutionProgressMonitoring(userId, projectId);
            res.json({ status: 'success', data: progress });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load room-wise execution progress monitoring.');
        }
    });
    // Checkpoint 20 & 21 Routes — Variations & Billing Management
    router.get('/projects/:projectId/design-variations', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const variations = await service.getDesignChangeVariationManagement(userId, projectId);
            res.json({ status: 'success', data: variations });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load design variations management.');
        }
    });
    router.get('/projects/:projectId/billing-finances', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const finances = await service.getBillingAndFinancialManagement(userId, projectId);
            res.json({ status: 'success', data: finances });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load billing and financial management.');
        }
    });
    // Checkpoint 22 & 23 Routes — Quality Inspections, Snag Management & Final Handover
    router.get('/projects/:projectId/quality-inspections', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const inspections = await service.getQualityInspectionAndSnagWorkspace(userId, projectId);
            res.json({ status: 'success', data: inspections });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load quality inspection workspace.');
        }
    });
    // Checkpoint 24 & 25 Routes — Warranty Workspace, Service Requests & Reports
    router.get('/projects/:projectId/warranty-workspace', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const warranty = await service.getPostHandoverWarrantyWorkspace(userId, projectId);
            res.json({ status: 'success', data: warranty });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load warranty workspace.');
        }
    });
    router.post('/projects/:projectId/service-requests', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const requestData = await service.createWarrantyServiceRequest(userId, projectId, req.body);
            res.json({ status: 'success', message: 'Warranty service request scheduled.', data: requestData });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to schedule warranty service request.');
        }
    });
    router.get('/projects/:projectId/operational-reports', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const reports = await service.getInteriorOperationalReports(userId, projectId);
            res.json({ status: 'success', data: reports });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load operational reports.');
        }
    });
    // Section 7 & 8 Routes — Cross-Role Integration & 30-Step Real-World Journey
    router.get('/projects/:projectId/cross-role-integration', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const matrix = await service.getCrossRoleIntegrationMatrix(userId, projectId);
            res.json({ status: 'success', data: matrix });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load cross-role integration matrix.');
        }
    });
    router.get('/projects/:projectId/30-step-journey', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const journey = await service.getEndToEndJourney30Steps(userId, projectId);
            res.json({ status: 'success', data: journey });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load 30-step end-to-end interior journey.');
        }
    });
    // Section 9 Route — Mandatory Execution Readiness Gate
    router.get('/projects/:projectId/execution-readiness-gate', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const gate = await service.validateInteriorExecutionReadinessGate(userId, projectId);
            res.json({ status: 'success', data: gate });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to validate interior execution readiness gate.');
        }
    });
    return router;
}

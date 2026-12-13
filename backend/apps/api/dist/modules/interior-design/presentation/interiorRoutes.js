import { Router } from 'express';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { InteriorDesignDomainError } from '../domain/errors.js';
function handleControllerError(res, err, defaultMessage) {
    console.error('HANDLE CONTROLLER ERROR:', err);
    const errObj = err;
    if (err instanceof InteriorDesignDomainError || (errObj && typeof errObj === 'object' && errObj.name === 'InteriorDesignDomainError')) {
        res.status(errObj?.statusCode || 400).json({
            error: errObj?.message || defaultMessage,
            code: errObj?.code,
            details: errObj?.details,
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
    return router;
}

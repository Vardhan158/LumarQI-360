import { Router, type Request, type Response } from 'express';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { InteriorDesignService } from '../application/InteriorDesignService.js';
import { InteriorDesignDomainError } from '../domain/errors.js';

function handleControllerError(res: Response, err: unknown, defaultMessage: string) {
  console.error('HANDLE CONTROLLER ERROR:', err);
  if (err instanceof InteriorDesignDomainError || (err && typeof err === 'object' && (err as any).name === 'InteriorDesignDomainError')) {
    const domainErr = err as any;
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

export function createInteriorDesignRouter(service: InteriorDesignService): Router {
  const router = Router();
  router.use(authenticate);

  router.put('/projects/:projectId/scope-draft', requireRole('architect'), async (req: Request, res: Response): Promise<void> => {
    try {
      const data = await service.saveInteriorScopeDraft(res.locals.subject, req.params.projectId as string, req.body);
      res.json({ status: 'success', message: 'Interior scope draft saved against the current project scope version.', data });
    } catch (err) { handleControllerError(res, err, 'Failed to save interior scope draft.'); }
  });

  router.post('/projects/:projectId/proposals', requireRole('architect'), async (req: Request, res: Response): Promise<void> => {
    try {
      const data = await service.createProposalRevision(res.locals.subject, req.params.projectId as string, req.body);
      res.status(201).json({ status: 'success', message: 'Interior proposal submitted against the current approved scope.', data });
    } catch (err) { handleControllerError(res, err, 'Failed to submit interior proposal.'); }
  });

  // 135-147 Interior Workspace Summary
  router.get('/projects/:projectId/summary', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const data = await service.getInteriorWorkspaceSummary(userId, projectId);
      res.json({ status: 'success', data });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load interior design workspace summary.');
    }
  });

  // 139 Material & Finish Selection
  router.post('/projects/:projectId/selections', requireRole('client', 'contractor', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const created = await service.submitSelection(userId, projectId, req.body);
      res.status(201).json({ status: 'success', message: 'Material and finish selection submitted.', data: created });
    } catch (err) {
      handleControllerError(res, err, 'Failed to submit selection.');
    }
  });

  // 141 Design Revision Request
  router.post('/proposals/:proposalId/revision-request', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const proposalId = req.params.proposalId as string;
      const { comments } = req.body;
      const updated = await service.requestRevision(userId, proposalId, comments);
      res.json({ status: 'success', message: 'Design revision request submitted.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to request design revision.');
    }
  });

  // 142 Approve Proposal
  router.post('/proposals/:proposalId/approve', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const proposalId = req.params.proposalId as string;
      const { versionNumber } = req.body;
      const updated = await service.approveProposal(userId, proposalId, versionNumber);
      res.json({ status: 'success', message: 'Customer design decision recorded separately from final approvals.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to approve interior proposal.');
    }
  });

  // 142 Reject Proposal
  router.post('/proposals/:proposalId/reject', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const proposalId = req.params.proposalId as string;
      const { versionNumber, reason } = req.body;
      const updated = await service.rejectProposal(userId, proposalId, versionNumber, reason);
      res.json({ status: 'success', message: 'Customer proposal decision recorded.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to reject interior proposal.');
    }
  });

  // 144 Start Installation Activity (Guarded by installation authorization gate)
  router.post('/projects/:projectId/installations/:activityId/start', requireRole('contractor', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const activityId = req.params.activityId as string;
      const updated = await service.startInstallationActivity(userId, projectId, activityId);
      res.json({ status: 'success', message: 'Interior installation activity started.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to start installation activity.');
    }
  });

  router.post('/projects/:projectId/installations', requireRole('contractor'), async (req: Request, res: Response): Promise<void> => {
    try {
      const data = await service.createInstallationActivity(res.locals.subject, req.params.projectId as string, req.body);
      res.status(201).json({ status: 'success', message: 'Installation activity scheduled from the approved mandatory scope.', data });
    } catch (err) { handleControllerError(res, err, 'Failed to schedule installation activity.'); }
  });

  router.post('/projects/:projectId/installations/:activityId/complete', requireRole('contractor'), async (req: Request, res: Response): Promise<void> => {
    try {
      const data = await service.completeInstallationActivity(res.locals.subject, req.params.projectId as string, req.params.activityId as string, req.body?.evidenceByWorkPackage || {});
      res.json({ status: 'success', message: 'Installation completion and evidence recorded.', data });
    } catch (err) { handleControllerError(res, err, 'Failed to complete installation activity.'); }
  });

  // 147 Customer Interior Acceptance
  router.post('/projects/:projectId/acceptance', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const created = await service.acceptInteriorDesign(userId, projectId, req.body);
      res.status(201).json({ status: 'success', message: 'Customer interior acceptance recorded.', data: created });
    } catch (err) {
      handleControllerError(res, err, 'Failed to record interior acceptance.');
    }
  });

  // R06 — Interior Designer Profile, BOQ & Handover Routes
  router.get('/designer/profile', async (_req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const profile = await service.getDesignerProfile(userId);
      res.json({ status: 'success', data: profile });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load designer profile.');
    }
  });

  router.patch('/designer/profile', requireRole('architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const profile = await service.updateDesignerProfile(userId, req.body);
      res.json({ status: 'success', message: 'Profile updated.', data: profile });
    } catch (err) {
      handleControllerError(res, err, 'Failed to update designer profile.');
    }
  });

  router.get('/projects/:projectId/boq', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const boq = await service.getItemizedBoqEstimate(userId, projectId);
      res.json({ status: 'success', data: boq });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load itemized interior BOQ.');
    }
  });

  router.get('/projects/:projectId/handover', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const handover = await service.getHandoverWorkspace(userId, projectId);
      res.json({ status: 'success', data: handover });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load interior handover workspace.');
    }
  });

  return router;
}

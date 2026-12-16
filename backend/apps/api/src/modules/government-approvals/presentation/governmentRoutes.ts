import { Router, type Request, type Response } from 'express';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { GovernmentApprovalsService } from '../application/GovernmentApprovalsService.js';
import { GovernmentApprovalsDomainError } from '../domain/errors.js';

function handleControllerError(res: Response, err: unknown, defaultMessage: string) {
  // Handle MongoDB E11000 Duplicate Key Error specifically for receiptStorageKey (090)
  if (err && typeof err === 'object' && (err as any).code === 11000 && String((err as any).errmsg || (err as any).message || '').includes('receiptStorageKey')) {
    res.status(409).json({
      error: 'Duplicate receipt evidence detected: Receipt storage key has already been processed for another application.',
      code: 'DUPLICATE_RECEIPT_PROCESSING',
    });
    return;
  }

  if (err instanceof GovernmentApprovalsDomainError || (err && typeof err === 'object' && (err as any).name === 'GovernmentApprovalsDomainError')) {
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

export function createGovernmentApprovalsRouter(service: GovernmentApprovalsService): Router {
  const router = Router();
  router.use(authenticate);

  // 087 Statutory Checklist & Applications
  router.get('/projects/:projectId/checklist', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const data = await service.getStatutoryChecklist(userId, projectId);
      res.json({ status: 'success', data });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load statutory checklist.');
    }
  });

  // 088 Upload Application Document
  router.post('/applications/:applicationId/documents', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const applicationId = req.params.applicationId as string;
      const updated = await service.uploadApplicationDocument(userId, applicationId, req.body);
      res.status(201).json({ status: 'success', message: 'Supporting document uploaded.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to upload document.');
    }
  });

  // 090 Fee Payment Record
  router.post('/applications/:applicationId/pay-fee', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const applicationId = req.params.applicationId as string;
      const updated = await service.recordFeePayment(userId, applicationId, req.body);
      res.json({ status: 'success', message: 'Statutory fee payment recorded.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to record fee payment.');
    }
  });

  // 092 Request Correction (Restricted to Government Assistant / Admin)
  router.post('/applications/:applicationId/request-correction', requireRole('government_assistant', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const applicationId = req.params.applicationId as string;
      const { remarks } = req.body || {};
      const updated = await service.requestApplicationCorrection(userId, applicationId, remarks);
      res.json({ status: 'success', message: 'Correction requested for statutory application.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to request correction.');
    }
  });

  // 093 Resubmit Application (Restricted to Government Assistant / Admin)
  router.post('/applications/:applicationId/resubmit', requireRole('government_assistant', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const applicationId = req.params.applicationId as string;
      const updated = await service.resubmitApplication(userId, applicationId);
      res.json({ status: 'success', message: 'Application resubmitted to government authority.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to resubmit application.');
    }
  });

  // 094 Verified Permit Issuance (Restricted to Government Assistant / Admin)
  router.post('/applications/:applicationId/issue-permit', requireRole('government_assistant', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const applicationId = req.params.applicationId as string;
      const updated = await service.issueVerifiedPermit(userId, applicationId, req.body);
      res.json({ status: 'success', message: 'Official government permit verified and issued.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to issue permit.');
    }
  });

  // 096 Work Hold & Construction Authorization Status
  router.get('/projects/:projectId/work-hold-status', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const report = await service.getWorkHoldStatus(userId, projectId);
      res.json({ status: 'success', data: report });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load work hold status.');
    }
  });

  // 097 Statutory Approval Revalidation
  router.post('/projects/:projectId/revalidate', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const { designRevisionRequestId } = req.body || {};
      const result = await service.revalidateStatutoryApprovals(userId, projectId, designRevisionRequestId);
      res.json({ status: 'success', message: 'Statutory approvals revalidated.', data: result });
    } catch (err) {
      handleControllerError(res, err, 'Failed to revalidate statutory approvals.');
    }
  });

  // R05 — Government Approval Assistant Profile & Inspection Routes
  router.get('/assistant/profile', async (_req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const profile = await service.getAssistantProfile(userId);
      res.json({ status: 'success', data: profile });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load government assistant profile.');
    }
  });

  router.patch('/assistant/profile', requireRole('government_assistant', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const profile = await service.updateAssistantProfile(userId, req.body);
      res.json({ status: 'success', message: 'Profile updated.', data: profile });
    } catch (err) {
      handleControllerError(res, err, 'Failed to update assistant profile.');
    }
  });

  router.post('/applications/:applicationId/inspect', requireRole('government_assistant', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const applicationId = req.params.applicationId as string;
      const updated = await service.scheduleSiteInspection(userId, applicationId, req.body);
      res.json({ status: 'success', message: 'Site inspection scheduled.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to schedule site inspection.');
    }
  });

  router.post('/applications/:applicationId/occupancy-certificate', requireRole('government_assistant', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const applicationId = req.params.applicationId as string;
      const updated = await service.issueOccupancyCertificate(userId, applicationId, req.body);
      res.json({ status: 'success', message: 'Occupancy Certificate issued.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to issue occupancy certificate.');
    }
  });

  router.get('/assistant/analytics', async (_req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const analytics = await service.getAssistantAnalytics(userId);
      res.json({ status: 'success', data: analytics });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load assistant analytics.');
    }
  });

  return router;
}

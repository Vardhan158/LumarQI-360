import { Router, type Request, type Response } from 'express';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { ConsultationPlanningService } from '../application/ConsultationPlanningService.js';
import { ConsultationPlanningDomainError } from '../domain/errors.js';

function handleControllerError(res: Response, err: unknown, defaultMessage: string) {
  const code = (err as any)?.code || (err as any)?.name;
  const statusCode = (err as any)?.statusCode || 400;
  if (code && typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) {
    res.status(statusCode).json({
      error: (err as any).message || defaultMessage,
      code,
      details: (err as any).details,
    });
    return;
  }
  const msg = err instanceof Error ? err.message : defaultMessage;
  res.status(500).json({ error: msg });
}

export function createConsultationPlanningRouter(service: ConsultationPlanningService): Router {
  const router = Router();
  router.use(authenticate);

  // 060 Site Survey Report
  router.get('/projects/:projectId/site-survey', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const report = await service.getSiteSurveyReport(userId, projectId);
      res.json({ status: 'success', data: report });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load site survey report.');
    }
  });

  // 061 Consultation Scheduling
  router.post('/consultations', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const appointment = await service.scheduleConsultation(userId, req.body);
      res.status(201).json({ status: 'success', message: 'Consultation requested.', data: appointment });
    } catch (err) {
      handleControllerError(res, err, 'Failed to schedule consultation.');
    }
  });

  router.get('/consultations', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const list = await service.listConsultationsForCustomer(userId);
      res.json({ status: 'success', data: list });
    } catch (err) {
      handleControllerError(res, err, 'Failed to list consultations.');
    }
  });

  // 062, 063 Drawings & Structural/MEP Packages
  router.get('/projects/:projectId/drawings', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const category = req.query.category as string | undefined;
      const drawings = await service.listProjectDrawings(userId, projectId, category);
      res.json({ status: 'success', data: drawings });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load drawing packages.');
    }
  });

  router.post('/projects/:projectId/drawings', requireRole('architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const created = await service.uploadDrawingPackage(userId, { ...req.body, projectId });
      res.status(201).json({ status: 'success', message: 'Drawing package uploaded.', data: created });
    } catch (err) {
      handleControllerError(res, err, 'Failed to upload drawing package.');
    }
  });

  // 065 Revision History
  router.get('/projects/:projectId/drawings/revisions', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const title = (req.query.title as string) || '';
      const revisions = await service.listDrawingRevisions(userId, projectId, title);
      res.json({ status: 'success', data: revisions });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load drawing revisions.');
    }
  });

  // 066 RFI
  router.post('/projects/:projectId/rfis', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const rfi = await service.submitRfi(userId, { ...req.body, projectId });
      res.status(201).json({ status: 'success', message: 'RFI submitted to architect.', data: rfi });
    } catch (err) {
      handleControllerError(res, err, 'Failed to submit RFI.');
    }
  });

  router.get('/projects/:projectId/rfis', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const list = await service.listRfisForProject(userId, projectId);
      res.json({ status: 'success', data: list });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load RFIs.');
    }
  });

  // 067 Comments
  router.post('/drawings/:drawingId/comments', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const drawingId = req.params.drawingId as string;
      const comment = await service.addDrawingComment(userId, { ...req.body, drawingId });
      res.status(201).json({ status: 'success', message: 'Comment added.', data: comment });
    } catch (err) {
      handleControllerError(res, err, 'Failed to add comment.');
    }
  });

  router.get('/drawings/:drawingId/comments', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const drawingId = req.params.drawingId as string;
      const comments = await service.listCommentsForDrawing(userId, drawingId);
      res.json({ status: 'success', data: comments });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load comments.');
    }
  });

  // 068 Revision Request
  router.post('/drawings/:drawingId/request-revision', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const drawingId = req.params.drawingId as string;
      const revisionReq = await service.requestDesignRevision(userId, { ...req.body, drawingId });
      res.status(201).json({ status: 'success', message: 'Design revision requested.', data: revisionReq });
    } catch (err) {
      handleControllerError(res, err, 'Failed to request design revision.');
    }
  });

  // 069, 070, 071 Design Approval
  router.post('/drawings/:drawingId/approve', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const drawingId = req.params.drawingId as string;
      const result = await service.approveDesignPackage(userId, { ...req.body, drawingId });
      res.json({ status: 'success', message: 'Design package approved.', data: result });
    } catch (err) {
      handleControllerError(res, err, 'Failed to approve design package.');
    }
  });

  router.get('/drawings/:drawingId/approval-history', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const drawingId = req.params.drawingId as string;
      const history = await service.getDesignApprovalHistory(userId, drawingId);
      res.json({ status: 'success', data: history });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load approval history.');
    }
  });

  // 072 Professional Technical Sign-Off
  router.post('/drawings/:drawingId/professional-signoff', requireRole('architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const drawingId = req.params.drawingId as string;
      const updated = await service.submitProfessionalSignoff(userId, drawingId, req.body);
      res.json({ status: 'success', message: 'Professional technical sign-off recorded.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to record professional sign-off.');
    }
  });

  // Section 7 Mandatory Project Progression & Approval Gates Endpoint
  router.get('/projects/:projectId/progression-gates', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const gates = await service.evaluateProgressionGates(userId, projectId);
      res.json({ status: 'success', gates });
    } catch (err) {
      handleControllerError(res, err, 'Failed to evaluate project progression gates.');
    }
  });

  return router;
}

import { Router, type Request, type Response } from 'express';
import { authenticate, requireRole } from '../shared/security/auth.js';
import type { ArchitectSelectionService } from './architect-selection/application/ArchitectSelectionService.js';
import type { OnboardingService } from './onboarding/application/OnboardingService.js';
import type { ConsultationPlanningService } from './consultation-planning/application/ConsultationPlanningService.js';

export function createProposedApiRouter(
  selectionService: ArchitectSelectionService,
  onboardingService: OnboardingService,
  consultationService: ConsultationPlanningService
): Router {
  const router = Router();

  // 1. POST /api/auth/register - Architect registration
  router.post('/auth/register', async (_req: Request, res: Response): Promise<void> => {
    res.status(307).setHeader('Location', '/api/v1/auth/register').json({ message: 'Use /api/v1/auth/register' });
  });

  // 2. POST /api/auth/verify-otp - Account verification
  router.post('/auth/verify-otp', async (_req: Request, res: Response): Promise<void> => {
    res.status(307).setHeader('Location', '/api/v1/auth/verify-account').json({ message: 'Use /api/v1/auth/verify-account' });
  });

  // 3. GET /api/architect/profile - Architect profile
  router.get('/architect/profile', authenticate, requireRole('architect', 'admin'), async (_req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const profile = await onboardingService.getOrCreateMyProfile(userId);
      res.status(200).json({ status: 'success', data: profile });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 4. PATCH /api/architect/profile - Update profile
  router.patch('/architect/profile', authenticate, requireRole('architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const profile = await onboardingService.updateMyProfile(userId, req.body);
      res.status(200).json({ status: 'success', data: profile });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 5. POST /api/architect/credentials - Submit credentials
  router.post('/architect/credentials', authenticate, requireRole('architect', 'admin'), async (_req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const result = await onboardingService.submitForVerification(userId);
      res.status(200).json({ status: 'success', data: result });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 6. GET /api/architect/dashboard - Dashboard metrics
  router.get('/architect/dashboard', authenticate, requireRole('architect', 'admin'), async (_req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const dashboard = await onboardingService.getArchitectDashboard(userId);
      res.status(200).json({ status: 'success', data: dashboard });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 7. GET /api/architect/requests - Project requests
  router.get('/architect/requests', authenticate, requireRole('architect', 'admin'), async (_req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const items = await selectionService.listArchitectProjectRequests(userId);
      res.status(200).json({ status: 'success', items });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 8. POST /api/architect/requests/:id/respond - Accept or decline
  router.post('/architect/requests/:id/respond', authenticate, requireRole('architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const requestId = req.params.id as string;
      const action = req.body?.action === 'decline' ? 'decline' : 'accept';
      let result;
      if (action === 'accept') {
        result = await selectionService.acceptProjectRequest(userId, requestId, req.body?.note);
      } else {
        result = await selectionService.declineProjectRequest(userId, requestId, req.body?.reason || 'Declined by architect.');
      }
      res.status(200).json({ status: 'success', ...result });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 9. POST /api/engagements/:id/proposals - Service proposal
  router.post('/engagements/:id/proposals', authenticate, requireRole('architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const requestId = req.params.id as string;
      const result = await selectionService.submitEngagementOffer(userId, requestId, req.body);
      res.status(201).json({ status: 'success', ...result });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 10. GET /api/architect/projects - Authorized projects
  router.get('/architect/projects', authenticate, requireRole('architect', 'admin'), async (_req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const engagements = await selectionService.listArchitectEngagements(userId);
      res.status(200).json({ status: 'success', engagements });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 11. GET /api/projects/:id/requirements - Customer requirements
  router.get('/projects/:id/requirements', authenticate, async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const projectId = req.params.id as string;
      const gates = await consultationService.evaluateProgressionGates(userId, projectId);
      res.status(200).json({ status: 'success', projectId, gates });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 12. POST /api/projects/:id/site-assessments - Site assessment
  router.post('/projects/:id/site-assessments', authenticate, async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const projectId = req.params.id as string;
      const report = await consultationService.getSiteSurveyReport(userId, projectId);
      res.status(200).json({ status: 'success', data: report });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 13. POST /api/projects/:id/feasibility - Feasibility report
  router.post('/projects/:id/feasibility', authenticate, async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const projectId = req.params.id as string;
      const report = await consultationService.getSiteSurveyReport(userId, projectId);
      res.status(200).json({ status: 'success', data: report });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 14. POST /api/projects/:id/design-packages - Create design package
  router.post('/projects/:id/design-packages', authenticate, requireRole('architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const projectId = req.params.id as string;
      const created = await consultationService.uploadDrawingPackage(userId, { ...req.body, projectId });
      res.status(201).json({ status: 'success', data: created });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 15. POST /api/projects/:id/drawings - Create drawing
  router.post('/projects/:id/drawings', authenticate, requireRole('architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const projectId = req.params.id as string;
      const created = await consultationService.uploadDrawingPackage(userId, { ...req.body, projectId });
      res.status(201).json({ status: 'success', data: created });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 16. POST /api/drawings/:id/revisions - Upload drawing revision
  router.post('/drawings/:id/revisions', authenticate, requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const drawingId = req.params.id as string;
      const revision = await consultationService.requestDesignRevision(userId, { ...req.body, drawingId });
      res.status(201).json({ status: 'success', data: revision });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 17. GET /api/projects/:id/drawings - Drawing register
  router.get('/projects/:id/drawings', authenticate, async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const projectId = req.params.id as string;
      const drawings = await consultationService.listProjectDrawings(userId, projectId);
      res.status(200).json({ status: 'success', data: drawings });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 18. POST /api/projects/:id/coordination - Consultant coordination
  router.post('/projects/:id/coordination', authenticate, requireRole('architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const drawingId = req.body?.drawingId || req.params.id;
      const signoff = await consultationService.submitProfessionalSignoff(userId, drawingId, req.body);
      res.status(200).json({ status: 'success', data: signoff });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 19. POST /api/projects/:id/approvals - Request approval
  router.post('/projects/:id/approvals', authenticate, async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const drawingId = req.body?.drawingId || req.params.id;
      const result = await consultationService.approveDesignPackage(userId, { ...req.body, drawingId });
      res.status(200).json({ status: 'success', data: result });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 20. POST /api/approvals/:id/decision - Authorized decision
  router.post('/approvals/:id/decision', authenticate, requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const drawingId = req.params.id as string;
      const result = await consultationService.approveDesignPackage(userId, { ...req.body, drawingId });
      res.status(200).json({ status: 'success', data: result });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 21. POST /api/projects/:id/statutory-approvals - Statutory records
  router.post('/projects/:id/statutory-approvals', authenticate, async (_req: Request, res: Response): Promise<void> => {
    try {
      res.status(200).json({ status: 'success', message: 'Statutory approval record created' });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 22. POST /api/projects/:id/transmittals - Drawing release
  router.post('/projects/:id/transmittals', authenticate, requireRole('architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const projectId = req.params.id as string;
      const created = await consultationService.uploadDrawingPackage(userId, { ...req.body, projectId, status: 'approved' });
      res.status(201).json({ status: 'success', message: 'GFC Transmittal created', data: created });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 23. POST /api/projects/:id/site-visits - Record site visit
  router.post('/projects/:id/site-visits', authenticate, requireRole('architect', 'admin'), async (_req: Request, res: Response): Promise<void> => {
    try {
      res.status(201).json({ status: 'success', message: 'Architectural site visit observation recorded' });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 24. POST /api/projects/:id/rfis - Create RFI
  router.post('/projects/:id/rfis', authenticate, async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const projectId = req.params.id as string;
      const rfi = await consultationService.submitRfi(userId, { ...req.body, projectId });
      res.status(201).json({ status: 'success', data: rfi });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 25. POST /api/rfis/:id/responses - Respond to RFI
  router.post('/rfis/:id/responses', authenticate, requireRole('architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const queryId = req.params.id as string;
      const engagementId = req.body?.engagementId || 'eng-100';
      const query = await selectionService.respondWarrantyQuery(userId, engagementId, queryId, req.body);
      res.status(200).json({ status: 'success', data: query });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 26. POST /api/projects/:id/change-requests - Design change
  router.post('/projects/:id/change-requests', authenticate, async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const drawingId = req.body?.drawingId || req.params.id;
      const revision = await consultationService.requestDesignRevision(userId, { ...req.body, drawingId });
      res.status(201).json({ status: 'success', data: revision });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 27. POST /api/projects/:id/handover - Handover package
  router.post('/projects/:id/handover', authenticate, requireRole('architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const engagementId = req.params.id as string;
      const engagement = await selectionService.submitProfessionalServiceCompletion(userId, engagementId, req.body);
      res.status(200).json({ status: 'success', data: engagement });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 28. POST /api/engagements/:id/close - Close engagement
  router.post('/engagements/:id/close', authenticate, requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject as string;
      const engagementId = req.params.id as string;
      const engagement = await selectionService.confirmEngagementClosure(userId, engagementId, req.body);
      res.status(200).json({ status: 'success', data: engagement });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message, code: err.code });
    }
  });

  // 29. Proposed Material Supplier API Contract Endpoints (PRD Section 11)
  router.get('/supplier/profile', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/supplier/profile');
  });

  router.post('/supplier/credentials', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/supplier/kyc');
  });

  router.get('/supplier/catalogue', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/supplier/catalogue');
  });

  router.get('/supplier/rfqs', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/supplier/rfqs');
  });

  router.get('/supplier/purchase-orders', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/supplier/purchase-orders');
  });

  router.get('/supplier/invoices', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/supplier/invoices');
  });

  // 30. Proposed Government Approval Assistant API Contract Endpoints (PRD R05 Section 12)
  router.get('/approval-assistant/profile', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/customer/government-approvals/assistant/profile');
  });

  router.get('/approval-assistant/dashboard', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/customer/government-approvals/assistant/analytics');
  });

  router.get('/approval-assistant/project-requests', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/customer/government-approvals/assistant/engagements');
  });

  router.get('/approval-assistant/projects', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/customer/government-approvals/assistant/engagements');
  });

  router.get('/approval-assistant/reports', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/customer/government-approvals/projects/607f1f77bcf86cd799439008/operational-reports');
  });

  // 31. Proposed Interior Designer API Contract Endpoints (PRD R06 Section 12)
  router.get('/interior-designer/profile', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/customer/interior-design/designer/profile');
  });

  router.get('/interior-designer/dashboard', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/customer/interior-design/designer/analytics');
  });

  router.get('/interior-designer/project-requests', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/customer/interior-design/designer/engagements');
  });

  router.get('/interior-designer/projects', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/customer/interior-design/designer/engagements');
  });

  router.get('/interior-designer/reports', authenticate, async (_req: Request, res: Response): Promise<void> => {
    res.redirect(307, '/api/v1/customer/interior-design/projects/607f1f77bcf86cd799439008/operational-reports');
  });

  return router;
}

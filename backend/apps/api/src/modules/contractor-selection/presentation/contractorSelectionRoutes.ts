import { Router, type Request, type Response } from 'express';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { ContractorSelectionService } from '../application/ContractorSelectionService.js';
import { ContractorSelectionDomainError } from '../domain/errors.js';
import type { ContractorReplacementRequestStatus } from '../domain/types.js';

function handleControllerError(res: Response, err: unknown, defaultMessage: string) {
  if (err instanceof ContractorSelectionDomainError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      details: err.details,
    });
    return;
  }
  const msg = err instanceof Error ? err.message : defaultMessage;
  res.status(500).json({ error: msg });
}

export function createContractorDiscoveryRouter(service: ContractorSelectionService): Router {
  const router = Router();
  router.use(authenticate, requireRole('client', 'admin'));

  router.get('/contractors', async (req: Request, res: Response): Promise<void> => {
    try {
      const search = (req.query.search as string) || '';
      const specialization = (req.query.specialization as string) || '';
      const contractors = await service.listEligibleContractors({ search, specialization });
      res.json({ status: 'success', data: contractors });
    } catch (err) {
      handleControllerError(res, err, 'Failed to retrieve eligible contractors.');
    }
  });

  router.post('/contractors/compare', async (req: Request, res: Response): Promise<void> => {
    try {
      const { candidateUserIds } = req.body || {};
      if (!Array.isArray(candidateUserIds)) {
        res.status(400).json({ error: 'candidateUserIds must be an array of user IDs' });
        return;
      }
      const compared = await service.compareContractors(candidateUserIds);
      res.json({ status: 'success', data: compared });
    } catch (err) {
      handleControllerError(res, err, 'Failed to compare contractor candidates.');
    }
  });

  return router;
}

export function createCustomerContractorSelectionRouter(service: ContractorSelectionService): Router {
  const router = Router();
  router.use(authenticate, requireRole('client', 'admin'));

  router.get('/project-requests', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const status = (req.query.status as string) || '';
      const search = (req.query.search as string) || '';
      const list = await service.customerListRequests(userId, { status, search });
      res.json({ status: 'success', data: list });
    } catch (err) {
      handleControllerError(res, err, 'Failed to list contractor project requests.');
    }
  });

  router.post('/project-requests', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const created = await service.createProjectRequest(userId, req.body);
      res.status(201).json({ status: 'success', message: 'Contractor project request sent.', data: created });
    } catch (err) {
      handleControllerError(res, err, 'Failed to create contractor project request.');
    }
  });

  router.get('/project-requests/:requestId', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const requestId = req.params.requestId as string;
      const detail = await service.getCustomerRequestDetail(userId, requestId);
      res.json({ status: 'success', data: detail });
    } catch (err) {
      handleControllerError(res, err, 'Failed to retrieve request detail.');
    }
  });

  router.post('/project-requests/:requestId/withdraw', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const requestId = req.params.requestId as string;
      const { reason } = req.body || {};
      const detail = await service.customerWithdrawRequest(userId, requestId, reason);
      res.json({ status: 'success', message: 'Project request withdrawn.', data: detail });
    } catch (err) {
      handleControllerError(res, err, 'Failed to withdraw project request.');
    }
  });

  router.post('/project-requests/:requestId/offers/:offerId/accept', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const requestId = req.params.requestId as string;
      const offerId = req.params.offerId as string;
      const result = await service.acceptEngagementOffer(userId, requestId, offerId);
      res.json({
        status: 'success',
        message: 'Contractor engagement offer accepted and confirmed.',
        data: result,
      });
    } catch (err) {
      handleControllerError(res, err, 'Failed to accept contractor engagement offer.');
    }
  });

  router.post('/project-requests/:requestId/offers/:offerId/reject', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const requestId = req.params.requestId as string;
      const offerId = req.params.offerId as string;
      const { feedback } = req.body || {};
      const detail = await service.customerRejectOffer(userId, requestId, offerId, feedback);
      res.json({ status: 'success', message: 'Contractor proposal rejected.', data: detail });
    } catch (err) {
      handleControllerError(res, err, 'Failed to reject contractor proposal.');
    }
  });

  router.get('/engagements', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const status = (req.query.status as string) || '';
      const list = await service.customerListEngagements(userId, status);
      res.json({ status: 'success', data: list });
    } catch (err) {
      handleControllerError(res, err, 'Failed to list contractor engagements.');
    }
  });

  router.get('/engagements/:engagementId', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const engagementId = req.params.engagementId as string;
      const detail = await service.getCustomerEngagementDetail(userId, engagementId);
      res.json({ status: 'success', data: detail });
    } catch (err) {
      handleControllerError(res, err, 'Failed to retrieve engagement detail.');
    }
  });

  router.post('/engagements/:engagementId/replacement-requests', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const engagementId = req.params.engagementId as string;
      const replacement = await service.submitReplacementRequest(userId, engagementId, req.body);
      res.status(201).json({ status: 'success', message: 'Contractor replacement request submitted.', data: replacement });
    } catch (err) {
      handleControllerError(res, err, 'Failed to submit replacement request.');
    }
  });

  router.get('/notifications', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const notifications = await service.customerListNotifications(userId);
      res.json({ status: 'success', data: notifications });
    } catch (err) {
      handleControllerError(res, err, 'Failed to retrieve notifications.');
    }
  });

  router.patch('/notifications/:notificationId/read', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const notificationId = req.params.notificationId as string;
      await service.customerMarkNotificationRead(userId, notificationId);
      res.json({ status: 'success', message: 'Notification marked as read.' });
    } catch (err) {
      handleControllerError(res, err, 'Failed to mark notification as read.');
    }
  });

  return router;
}

export function createContractorEngagementRouter(service: ContractorSelectionService): Router {
  const router = Router();
  router.use(authenticate, requireRole('contractor'));

  router.get('/project-requests', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const status = (req.query.status as string) || '';
      const search = (req.query.search as string) || '';
      const list = await service.contractorListRequests(userId, { status, search });
      res.json({ status: 'success', data: list });
    } catch (err) {
      handleControllerError(res, err, 'Failed to list contractor project requests.');
    }
  });

  router.get('/project-requests/:requestId', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const requestId = req.params.requestId as string;
      const detail = await service.contractorGetRequestDetail(userId, requestId);
      res.json({ status: 'success', data: detail });
    } catch (err) {
      handleControllerError(res, err, 'Failed to retrieve request detail.');
    }
  });

  router.post('/project-requests/:requestId/offers', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const requestId = req.params.requestId as string;
      const payload = {
        ...req.body,
        validUntil: new Date(req.body.validUntil),
      };
      const offer = await service.contractorSubmitOffer(userId, requestId, payload);
      res.status(201).json({ status: 'success', message: 'Proposal submitted to customer.', data: offer });
    } catch (err) {
      handleControllerError(res, err, 'Failed to submit proposal.');
    }
  });

  router.get('/engagements', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const status = (req.query.status as string) || '';
      const list = await service.contractorListEngagements(userId, status);
      res.json({ status: 'success', data: list });
    } catch (err) {
      handleControllerError(res, err, 'Failed to list contractor engagements.');
    }
  });

  router.get('/notifications', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const notifications = await service.contractorListNotifications(userId);
      res.json({ status: 'success', data: notifications });
    } catch (err) {
      handleControllerError(res, err, 'Failed to retrieve notifications.');
    }
  });

  router.patch('/notifications/:notificationId/read', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const notificationId = req.params.notificationId as string;
      await service.contractorMarkNotificationRead(userId, notificationId);
      res.json({ status: 'success', message: 'Notification marked as read.' });
    } catch (err) {
      handleControllerError(res, err, 'Failed to mark notification as read.');
    }
  });

  return router;
}

export function createAdminContractorSelectionRouter(service: ContractorSelectionService): Router {
  const router = Router();
  router.use(authenticate, requireRole('admin'));

  router.get('/engagements', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const status = (req.query.status as string) || '';
      const list = await service.adminListEngagements(userId, status);
      res.json({ status: 'success', data: list });
    } catch (err) {
      handleControllerError(res, err, 'Failed to list engagements.');
    }
  });

  router.get('/engagement-replacements', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const status = (req.query.status as ContractorReplacementRequestStatus | undefined) || undefined;
      const list = await service.adminListReplacements(userId, status);
      res.json({ status: 'success', data: list });
    } catch (err) {
      handleControllerError(res, err, 'Failed to list replacement requests.');
    }
  });

  router.post('/engagement-replacements/:replacementRequestId/decision', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const replacementRequestId = req.params.replacementRequestId as string;
      const updated = await service.adminDecideReplacement(userId, replacementRequestId, req.body);
      res.json({ status: 'success', message: 'Replacement decision recorded.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to process replacement decision.');
    }
  });

  return router;
}

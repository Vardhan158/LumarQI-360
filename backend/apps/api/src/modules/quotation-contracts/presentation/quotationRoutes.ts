import { Router, type Request, type Response } from 'express';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { QuotationContractsService } from '../application/QuotationContractsService.js';
import { QuotationContractsDomainError } from '../domain/errors.js';

function handleControllerError(res: Response, err: unknown, defaultMessage: string) {
  const errObj = err as { name?: string; statusCode?: number; message?: string; code?: string; details?: unknown } | null;
  if (err instanceof QuotationContractsDomainError || (errObj && typeof errObj === 'object' && errObj.name === 'QuotationContractsDomainError')) {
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

export function createQuotationContractsRouter(service: QuotationContractsService): Router {
  const router = Router();
  router.use(authenticate);

  // 073, 074, 075 Submit Quotation Package
  router.post('/projects/:projectId/quotations', requireRole('contractor', 'architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const payload = {
        ...req.body,
        projectId,
        validUntil: new Date(req.body.validUntil),
      };
      const quotation = await service.submitQuotationPackage(userId, payload);
      res.status(201).json({ status: 'success', message: 'Quotation package submitted.', data: quotation });
    } catch (err) {
      handleControllerError(res, err, 'Failed to submit quotation package.');
    }
  });

  // 078 Request Correction / Rejection
  router.post('/quotations/:quotationId/request-correction', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const quotationId = req.params.quotationId as string;
      const { feedback } = req.body || {};
      const updated = await service.requestQuotationCorrection(userId, quotationId, feedback);
      res.json({ status: 'success', message: 'Quotation correction requested.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to request correction.');
    }
  });

  router.post('/quotations/:quotationId/reject', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const quotationId = req.params.quotationId as string;
      const { reason } = req.body || {};
      const updated = await service.rejectQuotation(userId, quotationId, reason);
      res.json({ status: 'success', message: 'Quotation rejected.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to reject quotation.');
    }
  });

  // 079 Approve Quotation
  router.post('/quotations/:quotationId/approve', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const quotationId = req.params.quotationId as string;
      const result = await service.approveQuotation(userId, { ...req.body, quotationId });
      res.json({ status: 'success', message: 'Quotation approved as commercial baseline.', data: result });
    } catch (err) {
      handleControllerError(res, err, 'Failed to approve quotation.');
    }
  });

  // 080 Contract Signing
  router.post('/contracts/:contractId/sign', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const contractId = req.params.contractId as string;
      const updated = await service.signContract(userId, contractId);
      res.json({ status: 'success', message: 'Contract digitally executed.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to sign contract.');
    }
  });

  // 081 Preview Contract
  router.get('/contracts/:contractId', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const contractId = req.params.contractId as string;
      const contract = await service.getContractDetail(userId, contractId);
      res.json({ status: 'success', data: contract });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load contract detail.');
    }
  });

  // 082 Revision History
  router.get('/projects/:projectId/quotations/revisions', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const revisions = await service.listQuotationRevisions(userId, projectId);
      res.json({ status: 'success', data: revisions });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load quotation revision history.');
    }
  });

  router.get('/projects/:projectId/contracts/revisions', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const revisions = await service.listContractRevisions(userId, projectId);
      res.json({ status: 'success', data: revisions });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load contract revision history.');
    }
  });

  // 083, 084 Change Order Management & Impact
  router.post('/projects/:projectId/change-orders', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const changeOrder = await service.createChangeOrder(userId, { ...req.body, projectId });
      res.status(201).json({ status: 'success', message: 'Change order created.', data: changeOrder });
    } catch (err) {
      handleControllerError(res, err, 'Failed to create change order.');
    }
  });

  router.get('/projects/:projectId/change-orders', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const list = await service.listChangeOrders(userId, projectId);
      res.json({ status: 'success', data: list });
    } catch (err) {
      handleControllerError(res, err, 'Failed to list change orders.');
    }
  });

  // 085 Change Order Approval / Rejection
  router.post('/change-orders/:changeOrderId/approve', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const changeOrderId = req.params.changeOrderId as string;
      const approved = await service.approveChangeOrder(userId, changeOrderId);
      res.json({ status: 'success', message: 'Change order approved and commercial baseline updated.', data: approved });
    } catch (err) {
      handleControllerError(res, err, 'Failed to approve change order.');
    }
  });

  router.post('/change-orders/:changeOrderId/reject', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const changeOrderId = req.params.changeOrderId as string;
      const { reason } = req.body || {};
      const rejected = await service.rejectChangeOrder(userId, changeOrderId, reason);
      res.json({ status: 'success', message: 'Change order rejected.', data: rejected });
    } catch (err) {
      handleControllerError(res, err, 'Failed to reject change order.');
    }
  });

  // Financial Summary
  router.get('/projects/:projectId/financial-summary', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const summary = await service.getFinancialSummary(userId, projectId);
      res.json({ status: 'success', data: summary });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load financial summary.');
    }
  });

  return router;
}

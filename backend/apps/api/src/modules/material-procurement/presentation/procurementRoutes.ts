import { Router, type Request, type Response } from 'express';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { MaterialProcurementService } from '../application/MaterialProcurementService.js';
import { MaterialProcurementDomainError } from '../domain/errors.js';

function handleControllerError(res: Response, err: unknown, defaultMessage: string) {
  const errObj = err as { name?: string; statusCode?: number; message?: string; code?: string; details?: unknown } | null;
  if (err instanceof MaterialProcurementDomainError || (errObj && typeof errObj === 'object' && errObj.name === 'MaterialProcurementDomainError')) {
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

export function createMaterialProcurementRouter(service: MaterialProcurementService): Router {
  const router = Router();
  router.use(authenticate);

  // 099 Material Requirements
  router.get('/projects/:projectId/requirements', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const data = await service.getMaterialRequirements(userId, projectId);
      res.json({ status: 'success', data });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load material requirements.');
    }
  });

  // 100 Purchase Orders
  router.get('/projects/:projectId/purchase-orders', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const data = await service.listPurchaseOrders(userId, projectId);
      res.json({ status: 'success', data });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load purchase orders.');
    }
  });

  router.post('/projects/:projectId/purchase-orders', requireRole('contractor', 'architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const payload = {
        ...req.body,
        projectId,
        expectedDeliveryDate: new Date(req.body.expectedDeliveryDate),
      };
      const created = await service.createPurchaseOrder(userId, payload);
      res.status(201).json({ status: 'success', message: 'Purchase order issued.', data: created });
    } catch (err) {
      handleControllerError(res, err, 'Failed to create purchase order.');
    }
  });

  // 102 & 103 Delivery Tracking
  router.get('/projects/:projectId/deliveries', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const data = await service.listDeliveries(userId, projectId);
      res.json({ status: 'success', data });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load delivery records.');
    }
  });

  router.post('/purchase-orders/:purchaseOrderId/deliveries', requireRole('contractor', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const purchaseOrderId = req.params.purchaseOrderId as string;
      const payload = {
        ...req.body,
        expectedDeliveryDate: new Date(req.body.expectedDeliveryDate),
        revisedDeliveryDate: req.body.revisedDeliveryDate ? new Date(req.body.revisedDeliveryDate) : undefined,
      };
      const created = await service.recordMaterialDelivery(userId, purchaseOrderId, payload);
      res.status(201).json({ status: 'success', message: 'Material delivery recorded.', data: created });
    } catch (err) {
      handleControllerError(res, err, 'Failed to record delivery.');
    }
  });

  // 104 & 105 Quality Inspection & Rejection
  router.get('/projects/:projectId/inspections', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const data = await service.listInspections(userId, projectId);
      res.json({ status: 'success', data });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load inspection records.');
    }
  });

  router.post('/deliveries/:deliveryId/inspections', requireRole('quality_inspector', 'architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const deliveryId = req.params.deliveryId as string;
      const created = await service.recordQualityInspection(userId, deliveryId, req.body);
      res.status(201).json({ status: 'success', message: 'Quality inspection recorded.', data: created });
    } catch (err) {
      handleControllerError(res, err, 'Failed to record inspection.');
    }
  });

  // 106 Material Cost Summary
  router.get('/projects/:projectId/cost-summary', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const summary = await service.getMaterialCostSummary(userId, projectId);
      res.json({ status: 'success', data: summary });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load material cost summary.');
    }
  });

  // 105 Replacement Tracking
  router.get('/projects/:projectId/replacements', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const data = await service.listReplacements(userId, projectId);
      res.json({ status: 'success', data });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load material replacements.');
    }
  });

  // 107 & 108 Material Substitution & Customer Decision
  router.get('/projects/:projectId/substitutions', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const data = await service.listSubstitutions(userId, projectId);
      res.json({ status: 'success', data });
    } catch (err) {
      handleControllerError(res, err, 'Failed to load material substitutions.');
    }
  });

  router.post('/projects/:projectId/substitutions', requireRole('contractor', 'architect', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const projectId = req.params.projectId as string;
      const created = await service.proposeMaterialSubstitution(userId, { ...req.body, projectId });
      res.status(201).json({ status: 'success', message: 'Material substitution proposed.', data: created });
    } catch (err) {
      handleControllerError(res, err, 'Failed to propose substitution.');
    }
  });

  router.post('/substitutions/:proposalId/approve', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const proposalId = req.params.proposalId as string;
      const updated = await service.customerApproveMaterialSubstitution(userId, proposalId);
      res.json({ status: 'success', message: 'Material substitution approved.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to approve substitution.');
    }
  });

  router.post('/substitutions/:proposalId/reject', requireRole('client', 'admin'), async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = res.locals.subject;
      const proposalId = req.params.proposalId as string;
      const { reason } = req.body || {};
      const updated = await service.customerRejectMaterialSubstitution(userId, proposalId, reason);
      res.json({ status: 'success', message: 'Material substitution rejected.', data: updated });
    } catch (err) {
      handleControllerError(res, err, 'Failed to reject substitution.');
    }
  });

  return router;
}

import { Router, type Request, type Response } from 'express';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { ConstructionExecutionService } from '../application/ConstructionExecutionService.js';
import { ConstructionExecutionDomainError } from '../domain/errors.js';

function handleControllerError(
  res: Response,
  err: unknown,
  defaultMessage: string,
) {
  if (
    err instanceof ConstructionExecutionDomainError ||
    (err &&
      typeof err === 'object' &&
      (err as any).name === 'ConstructionExecutionDomainError')
  ) {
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

export function createConstructionExecutionRouter(
  service: ConstructionExecutionService,
): Router {
  const router = Router();
  router.use(authenticate);

  // 111-116 Construction Progress Summary
  router.get(
    '/projects/:projectId/summary',
    async (req: Request, res: Response): Promise<void> => {
      try {
        const userId = res.locals.subject;
        const projectId = req.params.projectId as string;
        const data = await service.getConstructionProgressSummary(
          userId,
          projectId,
        );
        res.json({ status: 'success', data });
      } catch (err) {
        handleControllerError(
          res,
          err,
          'Failed to load construction progress summary.',
        );
      }
    },
  );

  // 115 Record Daily Site Log (Contractor only, guarded by Checkpoint 8 authorization gate)
  router.post(
    '/projects/:projectId/daily-logs',
    requireRole('contractor', 'admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const userId = res.locals.subject;
        const projectId = req.params.projectId as string;
        const created = await service.recordDailyLog(
          userId,
          projectId,
          req.body,
        );
        res
          .status(201)
          .json({
            status: 'success',
            message: 'Daily site log recorded.',
            data: created,
          });
      } catch (err) {
        handleControllerError(res, err, 'Failed to record daily log.');
      }
    },
  );

  // 117 Activity State Transitions
  router.put(
    '/projects/:projectId/activities/:activityId/status',
    requireRole('contractor', 'architect', 'admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const userId = res.locals.subject;
        const projectId = req.params.projectId as string;
        const activityId = req.params.activityId as string;
        const { status } = req.body;
        const updated = await service.updateActivityStatus(
          userId,
          projectId,
          activityId,
          status,
        );
        res.json({
          status: 'success',
          message: 'Activity status updated.',
          data: updated,
        });
      } catch (err) {
        handleControllerError(res, err, 'Failed to update activity status.');
      }
    },
  );

  router.post(
    '/projects/:projectId/work-packages/:workPackageId/completion',
    requireRole('contractor'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const data = await service.recordWorkPackageCompletion(
          res.locals.subject,
          req.params.projectId as string,
          req.params.workPackageId as string,
          req.body,
        );
        res.json({
          status: 'success',
          message: 'Work package completion and persisted evidence recorded.',
          data,
        });
      } catch (err) {
        handleControllerError(
          res,
          err,
          'Failed to record work-package completion.',
        );
      }
    },
  );

  return router;
}

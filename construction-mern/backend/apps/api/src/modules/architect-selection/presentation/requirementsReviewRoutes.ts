import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { membershipStore } from '../../../shared/persistence/membership.js';
import { authorize, type MembershipStore } from '../../../shared/security/access.js';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import type { AuthService } from '../../auth/index.js';
import { RequirementsReviewService } from '../application/RequirementsReviewService.js';
import { SelectionDomainError } from '../domain/errors.js';
import type { ProjectBriefReadPort } from '../domain/ports.js';
import { AuthSelectionAccountAdapter } from '../infrastructure/AuthSelectionAccountAdapter.js';
import { CanonicalProjectBriefUnavailableAdapter } from '../infrastructure/CanonicalProjectBriefUnavailableAdapter.js';
import {
  MongooseProjectEngagementRepository,
  MongooseRequirementsReviewObservationRepository,
  MongooseSelectionAuditRepository,
  MongooseSelectionNotificationRepository,
} from '../infrastructure/repositories/MongooseSelectionRepositories.js';
import { SharedProjectMembershipControlAdapter } from '../infrastructure/SharedProjectMembershipControlAdapter.js';

const FORBIDDEN_CANONICAL_MUTATION_KEYS = new Set([
  'requirements',
  'constructionRequirements',
  'architecturalPreferences',
  'propertyAddress',
  'plot',
  'propertyType',
  'intendedUse',
  'ownershipReadiness',
  'ownershipVerificationStatus',
  'coOwnerVerificationStatus',
  'customerApprovalStatus',
  'approvalStatus',
  'approvedAt',
  'estimatedBudget',
  'expectedTimeline',
  'versionHistory',
  'currentVersion',
]);

const createObservationSchema = z
  .object({
    reviewedBriefVersion: z.coerce.number().int().min(1),
    observationType: z.enum([
      'missing_requirement',
      'incomplete_requirement',
      'observation',
      'clarification_request',
      'correction_request',
    ]),
    targetSection: z.enum([
      'address',
      'plot',
      'ownership_readiness',
      'construction_requirements',
      'architectural_preferences',
      'budget_timeline',
      'supporting_documents',
      'general',
    ]),
    missingFields: z.array(z.string().trim().min(1).max(120)).max(25).optional(),
    summary: z.string().trim().min(5, 'Summary must be at least 5 characters').max(240),
    details: z.string().trim().min(10, 'Details must be at least 10 characters').max(3000),
    requestedCorrection: z.string().trim().max(2000).optional(),
  })
  .strict();

function getParam(req: Request, name: string): string {
  const raw = req.params[name];
  return Array.isArray(raw) ? raw[0] : raw ?? '';
}

function handleRequirementsError(res: Response, err: unknown, fallbackMessage: string): void {
  if (err instanceof SelectionDomainError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }
  const message = err instanceof Error ? err.message : fallbackMessage;
  res.status(500).json({ error: message });
}

export function createDefaultRequirementsReviewService(
  authService: AuthService,
  projectBriefReadPort: ProjectBriefReadPort = new CanonicalProjectBriefUnavailableAdapter()
): RequirementsReviewService {
  return new RequirementsReviewService(
    new AuthSelectionAccountAdapter(authService),
    new MongooseProjectEngagementRepository(),
    new SharedProjectMembershipControlAdapter(),
    projectBriefReadPort,
    new MongooseRequirementsReviewObservationRepository(),
    new MongooseSelectionAuditRepository(),
    new MongooseSelectionNotificationRepository()
  );
}

export function createArchitectRequirementsReviewRouter(
  service: RequirementsReviewService,
  membershipVerifier: MembershipStore = membershipStore
): Router {
  const router = Router();

  router.get(
    '/tenants/:tenantId/projects/:projectId/requirements-review',
    authenticate,
    requireRole('architect'),
    authorize(membershipVerifier, 'project:read'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const workspace = await service.getRequirementsReviewWorkspace(
          res.locals.subject as string,
          getParam(req, 'tenantId'),
          getParam(req, 'projectId')
        );
        res.status(200).json({ status: 'success', ...workspace });
      } catch (err) {
        handleRequirementsError(res, err, 'Failed to load project requirements review');
      }
    }
  );

  router.post(
    '/tenants/:tenantId/projects/:projectId/requirements-review/observations',
    authenticate,
    requireRole('architect'),
    authorize(membershipVerifier, 'project:read'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const tenantId = getParam(req, 'tenantId');
        const projectId = getParam(req, 'projectId');
        const architectUserId = res.locals.subject as string;

        if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
          const disallowed = Object.keys(req.body).filter((k) =>
            FORBIDDEN_CANONICAL_MUTATION_KEYS.has(k)
          );
          if (disallowed.length > 0) {
            await service.rejectCanonicalMutationAttempt(
              architectUserId,
              tenantId,
              projectId,
              disallowed.join(', ')
            );
            return;
          }
        }

        const parsed = createObservationSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }

        const result = await service.recordReviewObservation(
          architectUserId,
          tenantId,
          projectId,
          parsed.data
        );
        res.status(201).json({
          status: 'success',
          message: 'Requirements review observation recorded.',
          ...result,
        });
      } catch (err) {
        handleRequirementsError(res, err, 'Failed to record requirements observation');
      }
    }
  );

  router.get(
    '/tenants/:tenantId/projects/:projectId/requirements-review/documents/:documentId/download',
    authenticate,
    requireRole('architect'),
    authorize(membershipVerifier, 'project:read'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const file = await service.downloadSupportingDocument(
          res.locals.subject as string,
          getParam(req, 'tenantId'),
          getParam(req, 'projectId'),
          getParam(req, 'documentId')
        );
        const isInline = req.query.inline === '1' || req.query.inline === 'true';
        const safeFileName = file.fileName.replace(/["\\\r\n]/g, '_');

        res.setHeader('Content-Type', file.mimeType);
        res.setHeader(
          'Content-Disposition',
          `${isInline ? 'inline' : 'attachment'}; filename="${safeFileName}"`
        );
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, no-store');
        res.status(200).send(file.buffer);
      } catch (err) {
        handleRequirementsError(res, err, 'Failed to retrieve supporting document');
      }
    }
  );

  // Explicit read-only guards preventing direct mutation of canonical requirements,
  // ownership verification, or customer approval statuses by architects.
  for (const subpath of ['brief', 'ownership-verification', 'approval-status']) {
    router.all(
      `/tenants/:tenantId/projects/:projectId/requirements-review/${subpath}`,
      authenticate,
      requireRole('architect'),
      authorize(membershipVerifier, 'project:read'),
      async (req: Request, res: Response): Promise<void> => {
        try {
          await service.rejectCanonicalMutationAttempt(
            res.locals.subject as string,
            getParam(req, 'tenantId'),
            getParam(req, 'projectId'),
            `${req.method} ${subpath}`
          );
        } catch (err) {
          handleRequirementsError(res, err, 'Forbidden canonical mutation');
        }
      }
    );
  }

  return router;
}

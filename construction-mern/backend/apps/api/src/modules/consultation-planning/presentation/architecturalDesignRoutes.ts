import { Router, type Request, type RequestHandler, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { config } from '../../../config.js';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { ArchitecturalDesignService } from '../application/ArchitecturalDesignService.js';
import { ConsultationPlanningDomainError } from '../domain/errors.js';
import { CanonicalArchitecturalDesignAdapter } from '../infrastructure/adapters/CanonicalArchitecturalDesignAdapter.js';
import { CanonicalConsultationProjectContextAdapter } from '../infrastructure/adapters/CanonicalConsultationProjectContextAdapter.js';
import { LocalConsultationDocumentStorage } from '../infrastructure/adapters/LocalConsultationDocumentStorage.js';
import { SelectionConsultationAuditAdapter } from '../infrastructure/adapters/SelectionConsultationAuditAdapter.js';
import { SelectionConsultationNotificationAdapter } from '../infrastructure/adapters/SelectionConsultationNotificationAdapter.js';
import { MongooseArchitecturalDesignRepository } from '../infrastructure/repositories/MongooseArchitecturalDesignRepository.js';
import { MongooseConsultationAppointmentRepository } from '../infrastructure/repositories/MongooseConsultationRepositories.js';
import { MongooseSiteAssessmentRepository } from '../infrastructure/repositories/MongooseSiteAssessmentRepository.js';

const FORBIDDEN_PROTECTED_DESIGN_KEYS = new Set([
  'status',
  'packageReference',
  'packageVersion',
  'submittedAt',
  'submittedByUserId',
  'approvedAt',
  'approvedByUserId',
  'approvedRevisionNumber',
  'currentRevisionNumber',
  'drawingReference',
  'storageKey',
  'sha256',
  'concurrencyVersion',
  'projectSnapshot',
  'requirementsVersion',
  'approvedRequirementsVersion',
  'scopeApproved',
  'feasibilityStatus',
  'ownerId',
]);

const createPackageSchema = z
  .object({
    projectId: z.string().trim().min(5, 'Project identifier is required'),
    tenantId: z.string().uuid().optional(),
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
    description: z.string().trim().max(4000).optional(),
    designStage: z.string().trim().min(2, 'Design stage is required').max(80),
    applicableScope: z
      .string()
      .trim()
      .min(3, 'Applicable scope must be at least 3 characters')
      .max(2000),
    designNotes: z.string().trim().max(4000).optional(),
    architectInternalNotes: z.string().trim().max(4000).optional(),
    linkedSiteAssessmentId: z.string().trim().optional(),
  })
  .strict();

const updatePackageSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().max(4000).optional(),
    designStage: z.string().trim().min(2).max(80).optional(),
    applicableScope: z.string().trim().min(3).max(2000).optional(),
    designNotes: z.string().trim().max(4000).optional(),
    architectInternalNotes: z.string().trim().max(4000).optional(),
    linkedSiteAssessmentId: z.string().trim().nullable().optional(),
    expectedConcurrencyVersion: z.coerce.number().int().positive().optional(),
  })
  .strict();

const addDrawingMetaSchema = z.object({
  title: z.string().trim().min(2, 'Drawing title is required').max(200),
  category: z.enum([
    'concept_drawing',
    'floor_plan',
    'elevation_drawing',
    'sectional_drawing',
    'site_layout_plan',
    'detail_drawing',
    'specification',
  ]),
  description: z.string().trim().max(2000).optional(),
  sheetNumber: z.string().trim().max(60).optional(),
  scale: z.string().trim().max(60).optional(),
  revisionRemarks: z.string().trim().max(1000).optional(),
  expectedConcurrencyVersion: z.coerce.number().int().positive().optional(),
});

const updateDrawingMetaSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    category: z
      .enum([
        'concept_drawing',
        'floor_plan',
        'elevation_drawing',
        'sectional_drawing',
        'site_layout_plan',
        'detail_drawing',
        'specification',
      ])
      .optional(),
    description: z.string().trim().max(2000).optional(),
    sheetNumber: z.string().trim().max(60).optional(),
    scale: z.string().trim().max(60).optional(),
    expectedConcurrencyVersion: z.coerce.number().int().positive().optional(),
  })
  .strict();

const uploadRevisionMetaSchema = z.object({
  revisionRemarks: z
    .string()
    .trim()
    .min(3, 'Revision remarks must be at least 3 characters')
    .max(1000),
  expectedConcurrencyVersion: z.coerce.number().int().positive().optional(),
});

const submitPackageSchema = z
  .object({
    expectedConcurrencyVersion: z.coerce.number().int().positive().optional(),
  })
  .optional();

const routeRevisionSchema = z.object({
  summary: z.string().trim().min(5).max(300),
  reason: z.string().trim().min(10).max(2000),
  impact: z.string().trim().min(10).max(2000),
  proposedChanges: z.record(z.unknown()).optional(),
});

function getParam(req: Request, name: string): string {
  const raw = req.params[name];
  return Array.isArray(raw) ? raw[0] : raw ?? '';
}

function handleError(res: Response, err: unknown, fallback: string): void {
  if (err instanceof ConsultationPlanningDomainError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }
  const message = err instanceof Error ? err.message : fallback;
  res.status(500).json({ error: message });
}

function createDrawingUploadMiddleware(maxBytes: number): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1 },
  });
  return (req, res, next) => {
    const handler = upload.single('file');
    handler(req as never, res as never, (err?: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error: 'Uploaded architectural drawing exceeds maximum allowed file size.',
            code: 'FILE_TOO_LARGE',
          });
          return;
        }
        res.status(400).json({
          error: 'Architectural drawing file upload failed.',
          code: 'UPLOAD_ERROR',
        });
        return;
      }
      next();
    });
  };
}

async function rejectProtectedDesignMutation(
  req: Request,
  res: Response,
  service: ArchitecturalDesignService,
  contextInfo: { projectId?: string; designPackageId?: string }
): Promise<boolean> {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const attempted = Object.keys(body).filter((k) => FORBIDDEN_PROTECTED_DESIGN_KEYS.has(k));
  if (attempted.length === 0) return false;

  await service.recordTamperAttempt({
    actorUserId: String(res.locals.subject || ''),
    actorRole: String(res.locals.role || 'unknown'),
    projectId:
      contextInfo.projectId ||
      (typeof body.projectId === 'string' ? body.projectId : undefined),
    designPackageId: contextInfo.designPackageId,
    attemptedFields: attempted,
  });

  res.status(403).json({
    error:
      'Direct modification of system-governed status, approval, revision numbering, or storage fields is forbidden.',
    code: 'PROTECTED_FIELD_MUTATION',
    details: { attemptedFields: attempted },
  });
  return true;
}

function sendDrawingFile(
  res: Response,
  file: { fileName: string; mimeType: string; buffer: Buffer },
  inline: boolean
): void {
  const safeName = file.fileName.replace(/["\\\r\n]/g, '_');
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader(
    'Content-Disposition',
    `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(file.buffer);
}

export function createDefaultArchitecturalDesignService(options?: {
  uploadDir?: string;
  maxDrawingBytes?: number;
  stagesConfig?: string;
  stagesApprovalRef?: string;
  requiredDeliverablesConfig?: string;
  deliverablesApprovalRef?: string;
  allowedFormatsConfig?: string;
}): ArchitecturalDesignService {
  const maxDrawingBytes =
    options?.maxDrawingBytes ?? config.ARCHITECTURAL_DRAWING_MAX_BYTES;
  return new ArchitecturalDesignService(
    new MongooseArchitecturalDesignRepository(),
    new MongooseSiteAssessmentRepository(),
    new MongooseConsultationAppointmentRepository(),
    new CanonicalConsultationProjectContextAdapter(),
    new CanonicalArchitecturalDesignAdapter(),
    new SelectionConsultationAuditAdapter(),
    new SelectionConsultationNotificationAdapter(),
    new LocalConsultationDocumentStorage(
      options?.uploadDir ?? config.UPLOAD_DIR,
      maxDrawingBytes
    ),
    {
      stagesConfig: options?.stagesConfig ?? config.ARCHITECTURAL_DESIGN_STAGES,
      stagesApprovalRef:
        options?.stagesApprovalRef ?? config.ARCHITECTURAL_DESIGN_STAGES_APPROVAL_REF,
      requiredDeliverablesConfig:
        options?.requiredDeliverablesConfig ??
        config.ARCHITECTURAL_DESIGN_REQUIRED_DELIVERABLES,
      deliverablesApprovalRef:
        options?.deliverablesApprovalRef ??
        config.ARCHITECTURAL_DESIGN_DELIVERABLES_APPROVAL_REF,
      allowedFormatsConfig:
        options?.allowedFormatsConfig ?? config.ARCHITECTURAL_DRAWING_ALLOWED_FORMATS,
      maxDrawingBytes,
    }
  );
}

export function createArchitectArchitecturalDesignRouter(
  service: ArchitecturalDesignService
): Router {
  const router = Router();
  const uploadSingleMiddleware = createDrawingUploadMiddleware(
    service.getDesignPolicy().maxDrawingBytes
  );

  router.get(
    '/architectural-designs/projects',
    authenticate,
    requireRole('architect'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const projects = await service.listAuthorizedArchitectProjects(
          res.locals.subject as string
        );
        res.status(200).json({ status: 'success', projects });
      } catch (err) {
        handleError(res, err, 'Failed to load assigned architectural projects');
      }
    }
  );

  router.get(
    '/architectural-designs/projects/:projectId/context',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const context = await service.getProjectArchitecturalDesignContext(
          res.locals.subject as string,
          getParam(req, 'projectId')
        );
        res.status(200).json({ status: 'success', ...context });
      } catch (err) {
        handleError(res, err, 'Failed to load architectural design project context');
      }
    }
  );

  router.get(
    '/architectural-designs/projects/:projectId/readiness',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const readiness = await service.getDesignReadiness(
          res.locals.subject as string,
          getParam(req, 'projectId')
        );
        res.status(200).json({ status: 'success', readiness });
      } catch (err) {
        handleError(res, err, 'Failed to evaluate architectural design readiness');
      }
    }
  );

  router.post(
    '/architectural-designs/projects/:projectId/progression-check',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const readiness = await service.assertDesignProgressionAllowed(
          res.locals.subject as string,
          getParam(req, 'projectId')
        );
        res.status(200).json({ status: 'success', allowed: true, readiness });
      } catch (err) {
        handleError(res, err, 'Architectural design progression blocked');
      }
    }
  );

  router.get(
    '/architectural-designs',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const projectId =
          typeof req.query.projectId === 'string' && req.query.projectId.trim()
            ? req.query.projectId.trim()
            : undefined;
        const status =
          typeof req.query.status === 'string' && req.query.status.trim()
            ? req.query.status.trim()
            : undefined;
        const designStage =
          typeof req.query.designStage === 'string' && req.query.designStage.trim()
            ? req.query.designStage.trim()
            : undefined;
        const result = await service.listArchitectPackages(
          res.locals.subject as string,
          { projectId, status, designStage }
        );
        res.status(200).json({ status: 'success', ...result });
      } catch (err) {
        handleError(res, err, 'Failed to load architectural design packages');
      }
    }
  );

  router.post(
    '/architectural-designs',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        if (await rejectProtectedDesignMutation(req, res, service, {})) return;
        const parsed = createPackageSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const designPackage = await service.createDesignPackage(
          res.locals.subject as string,
          parsed.data
        );
        res.status(201).json({ status: 'success', designPackage });
      } catch (err) {
        handleError(res, err, 'Failed to create architectural design package');
      }
    }
  );

  router.get(
    '/architectural-designs/:packageId',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const detail = await service.getDesignPackageDetail(
          res.locals.subject as string,
          getParam(req, 'packageId')
        );
        res.status(200).json({ status: 'success', ...detail });
      } catch (err) {
        handleError(res, err, 'Failed to load design package detail');
      }
    }
  );

  router.patch(
    '/architectural-designs/:packageId',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const packageId = getParam(req, 'packageId');
        if (
          await rejectProtectedDesignMutation(req, res, service, {
            designPackageId: packageId,
          })
        ) {
          return;
        }
        const parsed = updatePackageSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const designPackage = await service.updateDesignPackage(
          res.locals.subject as string,
          packageId,
          parsed.data
        );
        res.status(200).json({ status: 'success', designPackage });
      } catch (err) {
        handleError(res, err, 'Failed to update draft design package');
      }
    }
  );

  router.post(
    '/architectural-designs/:packageId/revisions',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const designPackage = await service.createDesignPackageRevision(
          res.locals.subject as string,
          getParam(req, 'packageId')
        );
        res.status(201).json({ status: 'success', designPackage });
      } catch (err) {
        handleError(res, err, 'Failed to create architectural design package revision');
      }
    }
  );

  router.get(
    '/architectural-designs/:packageId/completeness',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const completeness = await service.checkPackageCompleteness(
          res.locals.subject as string,
          getParam(req, 'packageId')
        );
        res.status(200).json({ status: 'success', completeness });
      } catch (err) {
        handleError(res, err, 'Failed to check design package completeness');
      }
    }
  );

  router.post(
    '/architectural-designs/:packageId/submit',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = submitPackageSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const designPackage = await service.submitDesignPackage(
          res.locals.subject as string,
          getParam(req, 'packageId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', designPackage });
      } catch (err) {
        handleError(res, err, 'Failed to submit architectural design package');
      }
    }
  );

  router.post(
    '/architectural-designs/:packageId/approval-check',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const result = await service.assertDesignApprovalAllowed(
          res.locals.subject as string,
          getParam(req, 'packageId')
        );
        res.status(200).json({ status: 'success', ...result });
      } catch (err) {
        handleError(res, err, 'Design package approval readiness check failed');
      }
    }
  );

  router.post(
    '/architectural-designs/:packageId/route-revision',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = routeRevisionSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const result = await service.routeScopeRevisionToR01(
          res.locals.subject as string,
          getParam(req, 'packageId'),
          parsed.data
        );
        res.status(201).json({ status: 'success', ...result });
      } catch (err) {
        handleError(res, err, 'Failed to route scope/requirements revision');
      }
    }
  );

  router.post(
    '/architectural-designs/:packageId/drawings',
    authenticate,
    requireRole('architect'),
    uploadSingleMiddleware,
    async (req: Request, res: Response): Promise<void> => {
      try {
        const packageId = getParam(req, 'packageId');
        if (
          await rejectProtectedDesignMutation(req, res, service, {
            designPackageId: packageId,
          })
        ) {
          return;
        }
        const file = (req as Request & { file?: Express.Multer.File }).file;
        if (!file) {
          res.status(400).json({
            error: 'Architectural drawing file is required',
            code: 'FILE_REQUIRED',
          });
          return;
        }
        const parsed = addDrawingMetaSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const designPackage = await service.addDrawingToPackage(
          res.locals.subject as string,
          packageId,
          {
            title: parsed.data.title,
            category: parsed.data.category,
            description: parsed.data.description,
            sheetNumber: parsed.data.sheetNumber,
            scale: parsed.data.scale,
            revisionRemarks: parsed.data.revisionRemarks,
            originalFileName: file.originalname,
            declaredMimeType: file.mimetype,
            buffer: file.buffer,
            expectedConcurrencyVersion: parsed.data.expectedConcurrencyVersion,
          }
        );
        res.status(201).json({ status: 'success', designPackage });
      } catch (err) {
        handleError(res, err, 'Failed to add drawing to design package');
      }
    }
  );

  router.patch(
    '/architectural-designs/:packageId/drawings/:drawingId',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const packageId = getParam(req, 'packageId');
        if (
          await rejectProtectedDesignMutation(req, res, service, {
            designPackageId: packageId,
          })
        ) {
          return;
        }
        const parsed = updateDrawingMetaSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const designPackage = await service.updateDraftDrawingMetadata(
          res.locals.subject as string,
          packageId,
          getParam(req, 'drawingId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', designPackage });
      } catch (err) {
        handleError(res, err, 'Failed to update drawing metadata');
      }
    }
  );

  router.post(
    '/architectural-designs/:packageId/drawings/:drawingId/revisions',
    authenticate,
    requireRole('architect'),
    uploadSingleMiddleware,
    async (req: Request, res: Response): Promise<void> => {
      try {
        const packageId = getParam(req, 'packageId');
        if (
          await rejectProtectedDesignMutation(req, res, service, {
            designPackageId: packageId,
          })
        ) {
          return;
        }
        const file = (req as Request & { file?: Express.Multer.File }).file;
        if (!file) {
          res.status(400).json({
            error: 'Revision drawing file is required',
            code: 'FILE_REQUIRED',
          });
          return;
        }
        const parsed = uploadRevisionMetaSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const designPackage = await service.uploadDrawingRevision(
          res.locals.subject as string,
          packageId,
          getParam(req, 'drawingId'),
          {
            revisionRemarks: parsed.data.revisionRemarks,
            originalFileName: file.originalname,
            declaredMimeType: file.mimetype,
            buffer: file.buffer,
            expectedConcurrencyVersion: parsed.data.expectedConcurrencyVersion,
          }
        );
        res.status(201).json({ status: 'success', designPackage });
      } catch (err) {
        handleError(res, err, 'Failed to upload drawing revision');
      }
    }
  );

  router.delete(
    '/architectural-designs/:packageId/drawings/:drawingId',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const designPackage = await service.deleteDraftDrawing(
          res.locals.subject as string,
          getParam(req, 'packageId'),
          getParam(req, 'drawingId')
        );
        res.status(200).json({ status: 'success', designPackage });
      } catch (err) {
        handleError(res, err, 'Failed to remove draft drawing');
      }
    }
  );

  router.get(
    '/architectural-designs/:packageId/drawings/:drawingId/download',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const inline = req.query.inline === '1' || req.query.inline === 'true';
        const file = await service.readDrawingFile(
          res.locals.subject as string,
          getParam(req, 'packageId'),
          getParam(req, 'drawingId'),
          { inline }
        );
        sendDrawingFile(res, file, inline);
      } catch (err) {
        handleError(res, err, 'Failed to download architectural drawing');
      }
    }
  );

  router.get(
    '/architectural-designs/:packageId/drawings/:drawingId/revisions/:revisionNumber/download',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const inline = req.query.inline === '1' || req.query.inline === 'true';
        const revNum = Number(getParam(req, 'revisionNumber'));
        if (!Number.isInteger(revNum) || revNum < 1) {
          res.status(400).json({
            error: 'Invalid drawing revision number.',
            code: 'INVALID_REVISION_NUMBER',
          });
          return;
        }
        const file = await service.readDrawingFile(
          res.locals.subject as string,
          getParam(req, 'packageId'),
          getParam(req, 'drawingId'),
          { revisionNumber: revNum, inline }
        );
        sendDrawingFile(res, file, inline);
      } catch (err) {
        handleError(res, err, 'Failed to download architectural drawing revision');
      }
    }
  );

  return router;
}

export function createCustomerArchitecturalDesignRouter(
  service: ArchitecturalDesignService
): Router {
  const router = Router();

  router.get(
    '/architectural-designs/projects/:projectId/context',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const context = await service.getProjectArchitecturalDesignContext(
          res.locals.subject as string,
          getParam(req, 'projectId')
        );
        res.status(200).json({ status: 'success', ...context });
      } catch (err) {
        handleError(res, err, 'Failed to load customer architectural design context');
      }
    }
  );

  router.get(
    '/architectural-designs',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const projectId =
          typeof req.query.projectId === 'string' && req.query.projectId.trim()
            ? req.query.projectId.trim()
            : undefined;
        const status =
          typeof req.query.status === 'string' && req.query.status.trim()
            ? req.query.status.trim()
            : undefined;
        const designStage =
          typeof req.query.designStage === 'string' && req.query.designStage.trim()
            ? req.query.designStage.trim()
            : undefined;
        const result = await service.listCustomerPackages(
          res.locals.subject as string,
          { projectId, status, designStage }
        );
        res.status(200).json({ status: 'success', ...result });
      } catch (err) {
        handleError(res, err, 'Failed to load architectural design packages');
      }
    }
  );

  router.get(
    '/architectural-designs/:packageId',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const detail = await service.getDesignPackageDetail(
          res.locals.subject as string,
          getParam(req, 'packageId')
        );
        res.status(200).json({ status: 'success', ...detail });
      } catch (err) {
        handleError(res, err, 'Failed to load design package detail');
      }
    }
  );

  router.get(
    '/architectural-designs/:packageId/completeness',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const completeness = await service.checkPackageCompleteness(
          res.locals.subject as string,
          getParam(req, 'packageId')
        );
        res.status(200).json({ status: 'success', completeness });
      } catch (err) {
        handleError(res, err, 'Failed to check design package completeness');
      }
    }
  );

  router.get(
    '/architectural-designs/:packageId/drawings/:drawingId/download',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const inline = req.query.inline === '1' || req.query.inline === 'true';
        const file = await service.readDrawingFile(
          res.locals.subject as string,
          getParam(req, 'packageId'),
          getParam(req, 'drawingId'),
          { inline }
        );
        sendDrawingFile(res, file, inline);
      } catch (err) {
        handleError(res, err, 'Failed to download architectural drawing');
      }
    }
  );

  router.get(
    '/architectural-designs/:packageId/drawings/:drawingId/revisions/:revisionNumber/download',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const inline = req.query.inline === '1' || req.query.inline === 'true';
        const revNum = Number(getParam(req, 'revisionNumber'));
        if (!Number.isInteger(revNum) || revNum < 1) {
          res.status(400).json({
            error: 'Invalid drawing revision number.',
            code: 'INVALID_REVISION_NUMBER',
          });
          return;
        }
        const file = await service.readDrawingFile(
          res.locals.subject as string,
          getParam(req, 'packageId'),
          getParam(req, 'drawingId'),
          { revisionNumber: revNum, inline }
        );
        sendDrawingFile(res, file, inline);
      } catch (err) {
        handleError(res, err, 'Failed to download architectural drawing revision');
      }
    }
  );

  return router;
}

export function createAdminArchitecturalDesignRouter(
  service: ArchitecturalDesignService
): Router {
  const router = Router();

  router.get(
    '/architectural-designs',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const projectId =
          typeof req.query.projectId === 'string' && req.query.projectId.trim()
            ? req.query.projectId.trim()
            : undefined;
        const status =
          typeof req.query.status === 'string' && req.query.status.trim()
            ? req.query.status.trim()
            : undefined;
        const result = await service.listAdminPackages(
          res.locals.subject as string,
          { projectId, status }
        );
        res.status(200).json({ status: 'success', ...result });
      } catch (err) {
        handleError(res, err, 'Failed to load architectural design packages');
      }
    }
  );

  router.get(
    '/architectural-designs/:packageId',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const detail = await service.getDesignPackageDetail(
          res.locals.subject as string,
          getParam(req, 'packageId')
        );
        res.status(200).json({ status: 'success', ...detail });
      } catch (err) {
        handleError(res, err, 'Failed to load architectural design package detail');
      }
    }
  );

  router.post(
    '/architectural-designs/:packageId/approval-check',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const result = await service.assertDesignApprovalAllowed(
          res.locals.subject as string,
          getParam(req, 'packageId')
        );
        res.status(200).json({ status: 'success', ...result });
      } catch (err) {
        handleError(res, err, 'Design package approval readiness check failed');
      }
    }
  );

  router.get(
    '/architectural-designs/:packageId/drawings/:drawingId/download',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const inline = req.query.inline === '1' || req.query.inline === 'true';
        const file = await service.readDrawingFile(
          res.locals.subject as string,
          getParam(req, 'packageId'),
          getParam(req, 'drawingId'),
          { inline }
        );
        sendDrawingFile(res, file, inline);
      } catch (err) {
        handleError(res, err, 'Failed to download architectural drawing');
      }
    }
  );

  router.get(
    '/architectural-designs/:packageId/drawings/:drawingId/revisions/:revisionNumber/download',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const inline = req.query.inline === '1' || req.query.inline === 'true';
        const revNum = Number(getParam(req, 'revisionNumber'));
        if (!Number.isInteger(revNum) || revNum < 1) {
          res.status(400).json({
            error: 'Invalid drawing revision number.',
            code: 'INVALID_REVISION_NUMBER',
          });
          return;
        }
        const file = await service.readDrawingFile(
          res.locals.subject as string,
          getParam(req, 'packageId'),
          getParam(req, 'drawingId'),
          { revisionNumber: revNum, inline }
        );
        sendDrawingFile(res, file, inline);
      } catch (err) {
        handleError(res, err, 'Failed to download architectural drawing revision');
      }
    }
  );

  return router;
}

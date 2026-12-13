import { Router, type Request, type RequestHandler, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { config } from '../../../config.js';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import type { UserRole } from '../../auth/domain/types.js';
import { ArchitecturalDesignService } from '../application/ArchitecturalDesignService.js';
import { CoordinationService } from '../application/CoordinationService.js';
import type {
  CoordinationDiscipline,
  CoordinationDocumentCategory,
  CoordinationIssueDiscipline,
  CoordinationIssuePriority,
  CoordinationIssueStatus,
  CoordinationSignOffOutcome,
} from '../domain/coordinationTypes.js';
import { ConsultationPlanningDomainError } from '../domain/errors.js';
import { CanonicalArchitecturalDesignAdapter } from '../infrastructure/adapters/CanonicalArchitecturalDesignAdapter.js';
import { CanonicalConsultationProjectContextAdapter } from '../infrastructure/adapters/CanonicalConsultationProjectContextAdapter.js';
import { CanonicalCoordinationAdapter } from '../infrastructure/adapters/CanonicalCoordinationAdapter.js';
import { LocalConsultationDocumentStorage } from '../infrastructure/adapters/LocalConsultationDocumentStorage.js';
import { SelectionConsultationAuditAdapter } from '../infrastructure/adapters/SelectionConsultationAuditAdapter.js';
import { SelectionConsultationNotificationAdapter } from '../infrastructure/adapters/SelectionConsultationNotificationAdapter.js';
import { MongooseArchitecturalDesignRepository } from '../infrastructure/repositories/MongooseArchitecturalDesignRepository.js';
import { MongooseCoordinationRepository } from '../infrastructure/repositories/MongooseCoordinationRepository.js';
import { MongooseSiteAssessmentRepository } from '../infrastructure/repositories/MongooseSiteAssessmentRepository.js';
import { createDefaultArchitecturalDesignService } from './architecturalDesignRoutes.js';

// ---------------------------------------------------------------------------
// Input schemas. Multipart bodies arrive as strings, so booleans and arrays are
// parsed explicitly ("false" must stay false; arrays may be JSON or CSV).
// ---------------------------------------------------------------------------

const boolField = z.preprocess((v) => {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase();
    if (s === 'true' || s === '1' || s === 'yes' || s === 'on') return true;
    if (s === 'false' || s === '0' || s === 'no' || s === 'off' || s === '') return false;
  }
  return v;
}, z.boolean());

const stringArrayField = z.preprocess((v) => {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') {
    const s = v.trim();
    if (!s) return [];
    if (s.startsWith('[')) {
      try {
        return JSON.parse(s);
      } catch {
        return v;
      }
    }
    return s
      .split(/[,\n]/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return v;
}, z.array(z.string().trim().min(1).max(200)).max(100));

const concurrency = z.coerce.number().int().positive().optional();
const discipline = z.enum(['structural', 'mechanical', 'electrical', 'plumbing']);

const initiateCoordinationSchema = z
  .object({
    projectId: z.string().trim().min(5, 'Project identifier is required'),
    tenantId: z.string().uuid().optional(),
    designPackageId: z.string().trim().min(1, 'Design package is required'),
    coordinationScopeSummary: z.string().trim().max(4000).optional(),
    internalCoordinationNotes: z.string().trim().max(4000).optional(),
  })
  .strict();

const requestSpecialistSchema = z
  .object({
    discipline,
    scopeSummary: z.string().trim().min(5).max(2000),
    dueDate: z.string().trim().max(40).optional(),
    notes: z.string().trim().max(2000).optional(),
    expectedConcurrencyVersion: concurrency,
  })
  .strict();

const assignSpecialistSchema = requestSpecialistSchema
  .extend({ specialistUserId: z.string().trim().min(1) })
  .strict();

const assignmentStatusSchema = z
  .object({
    status: z.enum(['in_progress', 'submitted', 'under_review']),
    notes: z.string().trim().max(2000).optional(),
    expectedConcurrencyVersion: concurrency,
  })
  .strict();

const revokeAssignmentSchema = z
  .object({
    reason: z.string().trim().min(5).max(2000),
    expectedConcurrencyVersion: concurrency,
  })
  .strict();

const createDocumentSchema = z
  .object({
    discipline,
    category: z.string().trim().min(1).max(80),
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(4000).optional(),
    sheetNumber: z.string().trim().max(60).optional(),
    scale: z.string().trim().max(60).optional(),
    customerVisible: boolField.optional(),
    revisionRemarks: z.string().trim().max(1000).optional(),
    associatedDrawingIds: stringArrayField.optional(),
    expectedConcurrencyVersion: concurrency,
  })
  .strict();

const uploadDocumentRevisionSchema = z
  .object({
    revisionRemarks: z.string().trim().min(3).max(1000),
    associatedDrawingIds: stringArrayField.optional(),
    expectedConcurrencyVersion: concurrency,
  })
  .strict();

const updateDocumentMetaSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(4000).optional(),
    sheetNumber: z.string().trim().max(60).optional(),
    scale: z.string().trim().max(60).optional(),
    customerVisible: boolField.optional(),
    associatedDrawingIds: stringArrayField.optional(),
    expectedConcurrencyVersion: concurrency,
  })
  .strict();

const createIssueSchema = z
  .object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(5).max(4000),
    discipline: z.string().trim().min(1).max(40),
    priority: z.string().trim().min(1).max(20),
    affectedLocation: z.string().trim().min(2).max(300),
    affectedTechnicalDocumentIds: stringArrayField.optional(),
    affectedDrawingIds: stringArrayField.optional(),
    responsibleUserId: z.string().trim().optional(),
    dueDate: z.string().trim().max(40).optional(),
    customerVisible: boolField.optional(),
    requiresArchitecturalRevision: boolField.optional(),
    requiresRequirementsRevision: boolField.optional(),
    expectedConcurrencyVersion: concurrency,
  })
  .strict();

const transitionIssueSchema = z
  .object({
    status: z.string().trim().min(1).max(40),
    responsibleUserId: z.string().trim().optional(),
    remarks: z.string().trim().max(2000).optional(),
    proposedResolutionSummary: z.string().trim().max(4000).optional(),
    resolutionDocumentId: z.string().trim().optional(),
    resolutionRevisionNumber: z.coerce.number().int().positive().optional(),
    verificationRemarks: z.string().trim().max(2000).optional(),
    expectedConcurrencyVersion: concurrency,
  })
  .strict();

const issueAttachmentSchema = z
  .object({
    title: z.string().trim().max(200).optional(),
    customerVisible: boolField.optional(),
  })
  .strict();

const addCommentSchema = z
  .object({
    message: z.string().trim().min(1).max(4000),
    linkedDocumentId: z.string().trim().optional(),
    linkedRevisionNumber: z.coerce.number().int().positive().optional(),
    expectedConcurrencyVersion: concurrency,
  })
  .strict();

const routeToDesignSchema = z
  .object({
    remarks: z.string().trim().min(5).max(2000),
    expectedConcurrencyVersion: concurrency,
  })
  .strict();

const routeToRequirementsSchema = z
  .object({
    summary: z.string().trim().min(5).max(300),
    reason: z.string().trim().min(10).max(2000),
    impact: z.string().trim().min(10).max(2000),
    proposedChanges: z.record(z.unknown()).optional(),
    expectedConcurrencyVersion: concurrency,
  })
  .strict();

const recordSignOffSchema = z
  .object({
    discipline,
    documentId: z.string().trim().min(1),
    documentRevisionNumber: z.coerce.number().int().positive().optional(),
    outcome: z.string().trim().min(1).max(40),
    remarks: z.string().trim().min(3).max(4000),
    conditions: stringArrayField.optional(),
    certificationTitle: z.string().trim().max(200).optional(),
    expectedConcurrencyVersion: concurrency,
  })
  .strict();

const adminPermissionsSchema = z
  .object({
    projectId: z.string().trim().min(5),
    targetUserId: z.string().trim().min(1),
    grantPermissions: z.array(z.string().trim().min(1)).optional(),
    revokePermissions: z.array(z.string().trim().min(1)).optional(),
  })
  .strict();

// Server-governed fields that clients must never set directly.
const PROTECTED_COORDINATION_KEYS = new Set([
  'coordinationReference',
  'documentReference',
  'issueReference',
  'signOffReference',
  'packageReference',
  'packageVersion',
  'currentRevisionNumber',
  'revisionNumber',
  'revisions',
  'sha256',
  'storageKey',
  'concurrencyVersion',
  'signedOffAt',
  'reviewerUserId',
  'reviewerName',
  'reviewerRole',
  'reviewerPermissionUsed',
  'verifiedAt',
  'verifiedByUserId',
  'grantedPermissions',
  'credentialSnapshot',
  'activityHistory',
  'readiness',
  'readyForDesignApprovalReview',
  'finalDesignApprovalGranted',
  'approvedAt',
  'approvedByUserId',
  'ownerId',
  'scopeApproved',
  'requirementsVersion',
  'approvedRequirementsVersion',
]);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getParam(req: Request, name: string): string {
  const raw = req.params[name];
  return Array.isArray(raw) ? raw[0] : raw ?? '';
}

function subject(res: Response): string {
  return String(res.locals.subject || '');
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
  if (err instanceof z.ZodError) {
    res.status(400).json({
      error: err.issues[0]?.message || 'Invalid request payload.',
      code: 'VALIDATION_ERROR',
      details: { issues: err.issues },
    });
    return;
  }
  res.status(500).json({ error: fallback });
}

function createUploadMiddleware(maxBytes: number, field: string): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1 },
  });
  return (req, res, next) => {
    upload.single(field)(req as never, res as never, (err?: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error: 'Uploaded file exceeds the maximum allowed size.',
            code: 'FILE_TOO_LARGE',
          });
          return;
        }
        res.status(400).json({ error: 'File upload failed.', code: 'UPLOAD_ERROR' });
        return;
      }
      next();
    });
  };
}

function requireFile(req: Request, label: string): Express.Multer.File {
  if (!req.file) {
    throw new ConsultationPlanningDomainError(`${label} file is required.`, 400, 'FILE_REQUIRED');
  }
  return req.file;
}

async function rejectProtectedMutation(
  req: Request,
  res: Response,
  service: CoordinationService,
  info: { coordinationId?: string; extraForbidden?: string[] }
): Promise<boolean> {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const extra = new Set(info.extraForbidden ?? []);
  const attempted = Object.keys(body).filter(
    (k) => PROTECTED_COORDINATION_KEYS.has(k) || extra.has(k)
  );
  if (attempted.length === 0) return false;

  await service.recordTamperAttempt({
    actorUserId: subject(res),
    actorRole: String(res.locals.role || 'unknown'),
    coordinationId: info.coordinationId,
    projectId: typeof body.projectId === 'string' ? body.projectId : undefined,
    attemptedFields: attempted,
  });
  res.status(403).json({
    error:
      'Direct modification of system-governed references, revision numbering, sign-off identity, readiness or approval fields is forbidden.',
    code: 'PROTECTED_FIELD_MUTATION',
    details: { attemptedFields: attempted },
  });
  return true;
}

function sendFile(
  res: Response,
  file: { fileName: string; mimeType: string; buffer: Buffer },
  inline: boolean
): void {
  const safeName = file.fileName.replace(/["\\\r\n]/g, '_');
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(file.buffer);
}

function isInline(req: Request): boolean {
  return req.query.inline === '1' || req.query.inline === 'true';
}

/**
 * Read-only routes shared by every role (customer, architect/specialist, admin).
 * Visibility filtering (customer-visible only, storage keys stripped) is enforced
 * by the service based on the authenticated actor's role and project access.
 */
function registerReadRoutes(
  router: Router,
  service: CoordinationService,
  role: UserRole,
  prefix: string
): void {
  router.get(
    `${prefix}/projects/:projectId/context`,
    authenticate,
    requireRole(role),
    async (req, res) => {
      try {
        const context = await service.getProjectCoordinationContext(
          subject(res),
          getParam(req, 'projectId')
        );
        res.status(200).json({ status: 'success', ...context });
      } catch (err) {
        handleError(res, err, 'Failed to load coordination project context');
      }
    }
  );

  router.get(`${prefix}/:coordinationId`, authenticate, requireRole(role), async (req, res) => {
    try {
      const detail = await service.getCoordinationDetail(subject(res), getParam(req, 'coordinationId'));
      res.status(200).json({ status: 'success', ...detail });
    } catch (err) {
      handleError(res, err, 'Failed to load coordination workspace');
    }
  });

  router.get(
    `${prefix}/:coordinationId/readiness`,
    authenticate,
    requireRole(role),
    async (req, res) => {
      try {
        const readiness = await service.checkCoordinationReadiness(
          subject(res),
          getParam(req, 'coordinationId')
        );
        res.status(200).json({ status: 'success', readiness });
      } catch (err) {
        handleError(res, err, 'Failed to evaluate coordination readiness');
      }
    }
  );

  router.get(
    `${prefix}/:coordinationId/documents/:documentId/revisions/:revisionNumber/download`,
    authenticate,
    requireRole(role),
    async (req, res) => {
      try {
        const revisionNumber = Number(getParam(req, 'revisionNumber'));
        if (!Number.isInteger(revisionNumber) || revisionNumber < 1) {
          throw new ConsultationPlanningDomainError('Invalid revision number.', 400, 'INVALID_REVISION');
        }
        const inline = isInline(req);
        const file = await service.readTechnicalDocumentFile(
          subject(res),
          getParam(req, 'coordinationId'),
          getParam(req, 'documentId'),
          { revisionNumber, inline }
        );
        sendFile(res, file, inline);
      } catch (err) {
        handleError(res, err, 'Failed to download technical document');
      }
    }
  );

  router.get(
    `${prefix}/:coordinationId/issues/:issueId/attachments/:attachmentId/download`,
    authenticate,
    requireRole(role),
    async (req, res) => {
      try {
        const inline = isInline(req);
        const file = await service.readIssueAttachmentFile(
          subject(res),
          getParam(req, 'coordinationId'),
          getParam(req, 'issueId'),
          getParam(req, 'attachmentId'),
          { inline }
        );
        sendFile(res, file, inline);
      } catch (err) {
        handleError(res, err, 'Failed to download issue attachment');
      }
    }
  );

  router.get(
    `${prefix}/:coordinationId/sign-offs/:signOffId/certification/download`,
    authenticate,
    requireRole(role),
    async (req, res) => {
      try {
        const file = await service.readSignOffCertificationFile(
          subject(res),
          getParam(req, 'coordinationId'),
          getParam(req, 'signOffId')
        );
        sendFile(res, file, false);
      } catch (err) {
        handleError(res, err, 'Failed to download certification document');
      }
    }
  );
}

// ---------------------------------------------------------------------------
// Customer (R01) — read-only view of authorized deliverables, sign-off status
// and coordination progress. Mounted at /api/v1/customer/consultation-planning.
// ---------------------------------------------------------------------------

export function createCustomerCoordinationRouter(service: CoordinationService): Router {
  const router = Router();
  registerReadRoutes(router, service, 'client', '/coordination');
  return router;
}

// ---------------------------------------------------------------------------
// Architect & specialists (R02). Specialists are existing architect-role users
// whose discipline rights come from project-membership RBAC permissions plus an
// active assignment; the service enforces which actor can do what.
// Mounted at /api/v1/architect/coordination.
// ---------------------------------------------------------------------------

export function createArchitectCoordinationRouter(service: CoordinationService): Router {
  const router = Router();
  const maxBytes = service.getCoordinationPolicy().maxFileBytes;
  const uploadFile = createUploadMiddleware(maxBytes, 'file');
  const uploadCertification = createUploadMiddleware(maxBytes, 'certificationFile');
  const guard = [authenticate, requireRole('architect')];

  router.get('/policy', ...guard, (_req, res) => {
    res.status(200).json({ status: 'success', policy: service.getCoordinationPolicy() });
  });

  router.get('/projects', ...guard, async (_req, res) => {
    try {
      const projects = await service.listAuthorizedCoordinationProjects(subject(res));
      res.status(200).json({ status: 'success', projects });
    } catch (err) {
      handleError(res, err, 'Failed to load coordination projects');
    }
  });

  router.get('/specialists', ...guard, async (req, res) => {
    try {
      const d = typeof req.query.discipline === 'string' ? req.query.discipline : undefined;
      const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : undefined;
      const specialists = await service.listEligibleSpecialists(subject(res), d, projectId);
      res.status(200).json({ status: 'success', specialists });
    } catch (err) {
      handleError(res, err, 'Failed to load eligible specialists');
    }
  });

  router.get('/', ...guard, async (req, res) => {
    try {
      const result = await service.listCoordinationRecords(subject(res), {
        projectId: typeof req.query.projectId === 'string' ? req.query.projectId : undefined,
        discipline: typeof req.query.discipline === 'string' ? req.query.discipline : undefined,
      });
      res.status(200).json({ status: 'success', ...result });
    } catch (err) {
      handleError(res, err, 'Failed to list coordination records');
    }
  });

  router.post('/', ...guard, async (req, res) => {
    try {
      if (await rejectProtectedMutation(req, res, service, {})) return;
      const input = initiateCoordinationSchema.parse(req.body);
      const coordination = await service.initiateCoordination(subject(res), input);
      res.status(201).json({ status: 'success', coordination });
    } catch (err) {
      handleError(res, err, 'Failed to initiate coordination');
    }
  });

  registerReadRoutes(router, service, 'architect', '');

  router.post('/:coordinationId/specialists/requests', ...guard, async (req, res) => {
    const coordinationId = getParam(req, 'coordinationId');
    try {
      if (await rejectProtectedMutation(req, res, service, { coordinationId })) return;
      const input = requestSpecialistSchema.parse(req.body);
      const coordination = await service.requestSpecialistCoordination(subject(res), coordinationId, {
        ...input,
        discipline: input.discipline as CoordinationDiscipline,
      });
      res.status(201).json({ status: 'success', coordination });
    } catch (err) {
      handleError(res, err, 'Failed to request specialist coordination');
    }
  });

  router.post('/:coordinationId/specialists/assignments', ...guard, async (req, res) => {
    const coordinationId = getParam(req, 'coordinationId');
    try {
      if (await rejectProtectedMutation(req, res, service, { coordinationId })) return;
      const input = assignSpecialistSchema.parse(req.body);
      const coordination = await service.assignSpecialist(subject(res), coordinationId, {
        ...input,
        discipline: input.discipline as CoordinationDiscipline,
      });
      res.status(201).json({ status: 'success', coordination });
    } catch (err) {
      handleError(res, err, 'Failed to assign specialist');
    }
  });

  router.post(
    '/:coordinationId/specialists/assignments/:assignmentId/status',
    ...guard,
    async (req, res) => {
      try {
        const input = assignmentStatusSchema.parse(req.body);
        const coordination = await service.updateSpecialistAssignmentStatus(
          subject(res),
          getParam(req, 'coordinationId'),
          getParam(req, 'assignmentId'),
          input
        );
        res.status(200).json({ status: 'success', coordination });
      } catch (err) {
        handleError(res, err, 'Failed to update specialist assignment');
      }
    }
  );

  router.post(
    '/:coordinationId/specialists/assignments/:assignmentId/revoke',
    ...guard,
    async (req, res) => {
      try {
        const input = revokeAssignmentSchema.parse(req.body);
        const coordination = await service.revokeSpecialistAssignment(
          subject(res),
          getParam(req, 'coordinationId'),
          getParam(req, 'assignmentId'),
          input
        );
        res.status(200).json({ status: 'success', coordination });
      } catch (err) {
        handleError(res, err, 'Failed to revoke specialist assignment');
      }
    }
  );

  router.post('/:coordinationId/documents', ...guard, uploadFile, async (req, res) => {
    const coordinationId = getParam(req, 'coordinationId');
    try {
      if (await rejectProtectedMutation(req, res, service, { coordinationId, extraForbidden: ['status'] })) return;
      const input = createDocumentSchema.parse(req.body);
      const file = requireFile(req, 'Technical document');
      const coordination = await service.createTechnicalDocument(subject(res), coordinationId, {
        ...input,
        discipline: input.discipline as CoordinationDiscipline,
        category: input.category as CoordinationDocumentCategory,
        originalFileName: file.originalname,
        declaredMimeType: file.mimetype,
        buffer: file.buffer,
      });
      res.status(201).json({ status: 'success', coordination });
    } catch (err) {
      handleError(res, err, 'Failed to upload technical document');
    }
  });

  router.post(
    '/:coordinationId/documents/:documentId/revisions',
    ...guard,
    uploadFile,
    async (req, res) => {
      const coordinationId = getParam(req, 'coordinationId');
      try {
        if (await rejectProtectedMutation(req, res, service, { coordinationId, extraForbidden: ['status'] })) return;
        const input = uploadDocumentRevisionSchema.parse(req.body);
        const file = requireFile(req, 'Technical document revision');
        const coordination = await service.uploadTechnicalDocumentRevision(
          subject(res),
          coordinationId,
          getParam(req, 'documentId'),
          {
            ...input,
            originalFileName: file.originalname,
            declaredMimeType: file.mimetype,
            buffer: file.buffer,
          }
        );
        res.status(201).json({ status: 'success', coordination });
      } catch (err) {
        handleError(res, err, 'Failed to upload technical document revision');
      }
    }
  );

  router.patch('/:coordinationId/documents/:documentId', ...guard, async (req, res) => {
    const coordinationId = getParam(req, 'coordinationId');
    try {
      if (await rejectProtectedMutation(req, res, service, { coordinationId, extraForbidden: ['status'] })) return;
      const input = updateDocumentMetaSchema.parse(req.body);
      const coordination = await service.updateTechnicalDocumentMetadata(
        subject(res),
        coordinationId,
        getParam(req, 'documentId'),
        input
      );
      res.status(200).json({ status: 'success', coordination });
    } catch (err) {
      handleError(res, err, 'Failed to update technical document');
    }
  });

  router.post('/:coordinationId/issues', ...guard, async (req, res) => {
    const coordinationId = getParam(req, 'coordinationId');
    try {
      if (await rejectProtectedMutation(req, res, service, { coordinationId, extraForbidden: ['status'] })) return;
      const input = createIssueSchema.parse(req.body);
      const coordination = await service.createCoordinationIssue(subject(res), coordinationId, {
        ...input,
        discipline: input.discipline as CoordinationIssueDiscipline,
        priority: input.priority as CoordinationIssuePriority,
      });
      res.status(201).json({ status: 'success', coordination });
    } catch (err) {
      handleError(res, err, 'Failed to create coordination issue');
    }
  });

  router.post(
    '/:coordinationId/issues/:issueId/attachments',
    ...guard,
    uploadFile,
    async (req, res) => {
      try {
        const input = issueAttachmentSchema.parse(req.body);
        const file = requireFile(req, 'Supporting document');
        const coordination = await service.uploadIssueAttachment(
          subject(res),
          getParam(req, 'coordinationId'),
          getParam(req, 'issueId'),
          {
            ...input,
            originalFileName: file.originalname,
            declaredMimeType: file.mimetype,
            buffer: file.buffer,
          }
        );
        res.status(201).json({ status: 'success', coordination });
      } catch (err) {
        handleError(res, err, 'Failed to upload issue attachment');
      }
    }
  );

  router.post('/:coordinationId/issues/:issueId/comments', ...guard, async (req, res) => {
    try {
      const input = addCommentSchema.parse(req.body);
      const coordination = await service.addIssueComment(
        subject(res),
        getParam(req, 'coordinationId'),
        getParam(req, 'issueId'),
        input
      );
      res.status(201).json({ status: 'success', coordination });
    } catch (err) {
      handleError(res, err, 'Failed to add issue comment');
    }
  });

  router.post('/:coordinationId/issues/:issueId/transition', ...guard, async (req, res) => {
    const coordinationId = getParam(req, 'coordinationId');
    try {
      if (await rejectProtectedMutation(req, res, service, { coordinationId })) return;
      const input = transitionIssueSchema.parse(req.body);
      const coordination = await service.transitionCoordinationIssue(
        subject(res),
        coordinationId,
        getParam(req, 'issueId'),
        { ...input, status: input.status as CoordinationIssueStatus }
      );
      res.status(200).json({ status: 'success', coordination });
    } catch (err) {
      handleError(res, err, 'Failed to update coordination issue');
    }
  });

  router.post('/:coordinationId/issues/:issueId/route-to-design', ...guard, async (req, res) => {
    try {
      const input = routeToDesignSchema.parse(req.body);
      const result = await service.routeIssueToArchitecturalDesign(
        subject(res),
        getParam(req, 'coordinationId'),
        getParam(req, 'issueId'),
        input
      );
      res.status(200).json({ status: 'success', ...result });
    } catch (err) {
      handleError(res, err, 'Failed to route issue to architectural design');
    }
  });

  router.post(
    '/:coordinationId/issues/:issueId/route-to-requirements',
    ...guard,
    async (req, res) => {
      try {
        const input = routeToRequirementsSchema.parse(req.body);
        const result = await service.routeIssueToRequirements(
          subject(res),
          getParam(req, 'coordinationId'),
          getParam(req, 'issueId'),
          input
        );
        res.status(200).json({ status: 'success', ...result });
      } catch (err) {
        handleError(res, err, 'Failed to route issue to requirements revision');
      }
    }
  );

  router.post('/:coordinationId/sign-offs', ...guard, uploadCertification, async (req, res) => {
    const coordinationId = getParam(req, 'coordinationId');
    try {
      if (await rejectProtectedMutation(req, res, service, { coordinationId, extraForbidden: ['status'] })) return;
      const input = recordSignOffSchema.parse(req.body);
      const coordination = await service.recordSignOff(subject(res), coordinationId, {
        ...input,
        discipline: input.discipline as CoordinationDiscipline,
        outcome: input.outcome as CoordinationSignOffOutcome,
        ...(req.file
          ? {
              certificationFile: {
                originalFileName: req.file.originalname,
                declaredMimeType: req.file.mimetype,
                buffer: req.file.buffer,
              },
            }
          : {}),
      });
      res.status(201).json({ status: 'success', coordination });
    } catch (err) {
      handleError(res, err, 'Failed to record professional sign-off');
    }
  });

  router.post('/:coordinationId/progression-check', ...guard, async (req, res) => {
    try {
      const readiness = await service.assertCoordinationReadyForDesignReview(
        subject(res),
        getParam(req, 'coordinationId')
      );
      res.status(200).json({ status: 'success', allowed: true, readiness });
    } catch (err) {
      handleError(res, err, 'Coordination is not ready for design review');
    }
  });

  return router;
}

// ---------------------------------------------------------------------------
// Admin — oversight and configurable specialist RBAC permissions.
// Mounted at /api/v1/admin/coordination.
// ---------------------------------------------------------------------------

export function createAdminCoordinationRouter(service: CoordinationService): Router {
  const router = Router();
  const guard = [authenticate, requireRole('admin')];

  router.get('/policy', ...guard, (_req, res) => {
    res.status(200).json({ status: 'success', policy: service.getCoordinationPolicy() });
  });

  router.get('/specialists', ...guard, async (req, res) => {
    try {
      const d = typeof req.query.discipline === 'string' ? req.query.discipline : undefined;
      const projectId = typeof req.query.projectId === 'string' ? req.query.projectId : undefined;
      const specialists = await service.listEligibleSpecialists(subject(res), d, projectId);
      res.status(200).json({ status: 'success', specialists });
    } catch (err) {
      handleError(res, err, 'Failed to load eligible specialists');
    }
  });

  router.post('/specialist-permissions', ...guard, async (req, res) => {
    try {
      const { projectId, targetUserId, ...perms } = adminPermissionsSchema.parse(req.body);
      const result = await service.setAdminSpecialistPermissions(
        subject(res),
        projectId,
        targetUserId,
        perms
      );
      res.status(200).json({ status: 'success', ...result });
    } catch (err) {
      handleError(res, err, 'Failed to update specialist permissions');
    }
  });

  router.get('/', ...guard, async (req, res) => {
    try {
      const result = await service.listCoordinationRecords(subject(res), {
        projectId: typeof req.query.projectId === 'string' ? req.query.projectId : undefined,
        discipline: typeof req.query.discipline === 'string' ? req.query.discipline : undefined,
      });
      res.status(200).json({ status: 'success', ...result });
    } catch (err) {
      handleError(res, err, 'Failed to list coordination records');
    }
  });

  registerReadRoutes(router, service, 'admin', '');
  return router;
}

// ---------------------------------------------------------------------------
// Default wiring — reuses Checkpoint 7/8 repositories, canonical adapters,
// private document storage, audit and notification infrastructure.
// ---------------------------------------------------------------------------

export function createDefaultCoordinationService(options?: {
  uploadDir?: string;
  maxFileBytes?: number;
  architecturalDesignService?: ArchitecturalDesignService;
  requiredDisciplinesConfig?: string;
  requireVerifiedCredentials?: boolean;
  enforceIndependentSignOff?: boolean;
}): CoordinationService {
  const maxFileBytes = options?.maxFileBytes ?? config.COORDINATION_MAX_FILE_BYTES;
  const uploadDir = options?.uploadDir ?? config.UPLOAD_DIR;
  return new CoordinationService(
    new MongooseCoordinationRepository(),
    new MongooseArchitecturalDesignRepository(),
    new MongooseSiteAssessmentRepository(),
    new CanonicalConsultationProjectContextAdapter(),
    new CanonicalCoordinationAdapter(),
    new CanonicalArchitecturalDesignAdapter(),
    options?.architecturalDesignService ?? createDefaultArchitecturalDesignService({ uploadDir }),
    new SelectionConsultationAuditAdapter(),
    new SelectionConsultationNotificationAdapter(),
    new LocalConsultationDocumentStorage(uploadDir, maxFileBytes),
    {
      requiredDisciplinesConfig:
        options?.requiredDisciplinesConfig ?? config.COORDINATION_REQUIRED_DISCIPLINES,
      disciplinePolicyApprovalRef: config.COORDINATION_DISCIPLINE_POLICY_APPROVAL_REF,
      specialistEligibilityApprovalRef: config.COORDINATION_SPECIALIST_ELIGIBILITY_APPROVAL_REF,
      signOffRulesApprovalRef: config.COORDINATION_SIGN_OFF_RULES_APPROVAL_REF,
      requireVerifiedCredentials:
        options?.requireVerifiedCredentials ?? config.COORDINATION_REQUIRE_VERIFIED_CREDENTIALS,
      enforceIndependentSignOff:
        options?.enforceIndependentSignOff ?? config.COORDINATION_ENFORCE_INDEPENDENT_SIGN_OFF,
      uploadPermissionsConfig: config.COORDINATION_SPECIALIST_UPLOAD_PERMISSIONS,
      signOffPermissionsConfig: config.COORDINATION_SPECIALIST_SIGNOFF_PERMISSIONS,
      certifyPermission: config.COORDINATION_CERTIFY_PERMISSION,
      allowedFormatsConfig: config.COORDINATION_ALLOWED_FORMATS,
      maxFileBytes,
    }
  );
}

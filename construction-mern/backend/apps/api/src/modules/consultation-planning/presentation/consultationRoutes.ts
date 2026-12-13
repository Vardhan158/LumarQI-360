import { Router, type Request, type RequestHandler, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { config } from '../../../config.js';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { ConsultationPlanningService } from '../application/ConsultationPlanningService.js';
import { ConsultationPlanningDomainError } from '../domain/errors.js';
import { CanonicalConsultationProjectContextAdapter } from '../infrastructure/adapters/CanonicalConsultationProjectContextAdapter.js';
import { LocalConsultationDocumentStorage } from '../infrastructure/adapters/LocalConsultationDocumentStorage.js';
import { OnboardingArchitectAvailabilityAdapter } from '../infrastructure/adapters/OnboardingArchitectAvailabilityAdapter.js';
import { SelectionConsultationAuditAdapter } from '../infrastructure/adapters/SelectionConsultationAuditAdapter.js';
import { SelectionConsultationNotificationAdapter } from '../infrastructure/adapters/SelectionConsultationNotificationAdapter.js';
import { MongooseConsultationAppointmentRepository } from '../infrastructure/repositories/MongooseConsultationRepositories.js';

const FORBIDDEN_BRIEF_MUTATION_KEYS = new Set([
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
  'totalBudget',
  'roomRequirements',
  'scopeApproved',
]);

const createConsultationSchema = z.object({
  projectId: z.string().trim().min(5, 'Project identifier is required'),
  tenantId: z.string().uuid().optional(),
  title: z.string().trim().max(160).optional(),
  purpose: z.string().trim().min(3, 'Consultation purpose must be at least 3 characters').max(500),
  agenda: z.string().trim().max(3000).optional(),
  notes: z.string().trim().max(3000).optional(),
  consultationDate: z.string().trim().optional(),
  requestedDate: z.string().trim().optional(),
  startTime: z.string().trim().optional(),
  endTime: z.string().trim().optional(),
  requestedTimeSlot: z.string().trim().optional(),
  timezone: z.string().trim().max(80).optional(),
  meetingMode: z
    .enum(['online', 'office_meeting', 'site_visit', 'video', 'in_person', 'phone'])
    .optional(),
  meetingLocationOrNote: z.string().trim().max(400).optional(),
});

const confirmSchema = z.object({
  remarks: z.string().trim().max(1000).optional(),
});

const reasonSchema = z.object({
  reason: z.string().trim().min(5, 'A reason of at least 5 characters is required').max(1500),
});

const rescheduleProposeSchema = z.object({
  proposedDate: z.string().trim().min(8, 'Proposed date is required'),
  proposedStartTime: z.string().trim().min(4, 'Proposed start time is required'),
  proposedEndTime: z.string().trim().min(4, 'Proposed end time is required'),
  proposedTimezone: z.string().trim().max(80).optional(),
  proposedMode: z
    .enum(['online', 'office_meeting', 'site_visit', 'video', 'in_person', 'phone'])
    .optional(),
  reason: z.string().trim().min(5, 'Rescheduling reason must be at least 5 characters').max(1500),
});

const rescheduleRespondSchema = z.object({
  decision: z.enum(['accept', 'reject']),
  remarks: z.string().trim().max(1000).optional(),
});

const notesSchema = z.object({
  discussionSummary: z.string().trim().max(5000).optional(),
  architectNotes: z.string().trim().max(5000).optional(),
  internalNotes: z.string().trim().max(5000).optional(),
  capturedPreferences: z.array(z.string().trim().max(300)).max(50).optional(),
  designExpectations: z.array(z.string().trim().max(300)).max(50).optional(),
  functionalRequirements: z.array(z.string().trim().max(300)).max(50).optional(),
  requiresBriefRevision: z.boolean().optional(),
  suggestedRevisionSummary: z.string().trim().max(2000).optional(),
});

const completeSchema = notesSchema.optional();

const createActionItemSchema = z.object({
  title: z.string().trim().min(3, 'Action item title must be at least 3 characters').max(240),
  description: z.string().trim().max(1500).optional(),
  responsibleRole: z.enum(['customer', 'architect']),
  dueDate: z.string().trim().min(8, 'Due date is required'),
});

const updateActionItemSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'completed']),
  progressNote: z.string().trim().max(1500).optional(),
});

const uploadDocMetaSchema = z.object({
  title: z.string().trim().min(2, 'Document title must be at least 2 characters').max(180),
  customerVisible: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === true || v === 'true')),
});

function getParam(req: Request, name: string): string {
  const raw = req.params[name];
  return Array.isArray(raw) ? raw[0] : raw ?? '';
}

function rejectDirectBriefMutation(body: unknown, res: Response): boolean {
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const attempted = Object.keys(body).filter((key) =>
      FORBIDDEN_BRIEF_MUTATION_KEYS.has(key)
    );
    if (attempted.length > 0) {
      res.status(403).json({
        error:
          'Direct modification of approved customer requirements is forbidden via consultation notes. Use requiresBriefRevision and the CP5/R01 clarification-revision workflow instead.',
        code: 'CANONICAL_BRIEF_READ_ONLY',
        details: { attemptedFields: attempted },
      });
      return true;
    }
  }
  return false;
}

function handleConsultationError(res: Response, err: unknown, fallback: string): void {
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

function createUploadMiddleware(): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.MAX_DOCUMENT_BYTES, files: 1 },
  });
  return (req, res, next) => {
    const handler = upload.single('file');
    handler(req as never, res as never, (err?: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error: 'Uploaded consultation document exceeds maximum size limit.',
            code: 'FILE_TOO_LARGE',
          });
          return;
        }
        res.status(400).json({
          error: 'Consultation document upload failed.',
          code: 'UPLOAD_ERROR',
        });
        return;
      }
      next();
    });
  };
}

export function createDefaultConsultationPlanningService(options?: {
  uploadDir?: string;
  maxDocumentBytes?: number;
}): ConsultationPlanningService {
  return new ConsultationPlanningService(
    new MongooseConsultationAppointmentRepository(),
    new CanonicalConsultationProjectContextAdapter(),
    new OnboardingArchitectAvailabilityAdapter(),
    new SelectionConsultationAuditAdapter(),
    new SelectionConsultationNotificationAdapter(),
    new LocalConsultationDocumentStorage(
      options?.uploadDir ?? config.UPLOAD_DIR,
      options?.maxDocumentBytes ?? config.MAX_DOCUMENT_BYTES
    )
  );
}

export function createCustomerConsultationRouter(
  service: ConsultationPlanningService
): Router {
  const router = Router();
  const uploadSingleMiddleware = createUploadMiddleware();

  router.get(
    '/projects',
    authenticate,
    requireRole('client'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const projects = await service.listCustomerAuthorizedProjects(
          res.locals.subject as string
        );
        res.status(200).json({ status: 'success', projects });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to load consultation-eligible projects');
      }
    }
  );

  router.get(
    '/consultations',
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
        const schedule = await service.listCustomerSchedule(res.locals.subject as string, {
          projectId,
          status,
        });
        res.status(200).json({
          status: 'success',
          data: schedule.all,
          items: schedule.all,
          upcoming: schedule.upcoming,
          past: schedule.past,
          notifications: schedule.notifications,
        });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to load customer consultations');
      }
    }
  );

  router.post(
    '/consultations',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = createConsultationSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.requestCustomerConsultation(
          res.locals.subject as string,
          parsed.data
        );
        res.status(201).json({
          status: 'success',
          message: 'Consultation request submitted',
          data: consultation,
          consultation,
        });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to request consultation');
      }
    }
  );

  router.get(
    '/consultations/:consultationId',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const detail = await service.getConsultationDetail(
          res.locals.subject as string,
          getParam(req, 'consultationId')
        );
        res.status(200).json({ status: 'success', ...detail });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to load consultation detail');
      }
    }
  );

  router.post(
    '/consultations/:consultationId/reschedule',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = rescheduleProposeSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.proposeReschedule(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to propose reschedule');
      }
    }
  );

  router.post(
    '/consultations/:consultationId/reschedule/respond',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = rescheduleRespondSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.respondToReschedule(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to respond to reschedule');
      }
    }
  );

  router.post(
    '/consultations/:consultationId/cancel',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = reasonSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'CANCELLATION_REASON_REQUIRED',
          });
          return;
        }
        const consultation = await service.cancelConsultation(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          parsed.data.reason
        );
        res.status(200).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to cancel consultation');
      }
    }
  );

  router.patch(
    '/consultations/:consultationId/action-items/:actionItemId',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = updateActionItemSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.updateActionItem(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          getParam(req, 'actionItemId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to update action item');
      }
    }
  );

  router.post(
    '/consultations/:consultationId/documents',
    authenticate,
    requireRole('client'),
    uploadSingleMiddleware,
    async (req: Request, res: Response): Promise<void> => {
      try {
        const file = (req as Request & { file?: Express.Multer.File }).file;
        if (!file) {
          res.status(400).json({ error: 'Document file is required', code: 'FILE_REQUIRED' });
          return;
        }
        const parsed = uploadDocMetaSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.uploadSupportingDocument(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          {
            title: parsed.data.title,
            originalFileName: file.originalname,
            declaredMimeType: file.mimetype,
            buffer: file.buffer,
            customerVisible: true,
          }
        );
        res.status(201).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to upload consultation document');
      }
    }
  );

  router.get(
    '/consultations/:consultationId/documents/:documentId/download',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const doc = await service.downloadSupportingDocument(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          getParam(req, 'documentId')
        );
        const inline = req.query.inline === '1' || req.query.inline === 'true';
        const safeName = doc.fileName.replace(/["\\\r\n]/g, '_');
        res.setHeader('Content-Type', doc.mimeType);
        res.setHeader(
          'Content-Disposition',
          `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`
        );
        res.setHeader('Cache-Control', 'private, no-store');
        res.status(200).send(doc.buffer);
      } catch (err) {
        handleConsultationError(res, err, 'Failed to download consultation document');
      }
    }
  );

  return router;
}

export function createArchitectConsultationRouter(
  service: ConsultationPlanningService
): Router {
  const router = Router();
  const uploadSingleMiddleware = createUploadMiddleware();

  router.get(
    '/consultations/projects',
    authenticate,
    requireRole('architect'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const projects = await service.listArchitectAuthorizedProjects(
          res.locals.subject as string
        );
        res.status(200).json({ status: 'success', projects });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to load authorized projects');
      }
    }
  );

  router.get(
    '/consultations',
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
        const schedule = await service.listArchitectSchedule(res.locals.subject as string, {
          projectId,
          status,
        });
        res.status(200).json({
          status: 'success',
          items: schedule.all,
          upcoming: schedule.upcoming,
          past: schedule.past,
          notifications: schedule.notifications,
        });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to load architect consultations');
      }
    }
  );

  router.post(
    '/consultations',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = createConsultationSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.scheduleArchitectConsultation(
          res.locals.subject as string,
          parsed.data
        );
        res.status(201).json({
          status: 'success',
          message: 'Consultation scheduled',
          consultation,
        });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to schedule consultation');
      }
    }
  );

  router.get(
    '/consultations/:consultationId',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const detail = await service.getConsultationDetail(
          res.locals.subject as string,
          getParam(req, 'consultationId')
        );
        res.status(200).json({ status: 'success', ...detail });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to load consultation detail');
      }
    }
  );

  router.post(
    '/consultations/:consultationId/confirm',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = confirmSchema.safeParse(req.body || {});
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.confirmConsultation(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          parsed.data.remarks
        );
        res.status(200).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to confirm consultation');
      }
    }
  );

  router.post(
    '/consultations/:consultationId/decline',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = reasonSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'DECLINE_REASON_REQUIRED',
          });
          return;
        }
        const consultation = await service.declineConsultation(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          parsed.data.reason
        );
        res.status(200).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to decline consultation');
      }
    }
  );

  router.post(
    '/consultations/:consultationId/reschedule',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = rescheduleProposeSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.proposeReschedule(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to propose reschedule');
      }
    }
  );

  router.post(
    '/consultations/:consultationId/reschedule/respond',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = rescheduleRespondSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.respondToReschedule(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to respond to reschedule');
      }
    }
  );

  router.post(
    '/consultations/:consultationId/cancel',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = reasonSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'CANCELLATION_REASON_REQUIRED',
          });
          return;
        }
        const consultation = await service.cancelConsultation(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          parsed.data.reason
        );
        res.status(200).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to cancel consultation');
      }
    }
  );

  router.patch(
    '/consultations/:consultationId/notes',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        if (rejectDirectBriefMutation(req.body, res)) return;
        const parsed = notesSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.recordConsultationNotes(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to save consultation notes');
      }
    }
  );

  router.post(
    '/consultations/:consultationId/action-items',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = createActionItemSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.createActionItem(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          parsed.data
        );
        res.status(201).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to create consultation action item');
      }
    }
  );

  router.patch(
    '/consultations/:consultationId/action-items/:actionItemId',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = updateActionItemSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.updateActionItem(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          getParam(req, 'actionItemId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to update consultation action item');
      }
    }
  );

  router.post(
    '/consultations/:consultationId/documents',
    authenticate,
    requireRole('architect'),
    uploadSingleMiddleware,
    async (req: Request, res: Response): Promise<void> => {
      try {
        const file = (req as Request & { file?: Express.Multer.File }).file;
        if (!file) {
          res.status(400).json({ error: 'Document file is required', code: 'FILE_REQUIRED' });
          return;
        }
        const parsed = uploadDocMetaSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.uploadSupportingDocument(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          {
            title: parsed.data.title,
            originalFileName: file.originalname,
            declaredMimeType: file.mimetype,
            buffer: file.buffer,
            customerVisible: parsed.data.customerVisible ?? true,
          }
        );
        res.status(201).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to upload consultation document');
      }
    }
  );

  router.get(
    '/consultations/:consultationId/documents/:documentId/download',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const doc = await service.downloadSupportingDocument(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          getParam(req, 'documentId')
        );
        const inline = req.query.inline === '1' || req.query.inline === 'true';
        const safeName = doc.fileName.replace(/["\\\r\n]/g, '_');
        res.setHeader('Content-Type', doc.mimeType);
        res.setHeader(
          'Content-Disposition',
          `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`
        );
        res.setHeader('Cache-Control', 'private, no-store');
        res.status(200).send(doc.buffer);
      } catch (err) {
        handleConsultationError(res, err, 'Failed to download consultation document');
      }
    }
  );

  router.post(
    '/consultations/:consultationId/complete',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        if (rejectDirectBriefMutation(req.body, res)) return;
        const parsed = completeSchema.safeParse(req.body || {});
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const consultation = await service.completeConsultation(
          res.locals.subject as string,
          getParam(req, 'consultationId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', consultation });
      } catch (err) {
        handleConsultationError(res, err, 'Failed to complete consultation');
      }
    }
  );

  return router;
}

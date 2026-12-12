import { Router, type Request, type RequestHandler, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { config } from '../../../config.js';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { SiteAssessmentService } from '../application/SiteAssessmentService.js';
import { ConsultationPlanningDomainError } from '../domain/errors.js';
import { CanonicalConsultationProjectContextAdapter } from '../infrastructure/adapters/CanonicalConsultationProjectContextAdapter.js';
import { CanonicalSiteAssessmentAdapter } from '../infrastructure/adapters/CanonicalSiteAssessmentAdapter.js';
import { LocalConsultationDocumentStorage } from '../infrastructure/adapters/LocalConsultationDocumentStorage.js';
import { OnboardingArchitectAvailabilityAdapter } from '../infrastructure/adapters/OnboardingArchitectAvailabilityAdapter.js';
import { SelectionConsultationAuditAdapter } from '../infrastructure/adapters/SelectionConsultationAuditAdapter.js';
import { SelectionConsultationNotificationAdapter } from '../infrastructure/adapters/SelectionConsultationNotificationAdapter.js';
import { MongooseConsultationAppointmentRepository } from '../infrastructure/repositories/MongooseConsultationRepositories.js';
import { MongooseSiteAssessmentRepository } from '../infrastructure/repositories/MongooseSiteAssessmentRepository.js';

const FORBIDDEN_PROTECTED_ASSESSMENT_KEYS = new Set([
  'status',
  'reportReference',
  'revisionNumber',
  'submittedAt',
  'submittedByUserId',
  'acceptedAt',
  'acceptedByUserId',
  'reviewedAt',
  'reviewerUserId',
  'feasibilityStatus',
  'authorizedFeasibilityStatus',
  'feasibilityDecision',
  'feasibilityApproved',
  'specialistCertification',
  'structuralSafetyCertified',
  'projectSnapshot',
  'requirementsVersion',
  'approvedRequirementsVersion',
  'customerPlot',
  'scopeApproved',
  'ownerId',
]);

const scheduleSiteVisitSchema = z.object({
  projectId: z.string().trim().min(5, 'Project identifier is required'),
  tenantId: z.string().uuid().optional(),
  title: z.string().trim().max(160).optional(),
  purpose: z.string().trim().min(3, 'Visit purpose must be at least 3 characters').max(500),
  agenda: z.string().trim().max(3000).optional(),
  visitDate: z.string().trim().min(8, 'Visit date is required'),
  startTime: z.string().trim().min(4, 'Start time is required'),
  endTime: z.string().trim().min(4, 'End time is required'),
  timezone: z.string().trim().max(80).optional(),
  assignedAssessorName: z.string().trim().max(160).optional(),
  siteLocation: z.string().trim().max(400).optional(),
});

const surveyedMeasurementsSchema = z
  .object({
    plotShape: z.enum(['Rectangular', 'Square', 'Irregular']).optional(),
    surveyedLength: z.coerce.number().positive().optional(),
    surveyedWidth: z.coerce.number().positive().optional(),
    surveyedArea: z.coerce.number().positive().optional(),
    dimensionUnit: z.enum(['Feet', 'Metres']).optional(),
    areaUnit: z.enum(['Square Feet', 'Square Metres']).optional(),
    measurementSource: z.string().trim().max(160).optional(),
    measurementNotes: z.string().trim().max(2000).optional(),
  })
  .strict();

const observationsSchema = z
  .object({
    existingStructures: z.string().trim().max(2000).optional(),
    roadAccess: z.string().trim().max(1000).optional(),
    siteAccessibility: z.string().trim().max(1000).optional(),
    waterAvailability: z.string().trim().max(500).optional(),
    electricityAvailability: z.string().trim().max(500).optional(),
    utilityRemarks: z.string().trim().max(1000).optional(),
    drainageConditions: z.string().trim().max(1000).optional(),
    terrainConditions: z.string().trim().max(1000).optional(),
    environmentalConditions: z.string().trim().max(1000).optional(),
    surroundingConditions: z.string().trim().max(1000).optional(),
    identifiedConstraints: z.array(z.string().trim().max(300)).max(50).optional(),
    additionalObservations: z.string().trim().max(3000).optional(),
  })
  .strict();

const riskItemSchema = z.object({
  id: z.string().trim().optional(),
  title: z.string().trim().min(2).max(200),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  description: z.string().trim().min(3).max(1500),
  recommendedAction: z.string().trim().min(3).max(1500),
});

const createDraftSchema = z
  .object({
    projectId: z.string().trim().min(5, 'Project identifier is required'),
    tenantId: z.string().uuid().optional(),
    siteVisitId: z.string().trim().optional(),
    surveyedMeasurements: surveyedMeasurementsSchema.optional(),
    manualDiscrepancyNotes: z.string().trim().max(3000).optional(),
    observations: observationsSchema.optional(),
    assessmentSummary: z.string().trim().max(5000).optional(),
    identifiedRisks: z.array(riskItemSchema).max(50).optional(),
    recommendedActions: z.array(z.string().trim().max(400)).max(50).optional(),
    feasibilityRecommendation: z
      .enum([
        'feasible',
        'conditionally_feasible',
        'changes_requested',
        'further_investigation_required',
        'not_feasible',
      ])
      .optional(),
    applicableConditions: z.array(z.string().trim().max(400)).max(50).optional(),
  })
  .strict();

const updateDraftSchema = z
  .object({
    siteVisitId: z.string().trim().nullable().optional(),
    surveyedMeasurements: surveyedMeasurementsSchema.optional(),
    manualDiscrepancyNotes: z.string().trim().max(3000).optional(),
    observations: observationsSchema.optional(),
    assessmentSummary: z.string().trim().max(5000).optional(),
    identifiedRisks: z.array(riskItemSchema).max(50).optional(),
    recommendedActions: z.array(z.string().trim().max(400)).max(50).optional(),
    feasibilityRecommendation: z
      .enum([
        'feasible',
        'conditionally_feasible',
        'changes_requested',
        'further_investigation_required',
        'not_feasible',
      ])
      .nullable()
      .optional(),
    applicableConditions: z.array(z.string().trim().max(400)).max(50).optional(),
  })
  .strict();

const missingInfoRequestSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(2000),
  requestedFrom: z.enum(['customer', 'surveyor', 'specialist', 'authority']).default('customer'),
});

const missingInfoUpdateSchema = z.object({
  status: z.enum(['open', 'provided', 'resolved']),
  responseNotes: z.string().trim().max(2000).optional(),
});

const investigationRequestSchema = z.object({
  discipline: z.enum([
    'structural',
    'geotechnical',
    'mep',
    'environmental',
    'survey',
    'other',
  ]),
  title: z.string().trim().min(3).max(200),
  reason: z.string().trim().min(5).max(2000),
  requiredBeforeProgression: z.boolean().optional(),
});

const investigationResolveSchema = z.object({
  status: z.enum(['open', 'in_progress', 'completed', 'waived']),
  findingsSummary: z.string().trim().max(3000).optional(),
});

const reviewReportSchema = z.object({
  decision: z.enum(['under_review', 'revision_required', 'accepted']),
  remarks: z.string().trim().max(3000).optional(),
});

const routeRevisionSchema = z.object({
  summary: z.string().trim().min(5).max(300),
  reason: z.string().trim().min(10).max(2000),
  impact: z.string().trim().min(10).max(2000),
  proposedChanges: z.record(z.unknown()).optional(),
});

const uploadDocMetaSchema = z.object({
  title: z.string().trim().min(2).max(180),
  category: z
    .enum([
      'site_photograph',
      'survey_drawing',
      'measurement_record',
      'specialist_report',
      'supporting_document',
    ])
    .optional(),
  customerVisible: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === true || v === 'true')),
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
            error: 'Uploaded site assessment file exceeds maximum size limit.',
            code: 'FILE_TOO_LARGE',
          });
          return;
        }
        res.status(400).json({
          error: 'Site assessment file upload failed.',
          code: 'UPLOAD_ERROR',
        });
        return;
      }
      next();
    });
  };
}

async function rejectProtectedAssessmentMutation(
  req: Request,
  res: Response,
  service: SiteAssessmentService,
  contextInfo: { projectId?: string; assessmentId?: string }
): Promise<boolean> {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const attempted = Object.keys(body).filter((k) => FORBIDDEN_PROTECTED_ASSESSMENT_KEYS.has(k));
  if (attempted.length === 0) return false;

  await service.recordTamperAttempt({
    actorUserId: String(res.locals.subject || ''),
    actorRole: String(res.locals.role || 'unknown'),
    projectId: contextInfo.projectId || (typeof body.projectId === 'string' ? body.projectId : undefined),
    assessmentId: contextInfo.assessmentId,
    attemptedFields: attempted,
  });

  res.status(403).json({
    error:
      'Direct modification of system-governed status, requirements, or feasibility approval fields is forbidden.',
    code: 'PROTECTED_FIELD_MUTATION',
    details: { attemptedFields: attempted },
  });
  return true;
}

export function createDefaultSiteAssessmentService(options?: {
  uploadDir?: string;
  maxDocumentBytes?: number;
  discrepancyDetectionPercent?: number;
  discrepancySignificantPercent?: number;
  discrepancyStandardsApprovalRef?: string;
  defaultTimezone?: string;
}): SiteAssessmentService {
  const maxDocumentBytes = options?.maxDocumentBytes ?? config.MAX_DOCUMENT_BYTES;
  return new SiteAssessmentService(
    new MongooseSiteAssessmentRepository(),
    new MongooseConsultationAppointmentRepository(),
    new CanonicalConsultationProjectContextAdapter(),
    new CanonicalSiteAssessmentAdapter(),
    new OnboardingArchitectAvailabilityAdapter(),
    new SelectionConsultationAuditAdapter(),
    new SelectionConsultationNotificationAdapter(),
    new LocalConsultationDocumentStorage(
      options?.uploadDir ?? config.UPLOAD_DIR,
      maxDocumentBytes
    ),
    {
      discrepancyDetectionPercent:
        options?.discrepancyDetectionPercent ?? config.SITE_ASSESSMENT_DISCREPANCY_DETECTION_PCT,
      discrepancySignificantPercent:
        options?.discrepancySignificantPercent ?? config.SITE_ASSESSMENT_DISCREPANCY_SIGNIFICANT_PCT,
      discrepancyStandardsApprovalRef:
        options?.discrepancyStandardsApprovalRef ??
        config.SITE_ASSESSMENT_DISCREPANCY_STANDARDS_APPROVAL_REF,
      defaultTimezone: options?.defaultTimezone ?? config.SITE_ASSESSMENT_DEFAULT_TIMEZONE,
      maxDocumentBytes,
    }
  );
}

export function createArchitectSiteAssessmentRouter(service: SiteAssessmentService): Router {
  const router = Router();
  const uploadSingleMiddleware = createUploadMiddleware();

  router.get(
    '/site-visits',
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
        const result = await service.listArchitectSiteVisits(res.locals.subject as string, {
          projectId,
          status,
        });
        res.status(200).json({ status: 'success', ...result });
      } catch (err) {
        handleError(res, err, 'Failed to load architect site visits');
      }
    }
  );

  router.post(
    '/site-visits',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = scheduleSiteVisitSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const siteVisit = await service.scheduleSiteVisit(
          res.locals.subject as string,
          parsed.data
        );
        res.status(201).json({
          status: 'success',
          message: 'Site visit scheduled',
          siteVisit,
          consultation: siteVisit,
        });
      } catch (err) {
        handleError(res, err, 'Failed to schedule site visit');
      }
    }
  );

  router.get(
    '/site-assessments/projects/:projectId/context',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const context = await service.getProjectSiteAssessmentContext(
          res.locals.subject as string,
          getParam(req, 'projectId')
        );
        res.status(200).json({ status: 'success', ...context });
      } catch (err) {
        handleError(res, err, 'Failed to load site assessment project context');
      }
    }
  );

  router.get(
    '/site-assessments/projects/:projectId/readiness',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const readiness = await service.getProjectProgressionReadiness(
          res.locals.subject as string,
          getParam(req, 'projectId')
        );
        res.status(200).json({ status: 'success', readiness });
      } catch (err) {
        handleError(res, err, 'Failed to evaluate project progression readiness');
      }
    }
  );

  router.post(
    '/site-assessments/projects/:projectId/progression-check',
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
        handleError(res, err, 'Project progression check failed');
      }
    }
  );

  router.get(
    '/site-assessments/review-queue',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const status =
          typeof req.query.status === 'string' && req.query.status.trim()
            ? req.query.status.trim()
            : undefined;
        const assessments = await service.listReviewerAssessments(
          res.locals.subject as string,
          { status }
        );
        res.status(200).json({ status: 'success', assessments });
      } catch (err) {
        handleError(res, err, 'Failed to load site assessment review queue');
      }
    }
  );

  router.get(
    '/site-assessments',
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
        const result = await service.listArchitectAssessments(res.locals.subject as string, {
          projectId,
          status,
        });
        res.status(200).json({ status: 'success', ...result });
      } catch (err) {
        handleError(res, err, 'Failed to load site assessments');
      }
    }
  );

  router.post(
    '/site-assessments',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        if (await rejectProtectedAssessmentMutation(req, res, service, {})) return;
        const parsed = createDraftSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const assessment = await service.createDraftSiteAssessment(
          res.locals.subject as string,
          parsed.data
        );
        res.status(201).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to create site assessment draft');
      }
    }
  );

  router.get(
    '/site-assessments/:assessmentId',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const detail = await service.getSiteAssessmentDetail(
          res.locals.subject as string,
          getParam(req, 'assessmentId')
        );
        res.status(200).json({ status: 'success', ...detail });
      } catch (err) {
        handleError(res, err, 'Failed to load site assessment detail');
      }
    }
  );

  router.patch(
    '/site-assessments/:assessmentId',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const assessmentId = getParam(req, 'assessmentId');
        if (await rejectProtectedAssessmentMutation(req, res, service, { assessmentId })) return;
        const parsed = updateDraftSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const assessment = await service.updateDraftSiteAssessment(
          res.locals.subject as string,
          assessmentId,
          parsed.data
        );
        res.status(200).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to update draft site assessment');
      }
    }
  );

  router.post(
    '/site-assessments/:assessmentId/submit',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const assessment = await service.submitSiteAssessment(
          res.locals.subject as string,
          getParam(req, 'assessmentId')
        );
        res.status(200).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to submit site assessment report');
      }
    }
  );

  router.post(
    '/site-assessments/:assessmentId/revisions',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const assessment = await service.createRevisionFromAssessment(
          res.locals.subject as string,
          getParam(req, 'assessmentId')
        );
        res.status(201).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to create site assessment revision draft');
      }
    }
  );

  router.post(
    '/site-assessments/:assessmentId/missing-info',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = missingInfoRequestSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const assessment = await service.requestMissingInformation(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          parsed.data
        );
        res.status(201).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to create missing information request');
      }
    }
  );

  router.patch(
    '/site-assessments/:assessmentId/missing-info/:missingInfoId',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = missingInfoUpdateSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const assessment = await service.updateMissingInformationStatus(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          getParam(req, 'missingInfoId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to update missing information request');
      }
    }
  );

  router.post(
    '/site-assessments/:assessmentId/investigations',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = investigationRequestSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const assessment = await service.requestSpecialistInvestigation(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          parsed.data
        );
        res.status(201).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to request specialist investigation');
      }
    }
  );

  router.patch(
    '/site-assessments/:assessmentId/investigations/:investigationId',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = investigationResolveSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const assessment = await service.resolveSpecialistInvestigation(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          getParam(req, 'investigationId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to update specialist investigation');
      }
    }
  );

  router.post(
    '/site-assessments/:assessmentId/documents',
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
        const assessment = await service.uploadSiteAssessmentDocument(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          {
            title: parsed.data.title,
            category: parsed.data.category,
            originalFileName: file.originalname,
            declaredMimeType: file.mimetype,
            buffer: file.buffer,
            customerVisible: parsed.data.customerVisible ?? true,
          }
        );
        res.status(201).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to upload site assessment document');
      }
    }
  );

  router.get(
    '/site-assessments/:assessmentId/documents/:documentId/download',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const doc = await service.downloadSiteAssessmentDocument(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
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
        handleError(res, err, 'Failed to download site assessment document');
      }
    }
  );

  router.get(
    '/site-assessments/:assessmentId/report',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const fmt =
          req.query.format === 'json' || req.query.format === 'txt' ? req.query.format : 'pdf';
        const report = await service.generateDownloadableReport(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          fmt
        );
        res.setHeader('Content-Type', report.mimeType);
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${report.fileName}"`
        );
        res.setHeader('Cache-Control', 'private, no-store');
        res.status(200).send(report.buffer);
      } catch (err) {
        handleError(res, err, 'Failed to generate site assessment report');
      }
    }
  );

  router.post(
    '/site-assessments/:assessmentId/route-revision',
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
        const result = await service.routeRequirementsRevisionFromAssessment(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          parsed.data
        );
        res.status(201).json({ status: 'success', ...result });
      } catch (err) {
        handleError(res, err, 'Failed to route requirements revision');
      }
    }
  );

  router.post(
    '/site-assessments/:assessmentId/review',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = reviewReportSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const assessment = await service.reviewSiteAssessmentReport(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to review site assessment report');
      }
    }
  );

  return router;
}

export function createCustomerSiteAssessmentRouter(service: SiteAssessmentService): Router {
  const router = Router();

  router.get(
    '/site-visits',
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
        const result = await service.listCustomerSiteVisits(res.locals.subject as string, {
          projectId,
          status,
        });
        res.status(200).json({ status: 'success', ...result });
      } catch (err) {
        handleError(res, err, 'Failed to load customer site visits');
      }
    }
  );

  router.get(
    '/site-assessments/projects/:projectId/context',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const context = await service.getProjectSiteAssessmentContext(
          res.locals.subject as string,
          getParam(req, 'projectId')
        );
        res.status(200).json({ status: 'success', ...context });
      } catch (err) {
        handleError(res, err, 'Failed to load customer site assessment context');
      }
    }
  );

  router.get(
    '/site-assessments',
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
        const result = await service.listCustomerAssessments(res.locals.subject as string, {
          projectId,
          status,
        });
        res.status(200).json({ status: 'success', ...result });
      } catch (err) {
        handleError(res, err, 'Failed to load site assessment reports');
      }
    }
  );

  router.get(
    '/site-assessments/:assessmentId',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const detail = await service.getSiteAssessmentDetail(
          res.locals.subject as string,
          getParam(req, 'assessmentId')
        );
        res.status(200).json({ status: 'success', ...detail });
      } catch (err) {
        handleError(res, err, 'Failed to load site assessment detail');
      }
    }
  );

  router.patch(
    '/site-assessments/:assessmentId/missing-info/:missingInfoId',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = missingInfoUpdateSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const assessment = await service.updateMissingInformationStatus(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          getParam(req, 'missingInfoId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to update missing information response');
      }
    }
  );

  router.patch(
    '/site-assessments/:assessmentId/investigations/:investigationId',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = investigationResolveSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const assessment = await service.resolveSpecialistInvestigation(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          getParam(req, 'investigationId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to update specialist investigation');
      }
    }
  );

  router.get(
    '/site-assessments/:assessmentId/documents/:documentId/download',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const doc = await service.downloadSiteAssessmentDocument(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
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
        handleError(res, err, 'Failed to download site assessment document');
      }
    }
  );

  router.get(
    '/site-assessments/:assessmentId/report',
    authenticate,
    requireRole('client'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const fmt =
          req.query.format === 'json' || req.query.format === 'txt' ? req.query.format : 'pdf';
        const report = await service.generateDownloadableReport(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          fmt
        );
        res.setHeader('Content-Type', report.mimeType);
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${report.fileName}"`
        );
        res.setHeader('Cache-Control', 'private, no-store');
        res.status(200).send(report.buffer);
      } catch (err) {
        handleError(res, err, 'Failed to download site assessment report');
      }
    }
  );

  return router;
}

export function createAdminSiteAssessmentRouter(service: SiteAssessmentService): Router {
  const router = Router();

  router.get(
    '/site-assessments',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const status =
          typeof req.query.status === 'string' && req.query.status.trim()
            ? req.query.status.trim()
            : undefined;
        const assessments = await service.listReviewerAssessments(
          res.locals.subject as string,
          { status }
        );
        res.status(200).json({ status: 'success', assessments });
      } catch (err) {
        handleError(res, err, 'Failed to load site assessments for admin review');
      }
    }
  );

  router.get(
    '/site-assessments/:assessmentId',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const detail = await service.getSiteAssessmentDetail(
          res.locals.subject as string,
          getParam(req, 'assessmentId')
        );
        res.status(200).json({ status: 'success', ...detail });
      } catch (err) {
        handleError(res, err, 'Failed to load site assessment detail');
      }
    }
  );

  router.post(
    '/site-assessments/:assessmentId/review',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = reviewReportSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const assessment = await service.reviewSiteAssessmentReport(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to review site assessment report');
      }
    }
  );

  router.patch(
    '/site-assessments/:assessmentId/investigations/:investigationId',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = investigationResolveSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.errors.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const assessment = await service.resolveSpecialistInvestigation(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          getParam(req, 'investigationId'),
          parsed.data
        );
        res.status(200).json({ status: 'success', assessment });
      } catch (err) {
        handleError(res, err, 'Failed to update specialist investigation');
      }
    }
  );

  router.get(
    '/site-assessments/:assessmentId/documents/:documentId/download',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const doc = await service.downloadSiteAssessmentDocument(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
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
        handleError(res, err, 'Failed to download site assessment document');
      }
    }
  );

  router.get(
    '/site-assessments/:assessmentId/report',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const fmt =
          req.query.format === 'json' || req.query.format === 'txt' ? req.query.format : 'pdf';
        const report = await service.generateDownloadableReport(
          res.locals.subject as string,
          getParam(req, 'assessmentId'),
          fmt
        );
        res.setHeader('Content-Type', report.mimeType);
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${report.fileName}"`
        );
        res.setHeader('Cache-Control', 'private, no-store');
        res.status(200).send(report.buffer);
      } catch (err) {
        handleError(res, err, 'Failed to generate site assessment report');
      }
    }
  );

  return router;
}

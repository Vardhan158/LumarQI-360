import { Router, type Request, type RequestHandler, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { config } from '../../../config.js';
import { membershipStore } from '../../../shared/persistence/membership.js';
import { authorize } from '../../../shared/security/access.js';
import {
  authenticate,
  requireRole,
  type AuthenticatedPrincipal,
} from '../../../shared/security/auth.js';

import { OnboardingService } from '../application/OnboardingService.js';
import { User } from '../../auth/domain/User.js';
import { sendAccountActivationInvitation } from '../../auth/infrastructure/accountActivation.js';
import { OnboardingDomainError } from '../domain/errors.js';
import type { CredentialStatus, DocumentCategory } from '../domain/types.js';
import { AuthModuleAccountLookup } from '../infrastructure/AuthModuleAccountLookup.js';
import { LocalSecureDocumentStorage } from '../infrastructure/LocalSecureDocumentStorage.js';
import { SharedMembershipAdapter } from '../infrastructure/SharedMembershipAdapter.js';
import {
  MongooseArchitectNotificationRepository,
  MongooseCredentialDocumentRepository,
  MongooseCredentialRevisionRepository,
  MongooseEligibilityPolicyRepository,
  MongooseOnboardingProfileRepository,
  MongooseVerificationHistoryRepository,
} from '../infrastructure/repositories/MongooseOnboardingRepositories.js';

const documentCategoryEnum = z.enum([
  'license_certificate',
  'degree_certificate',
  'identity_proof',
  'portfolio_pdf',
  'insurance_certificate',
  'firm_registration',
  'other',
]);

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const optionalIsoDateSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || isoDateRegex.test(val), {
    message: 'Date must be in YYYY-MM-DD format',
  })
  .optional();

const educationItemSchema = z.object({
  id: z.string().trim().optional(),
  degree: z.string().trim().min(2, 'Degree title is required').max(120),
  institution: z.string().trim().min(2, 'Institution name is required').max(160),
  fieldOfStudy: z.string().trim().max(120).optional(),
  graduationYear: z.coerce
    .number()
    .int()
    .min(1950, 'Graduation year must be >= 1950')
    .max(2040),
  honors: z.string().trim().max(120).optional(),
});

const firmDetailsSchema = z.object({
  firmName: z.string().trim().max(160).optional(),
  registrationNumber: z.string().trim().max(80).optional(),
  website: z.string().trim().max(240).optional(),
  teamSize: z.coerce.number().int().min(1).max(10000).optional(),
  address: z.string().trim().max(300).optional(),
  roleInFirm: z.string().trim().max(120).optional(),
});

const serviceLocationSchema = z.object({
  city: z.string().trim().min(2, 'City is required').max(100),
  state: z.string().trim().max(100).optional(),
  country: z.string().trim().min(2, 'Country is required').max(100),
  serviceRadiusKm: z.coerce.number().int().min(0).max(20000).optional(),
  remoteAvailable: z.boolean().optional(),
});

const portfolioProjectSchema = z.object({
  id: z.string().trim().optional(),
  title: z.string().trim().min(2, 'Project title is required').max(160),
  category: z.string().trim().min(2, 'Project category is required').max(100),
  location: z.string().trim().max(140).optional(),
  completionYear: z.coerce.number().int().min(1950).max(2040).optional(),
  areaSqFt: z.coerce.number().min(1).max(100000000).optional(),
  budgetRange: z.string().trim().max(80).optional(),
  summary: z.string().trim().min(5, 'Project summary must be at least 5 characters').max(2000),
  roleDescription: z.string().trim().max(400).optional(),
  referenceUrl: z.string().trim().max(300).optional(),
});

const availabilitySchema = z.object({
  status: z.enum(['available', 'limited', 'unavailable']),
  availableFrom: optionalIsoDateSchema,
  maxConcurrentProjects: z.coerce.number().int().min(0).max(100).optional(),
  consultationModes: z.array(z.string().trim().min(1)).default([]),
  preferredProjectTypes: z.array(z.string().trim().min(1)).default([]),
  notes: z.string().trim().max(500).optional(),
});

const updateProfileSchema = z
  .object({
    licenseApplicable: z.boolean().optional(),
    licenseNumber: z.string().trim().max(80).optional(),
    licensingAuthority: z.string().trim().max(160).optional(),
    licenseIssueDate: optionalIsoDateSchema,
    licenseExpiryDate: optionalIsoDateSchema,
    headline: z.string().trim().max(180).optional(),
    bio: z.string().trim().max(2500).optional(),
    yearsOfExperience: z.coerce.number().int().min(0).max(80).optional(),
    specializations: z.array(z.string().trim().max(80)).optional(),
    education: z.array(educationItemSchema).optional(),
    firmDetails: firmDetailsSchema.optional(),
    serviceLocations: z.array(serviceLocationSchema).optional(),
    portfolioProjects: z.array(portfolioProjectSchema).optional(),
    availability: availabilitySchema.optional(),
  })
  .passthrough();

const uploadDocumentMetaSchema = z.object({
  category: documentCategoryEnum,
  title: z.string().trim().min(2, 'Document title must be at least 2 characters').max(160),
  issueDate: optionalIsoDateSchema,
  expiryDate: optionalIsoDateSchema,
});

const acceptEngagementSchema = z.object({
  projectId: z.string().trim().min(2, 'Project ID is required').max(100),
  projectTitle: z.string().trim().max(160).optional(),
  notes: z.string().trim().max(500).optional(),
});

const adminDecisionSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reason: z.string().trim().max(1000).optional(),
  notes: z.string().trim().max(1000).optional(),
});

const updatePolicySchema = z.object({
  requireVerifiedCredentials: z.boolean().optional(),
  requireActiveAccount: z.boolean().optional(),
  requireValidLicenseWhenApplicable: z.boolean().optional(),
  allowEngagementWithExpiredCredentials: z.boolean().optional(),
  minimumCompletionPercentage: z.coerce.number().int().min(0).max(100).optional(),
  requiredDocumentCategories: z.array(documentCategoryEnum).optional(),
  renewalReminderDaysBeforeExpiry: z.coerce.number().int().min(1).max(365).optional(),
  statutoryDisclaimer: z.string().trim().min(20).max(1000).optional(),
});

function handleOnboardingError(res: Response, err: unknown, fallbackMessage: string): void {
  if (err instanceof OnboardingDomainError) {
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

function getParam(req: Request, name: string): string {
  const raw = req.params[name];
  return Array.isArray(raw) ? raw[0] : raw ?? '';
}

export function createDefaultOnboardingService(
  options?: { uploadDir?: string; maxDocumentBytes?: number }
): OnboardingService {
  return new OnboardingService(
    new AuthModuleAccountLookup(),
    new MongooseOnboardingProfileRepository(),
    new MongooseCredentialDocumentRepository(),
    new MongooseCredentialRevisionRepository(),
    new MongooseVerificationHistoryRepository(),
    new MongooseArchitectNotificationRepository(),
    new MongooseEligibilityPolicyRepository(),
    new LocalSecureDocumentStorage(
      options?.uploadDir ?? config.UPLOAD_DIR,
      options?.maxDocumentBytes ?? config.MAX_DOCUMENT_BYTES
    ),
    new SharedMembershipAdapter()
  );
}

export function createArchitectOnboardingRouter(onboardingService: OnboardingService): Router {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: config.MAX_DOCUMENT_BYTES,
      files: 1,
    },
  });

  const uploadSingleMiddleware: RequestHandler = (req, res, next) => {
    const handler = upload.single('file');
    handler(req as never, res as never, (err?: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(413).json({
              error: `File exceeds maximum allowed size of ${Math.round(config.MAX_DOCUMENT_BYTES / (1024 * 1024))} MB`,
              code: 'FILE_TOO_LARGE',
            });
            return;
          }
          res.status(400).json({ error: err.message, code: 'UPLOAD_ERROR' });
          return;
        }
        next(err);
        return;
      }
      next();
    });
  };

  // GET /api/v1/architect/dashboard
  router.get(
    '/dashboard',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const userId = res.locals.subject as string;
        const requestedTargetId =
          typeof req.query.architectUserId === 'string' && req.query.architectUserId.trim()
            ? req.query.architectUserId.trim()
            : undefined;
        const data = await onboardingService.getArchitectDashboard(userId, requestedTargetId);
        res.status(200).json({ status: 'success', ...data });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to load architect dashboard');
      }
    }
  );

  // GET /api/v1/architect/dashboard/:architectUserId
  router.get(
    '/dashboard/:architectUserId',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const userId = res.locals.subject as string;
        const requestedTargetId = getParam(req, 'architectUserId');
        const data = await onboardingService.getArchitectDashboard(userId, requestedTargetId);
        res.status(200).json({ status: 'success', ...data });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to load architect dashboard');
      }
    }
  );

  // GET /api/v1/architect/tenants/:tenantId/projects/:projectId/dashboard-scope
  router.get(
    '/tenants/:tenantId/projects/:projectId/dashboard-scope',
    authenticate,
    requireRole('architect'),
    authorize(membershipStore, 'project:read'),
    async (_req: Request, res: Response): Promise<void> => {
      res.status(200).json({
        status: 'success',
        scope: res.locals.scope,
        projectDashboardAvailability: 'module_pending',
        message:
          'Project membership verified; project execution metrics belong to future checkpoints.',
      });
    }
  );

  // GET /api/v1/architect/profile
  router.get(
    '/profile',
    authenticate,
    requireRole('architect'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const userId = res.locals.subject as string;
        const data = await onboardingService.getOrCreateMyProfile(userId);
        res.status(200).json({ status: 'success', ...data });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to load architect profile');
      }
    }
  );

  // PUT /api/v1/architect/profile
  router.put(
    '/profile',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = updateProfileSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.issues.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const userId = res.locals.subject as string;
        const data = await onboardingService.updateMyProfile(userId, parsed.data);
        res.status(200).json({
          status: 'success',
          message: 'Professional profile saved',
          ...data,
        });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to update architect profile');
      }
    }
  );

  // POST /api/v1/architect/profile/submit
  router.post(
    '/profile/submit',
    authenticate,
    requireRole('architect'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const userId = res.locals.subject as string;
        const data = await onboardingService.submitForVerification(userId);
        res.status(200).json({
          status: 'success',
          message: 'Profile and credentials submitted for verification review',
          ...data,
        });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to submit profile for verification');
      }
    }
  );

  // POST /api/v1/architect/documents
  router.post(
    '/documents',
    authenticate,
    requireRole('architect'),
    uploadSingleMiddleware,
    async (req: Request, res: Response): Promise<void> => {
      try {
        const file = (req as Request & { file?: Express.Multer.File }).file;
        if (!file) {
          res.status(400).json({ error: 'Credential document file is required', code: 'FILE_REQUIRED' });
          return;
        }

        const parsed = uploadDocumentMetaSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.issues.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }

        const userId = res.locals.subject as string;
        const result = await onboardingService.uploadDocument(userId, {
          category: parsed.data.category as DocumentCategory,
          title: parsed.data.title,
          originalFileName: file.originalname,
          declaredMimeType: file.mimetype,
          buffer: file.buffer,
          issueDate: parsed.data.issueDate,
          expiryDate: parsed.data.expiryDate,
        });

        res.status(201).json({
          status: 'success',
          message: 'Credential document uploaded securely',
          document: result.document,
          ...result.profileView,
        });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to upload credential document');
      }
    }
  );

  // GET /api/v1/architect/documents/:documentId/download
  router.get(
    '/documents/:documentId/download',
    authenticate,
    requireRole('architect', 'admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const principal = res.locals.user as AuthenticatedPrincipal;
        const documentId = getParam(req, 'documentId');
        const { document, buffer } = await onboardingService.downloadDocument(
          principal.sub,
          principal.role,
          documentId
        );

        const isInline = req.query.inline === '1' || req.query.inline === 'true';
        const safeFileName = document.originalFileName.replace(/["\\\r\n]/g, '_');

        res.setHeader('Content-Type', document.mimeType);
        res.setHeader(
          'Content-Disposition',
          `${isInline ? 'inline' : 'attachment'}; filename="${safeFileName}"`
        );
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, no-store');
        res.status(200).send(buffer);
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to retrieve credential document');
      }
    }
  );

  // DELETE /api/v1/architect/documents/:documentId
  router.delete(
    '/documents/:documentId',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const userId = res.locals.subject as string;
        const documentId = getParam(req, 'documentId');
        const data = await onboardingService.deleteDocument(userId, documentId);
        res.status(200).json({
          status: 'success',
          message: 'Credential document deleted',
          ...data,
        });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to delete credential document');
      }
    }
  );

  // GET /api/v1/architect/eligibility
  router.get(
    '/eligibility',
    authenticate,
    requireRole('architect'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const userId = res.locals.subject as string;
        const eligibility = await onboardingService.checkEngagementEligibility(userId);
        res.status(200).json({ status: 'success', eligibility });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to evaluate architect eligibility');
      }
    }
  );

  // POST /api/v1/architect/engagements/accept
  router.post(
    '/engagements/accept',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = acceptEngagementSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.issues.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const userId = res.locals.subject as string;
        const result = await onboardingService.acceptProjectEngagement(userId, parsed.data);
        res.status(200).json({ status: 'success', ...result });
      } catch (err) {
        handleOnboardingError(res, err, 'Could not accept project engagement');
      }
    }
  );

  // GET /api/v1/architect/notifications
  router.get(
    '/notifications',
    authenticate,
    requireRole('architect'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const userId = res.locals.subject as string;
        const notifications = await onboardingService.listNotifications(userId);
        res.status(200).json({ status: 'success', notifications });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to load notifications');
      }
    }
  );

  // PATCH /api/v1/architect/notifications/:notificationId/read
  router.patch(
    '/notifications/:notificationId/read',
    authenticate,
    requireRole('architect'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const userId = res.locals.subject as string;
        const notificationId = getParam(req, 'notificationId');
        const notification = await onboardingService.markNotificationRead(userId, notificationId);
        res.status(200).json({ status: 'success', notification });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to mark notification as read');
      }
    }
  );

  return router;
}

export function createAdminOnboardingRouter(onboardingService: OnboardingService): Router {
  const router = Router();

  // GET /api/v1/admin/architect-verifications
  router.get(
    '/architect-verifications',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const principal = res.locals.user as AuthenticatedPrincipal;
        const statusFilter =
          typeof req.query.status === 'string' && req.query.status.trim()
            ? (req.query.status.trim() as CredentialStatus)
            : undefined;
        const search =
          typeof req.query.search === 'string' && req.query.search.trim()
            ? req.query.search.trim()
            : undefined;

        const data = await onboardingService.adminListVerifications(principal.sub, principal.role, {
          credentialStatus: statusFilter,
          search,
        });
        res.status(200).json({ status: 'success', ...data });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to list architect verifications');
      }
    }
  );

  // GET /api/v1/admin/architect-verifications/:architectUserId
  router.get(
    '/architect-verifications/:architectUserId',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const principal = res.locals.user as AuthenticatedPrincipal;
        const architectUserId = getParam(req, 'architectUserId');
        const data = await onboardingService.adminGetVerificationDetail(
          principal.sub,
          principal.role,
          architectUserId
        );
        res.status(200).json({ status: 'success', ...data });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to load architect verification detail');
      }
    }
  );

  // POST /api/v1/admin/architect-verifications/:architectUserId/start-review
  router.post(
    '/architect-verifications/:architectUserId/start-review',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const principal = res.locals.user as AuthenticatedPrincipal;
        const architectUserId = getParam(req, 'architectUserId');
        const data = await onboardingService.adminStartReview(
          principal.sub,
          principal.role,
          architectUserId
        );
        res.status(200).json({
          status: 'success',
          message: 'Verification review started',
          ...data,
        });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to start verification review');
      }
    }
  );

  // POST /api/v1/admin/architect-verifications/:architectUserId/decision
  router.post(
    '/architect-verifications/:architectUserId/decision',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = adminDecisionSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.issues.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }

        const principal = res.locals.user as AuthenticatedPrincipal;
        const architectUserId = getParam(req, 'architectUserId');
        const { profileView } = await onboardingService.adminDecideVerification(
          principal.sub,
          principal.role,
          architectUserId,
          parsed.data
        );
        let activationInvitationSent = false;
        if (parsed.data.decision === 'approved') {
          const user = await User.findById(architectUserId);
          if (user && !user.isVerified) {
            await sendAccountActivationInvitation({ email: user.email, phone: user.phone, name: user.name });
            activationInvitationSent = true;
          }
        }

        res.status(200).json({
          status: 'success',
          message:
            parsed.data.decision === 'approved'
              ? activationInvitationSent ? 'Architect credentials approved and activation invitation sent' : 'Architect platform credentials approved'
              : 'Architect credentials rejected with reason',
          activationInvitationSent,
          ...profileView,
        });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to record verification decision');
      }
    }
  );

  // GET /api/v1/admin/eligibility-policy
  router.get(
    '/eligibility-policy',
    authenticate,
    requireRole('admin'),
    async (_req: Request, res: Response): Promise<void> => {
      try {
        const policy = await onboardingService.getEligibilityPolicy();
        res.status(200).json({ status: 'success', policy });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to load eligibility policy');
      }
    }
  );

  // PUT /api/v1/admin/eligibility-policy
  router.put(
    '/eligibility-policy',
    authenticate,
    requireRole('admin'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const parsed = updatePolicySchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({
            error: parsed.error.issues.map((e) => e.message).join(', '),
            code: 'VALIDATION_ERROR',
          });
          return;
        }
        const principal = res.locals.user as AuthenticatedPrincipal;
        const policy = await onboardingService.updateEligibilityPolicy(
          principal.sub,
          principal.role,
          parsed.data
        );
        res.status(200).json({
          status: 'success',
          message: 'Eligibility policy updated',
          policy,
        });
      } catch (err) {
        handleOnboardingError(res, err, 'Failed to update eligibility policy');
      }
    }
  );

  return router;
}

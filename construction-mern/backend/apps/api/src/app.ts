import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import mongoose from 'mongoose';
import { config } from './config.js';
import { authenticate, setSessionValidator, verifyCsrf } from './shared/security/auth.js';
import { moduleNames } from './modules/index.js';
import { authorize, type MembershipStore } from './shared/security/access.js';
import { membershipStore } from './shared/persistence/membership.js';
import {
  AuthService,
  createAuthRouter,
  defaultAuthService,
} from './modules/auth/index.js';
import { customerRouter } from './modules/customer/index.js';
import { organizationRouter } from './modules/organization/index.js';
import {
  ArchitectSelectionSummaryAdapter,
  createAdminOnboardingRouter,
  createArchitectOnboardingRouter,
  createDefaultOnboardingService,
  OnboardingService,
} from './modules/onboarding/index.js';
import {
  ArchitectSelectionService,
  createAdminSelectionRouter,
  createArchitectEngagementRouter,
  createArchitectRequirementsReviewRouter,
  createArchitectSelectionDiscoveryRouter,
  createCustomerSelectionRouter,
  createDefaultArchitectSelectionService,
  createDefaultRequirementsReviewService,
  type ProjectBriefReadPort,
  RequirementsReviewService,
} from './modules/architect-selection/index.js';
import {
  ArchitecturalDesignService,
  ConsultationPlanningService,
  createAdminArchitecturalDesignRouter,
  createAdminSiteAssessmentRouter,
  createArchitectArchitecturalDesignRouter,
  createArchitectConsultationRouter,
  createArchitectSiteAssessmentRouter,
  createCustomerArchitecturalDesignRouter,
  createCustomerConsultationRouter,
  createCustomerSiteAssessmentRouter,
  createDefaultArchitecturalDesignService,
  createDefaultConsultationPlanningService,
  createDefaultSiteAssessmentService,
  SiteAssessmentService,
  CoordinationService,
  createAdminCoordinationRouter,
  createArchitectCoordinationRouter,
  createCustomerCoordinationRouter,
  createDefaultCoordinationService,
} from './modules/consultation-planning/index.js';

export interface CreateAppOptions {
  authService?: AuthService;
  onboardingService?: OnboardingService;
  architectSelectionService?: ArchitectSelectionService;
  requirementsReviewService?: RequirementsReviewService;
  consultationPlanningService?: ConsultationPlanningService;
  siteAssessmentService?: SiteAssessmentService;
  architecturalDesignService?: ArchitecturalDesignService;
  coordinationService?: CoordinationService;
  projectBriefReadPort?: ProjectBriefReadPort;
  membershipVerifier?: MembershipStore;
}

export function createApp(options: CreateAppOptions = {}) {
  const authService = options.authService ?? defaultAuthService;
  const onboardingService =
    options.onboardingService ?? createDefaultOnboardingService(authService);
  const architectSelectionService =
    options.architectSelectionService ??
    createDefaultArchitectSelectionService(authService, onboardingService);
  const requirementsReviewService =
    options.requirementsReviewService ??
    createDefaultRequirementsReviewService(authService, options.projectBriefReadPort);
  const consultationPlanningService =
    options.consultationPlanningService ?? createDefaultConsultationPlanningService();
  const siteAssessmentService =
    options.siteAssessmentService ?? createDefaultSiteAssessmentService();
  const architecturalDesignService =
    options.architecturalDesignService ?? createDefaultArchitecturalDesignService();
  const coordinationService =
    options.coordinationService ??
    createDefaultCoordinationService({ architecturalDesignService });
  if (options.architectSelectionService || !options.onboardingService) {
    onboardingService.setEngagementSummaryPort(
      new ArchitectSelectionSummaryAdapter(architectSelectionService)
    );
  }
  setSessionValidator((claims) => authService.validateActiveSession(claims));

  const instance = express();
  instance.disable('x-powered-by');
  instance.use(
    helmet(),
    cors({
      origin: config.WEB_ORIGIN,
      credentials: true,
      exposedHeaders: ['Content-Disposition', 'Content-Type'],
    }),
    rateLimit({ windowMs: 60000, limit: 300 }),
    pinoHttp({ redact: ['req.headers.authorization', 'req.headers.cookie'] }),
    express.json({ limit: '512kb' }),
    verifyCsrf
  );

  instance.get('/health/live', (_req, res) => {
    res.json({ status: 'ok' });
  });

  instance.get('/health/ready', (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ ready });
  });

  // Authentication routes
  instance.use('/api/v1/auth', createAuthRouter(authService));

  // Organization workspace & membership routes
  instance.use('/api/v1/organizations', organizationRouter);

  // Architect selection, project requests, engagement offers & replacement governance routes
  instance.use(
    '/api/v1/architect-selection',
    createArchitectSelectionDiscoveryRouter(architectSelectionService)
  );
  instance.use('/api/v1/customer', createCustomerSelectionRouter(architectSelectionService));
  // Shared M05 Customer Consultation Planning & Site Assessment routes (R01 + R02)
  instance.use(
    '/api/v1/customer/consultation-planning',
    createCustomerConsultationRouter(consultationPlanningService)
  );
  instance.use(
    '/api/v1/customer/consultation-planning',
    createCustomerSiteAssessmentRouter(siteAssessmentService)
  );
  instance.use('/api/v1/customer', createCustomerSiteAssessmentRouter(siteAssessmentService));
  instance.use(
    '/api/v1/customer/consultation-planning',
    createCustomerArchitecturalDesignRouter(architecturalDesignService)
  );
  instance.use(
    '/api/v1/customer',
    createCustomerArchitecturalDesignRouter(architecturalDesignService)
  );
  // M05 Structural & MEP Coordination (CP9) — R01 read-only customer view
  instance.use(
    '/api/v1/customer/consultation-planning',
    createCustomerCoordinationRouter(coordinationService)
  );
  // R01 Customer Project Creation, Ownership & Feasibility routes
  instance.use('/api/v1/customer', customerRouter);
  // Legacy consultation alias is mounted AFTER the canonical R01 router so it can no longer
  // shadow R01 GET /customer/projects (the consultation list lives at
  // /customer/consultation-planning/projects, which the frontend uses).
  instance.use('/api/v1/customer', createCustomerConsultationRouter(consultationPlanningService));
  instance.use(
    '/api/v1/architect',
    createArchitectEngagementRouter(architectSelectionService, options.membershipVerifier)
  );
  instance.use(
    '/api/v1/architect',
    createArchitectRequirementsReviewRouter(requirementsReviewService, options.membershipVerifier)
  );
  instance.use('/api/v1/architect', createArchitectConsultationRouter(consultationPlanningService));
  instance.use('/api/v1/architect', createArchitectSiteAssessmentRouter(siteAssessmentService));
  instance.use(
    '/api/v1/architect',
    createArchitectArchitecturalDesignRouter(architecturalDesignService)
  );
  instance.use('/api/v1/architect/coordination', createArchitectCoordinationRouter(coordinationService));
  instance.use('/api/v1/admin', createAdminSelectionRouter(architectSelectionService));
  instance.use('/api/v1/admin', createAdminSiteAssessmentRouter(siteAssessmentService));
  instance.use('/api/v1/admin', createAdminArchitecturalDesignRouter(architecturalDesignService));
  instance.use('/api/v1/admin/coordination', createAdminCoordinationRouter(coordinationService));

  // Architect onboarding, dashboard & admin credential verification routes
  instance.use('/api/v1/architect', createArchitectOnboardingRouter(onboardingService));
  instance.use('/api/v1/admin', createAdminOnboardingRouter(onboardingService));

  instance.get('/api/v1/modules', authenticate, (_req, res) => {
    res.json(
      moduleNames.map((name) => ({
        name,
        status:
          name === 'onboarding' ||
          name === 'project-requirements' ||
          name === 'architect-selection' ||
          name === 'consultation-planning'
            ? 'implemented'
            : 'not-implemented',
      }))
    );
  });

  instance.get(
    '/api/v1/tenants/:tenantId/projects/:projectId/access',
    authenticate,
    authorize(membershipStore, 'project:read'),
    (_req, res) => {
      res.json({ data: { authorized: true } });
    }
  );

  instance.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  instance.use(((err, _req, res, _next) => {
    res
      .status(
        err.type === 'entity.parse.failed' ? 400 : err.type === 'entity.too.large' ? 413 : 500
      )
      .json({ error: 'Request failed' });
  }) as express.ErrorRequestHandler);

  return instance;
}

export const app = createApp();

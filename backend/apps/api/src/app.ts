import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import mongoose from 'mongoose';
import { webOrigins } from './config.js';
import { authenticate, setSessionValidator, verifyCsrf } from './shared/security/auth.js';
import { moduleNames } from './modules/index.js';
import { authorize, type MembershipStore } from './shared/security/access.js';
import { membershipStore } from './shared/persistence/membership.js';
import {
  AuthService,
  createAuthRouter,
  defaultAuthService,
} from './modules/auth/index.js';
import { adminRouter } from './modules/admin/presentation/adminRoutes.js';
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
  CoordinationService,
  createAdminArchitecturalDesignRouter,
  createAdminCoordinationRouter,
  createAdminSiteAssessmentRouter,
  createArchitectArchitecturalDesignRouter,
  createArchitectConsultationRouter,
  createArchitectCoordinationRouter,
  createArchitectSiteAssessmentRouter,
  createCustomerArchitecturalDesignRouter,
  createCustomerConsultationRouter,
  createCustomerCoordinationRouter,
  createCustomerSiteAssessmentRouter,
  createDefaultArchitecturalDesignService,
  createDefaultConsultationPlanningService,
  createDefaultCoordinationService,
  createDefaultSiteAssessmentService,
  r01ConsultationDrawingRouter,
  SiteAssessmentService,
} from './modules/consultation-planning/index.js';
import {
  adminContractorSelectionRouter,
  contractorDiscoveryRouter,
  contractorEngagementRouter,
  customerContractorSelectionRouter,
} from './modules/contractor-selection/index.js';
import { quotationContractsRouter } from './modules/quotation-contracts/index.js';
import { governmentApprovalsRouter } from './modules/government-approvals/index.js';
import { materialProcurementRouter } from './modules/material-procurement/index.js';
import { constructionExecutionRouter } from './modules/construction-execution/index.js';
import { qualityInspectionRouter } from './modules/quality-inspection/index.js';
import { interiorDesignRouter } from './modules/interior-design/index.js';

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
      origin: webOrigins,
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
    if (!ready) {
      res.status(503).json({ ready: false, status: 'unready', error: 'Database disconnected' });
      return;
    }
    res.status(200).json({ ready: true, status: 'ready' });
  });

  // Authentication routes (R01 + R02 merged)
  instance.use('/api/v1/auth', createAuthRouter(authService));

  // Organization workspace & membership routes (R02)
  instance.use('/api/v1/organizations', organizationRouter);

  // Architect onboarding & selection routes (R02 canonical + R01 alias paths)
  instance.use(
    '/api/v1/architect-selection',
    createArchitectSelectionDiscoveryRouter(architectSelectionService)
  );
  instance.use(
    '/api/v1/customer/architect-discovery',
    createArchitectSelectionDiscoveryRouter(architectSelectionService)
  );
  instance.use(
    '/api/v1/customer/architect-selection',
    createCustomerSelectionRouter(architectSelectionService)
  );
  instance.use('/api/v1/customer', createCustomerSelectionRouter(architectSelectionService));
  instance.use('/api/v1/onboarding/architect', createArchitectOnboardingRouter(onboardingService));
  instance.use('/api/v1/onboarding/admin', createAdminOnboardingRouter(onboardingService));
  instance.use(
    '/api/v1/architect/selection',
    createArchitectEngagementRouter(architectSelectionService, options.membershipVerifier)
  );
  instance.use('/api/v1/admin/selection', createAdminSelectionRouter(architectSelectionService));

  // Shared M05 Customer Consultation Planning, Site Assessment, Design & Coordination routes (R01 + R02)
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
  instance.use(
    '/api/v1/customer/consultation-planning',
    createCustomerCoordinationRouter(coordinationService)
  );
  instance.use('/api/v1/customer/consultation-planning', r01ConsultationDrawingRouter);

  // Contractor Selection routes (R01 Checkpoint 5)
  instance.use('/api/v1/customer/contractor-discovery', contractorDiscoveryRouter);
  instance.use('/api/v1/customer/contractor-selection', customerContractorSelectionRouter);
  instance.use('/api/v1/contractor/selection', contractorEngagementRouter);
  instance.use('/api/v1/admin/contractor-selection', adminContractorSelectionRouter);

  // M07-M12 Customer Portal domain routes (R01 Checkpoints 7-12)
  instance.use('/api/v1/customer/quotation-contracts', quotationContractsRouter);
  instance.use('/api/v1/customer/government-approvals', governmentApprovalsRouter);
  instance.use('/api/v1/customer/material-procurement', materialProcurementRouter);
  instance.use('/api/v1/customer/construction-execution', constructionExecutionRouter);
  instance.use('/api/v1/customer/quality-inspection', qualityInspectionRouter);
  instance.use('/api/v1/customer/interior-design', interiorDesignRouter);

  // R01 Customer Project Creation, Ownership & Feasibility routes
  instance.use('/api/v1/customer', customerRouter);
  // Legacy consultation alias mounted AFTER canonical R01 customerRouter so GET /customer/projects is not shadowed.
  instance.use('/api/v1/customer', createCustomerConsultationRouter(consultationPlanningService));

  // Architect workspace routes (R02 CP1-9)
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
  instance.use(
    '/api/v1/architect/coordination',
    createArchitectCoordinationRouter(coordinationService)
  );
  instance.use('/api/v1/architect', createArchitectOnboardingRouter(onboardingService));

  // Admin workspace routes (R02 CP1-9 + R01 suspension/reactivation)
  instance.use('/api/v1/admin', createAdminSelectionRouter(architectSelectionService));
  instance.use('/api/v1/admin', createAdminSiteAssessmentRouter(siteAssessmentService));
  instance.use('/api/v1/admin', createAdminArchitecturalDesignRouter(architecturalDesignService));
  instance.use('/api/v1/admin/coordination', createAdminCoordinationRouter(coordinationService));
  instance.use('/api/v1/admin', createAdminOnboardingRouter(onboardingService));
  instance.use('/api/v1/admin', adminRouter);

  instance.get('/api/v1/modules', authenticate, (_req, res) => {
    res.json(
      moduleNames.map((name) => ({
        name,
        status:
          name === 'onboarding' ||
          name === 'project-requirements' ||
          name === 'architect-selection' ||
          name === 'contractor-selection' ||
          name === 'consultation-planning' ||
          name === 'quotation-contracts' ||
          name === 'government-approvals' ||
          name === 'material-procurement' ||
          name === 'construction-execution' ||
          name === 'quality-inspection' ||
          name === 'interior-design'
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

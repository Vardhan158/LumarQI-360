import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import mongoose from 'mongoose';
import { config, webOrigins } from './config.js';
import { authenticate, requireRole } from './shared/security/auth.js';
import { auditAdminRequest } from './modules/admin/infrastructure/adminAuditMiddleware.js';
import { moduleNames } from './modules/index.js';
import { authorize } from './shared/security/access.js';
import { membershipStore } from './shared/persistence/membership.js';
import { authRouter } from './modules/auth/presentation/authRoutes.js';
import { customerRouter } from './modules/customer/presentation/customerRoutes.js';

export const app = express();
app.disable('x-powered-by');
app.use(
  helmet(),
  cors({ origin: webOrigins, credentials: true, exposedHeaders: ['Content-Disposition'] }),
  rateLimit({ windowMs: 60000, limit: 120 }),
  pinoHttp({ redact: ['req.headers.authorization', 'req.headers.cookie'] }),
  express.json({ limit: '128kb' })
);

app.get('/health/live', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/health/ready', (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  if (!ready) {
    res.status(503).json({ status: 'unready', error: 'Database disconnected' });
    return;
  }
  res.json({ status: 'ready' });
});

// Authentication & Identity (R01 Checkpoint 1)
app.use('/api/v1/auth', authRouter);

// Admin routes (Item 008 Account Suspension & Session Revocation)
import { adminRouter } from './modules/admin/presentation/adminRoutes.js';
app.use('/api/v1/admin', authenticate, requireRole('admin'), auditAdminRequest);
app.use('/api/v1/admin', adminRouter);

// Onboarding and Architect Selection routes (R02 Checkpoint 4)
import {
  createDefaultOnboardingService,
  createArchitectOnboardingRouter,
  createAdminOnboardingRouter,
} from './modules/onboarding/index.js';
import {
  createDefaultArchitectSelectionService,
  createCustomerSelectionRouter,
  createArchitectSelectionDiscoveryRouter,
  createArchitectEngagementRouter,
  createAdminSelectionRouter,
} from './modules/architect-selection/index.js';

const onboardingService = createDefaultOnboardingService();
const selectionService = createDefaultArchitectSelectionService(onboardingService);

app.use('/api/v1/onboarding/architect', createArchitectOnboardingRouter(onboardingService));
app.use('/api/v1/onboarding/admin', createAdminOnboardingRouter(onboardingService));
app.use('/api/v1/customer/architect-selection', createCustomerSelectionRouter(selectionService));
app.use('/api/v1/customer/architect-discovery', createArchitectSelectionDiscoveryRouter(selectionService));
app.use('/api/v1/architect/selection', createArchitectEngagementRouter(selectionService));
app.use('/api/v1/admin/selection', createAdminSelectionRouter(selectionService));

// Contractor Selection routes (R01 Checkpoint 5)
import {
  contractorDiscoveryRouter,
  customerContractorSelectionRouter,
  contractorEngagementRouter,
  adminContractorSelectionRouter,
} from './modules/contractor-selection/index.js';

app.use('/api/v1/customer/contractor-discovery', contractorDiscoveryRouter);
app.use('/api/v1/customer/contractor-selection', customerContractorSelectionRouter);
app.use('/api/v1/contractor/selection', contractorEngagementRouter);
app.use('/api/v1/admin/contractor-selection', adminContractorSelectionRouter);

// Consultation & Planning routes (R01 Checkpoint 6)
import { consultationPlanningRouter } from './modules/consultation-planning/index.js';
app.use('/api/v1/customer/consultation-planning', consultationPlanningRouter);

// Quotation & Contract Approval routes (R01 Checkpoint 7)
import { quotationContractsRouter } from './modules/quotation-contracts/index.js';
app.use('/api/v1/customer/quotation-contracts', quotationContractsRouter);

// Government Approval Tracking routes (R01 Checkpoint 8)
import { governmentApprovalsRouter } from './modules/government-approvals/index.js';
app.use('/api/v1/customer/government-approvals', governmentApprovalsRouter);

// Material Procurement Tracking routes (R01 Checkpoint 9)
import { materialProcurementRouter } from './modules/material-procurement/index.js';
app.use('/api/v1/customer/material-procurement', materialProcurementRouter);

// Material Supplier & Quotations/Deliveries (R04 Material Supplier Module)
import { supplierRouter } from './modules/material-supplier/index.js';
app.use('/api/v1/supplier', supplierRouter);

// Construction Execution & Progress Tracking routes (R01 Checkpoint 10)
import { constructionExecutionRouter } from './modules/construction-execution/index.js';
app.use('/api/v1/customer/construction-execution', constructionExecutionRouter);

// Quality Inspection Tracking routes (R01 Checkpoint 11)
import { qualityInspectionRouter } from './modules/quality-inspection/index.js';
app.use('/api/v1/customer/quality-inspection', qualityInspectionRouter);

// Interior Design & Installation routes (R01 Checkpoint 12)
import { interiorDesignRouter } from './modules/interior-design/index.js';
app.use('/api/v1/customer/interior-design', interiorDesignRouter);

// General Customer / Property Owner (R01) routes
app.use('/api/v1/customer', customerRouter);

// Section 9 Proposed API Endpoint Contracts Reconciliation Router
import { createProposedApiRouter } from './modules/proposedApiRoutes.js';
import { consultationPlanningService } from './modules/consultation-planning/index.js';
app.use('/api', createProposedApiRouter(selectionService, onboardingService, consultationPlanningService));

app.get('/api/v1/modules', authenticate, (_req, res) => {
  res.json(moduleNames.map((name) => ({ name, status: 'not-implemented' })));
});

app.get(
  '/api/v1/tenants/:tenantId/projects/:projectId/access',
  authenticate,
  authorize(membershipStore, 'project:read'),
  (_req, res) => {
    res.json({ data: { authorized: true } });
  }
);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use(((err, _req, res, _next) => {
  res
    .status(
      err.type === 'entity.parse.failed' ? 400 : err.type === 'entity.too.large' ? 413 : 500
    )
    .json({ error: 'Request failed' });
}) as express.ErrorRequestHandler);

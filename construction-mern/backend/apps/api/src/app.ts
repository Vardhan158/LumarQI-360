import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import pinoHttp from 'pino-http';
import mongoose from 'mongoose';
import { config } from './config.js';
import { authenticate } from './shared/security/auth.js';
import { moduleNames } from './modules/index.js';
import { authorize } from './shared/security/access.js';
import { membershipStore } from './shared/persistence/membership.js';
import { authRouter } from './modules/auth/presentation/authRoutes.js';

export const app = express();
app.disable('x-powered-by');
app.use(
  helmet(),
  cors({ origin: config.WEB_ORIGIN }),
  rateLimit({ windowMs: 60000, limit: 120 }),
  pinoHttp({ redact: ['req.headers.authorization', 'req.headers.cookie'] }),
  express.json({ limit: '128kb' })
);

app.get('/health/live', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/health/ready', (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ ready });
});

// Authentication routes
app.use('/api/v1/auth', authRouter);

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

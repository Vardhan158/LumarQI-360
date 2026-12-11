import 'dotenv/config';
import path from 'node:path';
import { z } from 'zod';

export const config = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    MONGO_URI: z
      .string()
      .min(1)
      .default(
        'mongodb+srv://harshavardhandevang_db_user:WidTX3FijxB03ePR@cluster0.rtgs8it.mongodb.net/exam-portal'
      ),
    WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
    JWT_SECRET: z.string().min(1).default('super-secret-jwt-key-construction-mern-2025'),
    OTP_SECRET: z.string().min(1).default('super-secret-otp-key-construction-mern-2025'),
    OTP_TTL_MINUTES: z.coerce.number().int().positive().default(10),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
    SESSION_TTL_HOURS: z.coerce.number().int().positive().default(24),
    APPROVED_IDP_PROVIDERS: z.string().default('oidc,google,microsoft'),
    DEV_OTP_PREVIEW: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => v === 'true'),
    OIDC_ISSUER: z.string().url().optional(),
    OIDC_AUDIENCE: z.string().min(1).optional(),
    OIDC_JWKS_URI: z.string().url().optional(),
    UPLOAD_DIR: z
      .string()
      .min(1)
      .default(path.resolve(process.cwd(), 'uploads/architect-credentials')),
    MAX_DOCUMENT_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
  })
  .parse(process.env);

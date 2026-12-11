import 'dotenv/config';
import { z } from 'zod';

export const config = z
  .object({
    PORT: z.coerce.number().int().positive().default(4000),
    MONGO_URI: z
      .string()
      .min(1)
      .default(
        'mongodb+srv://harshavardhandevang_db_user:WidTX3FijxB03ePR@cluster0.rtgs8it.mongodb.net/exam-portal'
      ),
    WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
    JWT_SECRET: z.string().min(1).default('super-secret-jwt-key-construction-mern-2025'),
    OIDC_ISSUER: z.string().url().optional(),
    OIDC_AUDIENCE: z.string().min(1).optional(),
    OIDC_JWKS_URI: z.string().url().optional(),
  })
  .parse(process.env);

import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { RequestHandler } from 'express';
import { config } from '../../config.js';
import { verifyJwtToken } from '../../modules/auth/infrastructure/authUtils.js';

let jwksKeys: ReturnType<typeof createRemoteJWKSet> | null = null;
if (config.OIDC_JWKS_URI) {
  try {
    jwksKeys = createRemoteJWKSet(new URL(config.OIDC_JWKS_URI));
  } catch {
    jwksKeys = null;
  }
}

export const authenticate: RequestHandler = async (req, res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) {
    res.sendStatus(401);
    return;
  }

  // 1. Try local JWT token verification
  try {
    const payload = await verifyJwtToken(token);
    if (payload && payload.sub) {
      res.locals.subject = payload.sub;
      res.locals.user = payload;
      next();
      return;
    }
  } catch {
    // Continue to OIDC fallback if local JWT fails
  }

  // 2. Fallback to OIDC verification if JWKS URI & Issuer are configured
  if (jwksKeys && config.OIDC_ISSUER && config.OIDC_AUDIENCE) {
    try {
      const { payload } = await jwtVerify(token, jwksKeys, {
        issuer: config.OIDC_ISSUER,
        audience: config.OIDC_AUDIENCE,
        algorithms: ['RS256'],
      });
      if (!payload.sub || !payload.exp) {
        res.sendStatus(401);
        return;
      }
      res.locals.subject = payload.sub;
      next();
      return;
    } catch {
      res.sendStatus(401);
      return;
    }
  }

  res.sendStatus(401);
};

import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { RequestHandler } from 'express';
import { config } from '../../config.js';
import { verifyJwtToken } from '../../modules/auth/infrastructure/authUtils.js';
import type { AccountStatus, SessionTokenClaims, UserRole } from '../../modules/auth/domain/types.js';

export interface AuthenticatedPrincipal {
  sub: string;
  jti: string;
  email: string;
  name: string;
  role: UserRole;
  status: AccountStatus;
}

export type SessionValidator = (
  claims: SessionTokenClaims
) => Promise<AuthenticatedPrincipal | null>;

let activeSessionValidator: SessionValidator | null = null;

export function setSessionValidator(validator: SessionValidator | null): void {
  activeSessionValidator = validator;
}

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
    const claims = await verifyJwtToken(token);
    if (claims && claims.sub) {
      if (activeSessionValidator) {
        const principal = await activeSessionValidator(claims);
        if (!principal) {
          res.status(401).json({
            error: 'Session revoked, expired, or account is not active',
            code: 'SESSION_REVOKED',
          });
          return;
        }
        res.locals.subject = principal.sub;
        res.locals.sessionId = principal.jti;
        res.locals.role = principal.role;
        res.locals.user = principal;
        next();
        return;
      }

      res.locals.subject = claims.sub;
      res.locals.sessionId = claims.jti;
      res.locals.role = claims.role;
      res.locals.user = {
        sub: claims.sub,
        jti: claims.jti,
        email: claims.email,
        name: claims.name,
        role: claims.role,
        status: 'active',
      } satisfies AuthenticatedPrincipal;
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

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (_req, res, next) => {
    const user = res.locals.user as AuthenticatedPrincipal | undefined;
    if (!user || user.status !== 'active') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!allowedRoles.includes(user.role)) {
      res.status(403).json({
        error: 'Forbidden: insufficient permissions for this action',
        code: 'UNAUTHORIZED_ROLE_ESCALATION',
      });
      return;
    }
    res.locals.role = user.role;
    next();
  };
}

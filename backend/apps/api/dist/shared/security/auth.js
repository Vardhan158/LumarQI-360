import { createRemoteJWKSet, jwtVerify } from 'jose';
import { config } from '../../config.js';
import { isTokenRevoked, parseCookies, verifyJwtToken, } from '../../modules/auth/infrastructure/authUtils.js';
export const AUTH_COOKIE_NAME = 'auth_token';
export const CSRF_COOKIE_NAME = 'XSRF-TOKEN';
const CSRF_EXEMPT_PATHS = new Set([
    '/api/v1/auth/login',
    '/api/v1/auth/register',
    '/api/v1/auth/register/customer',
    '/api/v1/auth/architect/register',
    '/api/v1/auth/verify-otp',
    '/api/v1/auth/verify-account',
    '/api/v1/auth/resend-otp',
    '/api/v1/auth/forgot-password',
    '/api/v1/auth/reset-password',
    '/api/v1/auth/idp/architect',
]);
let activeSessionValidator = null;
export function setSessionValidator(validator) {
    activeSessionValidator = validator;
}
let jwksKeys = null;
if (config.OIDC_JWKS_URI) {
    try {
        jwksKeys = createRemoteJWKSet(new URL(config.OIDC_JWKS_URI));
    }
    catch {
        jwksKeys = null;
    }
}
export const verifyCsrf = (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        next();
        return;
    }
    if (CSRF_EXEMPT_PATHS.has(req.path)) {
        next();
        return;
    }
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[AUTH_COOKIE_NAME]) {
        const cookieCsrf = cookies[CSRF_COOKIE_NAME];
        const headerCsrf = (req.headers['x-csrf-token'] || req.headers['x-xsrf-token']);
        if (!cookieCsrf || !headerCsrf || headerCsrf !== cookieCsrf) {
            res.status(403).json({
                error: 'CSRF token validation failed',
                code: 'CSRF_TOKEN_INVALID',
            });
            return;
        }
    }
    next();
};
export const authenticate = async (req, res, next) => {
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[AUTH_COOKIE_NAME];
    const headerToken = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    const token = cookieToken || headerToken;
    if (!token) {
        res.sendStatus(401);
        return;
    }
    // 1. Try local JWT token verification
    try {
        const claims = await verifyJwtToken(token);
        if (claims && claims.sub) {
            if (await isTokenRevoked(token, claims.sub)) {
                res.status(401).json({
                    error: 'Session has been revoked. Please sign in again.',
                    code: 'SESSION_REVOKED',
                });
                return;
            }
            if (activeSessionValidator) {
                const principal = await activeSessionValidator(claims);
                if (!principal) {
                    res.status(401).json({
                        error: 'Session revoked, expired, or account is not active',
                        code: 'SESSION_REVOKED',
                    });
                    return;
                }
                res.locals.token = token;
                res.locals.subject = principal.sub;
                res.locals.sessionId = principal.jti;
                res.locals.role = principal.role;
                res.locals.user = principal;
                next();
                return;
            }
            res.locals.token = token;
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
            };
            next();
            return;
        }
    }
    catch {
        if (token.split('.').length === 3) {
            res.sendStatus(401);
            return;
        }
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
            if (await isTokenRevoked(token, payload.sub)) {
                res.status(401).json({ error: 'Session has been revoked. Please sign in again.' });
                return;
            }
            res.locals.token = token;
            res.locals.subject = payload.sub;
            next();
            return;
        }
        catch {
            res.sendStatus(401);
            return;
        }
    }
    res.sendStatus(401);
};
export function requireRole(...allowedRoles) {
    return (_req, res, next) => {
        const user = res.locals.user;
        if (!user || user.status !== 'active') {
            res.status(401).json({ error: 'Authentication required' });
            return;
        }
        if (!allowedRoles.includes(user.role)) {
            res.status(403).json({
                error: `Forbidden: insufficient permissions for this action. Requires ${allowedRoles.join(' or ')} role privileges`,
                code: 'UNAUTHORIZED_ROLE_ESCALATION',
            });
            return;
        }
        res.locals.role = user.role;
        next();
    };
}

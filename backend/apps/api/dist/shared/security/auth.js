import { createRemoteJWKSet, jwtVerify } from 'jose';
import { config } from '../../config.js';
import { verifyJwtToken, parseCookies, isTokenRevoked } from '../../modules/auth/infrastructure/authUtils.js';
import { User } from '../../modules/auth/domain/User.js';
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
    const cookies = parseCookies(req.headers.cookie);
    const cookieCsrf = cookies['XSRF-TOKEN'];
    const headerCsrf = (req.headers['x-csrf-token'] || req.headers['x-xsrf-token']);
    // If request uses cookie authentication, enforce double-submit CSRF token header check
    if (cookies.auth_token) {
        if (!headerCsrf || (cookieCsrf && headerCsrf !== cookieCsrf)) {
            res.status(403).json({ error: 'CSRF token validation failed' });
            return;
        }
    }
    next();
};
export const requireRole = (...allowedRoles) => {
    return async (req, res, next) => {
        const userId = res.locals.subject;
        if (!userId) {
            res.status(401).json({ error: 'Authentication required' });
            return;
        }
        // Retrieve live role directly from database to prevent token claim manipulation
        const dbUser = await User.findById(userId).select('role status');
        if (!dbUser) {
            res.status(401).json({ error: 'User account not found' });
            return;
        }
        if (dbUser.status === 'suspended') {
            res.status(403).json({ error: 'Account is suspended. Access denied.' });
            return;
        }
        if (!allowedRoles.includes(dbUser.role)) {
            res.status(403).json({ error: `Access denied: Requires ${allowedRoles.join(' or ')} role privileges` });
            return;
        }
        res.locals.role = dbUser.role;
        next();
    };
};
export const authenticate = async (req, res, next) => {
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies.auth_token;
    const headerToken = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    const token = cookieToken || headerToken;
    if (!token) {
        res.status(401).json({ error: 'Authentication required' });
        return;
    }
    // 1. Try local JWT token verification
    try {
        const payload = await verifyJwtToken(token);
        if (payload && payload.sub) {
            // Check backend session revocation (blacklisted tokens or user-wide revocation)
            if (await isTokenRevoked(token, payload.sub)) {
                res.status(401).json({ error: 'Session has been revoked. Please sign in again.' });
                return;
            }
            // Check real-time database account status
            const dbUser = await User.findById(payload.sub).select('status role');
            if (dbUser && dbUser.status === 'suspended') {
                res.status(403).json({ error: 'Account is suspended. Access denied.' });
                return;
            }
            res.locals.token = token;
            res.locals.subject = payload.sub;
            res.locals.user = {
                ...payload,
                role: dbUser ? dbUser.role : payload.role,
                status: dbUser ? dbUser.status : 'active',
            };
            next();
            return;
        }
    }
    catch {
        // A three-part JWT is always treated as a local token first. A failed
        // signature must not be reinterpreted as a token from another issuer.
        if (token.split('.').length === 3) {
            res.status(401).json({ error: 'Unauthorized' });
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
                res.status(401).json({ error: 'Unauthorized' });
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
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }
    }
    res.status(401).json({ error: 'Unauthorized' });
};

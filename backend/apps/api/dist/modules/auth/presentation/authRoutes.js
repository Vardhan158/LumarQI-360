import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../../../config.js';
import { AUTH_COOKIE_NAME, authenticate, CSRF_COOKIE_NAME, requireRole, } from '../../../shared/security/auth.js';
import { ConsoleOtpDeliveryService, HmacOtpCrypto, JoseTokenService, OidcIdpVerifier, parseCookies, ScryptPasswordHasher, } from '../infrastructure/authUtils.js';
import { AuthService } from '../application/AuthService.js';
import { AuthDomainError } from '../domain/errors.js';
import { MongooseAuthAuditRepository, MongooseOtpChallengeRepository, MongooseSessionRepository, MongooseUserRepository, } from '../infrastructure/repositories/MongooseAuthRepositories.js';
const architectProfileSchema = z
    .object({
    licenseNumber: z.string().trim().min(2).max(64).optional(),
    firmName: z.string().trim().min(2).max(120).optional(),
    specialization: z.string().trim().min(2).max(120).optional(),
    yearsOfExperience: z.coerce.number().int().min(0).max(80).optional(),
})
    .optional();
const architectRegisterSchema = z.object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
    email: z.string().trim().email('Invalid email address'),
    mobileNumber: z.string().trim().min(8, 'Valid mobile number is required'),
    password: z.string().optional(),
    confirmPassword: z.string().optional(),
    verificationChannel: z.enum(['email', 'mobile']).optional(),
    architectProfile: architectProfileSchema,
    provider: z.string().trim().optional(),
    idToken: z.string().trim().optional(),
    role: z.unknown().optional(),
    status: z.unknown().optional(),
    emailVerified: z.unknown().optional(),
    mobileVerified: z.unknown().optional(),
    tokenVersion: z.unknown().optional(),
});
const standardRegisterSchema = z
    .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters'),
    email: z.string().trim().email('Invalid email address'),
    mobileNumber: z.string().trim().optional(),
    phone: z.string().trim().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().optional(),
    verificationChannel: z.enum(['email', 'mobile']).optional(),
    role: z.unknown().optional(),
    status: z.unknown().optional(),
    emailVerified: z.unknown().optional(),
    mobileVerified: z.unknown().optional(),
    tokenVersion: z.unknown().optional(),
})
    .transform((data) => ({
    ...data,
    mobileNumber: data.mobileNumber ?? data.phone,
}));
const idpArchitectSchema = z.object({
    provider: z.string().trim().min(2, 'Identity provider is required'),
    idToken: z.string().trim().min(10, 'Identity token is required'),
    mobileNumber: z.string().trim().optional(),
    name: z.string().trim().optional(),
    architectProfile: architectProfileSchema,
});
const verifyOtpSchema = z
    .object({
    email: z.string().trim().email('Invalid email address').optional(),
    mobileNumber: z.string().trim().min(8, 'Invalid mobile number').optional(),
    channel: z.enum(['email', 'mobile']).default('email'),
    otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code').optional(),
    otpCode: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code').optional(),
})
    .refine((data) => Boolean(data.email || data.mobileNumber), {
    message: 'Email or mobile number is required',
})
    .refine((data) => Boolean(data.otp || data.otpCode), {
    message: 'OTP must be a 6-digit code',
})
    .transform((data) => ({
    email: data.email,
    mobileNumber: data.mobileNumber,
    channel: data.channel,
    otp: (data.otp ?? data.otpCode),
}));
const resendOtpSchema = z
    .object({
    email: z.string().trim().email('Invalid email address').optional(),
    mobileNumber: z.string().trim().min(8, 'Invalid mobile number').optional(),
    channel: z.enum(['email', 'mobile']).default('email'),
    purpose: z.enum(['registration_verify', 'password_reset']).optional(),
})
    .refine((data) => Boolean(data.email || data.mobileNumber), {
    message: 'Email or mobile number is required',
});
const loginSchema = z
    .object({
    identifier: z.string().trim().min(3).optional(),
    email: z.string().trim().email('Invalid email address').optional(),
    mobileNumber: z.string().trim().min(8).optional(),
    password: z.string().min(1, 'Password is required'),
})
    .refine((data) => Boolean(data.identifier || data.email || data.mobileNumber), {
    message: 'Email or mobile number is required',
});
const forgotPasswordSchema = z
    .object({
    identifier: z.string().trim().min(3).optional(),
    email: z.string().trim().email().optional(),
    mobileNumber: z.string().trim().min(8).optional(),
    channel: z.enum(['email', 'mobile']).default('email'),
})
    .refine((data) => Boolean(data.identifier || data.email || data.mobileNumber), {
    message: 'Email or mobile number is required',
});
const resetPasswordSchema = z
    .object({
    identifier: z.string().trim().min(3).optional(),
    email: z.string().trim().email().optional(),
    mobileNumber: z.string().trim().min(8).optional(),
    channel: z.enum(['email', 'mobile']).default('email'),
    otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code').optional(),
    otpCode: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code').optional(),
    newPassword: z.string().min(8, 'New password must be at least 8 characters'),
    confirmPassword: z.string().min(8, 'Password confirmation is required').optional(),
})
    .refine((data) => Boolean(data.identifier || data.email || data.mobileNumber), {
    message: 'Email or mobile number is required',
})
    .refine((data) => Boolean(data.otp || data.otpCode), {
    message: 'OTP must be a 6-digit code',
})
    .transform((data) => ({
    identifier: data.identifier,
    email: data.email,
    mobileNumber: data.mobileNumber,
    channel: data.channel,
    otp: (data.otp ?? data.otpCode),
    newPassword: data.newPassword,
    confirmPassword: data.confirmPassword ?? data.newPassword,
}));
const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters'),
    confirmPassword: z.string().min(8, 'Password confirmation is required'),
});
const updateProfileSchema = z.object({
    name: z.string().trim().min(2).optional(),
    architectProfile: architectProfileSchema,
    role: z.unknown().optional(),
    status: z.unknown().optional(),
    emailVerified: z.unknown().optional(),
    mobileVerified: z.unknown().optional(),
    tokenVersion: z.unknown().optional(),
});
const updateCustomerProfileSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').optional(),
    phone: z.string().trim().optional(),
    mobileNumber: z.string().trim().optional(),
    email: z.string().trim().email().optional(),
    role: z.unknown().optional(),
    status: z.unknown().optional(),
    emailVerified: z.unknown().optional(),
    mobileVerified: z.unknown().optional(),
    tokenVersion: z.unknown().optional(),
    isVerified: z.unknown().optional(),
    permissions: z.unknown().optional(),
    ownerId: z.unknown().optional(),
});
const verifyPhoneUpdateSchema = z.object({
    otp: z.string().trim().regex(/^\d{6}$/, 'Verification code must be a 6-digit OTP').optional(),
    otpCode: z.string().trim().regex(/^\d{6}$/, 'Verification code must be a 6-digit OTP').optional(),
});
const updateStatusSchema = z.object({
    status: z.enum(['pending_verification', 'active', 'suspended', 'deactivated']),
    reason: z.string().trim().max(300).optional(),
});
const assignRoleSchema = z.object({
    role: z.enum(['client', 'contractor', 'architect', 'admin']),
});
function getRequestContext(req) {
    return {
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
    };
}
function issueAuthCookies(res, token) {
    const isProd = config.NODE_ENV === 'production';
    const maxAgeMs = Math.max(1, config.SESSION_TTL_HOURS) * 60 * 60 * 1000;
    const csrfToken = randomBytes(24).toString('hex');
    const sameSite = isProd ? 'none' : 'lax';
    res.cookie(AUTH_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite,
        secure: isProd,
        path: '/',
        maxAge: maxAgeMs,
    });
    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
        httpOnly: false,
        sameSite,
        secure: isProd,
        path: '/',
        maxAge: maxAgeMs,
    });
    return csrfToken;
}
function ensureCsrfCookie(req, res) {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[CSRF_COOKIE_NAME]) {
        return cookies[CSRF_COOKIE_NAME];
    }
    const isProd = config.NODE_ENV === 'production';
    const sameSite = isProd ? 'none' : 'lax';
    const csrfToken = randomBytes(24).toString('hex');
    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
        httpOnly: false,
        sameSite,
        secure: isProd,
        path: '/',
        maxAge: Math.max(1, config.SESSION_TTL_HOURS) * 60 * 60 * 1000,
    });
    return csrfToken;
}
function clearAuthCookies(res) {
    const isProd = config.NODE_ENV === 'production';
    const sameSite = isProd ? 'none' : 'lax';
    res.clearCookie(AUTH_COOKIE_NAME, { httpOnly: true, sameSite, secure: isProd, path: '/' });
    res.clearCookie(CSRF_COOKIE_NAME, { httpOnly: false, sameSite, secure: isProd, path: '/' });
}
function handleAuthError(res, err, fallbackMessage) {
    if (err instanceof AuthDomainError) {
        res.status(err.statusCode).json({
            error: err.message,
            code: err.code,
            ...(err.details ? { details: err.details } : {}),
        });
        return;
    }
    const message = err instanceof Error ? err.message : fallbackMessage;
    res.status(500).json({ error: message });
}
export function createDefaultAuthService() {
    const approvedProviders = config.APPROVED_IDP_PROVIDERS.split(',')
        .map((p) => p.trim().toLowerCase())
        .filter(Boolean);
    return new AuthService(new MongooseUserRepository(), new MongooseOtpChallengeRepository(), new MongooseSessionRepository(), new MongooseAuthAuditRepository(), new ScryptPasswordHasher(), new HmacOtpCrypto(), new JoseTokenService(), new OidcIdpVerifier(approvedProviders), new ConsoleOtpDeliveryService(), {
        otpTtlMinutes: config.OTP_TTL_MINUTES,
        otpMaxAttempts: config.OTP_MAX_ATTEMPTS,
        sessionTtlHours: config.SESSION_TTL_HOURS,
        exposeDevOtp: config.NODE_ENV === 'development' ||
            (config.NODE_ENV !== 'production' && config.DEV_OTP_PREVIEW === true),
    });
}
export function createAuthRouter(authService) {
    const router = Router();
    // POST /api/v1/auth/architect/register
    router.post('/architect/register', async (req, res) => {
        try {
            const parsed = architectRegisterSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const result = await authService.registerArchitect(parsed.data, getRequestContext(req));
            res.status(201).json({
                status: 'success',
                message: 'Architect registered. Please complete OTP verification to activate your account.',
                user: result.user,
                verification: result.verification,
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Architect registration failed');
        }
    });
    // POST /api/v1/auth/register
    router.post('/register', async (req, res) => {
        try {
            const parsed = standardRegisterSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const result = await authService.registerStandardUser(parsed.data, getRequestContext(req));
            res.status(201).json({
                status: 'success',
                message: 'Account registered. Please complete OTP verification.',
                requireVerification: true,
                email: result.user.email,
                user: result.user,
                verification: result.verification,
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Registration failed');
        }
    });
    // POST /api/v1/auth/register/customer (R01 alias; forces client role)
    router.post('/register/customer', async (req, res) => {
        try {
            const parsed = standardRegisterSchema.safeParse({ ...req.body, role: undefined });
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const result = await authService.registerStandardUser(parsed.data, getRequestContext(req));
            res.status(201).json({
                status: 'success',
                message: 'Account registered. Please complete OTP verification.',
                requireVerification: true,
                email: result.user.email,
                user: result.user,
                verification: result.verification,
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Customer registration failed');
        }
    });
    // POST /api/v1/auth/idp/architect
    router.post('/idp/architect', async (req, res) => {
        try {
            const parsed = idpArchitectSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const result = await authService.authenticateWithIdpArchitect(parsed.data, getRequestContext(req));
            if (result.requiresVerification) {
                res.status(201).json({
                    status: 'success',
                    requiresVerification: true,
                    message: 'Architect identity verified. Please complete mobile OTP verification.',
                    user: result.user,
                    verification: result.verification,
                });
                return;
            }
            const csrfToken = issueAuthCookies(res, result.session.token);
            res.status(200).json({
                status: 'success',
                requiresVerification: false,
                message: 'Identity provider authentication successful',
                csrfToken,
                sessionId: result.session.sessionId,
                user: result.session.user,
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Identity provider authentication failed');
        }
    });
    const handleVerifyOtp = async (req, res) => {
        try {
            const parsed = verifyOtpSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const session = await authService.verifyOtp(parsed.data, getRequestContext(req));
            const csrfToken = issueAuthCookies(res, session.token);
            res.status(200).json({
                status: 'success',
                message: 'OTP verified and account activated',
                csrfToken,
                sessionId: session.sessionId,
                user: session.user,
            });
        }
        catch (err) {
            handleAuthError(res, err, 'OTP verification failed');
        }
    };
    // POST /api/v1/auth/verify-otp & R01 alias /verify-account
    router.post('/verify-otp', handleVerifyOtp);
    router.post('/verify-account', handleVerifyOtp);
    // POST /api/v1/auth/resend-otp
    router.post('/resend-otp', async (req, res) => {
        try {
            const parsed = resendOtpSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const verification = await authService.resendOtp(parsed.data, getRequestContext(req));
            res.status(200).json({
                status: 'success',
                message: 'A fresh OTP has been dispatched',
                verification,
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Failed to resend OTP');
        }
    });
    // POST /api/v1/auth/login
    router.post('/login', async (req, res) => {
        try {
            const parsed = loginSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const identifier = parsed.data.identifier ?? parsed.data.email ?? parsed.data.mobileNumber ?? '';
            const session = await authService.login({ identifier, password: parsed.data.password }, getRequestContext(req));
            const csrfToken = issueAuthCookies(res, session.token);
            res.status(200).json({
                status: 'success',
                message: 'Login successful',
                csrfToken,
                sessionId: session.sessionId,
                user: session.user,
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Login failed');
        }
    });
    // POST /api/v1/auth/logout
    router.post('/logout', authenticate, async (req, res) => {
        try {
            const userId = res.locals.subject;
            const sessionId = res.locals.sessionId || '';
            await authService.logout(sessionId, userId, getRequestContext(req));
            clearAuthCookies(res);
            res.status(200).json({ status: 'success', message: 'Signed out successfully' });
        }
        catch (err) {
            handleAuthError(res, err, 'Logout failed');
        }
    });
    // POST /api/v1/auth/logout-all
    router.post('/logout-all', authenticate, async (req, res) => {
        try {
            const userId = res.locals.subject;
            const revokedCount = await authService.logoutAll(userId, getRequestContext(req));
            clearAuthCookies(res);
            res.status(200).json({
                status: 'success',
                message: 'All sessions revoked',
                revokedCount,
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Failed to revoke sessions');
        }
    });
    // POST /api/v1/auth/forgot-password
    router.post('/forgot-password', async (req, res) => {
        try {
            const parsed = forgotPasswordSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const identifier = parsed.data.identifier ?? parsed.data.email ?? parsed.data.mobileNumber ?? '';
            const result = await authService.forgotPassword({ identifier, channel: parsed.data.channel }, getRequestContext(req));
            res.status(200).json({
                status: 'success',
                message: result.message,
                ...(result.verification ? { verification: result.verification } : {}),
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Password recovery request failed');
        }
    });
    // POST /api/v1/auth/reset-password
    router.post('/reset-password', async (req, res) => {
        try {
            const parsed = resetPasswordSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const identifier = parsed.data.identifier ?? parsed.data.email ?? parsed.data.mobileNumber ?? '';
            await authService.resetPassword({
                identifier,
                channel: parsed.data.channel,
                otp: parsed.data.otp,
                newPassword: parsed.data.newPassword,
                confirmPassword: parsed.data.confirmPassword,
            }, getRequestContext(req));
            res.status(200).json({
                status: 'success',
                message: 'Password reset successful. Please sign in with your new password.',
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Password reset failed');
        }
    });
    // POST /api/v1/auth/change-password
    router.post('/change-password', authenticate, async (req, res) => {
        try {
            const parsed = changePasswordSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const userId = res.locals.subject;
            await authService.changePassword(userId, parsed.data, getRequestContext(req));
            clearAuthCookies(res);
            res.status(200).json({
                status: 'success',
                message: 'Password updated. All active sessions have been revoked.',
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Failed to change password');
        }
    });
    // GET /api/v1/auth/me
    router.get('/me', authenticate, async (req, res) => {
        try {
            const userId = res.locals.subject;
            const user = await authService.getProfile(userId);
            const csrfToken = ensureCsrfCookie(req, res);
            res.status(200).json({ status: 'success', user, csrfToken });
        }
        catch (err) {
            handleAuthError(res, err, 'Failed to fetch user profile');
        }
    });
    // PATCH /api/v1/auth/me
    router.patch('/me', authenticate, async (req, res) => {
        try {
            const parsed = updateProfileSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const userId = res.locals.subject;
            const user = await authService.updateProfile(userId, parsed.data, getRequestContext(req));
            res.status(200).json({ status: 'success', user });
        }
        catch (err) {
            handleAuthError(res, err, 'Failed to update profile');
        }
    });
    // PUT /api/v1/auth/me (R01 Customer Profile Update with mobile OTP verification)
    router.put('/me', authenticate, async (req, res) => {
        try {
            const parsed = updateCustomerProfileSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const userId = res.locals.subject;
            const result = await authService.updateProfileWithPhoneVerification(userId, {
                name: parsed.data.name,
                phone: parsed.data.phone ?? parsed.data.mobileNumber,
                email: parsed.data.email,
                role: parsed.data.role,
                status: parsed.data.status,
                emailVerified: parsed.data.emailVerified,
                mobileVerified: parsed.data.mobileVerified,
                tokenVersion: parsed.data.tokenVersion,
                isVerified: parsed.data.isVerified,
                permissions: parsed.data.permissions,
                ownerId: parsed.data.ownerId,
            }, getRequestContext(req));
            res.status(200).json({
                status: 'success',
                requireVerification: result.requireVerification,
                message: result.requireVerification
                    ? 'Verification OTP sent to your new mobile number. Your registered mobile number remains unchanged until verified.'
                    : 'Profile details updated successfully',
                pendingPhone: result.pendingPhone,
                user: result.user,
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Failed to update user profile');
        }
    });
    // POST /api/v1/auth/verify-phone-update (R01 confirm pending mobile number)
    router.post('/verify-phone-update', authenticate, async (req, res) => {
        try {
            const parsed = verifyPhoneUpdateSchema.safeParse(req.body);
            if (!parsed.success || (!parsed.data.otp && !parsed.data.otpCode)) {
                res.status(400).json({ error: 'Verification code must be a 6-digit OTP' });
                return;
            }
            const userId = res.locals.subject;
            const otp = (parsed.data.otp ?? parsed.data.otpCode);
            const user = await authService.verifyPhoneUpdate(userId, otp, getRequestContext(req));
            res.status(200).json({
                status: 'success',
                message: 'Mobile number verified and updated successfully.',
                user,
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Mobile verification failed');
        }
    });
    // GET /api/v1/auth/sessions
    router.get('/sessions', authenticate, async (_req, res) => {
        try {
            const userId = res.locals.subject;
            const sessions = await authService.listActiveSessions(userId);
            res.status(200).json({ status: 'success', sessions });
        }
        catch (err) {
            handleAuthError(res, err, 'Failed to load sessions');
        }
    });
    // GET /api/v1/auth/admin/users
    router.get('/admin/users', authenticate, requireRole('admin'), async (req, res) => {
        try {
            const actorId = res.locals.subject;
            const filterSchema = z.object({
                role: z.enum(['client', 'contractor', 'architect', 'admin']).optional(),
                status: z.enum(['pending_verification', 'active', 'suspended', 'deactivated']).optional(),
            });
            const parsed = filterSchema.safeParse(req.query);
            const users = await authService.listAccounts(actorId, parsed.success ? parsed.data : undefined, getRequestContext(req));
            res.status(200).json({ status: 'success', users });
        }
        catch (err) {
            handleAuthError(res, err, 'Failed to list users');
        }
    });
    // PATCH /api/v1/auth/admin/users/:userId/status
    router.patch('/admin/users/:userId/status', authenticate, requireRole('admin'), async (req, res) => {
        try {
            const parsed = updateStatusSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const actorId = res.locals.subject;
            const targetUserId = String(req.params.userId);
            const result = await authService.updateAccountStatus(actorId, targetUserId, parsed.data.status, parsed.data.reason, getRequestContext(req));
            res.status(200).json({
                status: 'success',
                message: `Account status updated to ${parsed.data.status}`,
                user: result.user,
                revokedSessions: result.revokedSessions,
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Failed to update account status');
        }
    });
    // PATCH /api/v1/auth/admin/users/:userId/role
    router.patch('/admin/users/:userId/role', authenticate, requireRole('admin'), async (req, res) => {
        try {
            const parsed = assignRoleSchema.safeParse(req.body);
            if (!parsed.success) {
                res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(', ') });
                return;
            }
            const actorId = res.locals.subject;
            const targetUserId = String(req.params.userId);
            const user = await authService.assignRole(actorId, targetUserId, parsed.data.role, getRequestContext(req));
            res.status(200).json({
                status: 'success',
                message: `Role assigned to ${parsed.data.role}`,
                user,
            });
        }
        catch (err) {
            handleAuthError(res, err, 'Failed to assign role');
        }
    });
    return router;
}
export const defaultAuthService = createDefaultAuthService();
export const authRouter = createAuthRouter(defaultAuthService);

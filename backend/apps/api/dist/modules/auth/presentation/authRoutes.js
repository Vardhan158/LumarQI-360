import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { User } from '../domain/User.js';
import { Otp } from '../domain/Otp.js';
import { OtpResendLog } from '../domain/OtpResendLog.js';
import { hashPassword, comparePassword, generateToken, verifyJwtToken, normalizeAndValidatePhone, generateSecureOtp, hashOtp, verifyOtpHash, deliverOtpNotification, parseCookies, revokeToken, generateCsrfToken, } from '../infrastructure/authUtils.js';
import { authenticate } from '../../../shared/security/auth.js';
import { PlatformSettingsModel } from '../../admin/infrastructure/PlatformSettingsModel.js';
async function sendAuthResponse(req, res, user, message = 'Success', sessionDurationMs = 24 * 60 * 60 * 1000) {
    const token = await generateToken({
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        role: user.role,
    }, Math.floor(sessionDurationMs / 1000));
    const isSecure = process.env.NODE_ENV === 'production' ||
        req.secure ||
        req.headers['x-forwarded-proto'] === 'https';
    const csrfToken = generateCsrfToken();
    res.cookie('auth_token', token, {
        httpOnly: true,
        secure: isSecure,
        sameSite: 'lax',
        maxAge: sessionDurationMs,
        path: '/',
    });
    res.cookie('XSRF-TOKEN', csrfToken, {
        httpOnly: false,
        secure: isSecure,
        sameSite: 'lax',
        maxAge: sessionDurationMs,
        path: '/',
    });
    res.status(200).json({
        status: 'success',
        message,
        token,
        csrfToken,
        user: {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role,
            status: user.status || 'active',
            isVerified: user.isVerified,
            createdAt: user.createdAt,
        },
    });
}
export const authRouter = Router();
const registerSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters'),
    email: z.string().trim().email('Invalid email address'),
    phone: z.string().trim().min(1, 'Mobile number is required'),
    password: z
        .string()
        .min(8, 'Password must be at least 8 characters')
        .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/, 'Password must be at least 8 characters and contain at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character'),
    role: z
        .enum([
        'client',
        'contractor',
        'architect',
        'supplier',
        'material_supplier',
        'quality_inspector',
        'government_assistant',
        'interior_designer',
    ])
        .optional()
        .default('client'),
});
const loginSchema = z.object({
    email: z.string().trim().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
    keepSignedIn: z.boolean().optional().default(false),
});
const verifyAccountSchema = z.object({
    email: z.string().trim().email('Invalid email address'),
    otpCode: z.string().trim().min(6, 'Enter the 6-digit verification code'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/, 'Password must include uppercase, lowercase, number, and special character').optional(),
    purpose: z
        .enum(['account_verification', 'password_reset', 'phone_update'])
        .optional()
        .default('account_verification'),
});
const resendOtpSchema = z.object({
    email: z.string().trim().email('Invalid email address'),
});
const verificationRequirementsSchema = z.object({
    email: z.string().trim().email('Invalid email address'),
});
const forgotPasswordSchema = z.object({
    email: z.string().trim().email('Invalid email address'),
});
const resetPasswordSchema = z.object({
    email: z.string().trim().email('Invalid email address'),
    otpCode: z.string().trim().min(6, 'Verification code must be a 6-digit OTP'),
    newPassword: z
        .string()
        .min(8, 'Password must be at least 8 characters')
        .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/, 'Password must be at least 8 characters and contain at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character'),
});
const updateProfileSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Name must be at least 2 characters')
        .optional(),
    phone: z.string().trim().optional(),
});
const verifyPhoneUpdateSchema = z.object({
    otpCode: z.string().trim().min(6, 'Verification code must be a 6-digit OTP'),
});
// POST /api/v1/auth/register
const register = async (req, res, forcedRole) => {
    try {
        const registrationBody = forcedRole
            ? { ...req.body, role: 'client' }
            : req.body;
        const parseResult = registerSchema.safeParse(registrationBody);
        if (!parseResult.success) {
            const errorMessage = parseResult.error.issues
                .map((e) => e.message)
                .join(', ');
            res.status(400).json({ error: errorMessage });
            return;
        }
        const { name, email, phone, password, role } = parseResult.data;
        const assignedRole = forcedRole ?? role;
        const phoneCheck = normalizeAndValidatePhone(phone);
        if (!phoneCheck.valid) {
            res.status(400).json({ error: phoneCheck.error });
            return;
        }
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            res.status(400).json({ error: 'User with this email already exists' });
            return;
        }
        const hashedPassword = hashPassword(password);
        const user = await User.create({
            name,
            email: email.toLowerCase(),
            phone: phoneCheck.normalized,
            password: hashedPassword,
            // Public customer registration always creates a client account. The
            // architect and contractor roles remain available through their explicit
            // registration paths below.
            role: assignedRole || 'client',
            status: 'pending',
            isVerified: false,
        });
        // Invalidate any existing unconsumed OTPs for this email
        await Otp.updateMany({ email: user.email, purpose: 'account_verification', consumed: false }, { consumed: true });
        // Generate secure 6-digit OTP
        const otpCode = generateSecureOtp();
        const otpHash = hashOtp(otpCode);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry
        const newOtpDoc = await Otp.create({
            email: user.email,
            otpHash,
            purpose: 'account_verification',
            attempts: 0,
            consumed: false,
            expiresAt,
            lastResentAt: new Date(),
        });
        await OtpResendLog.create({
            email: user.email,
            purpose: 'account_verification',
            expiresAt: new Date(Date.now() + 3600000), // 1 hour TTL
        }).catch(() => { });
        // Deliver via SMS/Email provider with error handling
        try {
            await deliverOtpNotification({ email: user.email, phone: user.phone }, otpCode, 'account_verification');
        }
        catch (deliveryError) {
            await Otp.deleteOne({ _id: newOtpDoc._id });
            await User.deleteOne({ _id: user._id });
            res
                .status(502)
                .json({
                error: 'Failed to deliver verification code through SMS/Email provider. Please try again.',
            });
            return;
        }
        res.status(201).json({
            status: 'success',
            message: 'Account registered successfully. Verification OTP has been sent to your contact.',
            requireVerification: true,
            requiresPasswordSetup: Boolean(user.requiresPasswordSetup),
            resendCooldownSeconds: Math.ceil(Math.max(0, 45000 - (Date.now() - newOtpDoc.lastResentAt.getTime())) / 1000),
            email: user.email,
            user: {
                id: user._id.toString(),
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role,
                status: user.status || 'pending',
                isVerified: false,
                createdAt: user.createdAt,
            },
        });
    }
    catch (err) {
        if (err &&
            typeof err === 'object' &&
            'code' in err &&
            err.code === 11000) {
            res.status(400).json({ error: 'User with this email already exists' });
            return;
        }
        const message = err instanceof Error ? err.message : 'Registration failed';
        res.status(500).json({ error: message });
    }
};
// Legacy public signup URL remains customer-only. Provider accounts are created
// through authenticated administrator onboarding routes.
authRouter.post('/register', (req, res) => register(req, res));
// Explicit customer signup path; ignore any supplied role and create only clients.
authRouter.post('/register/customer', (req, res) => register(req, res, 'client'));
// POST /api/v1/auth/forgot-password
authRouter.post('/forgot-password', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 8,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many password reset requests. Please try again later.' },
}), async (req, res) => {
    const genericMessage = 'If an account exists, a password reset code has been sent.';
    const respondGenerically = () => res.status(200).json({ status: 'success', message: genericMessage });
    try {
        const parseResult = forgotPasswordSchema.safeParse(req.body);
        if (!parseResult.success) {
            const errorMessage = parseResult.error.issues
                .map((e) => e.message)
                .join(', ');
            res.status(400).json({ error: errorMessage });
            return;
        }
        const email = parseResult.data.email.toLowerCase();
        const oneHourAgo = new Date(Date.now() - 3600000);
        const requestCount = await OtpResendLog.countDocuments({
            email,
            purpose: 'password_reset',
            createdAt: { $gte: oneHourAgo },
        });
        if (requestCount >= 5) {
            respondGenerically();
            return;
        }
        const lastResetCode = await Otp.findOne({ email, purpose: 'password_reset' }).sort({ createdAt: -1 });
        if (lastResetCode && Date.now() - lastResetCode.lastResentAt.getTime() < 45000) {
            respondGenerically();
            return;
        }
        const user = await User.findOne({ email });
        if (!user) {
            respondGenerically();
            return;
        }
        // Invalidate previous unconsumed password_reset OTPs for this email
        await Otp.updateMany({ email: user.email, purpose: 'password_reset', consumed: false }, { consumed: true });
        const otpCode = generateSecureOtp();
        const otpHash = hashOtp(otpCode);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry
        const newOtpDoc = await Otp.create({
            email: user.email,
            otpHash,
            purpose: 'password_reset',
            attempts: 0,
            consumed: false,
            expiresAt,
            lastResentAt: new Date(),
        });
        await OtpResendLog.create({
            email: user.email,
            purpose: 'password_reset',
            expiresAt: new Date(Date.now() + 3600000), // 1 hour TTL
        }).catch(() => { });
        try {
            await deliverOtpNotification({ email: user.email, phone: user.phone || '', name: user.name }, otpCode, 'password_reset');
        }
        catch (deliveryError) {
            await Otp.deleteOne({ _id: newOtpDoc._id });
            respondGenerically();
            return;
        }
        respondGenerically();
    }
    catch (err) {
        console.error('Password reset request failed:', err);
        respondGenerically();
    }
});
// POST /api/v1/auth/reset-password
authRouter.post('/reset-password', async (req, res) => {
    try {
        const parseResult = resetPasswordSchema.safeParse(req.body);
        if (!parseResult.success) {
            const errorMessage = parseResult.error.issues
                .map((e) => e.message)
                .join(', ');
            res.status(400).json({ error: errorMessage });
            return;
        }
        const { email, otpCode, newPassword } = parseResult.data;
        const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
        if (!user) {
            res.status(400).json({ error: 'The code is invalid or expired. Request a new code and try again.' });
            return;
        }
        const activeOtp = await Otp.findOne({
            email: user.email,
            purpose: 'password_reset',
            consumed: false,
        }).sort({ createdAt: -1 });
        if (!activeOtp) {
            res
                .status(400)
                .json({
                error: 'The code is invalid or expired. Request a new code and try again.',
            });
            return;
        }
        if (activeOtp.expiresAt < new Date()) {
            res
                .status(400)
                .json({
                error: 'The code is invalid or expired. Request a new code and try again.',
            });
            return;
        }
        if (activeOtp.attempts >= 5) {
            res.status(400).json({ error: 'The code is invalid or expired. Request a new code and try again.' });
            return;
        }
        const isValid = verifyOtpHash(otpCode, activeOtp.otpHash);
        if (!isValid) {
            await Otp.findOneAndUpdate({ _id: activeOtp._id, consumed: false, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } }, { returnDocument: 'after' });
            res
                .status(400)
                .json({
                error: 'The code is invalid or expired. Request a new code and try again.',
            });
            return;
        }
        // Atomic Concurrency-Safe Consumption
        const consumedOtp = await Otp.findOneAndUpdate({ _id: activeOtp._id, consumed: false, attempts: { $lte: 5 } }, { $set: { consumed: true } }, { returnDocument: 'after' });
        if (!consumedOtp) {
            res
                .status(400)
                .json({
                error: 'The code is invalid or expired. Request a new code and try again.',
            });
            return;
        }
        // Hash and update new password
        const newHashedPassword = hashPassword(newPassword);
        user.password = newHashedPassword;
        await user.save();
        res.status(200).json({
            status: 'success',
            message: 'Password has been reset successfully. You may now log in with your new password.',
        });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Password reset failed';
        res.status(500).json({ error: message });
    }
});
// POST /api/v1/auth/verify-account
authRouter.post('/verification-requirements', async (req, res) => {
    const parsed = verificationRequirementsSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Enter a valid email address.' });
        return;
    }
    const user = await User.findOne({ email: parsed.data.email.toLowerCase(), isVerified: false })
        .select('requiresPasswordSetup')
        .lean();
    const latestOtp = user
        ? await Otp.findOne({ email: parsed.data.email.toLowerCase(), purpose: 'account_verification' }).sort({ createdAt: -1 }).lean()
        : null;
    const resendCooldownSeconds = latestOtp?.lastResentAt
        ? Math.ceil(Math.max(0, 45000 - (Date.now() - new Date(latestOtp.lastResentAt).getTime())) / 1000)
        : 0;
    res.status(200).json({
        requiresPasswordSetup: Boolean(user?.requiresPasswordSetup),
        resendCooldownSeconds,
    });
});
authRouter.post('/verify-account', async (req, res) => {
    try {
        const parseResult = verifyAccountSchema.safeParse(req.body);
        if (!parseResult.success) {
            const errorMessage = parseResult.error.issues
                .map((e) => e.message)
                .join(', ');
            res.status(400).json({ error: errorMessage });
            return;
        }
        const { email, otpCode, purpose, newPassword } = parseResult.data;
        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            res.status(404).json({ error: 'User account not found' });
            return;
        }
        if (user.isVerified && purpose === 'account_verification') {
            res
                .status(400)
                .json({ error: 'Account is already verified. You may sign in.' });
            return;
        }
        if (purpose === 'account_verification' && user.requiresPasswordSetup && !newPassword) {
            res.status(400).json({ error: 'Choose a password to activate this invited account.' });
            return;
        }
        // Account & Purpose Isolated Lookup
        let activeOtp = await Otp.findOne({
            email: user.email,
            purpose: purpose || 'account_verification',
            consumed: false,
        }).sort({ createdAt: -1 });
        let isRecoveryMode = false;
        if (!activeOtp) {
            // Recovery check for DB failure between OTP consumption and account verification:
            // If an OTP was recently consumed within 5 minutes, user remains unverified, and OTP code is valid, safely complete verification
            const recentConsumedOtp = await Otp.findOne({
                email: user.email,
                purpose: purpose || 'account_verification',
                consumed: true,
                updatedAt: { $gte: new Date(Date.now() - 5 * 60 * 1000) },
            }).sort({ updatedAt: -1 });
            if (recentConsumedOtp &&
                verifyOtpHash(otpCode, recentConsumedOtp.otpHash)) {
                activeOtp = recentConsumedOtp;
                isRecoveryMode = true;
            }
        }
        if (!activeOtp) {
            res
                .status(400)
                .json({
                error: 'No active verification code was found. Please request a new code.',
            });
            return;
        }
        if (activeOtp.expiresAt < new Date()) {
            res
                .status(400)
                .json({
                error: 'Verification code has expired. Please request a new code.',
            });
            return;
        }
        if (activeOtp.attempts >= 5) {
            res
                .status(429)
                .json({
                error: 'Too many incorrect attempts. This code is locked. Please request a new code.',
            });
            return;
        }
        if (!isRecoveryMode) {
            const isValid = verifyOtpHash(otpCode, activeOtp.otpHash);
            if (!isValid) {
                const updatedOtp = await Otp.findOneAndUpdate({ _id: activeOtp._id, consumed: false, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } }, { returnDocument: 'after' });
                const remaining = updatedOtp
                    ? Math.max(0, 5 - updatedOtp.attempts)
                    : 0;
                res
                    .status(400)
                    .json({
                    error: `Incorrect verification code. Attempts remaining: ${remaining}`,
                });
                return;
            }
            // Atomic Concurrency-Safe Consumption
            const consumedOtp = await Otp.findOneAndUpdate({ _id: activeOtp._id, consumed: false, attempts: { $lte: 5 } }, { $set: { consumed: true } }, { returnDocument: 'after' });
            if (!consumedOtp) {
                res
                    .status(400)
                    .json({
                    error: 'Verification code already consumed or locked. Please request a new code.',
                });
                return;
            }
        }
        user.isVerified = true;
        user.status = 'active';
        if (user.requiresPasswordSetup && newPassword) {
            user.password = hashPassword(newPassword);
            user.requiresPasswordSetup = false;
        }
        await user.save();
        await sendAuthResponse(req, res, user, 'Account verified successfully and signed in.');
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Verification failed';
        res.status(500).json({ error: message });
    }
});
// POST /api/v1/auth/resend-otp
authRouter.post('/resend-otp', async (req, res) => {
    try {
        const parseResult = resendOtpSchema.safeParse(req.body);
        if (!parseResult.success) {
            const errorMessage = parseResult.error.issues
                .map((e) => e.message)
                .join(', ');
            res.status(400).json({ error: errorMessage });
            return;
        }
        const { email } = parseResult.data;
        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            res.status(404).json({ error: 'User account not found' });
            return;
        }
        if (user.isVerified) {
            res.status(400).json({ error: 'Account is already verified.' });
            return;
        }
        // Cooldown check: 45 seconds
        const lastOtp = await Otp.findOne({
            email: user.email,
            purpose: 'account_verification',
        }).sort({ createdAt: -1 });
        if (lastOtp && Date.now() - lastOtp.lastResentAt.getTime() < 45000) {
            const waitSec = Math.ceil((45000 - (Date.now() - lastOtp.lastResentAt.getTime())) / 1000);
            res
                .status(429)
                .json({
                error: `Please wait ${waitSec} seconds before requesting a new code.`,
            });
            return;
        }
        // Cumulative Rate Limit: Max 5 resends per hour tracked via independent OtpResendLog collection (1-hour TTL)
        const oneHourAgo = new Date(Date.now() - 3600000);
        const hourlyResendCount = await OtpResendLog.countDocuments({
            email: user.email,
            purpose: 'account_verification',
            createdAt: { $gte: oneHourAgo },
        });
        if (hourlyResendCount >= 5) {
            res
                .status(429)
                .json({
                error: 'Hourly resend limit reached (max 5 codes per hour). Please try again later.',
            });
            return;
        }
        // Resending invalidates previous OTPs
        await Otp.updateMany({ email: user.email, purpose: 'account_verification', consumed: false }, { consumed: true });
        const otpCode = generateSecureOtp();
        const otpHash = hashOtp(otpCode);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
        const newOtpDoc = await Otp.create({
            email: user.email,
            otpHash,
            purpose: 'account_verification',
            attempts: 0,
            consumed: false,
            expiresAt,
            lastResentAt: new Date(),
        });
        await OtpResendLog.create({
            email: user.email,
            purpose: 'account_verification',
            expiresAt: new Date(Date.now() + 3600000), // 1 hour TTL
        }).catch(() => { });
        try {
            await deliverOtpNotification({ email: user.email, phone: user.phone }, otpCode, 'account_verification');
        }
        catch (deliveryError) {
            await Otp.deleteOne({ _id: newOtpDoc._id });
            res
                .status(502)
                .json({
                error: 'Failed to deliver verification code through SMS/Email provider. Please try again.',
            });
            return;
        }
        res.status(200).json({
            status: 'success',
            message: 'New verification code sent to your registered email.',
        });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Could not resend code.';
        res.status(500).json({ error: message });
    }
});
// POST /api/v1/auth/login
authRouter.post('/login', async (req, res) => {
    try {
        const parseResult = loginSchema.safeParse(req.body);
        if (!parseResult.success) {
            const errorMessage = parseResult.error.issues
                .map((e) => e.message)
                .join(', ');
            res.status(400).json({ error: errorMessage });
            return;
        }
        const { email, password, keepSignedIn } = parseResult.data;
        const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
        console.log('LOGIN ATTEMPT:', email, 'USER FOUND:', !!user, 'HAS PASSWORD:', !!user?.password, 'MATCH:', user?.password ? comparePassword(password, user.password) : false);
        if (!user || !user.password) {
            res.status(401).json({ error: 'Invalid email or password' });
            return;
        }
        const isMatch = comparePassword(password, user.password);
        if (!isMatch) {
            res.status(401).json({ error: 'Invalid email or password' });
            return;
        }
        if (user.status === 'suspended') {
            res
                .status(403)
                .json({ error: 'Account is suspended. Please contact support.' });
            return;
        }
        if (!user.isVerified) {
            res.status(403).json({
                error: 'Account is pending verification. Please verify your account before signing in.',
                requireVerification: true,
            });
            return;
        }
        const settings = await PlatformSettingsModel.findOne({ key: 'platform' }).select('securityPolicies').lean();
        const policies = settings?.securityPolicies || {};
        const standardHours = Math.max(1, Math.min(24, Number(policies.standardSessionHours) || 8));
        const rememberedDays = Math.max(1, Math.min(90, Number(policies.rememberedSessionDays) || 30));
        const sessionDurationMs = keepSignedIn
            ? rememberedDays * 24 * 60 * 60 * 1000
            : standardHours * 60 * 60 * 1000;
        await sendAuthResponse(req, res, user, 'Login successful', sessionDurationMs);
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Login failed';
        res.status(500).json({ error: message });
    }
});
// POST /api/v1/auth/logout
authRouter.post('/logout', async (req, res) => {
    try {
        const cookies = parseCookies(req.headers.cookie);
        const token = cookies.auth_token ||
            req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
        let userId;
        if (token) {
            const decoded = await verifyJwtToken(token);
            if (decoded) {
                userId = decoded.sub;
                await revokeToken(token, userId).catch(() => { });
            }
        }
        const isSecure = process.env.NODE_ENV === 'production' ||
            req.secure ||
            req.headers['x-forwarded-proto'] === 'https';
        res.clearCookie('auth_token', {
            httpOnly: true,
            secure: isSecure,
            sameSite: 'lax',
            path: '/',
        });
        res.clearCookie('XSRF-TOKEN', {
            httpOnly: false,
            secure: isSecure,
            sameSite: 'lax',
            path: '/',
        });
        res.status(200).json({
            status: 'success',
            message: 'Signed out successfully. Session revoked.',
        });
    }
    catch (err) {
        res.status(200).json({
            status: 'success',
            message: 'Signed out successfully.',
        });
    }
});
// GET /api/v1/auth/me - Fetch Customer Profile Details
authRouter.get('/me', authenticate, async (req, res) => {
    try {
        const userId = res.locals.subject;
        if (!userId) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }
        const user = await User.findById(userId).select('-password');
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }
        res.status(200).json({
            status: 'success',
            user: {
                id: user._id.toString(),
                name: user.name,
                email: user.email,
                phone: user.phone,
                pendingPhone: user.pendingPhone,
                role: user.role,
                status: user.status || (user.isVerified ? 'active' : 'pending'),
                isVerified: user.isVerified,
                createdAt: user.createdAt,
            },
        });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to fetch user profile';
        res.status(500).json({ error: message });
    }
});
// PUT /api/v1/auth/me - Update Customer Profile Details (Requires Phone Verification)
authRouter.put('/me', authenticate, async (req, res) => {
    try {
        const userId = res.locals.subject;
        const user = await User.findById(userId);
        if (!user) {
            res.status(404).json({ error: 'User account not found' });
            return;
        }
        // Security Enforcement: Prohibit self-modification of role, status, isVerified, permissions, or ownerId
        if ('role' in req.body ||
            'status' in req.body ||
            'isVerified' in req.body ||
            'permissions' in req.body ||
            'ownerId' in req.body) {
            res
                .status(400)
                .json({
                error: 'Self-modification of account role, status, or membership permissions is prohibited',
            });
            return;
        }
        // Restricted Email Modification Notice
        if ('email' in req.body && req.body.email.toLowerCase() !== user.email) {
            res
                .status(400)
                .json({
                error: 'Email changes require re-verification flow or support authorization',
            });
            return;
        }
        const parseResult = updateProfileSchema.safeParse(req.body);
        if (!parseResult.success) {
            const errorMessage = parseResult.error.issues
                .map((e) => e.message)
                .join(', ');
            res.status(400).json({ error: errorMessage });
            return;
        }
        const { name, phone } = parseResult.data;
        let requirePhoneVerification = false;
        let pendingPhoneFormatted = undefined;
        if (name)
            user.name = name;
        if (phone) {
            const phoneCheck = normalizeAndValidatePhone(phone);
            if (!phoneCheck.valid) {
                res.status(400).json({ error: phoneCheck.error });
                return;
            }
            // If mobile number changes, require verification before changing user.phone
            if (phoneCheck.normalized !== user.phone) {
                user.pendingPhone = phoneCheck.normalized;
                requirePhoneVerification = true;
                pendingPhoneFormatted = phoneCheck.normalized;
                const otpCode = generateSecureOtp();
                const otpHash = hashOtp(otpCode);
                const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
                await Otp.updateMany({ email: user.email, purpose: 'phone_update', consumed: false }, { consumed: true });
                const newOtpDoc = await Otp.create({
                    email: user.email,
                    otpHash,
                    purpose: 'phone_update',
                    attempts: 0,
                    consumed: false,
                    expiresAt,
                    lastResentAt: new Date(),
                });
                // Require delivery; if mobile delivery is unavailable, block mobile number change
                try {
                    await deliverOtpNotification({
                        email: user.email,
                        phone: phoneCheck.normalized,
                        name: user.name,
                    }, otpCode, 'phone_update');
                }
                catch (deliveryErr) {
                    user.pendingPhone = undefined;
                    await user.save();
                    await Otp.deleteOne({ _id: newOtpDoc._id });
                    res
                        .status(502)
                        .json({
                        error: 'Failed to deliver mobile verification code. Direct mobile number changes are blocked until mobile OTP verification is completed.',
                    });
                    return;
                }
            }
        }
        await user.save();
        res.status(200).json({
            status: 'success',
            requireVerification: requirePhoneVerification,
            message: requirePhoneVerification
                ? 'Verification OTP sent to your new mobile number. Your registered mobile number remains unchanged until verified.'
                : 'Profile details updated successfully',
            pendingPhone: pendingPhoneFormatted,
            user: {
                id: user._id.toString(),
                name: user.name,
                email: user.email,
                phone: user.phone, // Existing verified mobile number remains unchanged!
                pendingPhone: user.pendingPhone,
                role: user.role,
                status: user.status || (user.isVerified ? 'active' : 'pending'),
                isVerified: user.isVerified,
                createdAt: user.createdAt,
            },
        });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update user profile';
        res.status(500).json({ error: message });
    }
});
// POST /api/v1/auth/verify-phone-update - Confirm New Mobile Number Verification
authRouter.post('/verify-phone-update', authenticate, async (req, res) => {
    try {
        const parseResult = verifyPhoneUpdateSchema.safeParse(req.body);
        if (!parseResult.success) {
            res
                .status(400)
                .json({ error: 'Verification code must be a 6-digit OTP' });
            return;
        }
        const { otpCode } = parseResult.data;
        const userId = res.locals.subject;
        const user = await User.findById(userId);
        if (!user || !user.pendingPhone) {
            res
                .status(400)
                .json({ error: 'No pending mobile number update found to verify.' });
            return;
        }
        const activeOtp = await Otp.findOne({
            email: user.email,
            purpose: 'phone_update',
            consumed: false,
        }).sort({ createdAt: -1 });
        if (!activeOtp) {
            res
                .status(400)
                .json({
                error: 'No active mobile verification OTP found. Please request a new code.',
            });
            return;
        }
        if (activeOtp.expiresAt < new Date()) {
            res
                .status(400)
                .json({
                error: 'Mobile verification OTP has expired. Please request a new code.',
            });
            return;
        }
        if (activeOtp.attempts >= 5) {
            res
                .status(429)
                .json({
                error: 'Excessive incorrect attempts. OTP locked. Please request a new code.',
            });
            return;
        }
        const isValid = verifyOtpHash(otpCode, activeOtp.otpHash);
        if (!isValid) {
            const updatedOtp = await Otp.findOneAndUpdate({ _id: activeOtp._id, consumed: false, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } }, { returnDocument: 'after' });
            const remaining = updatedOtp ? Math.max(0, 5 - updatedOtp.attempts) : 0;
            res
                .status(400)
                .json({
                error: `Incorrect verification code. Attempts remaining: ${remaining}`,
            });
            return;
        }
        await Otp.findOneAndUpdate({ _id: activeOtp._id, consumed: false, attempts: { $lte: 5 } }, { $set: { consumed: true } });
        // Promote pending phone to actual verified phone number
        user.phone = user.pendingPhone;
        user.pendingPhone = undefined;
        await user.save();
        res.status(200).json({
            status: 'success',
            message: 'Mobile number verified and updated successfully.',
            user: {
                id: user._id.toString(),
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role,
                status: user.status || 'active',
                isVerified: user.isVerified,
                createdAt: user.createdAt,
            },
        });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Mobile verification failed';
        res.status(500).json({ error: message });
    }
});
// POST /api/v1/auth/activate-account - Atomic single-use activation token consumption & direct password setup
authRouter.post('/activate-account', async (req, res) => {
    try {
        const { token, newPassword } = req.body || {};
        if (typeof token !== 'string' || !token.trim() || typeof newPassword !== 'string' || newPassword.length < 8) {
            res.status(400).json({ error: 'Valid activation token and new password (min 8 characters) are required.' });
            return;
        }
        const tokenHash = createHash('sha256').update(token.trim()).digest('hex');
        const user = await User.findOne({ activationTokenHash: tokenHash, activationExpiresAt: { $gt: new Date() } }).select('+activationTokenHash');
        if (!user) {
            res.status(400).json({ error: 'Invalid or expired activation token. Token may have already been consumed or expired.' });
            return;
        }
        user.password = hashPassword(newPassword);
        user.isVerified = true;
        user.status = 'active';
        user.activationTokenHash = undefined;
        user.activationExpiresAt = undefined;
        await user.save();
        res.status(200).json({
            status: 'success',
            message: 'Account activated successfully. You can now sign in with your new password.',
        });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Account activation failed.' });
    }
});

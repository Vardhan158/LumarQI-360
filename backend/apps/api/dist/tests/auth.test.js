import crypto from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { AuthService } from '../modules/auth/application/AuthService.js';
import { AuthDomainError } from '../modules/auth/domain/errors.js';
import { generateToken, HmacOtpCrypto, JoseTokenService, ScryptPasswordHasher, } from '../modules/auth/infrastructure/authUtils.js';
import { UserModel as User } from '../modules/auth/index.js';
function authCookieToken(res) {
    const raw = res.headers['set-cookie'];
    const list = Array.isArray(raw) ? raw : raw ? [String(raw)] : [];
    const cookie = list.find((c) => c.startsWith('auth_token='));
    return cookie ? decodeURIComponent(cookie.split(';')[0].slice('auth_token='.length)) : '';
}
class InMemoryUserRepository {
    records = new Map();
    async findById(id) {
        return this.records.get(id) ?? null;
    }
    async findByEmail(email) {
        const target = email.toLowerCase().trim();
        for (const user of this.records.values()) {
            if (user.email === target)
                return user;
        }
        return null;
    }
    async findByMobile(mobileNumber) {
        for (const user of this.records.values()) {
            if (user.mobileNumber === mobileNumber)
                return user;
        }
        return null;
    }
    async findByEmailOrMobile(identifier) {
        const normalized = identifier.toLowerCase().trim();
        for (const user of this.records.values()) {
            if (user.email === normalized || user.mobileNumber === identifier)
                return user;
        }
        return null;
    }
    async findByProviderSubject(provider, subject) {
        for (const user of this.records.values()) {
            if (user.authProvider === provider && user.providerSubject === subject)
                return user;
        }
        return null;
    }
    async create(data) {
        const now = new Date();
        const entity = {
            id: crypto.randomUUID(),
            name: data.name,
            email: data.email,
            mobileNumber: data.mobileNumber,
            passwordHash: data.passwordHash,
            role: data.role,
            status: data.status,
            emailVerified: data.emailVerified,
            mobileVerified: data.mobileVerified,
            authProvider: data.authProvider,
            providerSubject: data.providerSubject,
            tokenVersion: 0,
            failedLoginAttempts: 0,
            architectProfile: data.architectProfile,
            createdAt: now,
            updatedAt: now,
        };
        this.records.set(entity.id, entity);
        return { ...entity };
    }
    async updateById(id, patch) {
        const current = this.records.get(id);
        if (!current)
            return null;
        const next = { ...current, updatedAt: new Date() };
        for (const [key, val] of Object.entries(patch)) {
            if (val === undefined)
                continue;
            if (val === null) {
                delete next[key];
            }
            else {
                next[key] = val;
            }
        }
        this.records.set(id, next);
        return { ...next };
    }
    async incrementTokenVersion(id) {
        const current = this.records.get(id);
        if (!current)
            return null;
        current.tokenVersion += 1;
        current.updatedAt = new Date();
        this.records.set(id, current);
        return { ...current };
    }
    async list(filter) {
        return Array.from(this.records.values()).filter((u) => {
            if (filter?.role && u.role !== filter.role)
                return false;
            if (filter?.status && u.status !== filter.status)
                return false;
            return true;
        });
    }
}
class InMemoryOtpChallengeRepository {
    records = [];
    async create(data) {
        const entity = {
            id: crypto.randomUUID(),
            userId: data.userId,
            channel: data.channel,
            target: data.target,
            purpose: data.purpose,
            codeHash: data.codeHash,
            attempts: 0,
            maxAttempts: data.maxAttempts,
            expiresAt: data.expiresAt,
            createdAt: new Date(),
        };
        this.records.push(entity);
        return { ...entity };
    }
    async findLatestActive(userId, channel, purpose) {
        const matches = this.records.filter((r) => r.userId === userId && r.channel === channel && r.purpose === purpose && !r.consumedAt);
        if (matches.length === 0)
            return null;
        return { ...matches[matches.length - 1] };
    }
    async incrementAttempts(id) {
        const item = this.records.find((r) => r.id === id);
        if (!item)
            return null;
        item.attempts += 1;
        return { ...item };
    }
    async markConsumed(id, consumedAt) {
        const item = this.records.find((r) => r.id === id);
        if (item)
            item.consumedAt = consumedAt;
    }
    async invalidatePending(userId, channel, purpose) {
        const now = new Date();
        for (const r of this.records) {
            if (r.userId === userId && r.channel === channel && r.purpose === purpose && !r.consumedAt) {
                r.consumedAt = now;
            }
        }
    }
}
class InMemorySessionRepository {
    records = new Map();
    async create(data) {
        const entity = {
            id: crypto.randomUUID(),
            sessionId: data.sessionId,
            userId: data.userId,
            tokenVersion: data.tokenVersion,
            authProvider: data.authProvider,
            ipAddress: data.ipAddress,
            userAgent: data.userAgent,
            expiresAt: data.expiresAt,
            createdAt: new Date(),
        };
        this.records.set(entity.sessionId, entity);
        return { ...entity };
    }
    async findBySessionId(sessionId) {
        return this.records.get(sessionId) ?? null;
    }
    async revokeBySessionId(sessionId, reason) {
        const session = this.records.get(sessionId);
        if (!session || session.revokedAt)
            return false;
        session.revokedAt = new Date();
        session.revokedReason = reason;
        return true;
    }
    async revokeAllForUser(userId, reason) {
        let count = 0;
        const now = new Date();
        for (const session of this.records.values()) {
            if (session.userId === userId && !session.revokedAt) {
                session.revokedAt = now;
                session.revokedReason = reason;
                count += 1;
            }
        }
        return count;
    }
    async listActiveForUser(userId) {
        const now = Date.now();
        return Array.from(this.records.values()).filter((s) => s.userId === userId && !s.revokedAt && s.expiresAt.getTime() > now);
    }
}
class InMemoryAuditRepository {
    entries = [];
    async record(entry) {
        this.entries.push(entry);
    }
}
class FakeIdpVerifier {
    async verifyIdToken(provider, idToken) {
        throw new AuthDomainError(`Unapproved provider: ${provider}:${idToken}`, 403, 'UNAPPROVED_IDP');
    }
}
class CapturingOtpDelivery {
    sent = [];
    async sendOtp(params) {
        this.sent.push({
            channel: params.channel,
            target: params.target,
            code: params.code,
            purpose: params.purpose,
        });
    }
}
let createApp;
beforeAll(async () => {
    Object.assign(process.env, {
        MONGO_URI: 'mongodb://localhost/test',
        WEB_ORIGIN: 'http://localhost:5173',
        JWT_SECRET: 'test-secret-key-1234567890',
        OTP_SECRET: 'test-otp-secret-1234567890',
    });
    createApp = (await import('../app.js')).createApp;
});
describe('Item 001, Item 002 & Item 010 Customer Auth Regression Suite', () => {
    let usersRepo;
    let otpRepo;
    let sessionRepo;
    let auditRepo;
    let otpDelivery;
    let authService;
    let app;
    const testUser = {
        name: 'OTP Audit User',
        email: 'otp.audit@example.com',
        phone: '+1 (555) 888-9999',
        password: 'SecurePassword123!',
    };
    beforeEach(() => {
        vi.restoreAllMocks();
        usersRepo = new InMemoryUserRepository();
        otpRepo = new InMemoryOtpChallengeRepository();
        sessionRepo = new InMemorySessionRepository();
        auditRepo = new InMemoryAuditRepository();
        otpDelivery = new CapturingOtpDelivery();
        authService = new AuthService(usersRepo, otpRepo, sessionRepo, auditRepo, new ScryptPasswordHasher(), new HmacOtpCrypto(), new JoseTokenService(), new FakeIdpVerifier(), otpDelivery, {
            otpTtlMinutes: 10,
            otpMaxAttempts: 3,
            sessionTtlHours: 24,
            exposeDevOtp: false,
        });
        app = createApp({ authService });
    });
    it('1. Rejects public registration with invalid payload', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
            email: 'invalid-email',
            password: '123',
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toBeDefined();
    });
    it('2. Rejects unauthorized admin role assignment during public registration', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
            name: 'Hacker User',
            email: 'hacker@example.com',
            phone: '+12345678900',
            password: 'Password123!',
            role: 'admin',
        });
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('UNAUTHORIZED_ROLE_ESCALATION');
    });
    it('Item 010: customer registration ignores submitted elevated role and assigns client', async () => {
        const res = await request(app).post('/api/v1/auth/register/customer').send({
            name: 'Customer User',
            email: 'customer010@example.com',
            phone: '+15558889999',
            password: 'SecurePassword123!',
            role: 'admin',
        });
        expect(res.status).toBe(201);
        expect(res.body.user.role).toBe('client');
        expect(res.body.token).toBeUndefined();
        expect(res.body.requireVerification).toBe(true);
    });
    it('Item 010: rejects modified local JWT signature before database role lookup', async () => {
        const validToken = await generateToken({
            id: '507f1f77bcf86cd799439011',
            email: 'jwt010@example.com',
            name: 'JWT User',
            role: 'client',
        });
        const [header, payload, signature] = validToken.split('.');
        const modifiedToken = `${header}.${payload}.${signature.slice(0, -1)}${signature.endsWith('a') ? 'b' : 'a'}`;
        const findByIdSpy = vi.spyOn(User, 'findById');
        const res = await request(app)
            .get('/api/v1/customer/projects')
            .set('Authorization', `Bearer ${modifiedToken}`);
        expect(res.status).toBe(401);
        expect(findByIdSpy).not.toHaveBeenCalled();
    });
    it('3. Rejects invalid mobile number and weak password formats', async () => {
        const badPhoneRes = await request(app).post('/api/v1/auth/register/customer').send({
            name: 'Letters Phone User',
            email: 'lettersphone@example.com',
            phone: '+12345abc67890',
            password: 'Password123!',
        });
        expect(badPhoneRes.status).toBe(400);
        const weakPassRes = await request(app).post('/api/v1/auth/register/customer').send({
            name: 'Weak Pass User',
            email: 'weakpass@example.com',
            phone: '+12345678900',
            password: 'password123',
        });
        expect(weakPassRes.status).toBe(400);
        expect(weakPassRes.body.error).toContain('Password must include at least one uppercase letter');
    });
    it('4. Rejects duplicate email registration', async () => {
        await request(app).post('/api/v1/auth/register/customer').send(testUser);
        const dupRes = await request(app).post('/api/v1/auth/register/customer').send(testUser);
        expect(dupRes.status).toBe(409);
        expect(dupRes.body.code).toBe('DUPLICATE_EMAIL');
    });
    it('5. Handles invalid OTP, max attempt lock, expired OTP, and resend invalidation', async () => {
        const reg = await request(app).post('/api/v1/auth/register/customer').send(testUser);
        expect(reg.status).toBe(201);
        expect(reg.body.user.status).toBe('pending_verification');
        const wrong1 = await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: '000000',
        });
        expect(wrong1.status).toBe(400);
        expect(wrong1.body.code).toBe('INVALID_OTP');
        await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: '000001',
        });
        const wrong3 = await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: '000002',
        });
        expect(wrong3.status).toBe(429);
        expect(wrong3.body.code).toBe('OTP_MAX_ATTEMPTS');
        const resend = await request(app).post('/api/v1/auth/resend-otp').send({
            email: testUser.email,
            channel: 'email',
        });
        expect(resend.status).toBe(200);
        const activeChallenge = otpRepo.records[otpRepo.records.length - 1];
        activeChallenge.expiresAt = new Date(Date.now() - 1000);
        const freshOtp = otpDelivery.sent[otpDelivery.sent.length - 1].code;
        const expired = await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: freshOtp,
        });
        expect(expired.status).toBe(410);
        expect(expired.body.code).toBe('OTP_EXPIRED');
    });
    it('6. Blocks unverified login, activates via /verify-account, and issues HttpOnly cookie on login', async () => {
        await request(app).post('/api/v1/auth/register/customer').send(testUser);
        const unverifiedLogin = await request(app).post('/api/v1/auth/login').send({
            identifier: testUser.email,
            password: testUser.password,
        });
        expect(unverifiedLogin.status).toBe(403);
        expect(unverifiedLogin.body.code).toBe('ACCOUNT_PENDING_VERIFICATION');
        const validOtp = otpDelivery.sent[0].code;
        const verifyRes = await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: validOtp,
        });
        expect(verifyRes.status).toBe(200);
        expect(verifyRes.body.token).toBeUndefined();
        expect(verifyRes.body.user.status).toBe('active');
        expect(verifyRes.body.user.emailVerified).toBe(true);
        expect(authCookieToken(verifyRes)).not.toBe('');
        // Reusing consumed OTP fails
        const reuseRes = await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: validOtp,
        });
        expect(reuseRes.status).toBe(400);
        expect(reuseRes.body.code).toBe('INVALID_OTP');
        const loginRes = await request(app).post('/api/v1/auth/login').send({
            email: testUser.email,
            password: testUser.password,
        });
        expect(loginRes.status).toBe(200);
        expect(loginRes.body.token).toBeUndefined();
        expect(authCookieToken(loginRes)).not.toBe('');
    });
});

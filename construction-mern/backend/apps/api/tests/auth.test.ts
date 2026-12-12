import crypto from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { AuthService } from '../src/modules/auth/application/AuthService.js';
import { AuthDomainError } from '../src/modules/auth/domain/errors.js';
import type {
  AuthAuditRepository,
  CreateOtpChallengeRecord,
  CreateSessionRecord,
  CreateUserRecord,
  IdpVerifier,
  OtpChallengeRepository,
  OtpDeliveryService,
  SessionRepository,
  UpdateUserPatch,
  UserRepository,
  VerifiedIdpIdentity,
} from '../src/modules/auth/domain/ports.js';
import type {
  AccountStatus,
  AuthAuditEntry,
  AuthProvider,
  OtpChallengeEntity,
  OtpChannel,
  OtpPurpose,
  SessionEntity,
  UserEntity,
  UserRole,
} from '../src/modules/auth/domain/types.js';
import {
  HmacOtpCrypto,
  JoseTokenService,
  ScryptPasswordHasher,
} from '../src/modules/auth/infrastructure/authUtils.js';
import { AuthAuditLogModel } from '../src/modules/auth/infrastructure/models/AuthAuditLogModel.js';
import { OtpChallengeModel } from '../src/modules/auth/infrastructure/models/OtpChallengeModel.js';
import { SessionModel } from '../src/modules/auth/infrastructure/models/SessionModel.js';
import { UserModel } from '../src/modules/auth/infrastructure/models/UserModel.js';

// Session JWTs are delivered only via the HttpOnly auth_token cookie (never the JSON body).
function authCookieToken(res: { headers: Record<string, unknown> }): string {
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? (raw as string[]) : raw ? [String(raw)] : [];
  const cookie = list.find((c) => c.startsWith('auth_token='));
  return cookie ? decodeURIComponent(cookie.split(';')[0].slice('auth_token='.length)) : '';
}

class InMemoryUserRepository implements UserRepository {
  public records = new Map<string, UserEntity>();

  async findById(id: string): Promise<UserEntity | null> {
    return this.records.get(id) ?? null;
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    const target = email.toLowerCase().trim();
    for (const user of this.records.values()) {
      if (user.email === target) return user;
    }
    return null;
  }

  async findByMobile(mobileNumber: string): Promise<UserEntity | null> {
    for (const user of this.records.values()) {
      if (user.mobileNumber === mobileNumber) return user;
    }
    return null;
  }

  async findByEmailOrMobile(identifier: string): Promise<UserEntity | null> {
    const normalized = identifier.toLowerCase().trim();
    for (const user of this.records.values()) {
      if (user.email === normalized || user.mobileNumber === identifier) return user;
    }
    return null;
  }

  async findByProviderSubject(provider: AuthProvider, subject: string): Promise<UserEntity | null> {
    for (const user of this.records.values()) {
      if (user.authProvider === provider && user.providerSubject === subject) return user;
    }
    return null;
  }

  async create(data: CreateUserRecord): Promise<UserEntity> {
    const now = new Date();
    const entity: UserEntity = {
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

  async updateById(id: string, patch: UpdateUserPatch): Promise<UserEntity | null> {
    const current = this.records.get(id);
    if (!current) return null;
    const next: UserEntity = { ...current, updatedAt: new Date() };
    for (const [key, val] of Object.entries(patch)) {
      if (val === undefined) continue;
      if (val === null) {
        delete (next as unknown as Record<string, unknown>)[key];
      } else {
        (next as unknown as Record<string, unknown>)[key] = val;
      }
    }
    this.records.set(id, next);
    return { ...next };
  }

  async incrementTokenVersion(id: string): Promise<UserEntity | null> {
    const current = this.records.get(id);
    if (!current) return null;
    current.tokenVersion += 1;
    current.updatedAt = new Date();
    this.records.set(id, current);
    return { ...current };
  }

  async list(filter?: { role?: UserRole; status?: AccountStatus }): Promise<UserEntity[]> {
    return Array.from(this.records.values()).filter((u) => {
      if (filter?.role && u.role !== filter.role) return false;
      if (filter?.status && u.status !== filter.status) return false;
      return true;
    });
  }
}

class InMemoryOtpChallengeRepository implements OtpChallengeRepository {
  public records: OtpChallengeEntity[] = [];

  async create(data: CreateOtpChallengeRecord): Promise<OtpChallengeEntity> {
    const entity: OtpChallengeEntity = {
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

  async findLatestActive(
    userId: string,
    channel: OtpChannel,
    purpose: OtpPurpose
  ): Promise<OtpChallengeEntity | null> {
    const matches = this.records.filter(
      (r) =>
        r.userId === userId && r.channel === channel && r.purpose === purpose && !r.consumedAt
    );
    if (matches.length === 0) return null;
    return { ...matches[matches.length - 1] };
  }

  async incrementAttempts(id: string): Promise<OtpChallengeEntity | null> {
    const item = this.records.find((r) => r.id === id);
    if (!item) return null;
    item.attempts += 1;
    return { ...item };
  }

  async markConsumed(id: string, consumedAt: Date): Promise<void> {
    const item = this.records.find((r) => r.id === id);
    if (item) item.consumedAt = consumedAt;
  }

  async invalidatePending(userId: string, channel: OtpChannel, purpose: OtpPurpose): Promise<void> {
    const now = new Date();
    for (const r of this.records) {
      if (r.userId === userId && r.channel === channel && r.purpose === purpose && !r.consumedAt) {
        r.consumedAt = now;
      }
    }
  }
}

class InMemorySessionRepository implements SessionRepository {
  public records = new Map<string, SessionEntity>();

  async create(data: CreateSessionRecord): Promise<SessionEntity> {
    const entity: SessionEntity = {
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

  async findBySessionId(sessionId: string): Promise<SessionEntity | null> {
    return this.records.get(sessionId) ?? null;
  }

  async revokeBySessionId(sessionId: string, reason: string): Promise<boolean> {
    const session = this.records.get(sessionId);
    if (!session || session.revokedAt) return false;
    session.revokedAt = new Date();
    session.revokedReason = reason;
    return true;
  }

  async revokeAllForUser(userId: string, reason: string): Promise<number> {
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

  async listActiveForUser(userId: string): Promise<SessionEntity[]> {
    const now = Date.now();
    return Array.from(this.records.values()).filter(
      (s) => s.userId === userId && !s.revokedAt && s.expiresAt.getTime() > now
    );
  }
}

class InMemoryAuditRepository implements AuthAuditRepository {
  public entries: AuthAuditEntry[] = [];
  async record(entry: AuthAuditEntry): Promise<void> {
    this.entries.push(entry);
  }
}

class FakeIdpVerifier implements IdpVerifier {
  async verifyIdToken(provider: string, idToken: string): Promise<VerifiedIdpIdentity> {
    if (!['google', 'microsoft', 'oidc'].includes(provider)) {
      throw new AuthDomainError(`Identity provider '${provider}' is not approved`, 403, 'UNAPPROVED_IDP');
    }
    if (idToken === 'invalid-token-value') {
      throw new AuthDomainError('Invalid identity token', 401, 'INVALID_IDP_TOKEN');
    }
    return {
      provider: provider as AuthProvider,
      subject: `sub-${idToken}`,
      email: 'idp.architect@build360.dev',
      emailVerified: true,
      name: 'Elena Vance',
    };
  }
}

class CapturingOtpDelivery implements OtpDeliveryService {
  public sent: Array<{ channel: OtpChannel; target: string; code: string; purpose: OtpPurpose }> = [];
  async sendOtp(params: {
    channel: OtpChannel;
    target: string;
    code: string;
    purpose: OtpPurpose;
    recipientName: string;
  }): Promise<void> {
    this.sent.push({
      channel: params.channel,
      target: params.target,
      code: params.code,
      purpose: params.purpose,
    });
  }
}

let createApp: typeof import('../src/app.js').createApp;

beforeAll(async () => {
  Object.assign(process.env, {
    MONGO_URI: 'mongodb://localhost/test',
    WEB_ORIGIN: 'http://localhost:5173',
    JWT_SECRET: 'test-secret-key-1234567890',
    OTP_SECRET: 'test-otp-secret-1234567890',
  });
  createApp = (await import('../src/app.js')).createApp;
});

describe('Checkpoint 1 — Architect Registration & Authentication', () => {
  let usersRepo: InMemoryUserRepository;
  let otpRepo: InMemoryOtpChallengeRepository;
  let sessionRepo: InMemorySessionRepository;
  let auditRepo: InMemoryAuditRepository;
  let otpDelivery: CapturingOtpDelivery;
  let passwordHasher: ScryptPasswordHasher;
  let authService: AuthService;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    usersRepo = new InMemoryUserRepository();
    otpRepo = new InMemoryOtpChallengeRepository();
    sessionRepo = new InMemorySessionRepository();
    auditRepo = new InMemoryAuditRepository();
    otpDelivery = new CapturingOtpDelivery();
    passwordHasher = new ScryptPasswordHasher();

    authService = new AuthService(
      usersRepo,
      otpRepo,
      sessionRepo,
      auditRepo,
      passwordHasher,
      new HmacOtpCrypto(),
      new JoseTokenService(),
      new FakeIdpVerifier(),
      otpDelivery,
      {
        otpTtlMinutes: 10,
        otpMaxAttempts: 3,
        sessionTtlHours: 24,
        exposeDevOtp: false,
      }
    );

    app = createApp({ authService });
  });

  async function seedAdminUser(): Promise<{ adminId: string; token: string }> {
    const admin = await usersRepo.create({
      name: 'System Admin',
      email: 'admin@build360.dev',
      mobileNumber: '+919999999999',
      passwordHash: passwordHasher.hash('AdminPass!123'),
      role: 'admin',
      status: 'active',
      emailVerified: true,
      mobileVerified: true,
      authProvider: 'local',
    });
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      identifier: 'admin@build360.dev',
      password: 'AdminPass!123',
    });
    return { adminId: admin.id, token: authCookieToken(loginRes) };
  }

  async function registerAndActivateArchitect(overrides: Record<string, unknown> = {}) {
    const email = (overrides.email as string) || 'arjun.architect@build360.dev';
    const mobileNumber = (overrides.mobileNumber as string) || '+919876543210';
    const channel = (overrides.verificationChannel as OtpChannel) || 'email';

    const regRes = await request(app).post('/api/v1/auth/architect/register').send({
      name: 'Arjun Mehta',
      email,
      mobileNumber,
      password: 'StrongPassword!1',
      confirmPassword: 'StrongPassword!1',
      verificationChannel: channel,
      architectProfile: {
        licenseNumber: 'COA/2020/112233',
        firmName: 'Mehta Studio',
      },
      ...overrides,
    });

    const latestOtp = otpDelivery.sent[otpDelivery.sent.length - 1];
    const verifyRes = await request(app).post('/api/v1/auth/verify-otp').send({
      email: channel === 'email' ? email : undefined,
      mobileNumber: channel === 'mobile' ? mobileNumber : undefined,
      channel,
      otp: latestOtp.code,
    });

    return { regRes, verifyRes };
  }

  it('registers an architect with full name, email, mobile number, password confirmation & persists account', async () => {
    const res = await request(app).post('/api/v1/auth/architect/register').send({
      name: 'Priya Nair',
      email: 'Priya.Nair@Build360.dev',
      mobileNumber: '+91 98765-43211',
      password: 'Architect!2026',
      confirmPassword: 'Architect!2026',
      verificationChannel: 'mobile',
      architectProfile: {
        licenseNumber: 'COA/2021/88990',
        firmName: 'Nair Associates',
        yearsOfExperience: 8,
      },
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('architect');
    expect(res.body.user.status).toBe('pending_verification');
    expect(res.body.user.email).toBe('priya.nair@build360.dev');
    expect(res.body.user.mobileNumber).toBe('+919876543211');
    expect(res.body.verification.channel).toBe('mobile');
    expect(otpDelivery.sent).toHaveLength(1);

    const persisted = await usersRepo.findByEmail('priya.nair@build360.dev');
    expect(persisted).not.toBeNull();
    expect(persisted?.passwordHash).toBeDefined();
    expect(persisted?.passwordHash).not.toBe('Architect!2026');
  });

  it('rejects mismatched password confirmation and weak passwords', async () => {
    const mismatchRes = await request(app).post('/api/v1/auth/architect/register').send({
      name: 'Arjun Mehta',
      email: 'arjun@build360.dev',
      mobileNumber: '+919876543210',
      password: 'StrongPassword!1',
      confirmPassword: 'DifferentPassword!1',
    });
    expect(mismatchRes.status).toBe(400);
    expect(mismatchRes.body.error).toMatch(/do not match/i);

    const weakRes = await request(app).post('/api/v1/auth/architect/register').send({
      name: 'Arjun Mehta',
      email: 'arjun@build360.dev',
      mobileNumber: '+919876543210',
      password: 'weak',
      confirmPassword: 'weak',
    });
    expect(weakRes.status).toBe(400);
  });

  it('supports approved identity-provider architect authentication and rejects unapproved providers', async () => {
    const unapproved = await request(app).post('/api/v1/auth/idp/architect').send({
      provider: 'random-unapproved-idp',
      idToken: 'valid-google-token-12345',
      mobileNumber: '+919811112222',
    });
    expect(unapproved.status).toBe(403);
    expect(unapproved.body.code).toBe('UNAPPROVED_IDP');

    const invalidToken = await request(app).post('/api/v1/auth/idp/architect').send({
      provider: 'google',
      idToken: 'invalid-token-value',
      mobileNumber: '+919811112222',
    });
    expect(invalidToken.status).toBe(401);

    const idpReg = await request(app).post('/api/v1/auth/idp/architect').send({
      provider: 'google',
      idToken: 'valid-google-token-12345',
      mobileNumber: '+919811112222',
    });
    expect(idpReg.status).toBe(201);
    expect(idpReg.body.requiresVerification).toBe(true);
    expect(idpReg.body.user.role).toBe('architect');
    expect(idpReg.body.user.emailVerified).toBe(true);
    expect(idpReg.body.user.mobileVerified).toBe(false);

    const otp = otpDelivery.sent[0].code;
    const verified = await request(app).post('/api/v1/auth/verify-otp').send({
      mobileNumber: '+919811112222',
      channel: 'mobile',
      otp,
    });
    expect(verified.status).toBe(200);
    expect(verified.body.token).toBeUndefined();
    expect(authCookieToken(verified)).not.toBe('');
    expect(verified.body.user.status).toBe('active');
    expect(verified.body.user.mobileVerified).toBe(true);

    // Subsequent IdP sign-in succeeds directly
    const idpLogin = await request(app).post('/api/v1/auth/idp/architect').send({
      provider: 'google',
      idToken: 'valid-google-token-12345',
    });
    expect(idpLogin.status).toBe(200);
    expect(idpLogin.body.requiresVerification).toBe(false);
    expect(idpLogin.body.token).toBeUndefined();
    expect(authCookieToken(idpLogin)).not.toBe('');
  });

  it('enforces duplicate email and duplicate mobile number validation', async () => {
    await registerAndActivateArchitect();

    const dupEmail = await request(app).post('/api/v1/auth/architect/register').send({
      name: 'Another Architect',
      email: 'ARJUN.ARCHITECT@build360.dev',
      mobileNumber: '+919800000001',
      password: 'StrongPassword!1',
      confirmPassword: 'StrongPassword!1',
    });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.code).toBe('DUPLICATE_EMAIL');

    const dupMobile = await request(app).post('/api/v1/auth/architect/register').send({
      name: 'Another Architect',
      email: 'unique.architect@build360.dev',
      mobileNumber: '+91 98765-43210',
      password: 'StrongPassword!1',
      confirmPassword: 'StrongPassword!1',
    });
    expect(dupMobile.status).toBe(409);
    expect(dupMobile.body.code).toBe('DUPLICATE_MOBILE');
  });

  it('handles incorrect OTP, max attempts lock, and expired OTP', async () => {
    await request(app).post('/api/v1/auth/architect/register').send({
      name: 'Arjun Mehta',
      email: 'otp.test@build360.dev',
      mobileNumber: '+919876543219',
      password: 'StrongPassword!1',
      confirmPassword: 'StrongPassword!1',
      verificationChannel: 'email',
    });

    const wrong1 = await request(app).post('/api/v1/auth/verify-otp').send({
      email: 'otp.test@build360.dev',
      channel: 'email',
      otp: '000000',
    });
    expect(wrong1.status).toBe(400);
    expect(wrong1.body.code).toBe('INVALID_OTP');

    await request(app).post('/api/v1/auth/verify-otp').send({
      email: 'otp.test@build360.dev',
      channel: 'email',
      otp: '000001',
    });

    const wrong3 = await request(app).post('/api/v1/auth/verify-otp').send({
      email: 'otp.test@build360.dev',
      channel: 'email',
      otp: '000002',
    });
    expect(wrong3.status).toBe(429);
    expect(wrong3.body.code).toBe('OTP_MAX_ATTEMPTS');

    // Resend fresh OTP and simulate expiry
    await request(app).post('/api/v1/auth/resend-otp').send({
      email: 'otp.test@build360.dev',
      channel: 'email',
    });
    const activeChallenge = otpRepo.records[otpRepo.records.length - 1];
    activeChallenge.expiresAt = new Date(Date.now() - 1000);
    const freshOtp = otpDelivery.sent[otpDelivery.sent.length - 1].code;

    const expiredRes = await request(app).post('/api/v1/auth/verify-otp').send({
      email: 'otp.test@build360.dev',
      channel: 'email',
      otp: freshOtp,
    });
    expect(expiredRes.status).toBe(410);
    expect(expiredRes.body.code).toBe('OTP_EXPIRED');
  });

  it('blocks login before OTP verification and supports secure login + session-revoking logout', async () => {
    await request(app).post('/api/v1/auth/architect/register').send({
      name: 'Arjun Mehta',
      email: 'login.test@build360.dev',
      mobileNumber: '+919876543222',
      password: 'StrongPassword!1',
      confirmPassword: 'StrongPassword!1',
      verificationChannel: 'email',
    });

    const unverifiedLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: 'login.test@build360.dev',
      password: 'StrongPassword!1',
    });
    expect(unverifiedLogin.status).toBe(403);
    expect(unverifiedLogin.body.code).toBe('ACCOUNT_PENDING_VERIFICATION');

    // Verify OTP
    await request(app).post('/api/v1/auth/verify-otp').send({
      email: 'login.test@build360.dev',
      channel: 'email',
      otp: otpDelivery.sent[0].code,
    });

    // Login using mobile number
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      identifier: '+919876543222',
      password: 'StrongPassword!1',
    });
    expect(loginRes.status).toBe(200);
    const token = authCookieToken(loginRes);

    const meBeforeLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meBeforeLogout.status).toBe(200);
    expect(meBeforeLogout.body.user.role).toBe('architect');

    // Logout revokes session
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meAfterLogout.status).toBe(401);
    expect(meAfterLogout.body.code).toBe('SESSION_REVOKED');
  });

  it('supports forgot password and account recovery with OTP verification and session invalidation', async () => {
    const { verifyRes } = await registerAndActivateArchitect({
      email: 'recover@build360.dev',
      mobileNumber: '+919876543233',
    });
    const oldSessionToken = authCookieToken(verifyRes);

    const forgotRes = await request(app).post('/api/v1/auth/forgot-password').send({
      identifier: 'recover@build360.dev',
      channel: 'mobile',
    });
    expect(forgotRes.status).toBe(200);

    const resetOtp = otpDelivery.sent[otpDelivery.sent.length - 1].code;

    const wrongOtpReset = await request(app).post('/api/v1/auth/reset-password').send({
      identifier: 'recover@build360.dev',
      channel: 'mobile',
      otp: '999999',
      newPassword: 'NewStrongPassword!2',
      confirmPassword: 'NewStrongPassword!2',
    });
    expect(wrongOtpReset.status).toBe(400);

    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      identifier: 'recover@build360.dev',
      channel: 'mobile',
      otp: resetOtp,
      newPassword: 'NewStrongPassword!2',
      confirmPassword: 'NewStrongPassword!2',
    });
    expect(resetRes.status).toBe(200);

    // Prior session must be revoked on password reset
    const meWithOldToken = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${oldSessionToken}`);
    expect(meWithOldToken.status).toBe(401);

    // Old password rejected, new password succeeds
    const oldPassLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: 'recover@build360.dev',
      password: 'StrongPassword!1',
    });
    expect(oldPassLogin.status).toBe(401);

    const newPassLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: 'recover@build360.dev',
      password: 'NewStrongPassword!2',
    });
    expect(newPassLogin.status).toBe(200);
  });

  it('revokes active sessions immediately when an architect account is suspended', async () => {
    const { token: adminToken } = await seedAdminUser();
    const { verifyRes } = await registerAndActivateArchitect({
      email: 'suspend.me@build360.dev',
      mobileNumber: '+919876543244',
    });

    const architectToken = authCookieToken(verifyRes);
    const architectId = verifyRes.body.user.id as string;

    const activeCheck = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${architectToken}`);
    expect(activeCheck.status).toBe(200);

    const suspendRes = await request(app)
      .patch(`/api/v1/auth/admin/users/${architectId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'suspended',
        reason: 'License verification failed audit',
      });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.user.status).toBe('suspended');
    expect(suspendRes.body.revokedSessions).toBeGreaterThanOrEqual(1);

    // Existing token must immediately fail on protected endpoints
    const afterSuspendMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${architectToken}`);
    expect(afterSuspendMe.status).toBe(401);

    const afterSuspendModules = await request(app)
      .get('/api/v1/modules')
      .set('Authorization', `Bearer ${architectToken}`);
    expect(afterSuspendModules.status).toBe(401);

    // Suspended user cannot log in
    const loginAttempt = await request(app).post('/api/v1/auth/login').send({
      identifier: 'suspend.me@build360.dev',
      password: 'StrongPassword!1',
    });
    expect(loginAttempt.status).toBe(403);
    expect(loginAttempt.body.code).toBe('ACCOUNT_SUSPENDED');
  });

  it('prevents unauthorized role escalation across registration, profile updates, and admin endpoints', async () => {
    const { adminId, token: adminToken } = await seedAdminUser();

    // 1. Self-registering as admin via /register is blocked
    const registerAdmin = await request(app).post('/api/v1/auth/register').send({
      name: 'Attacker User',
      email: 'attacker@build360.dev',
      mobileNumber: '+919876543255',
      password: 'StrongPassword!1',
      confirmPassword: 'StrongPassword!1',
      role: 'admin',
    });
    expect(registerAdmin.status).toBe(403);
    expect(registerAdmin.body.code).toBe('UNAUTHORIZED_ROLE_ESCALATION');

    // 2. Self-registering as admin via /architect/register is blocked
    const architectEscalate = await request(app).post('/api/v1/auth/architect/register').send({
      name: 'Attacker Architect',
      email: 'attacker2@build360.dev',
      mobileNumber: '+919876543256',
      password: 'StrongPassword!1',
      confirmPassword: 'StrongPassword!1',
      role: 'admin',
    });
    expect(architectEscalate.status).toBe(403);
    expect(architectEscalate.body.code).toBe('UNAUTHORIZED_ROLE_ESCALATION');

    // 3. Passing emailVerified / status override is blocked
    const statusTamper = await request(app).post('/api/v1/auth/architect/register').send({
      name: 'Tamper User',
      email: 'tamper@build360.dev',
      mobileNumber: '+919876543257',
      password: 'StrongPassword!1',
      confirmPassword: 'StrongPassword!1',
      status: 'active',
    });
    expect(statusTamper.status).toBe(403);

    // 4. Activated architect cannot escalate via PATCH /me or admin endpoints
    const { verifyRes } = await registerAndActivateArchitect({
      email: 'normal.arch@build360.dev',
      mobileNumber: '+919876543258',
    });
    const archToken = authCookieToken(verifyRes);
    const archId = verifyRes.body.user.id as string;

    const patchRole = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${archToken}`)
      .send({ role: 'admin' });
    expect(patchRole.status).toBe(403);
    expect(patchRole.body.code).toBe('UNAUTHORIZED_ROLE_ESCALATION');

    const callAdminAssign = await request(app)
      .patch(`/api/v1/auth/admin/users/${archId}/role`)
      .set('Authorization', `Bearer ${archToken}`)
      .send({ role: 'admin' });
    expect(callAdminAssign.status).toBe(403);

    const callAdminSuspend = await request(app)
      .patch(`/api/v1/auth/admin/users/${adminId}/status`)
      .set('Authorization', `Bearer ${archToken}`)
      .send({ status: 'suspended' });
    expect(callAdminSuspend.status).toBe(403);

    // 5. Authorized admin can assign architect/contractor roles properly
    const adminAssign = await request(app)
      .patch(`/api/v1/auth/admin/users/${archId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'contractor' });
    expect(adminAssign.status).toBe(200);
    expect(adminAssign.body.user.role).toBe('contractor');
  });

  it('rejects missing bearer token on /me and invalid payloads with 400', async () => {
    const invalidReg = await request(app).post('/api/v1/auth/register').send({
      email: 'invalid-email',
      password: '123',
    });
    expect(invalidReg.status).toBe(400);

    const missingLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'test@example.com',
    });
    expect(missingLogin.status).toBe(400);

    const noTokenMe = await request(app).get('/api/v1/auth/me');
    expect(noTokenMe.status).toBe(401);
  });

  it('validates Mongoose database persistence schemas for User, OtpChallenge, Session, and AuthAuditLog', () => {
    const validUser = new UserModel({
      name: 'Schema Architect',
      email: 'schema@build360.dev',
      mobileNumber: '+919876543299',
      password: 'hashed-password-value',
      role: 'architect',
      status: 'pending_verification',
      authProvider: 'local',
    });
    expect(validUser.validateSync()).toBeUndefined();

    const invalidRoleUser = new UserModel({
      name: 'Bad Role',
      email: 'bad@build360.dev',
      password: 'hashed-password-value',
      role: 'superadmin',
    });
    expect(invalidRoleUser.validateSync()).toBeDefined();

    const validOtp = new OtpChallengeModel({
      userId: validUser._id,
      channel: 'email',
      target: 'schema@build360.dev',
      purpose: 'registration_verify',
      codeHash: 'abc123',
      expiresAt: new Date(Date.now() + 60000),
    });
    expect(validOtp.validateSync()).toBeUndefined();

    const validSession = new SessionModel({
      sessionId: crypto.randomUUID(),
      userId: validUser._id,
      tokenVersion: 0,
      authProvider: 'local',
      expiresAt: new Date(Date.now() + 60000),
    });
    expect(validSession.validateSync()).toBeUndefined();

    const validAudit = new AuthAuditLogModel({
      userId: validUser._id,
      action: 'ARCHITECT_REGISTERED',
      outcome: 'success',
    });
    expect(validAudit.validateSync()).toBeUndefined();
  });
});

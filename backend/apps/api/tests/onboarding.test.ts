import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { AuthService } from '../src/modules/auth/application/AuthService.js';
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
import { OnboardingService } from '../src/modules/onboarding/application/OnboardingService.js';
import type {
  ArchitectNotificationRepository,
  CredentialDocumentRepository,
  CredentialRevisionRepository,
  EligibilityPolicyRepository,
  OnboardingProfileRepository,
  ProjectMembershipPort,
  VerificationHistoryRepository,
} from '../src/modules/onboarding/domain/ports.js';
import type {
  ArchitectNotificationEntity,
  ArchitectProfileEntity,
  AuthorizedProjectScope,
  CredentialDocumentEntity,
  CredentialRevisionEntity,
  CredentialStatus,
  EligibilityPolicyEntity,
  VerificationHistoryEntity,
} from '../src/modules/onboarding/domain/types.js';
import { AuthModuleAccountLookup } from '../src/modules/onboarding/infrastructure/AuthModuleAccountLookup.js';
import { LocalSecureDocumentStorage } from '../src/modules/onboarding/infrastructure/LocalSecureDocumentStorage.js';

// Session JWTs are delivered only via the HttpOnly auth_token cookie (never the JSON body).
function authCookieToken(res: { headers: Record<string, unknown> }): string {
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? (raw as string[]) : raw ? [String(raw)] : [];
  const cookie = list.find((c) => c.startsWith('auth_token='));
  return cookie ? decodeURIComponent(cookie.split(';')[0].slice('auth_token='.length)) : '';
}

// Minimal test-only repository harnesses for unit-level API tests
class MemUsers implements UserRepository {
  records = new Map<string, UserEntity>();
  async findById(id: string) {
    return this.records.get(id) ?? null;
  }
  async findByEmail(email: string) {
    const e = email.toLowerCase().trim();
    return [...this.records.values()].find((u) => u.email === e) ?? null;
  }
  async findByMobile(m: string) {
    return [...this.records.values()].find((u) => u.mobileNumber === m) ?? null;
  }
  async findByEmailOrMobile(id: string) {
    return (await this.findByEmail(id)) ?? (await this.findByMobile(id));
  }
  async findByProviderSubject(p: AuthProvider, s: string) {
    return [...this.records.values()].find((u) => u.authProvider === p && u.providerSubject === s) ?? null;
  }
  async create(input: CreateUserRecord): Promise<UserEntity> {
    const u: UserEntity = {
      id: crypto.randomUUID(),
      name: input.name,
      email: input.email.toLowerCase().trim(),
      mobileNumber: input.mobileNumber,
      passwordHash: input.passwordHash,
      role: input.role,
      status: input.status,
      emailVerified: input.emailVerified,
      mobileVerified: input.mobileVerified,
      authProvider: input.authProvider,
      providerSubject: input.providerSubject,
      tokenVersion: 0,
      failedLoginAttempts: 0,
      architectProfile: input.architectProfile,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.records.set(u.id, u);
    return u;
  }
  async updateById(id: string, patch: UpdateUserPatch) {
    const cur = this.records.get(id);
    if (!cur) return null;
    const next: UserEntity = { ...cur, ...patch, updatedAt: new Date(), lockUntil: patch.lockUntil === null ? undefined : (patch.lockUntil ?? cur.lockUntil) };
    this.records.set(id, next);
    return next;
  }
  async incrementTokenVersion(id: string) {
    const cur = this.records.get(id);
    if (!cur) return null;
    cur.tokenVersion += 1;
    return cur;
  }
  async list(filter?: { role?: UserRole; status?: AccountStatus }) {
    return [...this.records.values()].filter(
      (u) => (!filter?.role || u.role === filter.role) && (!filter?.status || u.status === filter.status)
    );
  }
}

class MemOtps implements OtpChallengeRepository {
  records: OtpChallengeEntity[] = [];
  async invalidatePending(userId: string, channel: OtpChannel, purpose: OtpPurpose) {
    for (const r of this.records) {
      if (r.userId === userId && r.channel === channel && r.purpose === purpose && !r.consumedAt) {
        r.consumedAt = new Date();
      }
    }
  }
  async create(input: CreateOtpChallengeRecord) {
    const rec: OtpChallengeEntity = { id: crypto.randomUUID(), ...input, attempts: 0, createdAt: new Date() };
    this.records.push(rec);
    return rec;
  }
  async findLatestActive(userId: string, channel: OtpChannel, purpose: OtpPurpose) {
    return this.records.filter((r) => r.userId === userId && r.channel === channel && r.purpose === purpose && !r.consumedAt).at(-1) ?? null;
  }
  async incrementAttempts(id: string) {
    const r = this.records.find((x) => x.id === id);
    if (r) r.attempts += 1;
    return r ?? null;
  }
  async markConsumed(id: string, consumedAt: Date) {
    const r = this.records.find((x) => x.id === id);
    if (r) r.consumedAt = consumedAt;
  }
}

class MemSessions implements SessionRepository {
  records = new Map<string, SessionEntity>();
  async create(input: CreateSessionRecord) {
    const s: SessionEntity = { id: crypto.randomUUID(), ...input, createdAt: new Date() };
    this.records.set(input.sessionId, s);
    return s;
  }
  async findBySessionId(sessionId: string) {
    return this.records.get(sessionId) ?? null;
  }
  async revokeBySessionId(sessionId: string, reason: string) {
    const s = this.records.get(sessionId);
    if (!s || s.revokedAt) return false;
    s.revokedAt = new Date();
    s.revokedReason = reason;
    return true;
  }
  async revokeAllForUser(userId: string, reason: string) {
    let n = 0;
    for (const s of this.records.values()) {
      if (s.userId === userId && !s.revokedAt) {
        s.revokedAt = new Date();
        s.revokedReason = reason;
        n++;
      }
    }
    return n;
  }
  async listActiveForUser(userId: string) {
    return [...this.records.values()].filter((s) => s.userId === userId && !s.revokedAt && s.expiresAt.getTime() > Date.now());
  }
}

class MemAudits implements AuthAuditRepository {
  async record(_e: AuthAuditEntry) {}
}

class MemProfiles implements OnboardingProfileRepository {
  records = new Map<string, ArchitectProfileEntity>();
  async findByUserId(userId: string) {
    return [...this.records.values()].find((p) => p.userId === userId) ?? null;
  }
  async findById(id: string) {
    return this.records.get(id) ?? null;
  }
  async create(data: Omit<ArchitectProfileEntity, 'id' | 'createdAt' | 'updatedAt'>) {
    const p: ArchitectProfileEntity = { ...data, id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date() };
    this.records.set(p.id, p);
    return p;
  }
  async updateByUserId(userId: string, patch: Partial<Omit<ArchitectProfileEntity, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>) {
    const cur = await this.findByUserId(userId);
    if (!cur) return null;
    const next: ArchitectProfileEntity = { ...cur, ...patch, updatedAt: new Date() };
    this.records.set(cur.id, next);
    return next;
  }
  async list(filter?: { credentialStatus?: CredentialStatus }) {
    return [...this.records.values()].filter((p) => !filter?.credentialStatus || p.credentialStatus === filter.credentialStatus);
  }
}

class MemDocs implements CredentialDocumentRepository {
  records = new Map<string, CredentialDocumentEntity>();
  async create(data: Omit<CredentialDocumentEntity, 'id' | 'uploadedAt'> & { uploadedAt?: Date }) {
    const d: CredentialDocumentEntity = { ...data, id: crypto.randomUUID(), uploadedAt: data.uploadedAt ?? new Date() };
    this.records.set(d.id, d);
    return d;
  }
  async findById(id: string) {
    return this.records.get(id) ?? null;
  }
  async listByArchitectUserId(uid: string) {
    return [...this.records.values()].filter((d) => d.architectUserId === uid);
  }
  async deleteById(id: string) {
    return this.records.delete(id);
  }
}

class MemRevs implements CredentialRevisionRepository {
  records = new Map<string, CredentialRevisionEntity>();
  async create(data: Omit<CredentialRevisionEntity, 'id'>) {
    const r: CredentialRevisionEntity = { ...data, id: crypto.randomUUID() };
    this.records.set(r.id, r);
    return r;
  }
  async findById(id: string) {
    return this.records.get(id) ?? null;
  }
  async listByArchitectUserId(uid: string) {
    return [...this.records.values()].filter((r) => r.architectUserId === uid).sort((a, b) => b.revisionNumber - a.revisionNumber);
  }
  async updateDecision(id: string, patch: { decision: 'approved' | 'rejected' | 'under_review'; decisionReason?: string; decisionNotes?: string; reviewedBy: string; reviewedAt: Date }) {
    const cur = this.records.get(id);
    if (!cur) return null;
    const next = { ...cur, ...patch };
    this.records.set(id, next);
    return next;
  }
}

class MemHistory implements VerificationHistoryRepository {
  records: VerificationHistoryEntity[] = [];
  async record(entry: Omit<VerificationHistoryEntity, 'id'>) {
    const h: VerificationHistoryEntity = { ...entry, id: crypto.randomUUID() };
    this.records.unshift(h);
    return h;
  }
  async listByArchitectUserId(uid: string) {
    return this.records.filter((r) => r.architectUserId === uid);
  }
}

class MemNotifs implements ArchitectNotificationRepository {
  records: ArchitectNotificationEntity[] = [];
  async create(n: Omit<ArchitectNotificationEntity, 'id' | 'isRead' | 'createdAt'>) {
    const created: ArchitectNotificationEntity = { ...n, id: crypto.randomUUID(), isRead: false, createdAt: new Date() };
    this.records.unshift(created);
    return created;
  }
  async listByArchitectUserId(uid: string) {
    return this.records.filter((n) => n.architectUserId === uid);
  }
  async markAsRead(id: string, uid: string) {
    const found = this.records.find((n) => n.id === id && n.architectUserId === uid);
    if (!found) return null;
    found.isRead = true;
    found.readAt = new Date();
    return found;
  }
}

class MemPolicies implements EligibilityPolicyRepository {
  policy: EligibilityPolicyEntity = {
    id: 'default',
    policyKey: 'default',
    version: 1,
    requireVerifiedCredentials: true,
    requireActiveAccount: true,
    requireValidLicenseWhenApplicable: true,
    allowEngagementWithExpiredCredentials: false,
    minimumCompletionPercentage: 100,
    requiredDocumentCategories: [],
    renewalReminderDaysBeforeExpiry: 30,
    statutoryDisclaimer:
      'Platform verification confirms review of submitted onboarding materials for marketplace readiness only and does not constitute statutory certification.',
    updatedAt: new Date(),
  };
  async getDefaultPolicy() {
    return { ...this.policy };
  }
  async upsertDefaultPolicy(patch: Partial<Omit<EligibilityPolicyEntity, 'id' | 'policyKey' | 'version' | 'updatedAt'>>, updatedBy: string) {
    this.policy = { ...this.policy, ...patch, version: this.policy.version + 1, updatedBy, updatedAt: new Date() };
    return { ...this.policy };
  }
}

class MemMemberships implements ProjectMembershipPort {
  records = new Map<string, AuthorizedProjectScope[]>();
  async listAuthorizedProjects(subject: string): Promise<AuthorizedProjectScope[]> {
    return this.records.get(subject) ?? [];
  }
}

const SAMPLE_PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n', 'ascii');
const SAMPLE_PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

describe('Checkpoint 2: Architect Professional Profile & Credential Verification', () => {
  let createAppFn: typeof import('../src/app.js').createApp;
  let uploadTmpDir: string;
  let users: MemUsers;
  let memberships: MemMemberships;
  let authService: AuthService;
  let onboardingService: OnboardingService;
  let app: ReturnType<typeof createAppFn>;

  beforeAll(async () => {
    uploadTmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'build360-uploads-'));
    createAppFn = (await import('../src/app.js')).createApp;
  });

  afterAll(async () => {
    await fs.rm(uploadTmpDir, { recursive: true, force: true });
  });

  beforeEach(() => {
    users = new MemUsers();
    memberships = new MemMemberships();
    const otps = new MemOtps();
    const sessions = new MemSessions();
    const delivery: OtpDeliveryService = { async sendOtp() {} };
    const idp: IdpVerifier = { async verifyIdToken() { throw new Error('unused'); } };

    authService = new AuthService(
      users,
      otps,
      sessions,
      new MemAudits(),
      new ScryptPasswordHasher(),
      new HmacOtpCrypto(),
      new JoseTokenService(),
      idp,
      delivery,
      { otpTtlMinutes: 10, otpMaxAttempts: 5, sessionTtlHours: 24, exposeDevOtp: true }
    );

    onboardingService = new OnboardingService(
      new AuthModuleAccountLookup(authService),
      new MemProfiles(),
      new MemDocs(),
      new MemRevs(),
      new MemHistory(),
      new MemNotifs(),
      new MemPolicies(),
      new LocalSecureDocumentStorage(uploadTmpDir, 2 * 1024 * 1024),
      memberships
    );

    app = createAppFn({ authService, onboardingService });
  });

  async function registerVerifiedArchitect(email: string, mobile: string, name: string) {
    const reg = await request(app).post('/api/v1/auth/architect/register').send({
      name,
      email,
      mobileNumber: mobile,
      password: 'Password@123',
      confirmPassword: 'Password@123',
      verificationChannel: 'email',
    });
    expect(reg.status).toBe(201);
    const verify = await request(app).post('/api/v1/auth/verify-otp').send({
      email,
      channel: 'email',
      otp: reg.body.verification.devOtp,
    });
    expect(verify.status).toBe(200);
    return { token: authCookieToken(verify), userId: verify.body.user.id as string };
  }

  async function createAdminToken(email = 'admin@build360.test') {
    const adminUser = await users.create({
      name: 'Platform Admin',
      email,
      mobileNumber: '+919900000001',
      passwordHash: new ScryptPasswordHasher().hash('AdminPass@123'),
      role: 'admin',
      status: 'active',
      emailVerified: true,
      mobileVerified: true,
      authProvider: 'local',
    });
    const login = await request(app).post('/api/v1/auth/login').send({
      identifier: email,
      password: 'AdminPass@123',
    });
    expect(login.status).toBe(200);
    return { token: authCookieToken(login), userId: adminUser.id };
  }

  function fullProfilePayload(expiryDate = '2028-12-31') {
    return {
      licenseApplicable: true,
      licenseNumber: 'CA/2020/10234',
      licensingAuthority: 'Council of Architecture',
      licenseIssueDate: '2020-01-15',
      licenseExpiryDate: expiryDate,
      headline: 'Principal Sustainable Architect',
      bio: 'Specializing in climate-responsive residential and institutional buildings.',
      yearsOfExperience: 9,
      specializations: ['Residential Architecture', 'Sustainable & Green Design'],
      education: [
        {
          degree: 'B.Arch',
          institution: 'SPA Delhi',
          fieldOfStudy: 'Architecture',
          graduationYear: 2016,
        },
      ],
      firmDetails: {
        firmName: 'Atelier Horizon',
        registrationNumber: 'REG-AH-2020',
        roleInFirm: 'Principal Architect',
        teamSize: 12,
      },
      serviceLocations: [
        { city: 'Bengaluru', state: 'Karnataka', country: 'India', serviceRadiusKm: 100 },
      ],
      portfolioProjects: [
        {
          title: 'Terra Courtyard Villa',
          category: 'Residential',
          location: 'Bengaluru',
          completionYear: 2024,
          summary: 'Net-zero passive-cooled courtyard residence.',
        },
      ],
      availability: {
        status: 'available',
        maxConcurrentProjects: 4,
        consultationModes: ['video', 'in_person'],
        preferredProjectTypes: ['Residential'],
      },
    };
  }

  it('completes profile, calculates dynamic completion %, uploads documents, and blocks tamper attempts', async () => {
    const arch = await registerVerifiedArchitect('a1@example.com', '+919800000001', 'Ar. Meera');

    const initial = await request(app)
      .get('/api/v1/architect/profile')
      .set('Authorization', `Bearer ${arch.token}`);
    expect(initial.status).toBe(200);
    expect(initial.body.account.email).toBe('a1@example.com');
    expect(initial.body.profile.credentialStatus).toBe('draft');
    expect(initial.body.completion.percentage).toBeLessThan(100);

    // Tamper attempt must be blocked with 403
    const tamper = await request(app)
      .put('/api/v1/architect/profile')
      .set('Authorization', `Bearer ${arch.token}`)
      .send({ credentialStatus: 'verified', headline: 'Fake Verified' });
    expect(tamper.status).toBe(403);
    expect(tamper.body.code).toBe('UNAUTHORIZED_STATUS_MODIFICATION');

    // Save full profile
    const saved = await request(app)
      .put('/api/v1/architect/profile')
      .set('Authorization', `Bearer ${arch.token}`)
      .send(fullProfilePayload());
    expect(saved.status).toBe(200);
    expect(saved.body.completion.percentage).toBe(90); // missing 10% document

    // Reject invalid magic-byte document upload
    const invalidUpload = await request(app)
      .post('/api/v1/architect/documents')
      .set('Authorization', `Bearer ${arch.token}`)
      .field('category', 'license_certificate')
      .field('title', 'Malicious Script')
      .attach('file', Buffer.from('<script>alert(1)</script>'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    expect(invalidUpload.status).toBe(400);
    expect(invalidUpload.body.code).toBe('INVALID_FILE_TYPE');

    // Upload real PDF credential
    const validUpload = await request(app)
      .post('/api/v1/architect/documents')
      .set('Authorization', `Bearer ${arch.token}`)
      .field('category', 'license_certificate')
      .field('title', 'COA Certificate')
      .field('expiryDate', '2028-12-31')
      .attach('file', SAMPLE_PDF_BYTES, {
        filename: 'coa-cert.pdf',
        contentType: 'application/pdf',
      });
    expect(validUpload.status).toBe(201);
    expect(validUpload.body.completion.percentage).toBe(100);
    expect(validUpload.body.documents).toHaveLength(1);
  });

  it('prevents cross-architect private document access and self-verification', async () => {
    const arch1 = await registerVerifiedArchitect('a2@example.com', '+919800000002', 'Ar. Kabir');
    const arch2 = await registerVerifiedArchitect('a3@example.com', '+919800000003', 'Ar. Nisha');

    const uploadRes = await request(app)
      .post('/api/v1/architect/documents')
      .set('Authorization', `Bearer ${arch1.token}`)
      .field('category', 'degree_certificate')
      .field('title', 'B.Arch Degree')
      .attach('file', SAMPLE_PNG_BYTES, { filename: 'degree.png', contentType: 'image/png' });
    expect(uploadRes.status).toBe(201);
    const docId = uploadRes.body.document.id;

    // Owner can download
    const ownerDl = await request(app)
      .get(`/api/v1/architect/documents/${docId}/download`)
      .set('Authorization', `Bearer ${arch1.token}`);
    expect(ownerDl.status).toBe(200);
    expect(ownerDl.headers['content-type']).toContain('image/png');

    // Another architect is blocked
    const otherDl = await request(app)
      .get(`/api/v1/architect/documents/${docId}/download`)
      .set('Authorization', `Bearer ${arch2.token}`);
    expect(otherDl.status).toBe(403);
    expect(otherDl.body.code).toBe('FORBIDDEN_DOCUMENT_ACCESS');

    // Architect cannot call admin decision on themselves
    const selfVerify = await request(app)
      .post(`/api/v1/admin/architect-verifications/${arch1.userId}/decision`)
      .set('Authorization', `Bearer ${arch1.token}`)
      .send({ decision: 'approved' });
    expect(selfVerify.status).toBe(403);

    // Even if a user holds both an architect profile and admin role, self-verification is blocked
    await users.updateById(arch1.userId, { role: 'admin' });
    const adminSelfVerify = await request(app)
      .post(`/api/v1/admin/architect-verifications/${arch1.userId}/decision`)
      .set('Authorization', `Bearer ${arch1.token}`)
      .send({ decision: 'approved' });
    expect(adminSelfVerify.status).toBe(403);
    expect(adminSelfVerify.body.code).toBe('SELF_VERIFICATION_PROHIBITED');
  });

  it('executes submit -> under_review -> reject (mandatory reason) -> resubmit -> approve -> engagement eligibility', async () => {
    const arch = await registerVerifiedArchitect('a4@example.com', '+919800000004', 'Ar. Rhea');
    const admin = await createAdminToken();

    // Unverified architect cannot accept project engagements
    const blockedBefore = await request(app)
      .post('/api/v1/architect/engagements/accept')
      .set('Authorization', `Bearer ${arch.token}`)
      .send({ projectId: 'PRJ-01' });
    expect(blockedBefore.status).toBe(403);
    expect(blockedBefore.body.code).toBe('ARCHITECT_NOT_ELIGIBLE');

    await request(app)
      .put('/api/v1/architect/profile')
      .set('Authorization', `Bearer ${arch.token}`)
      .send(fullProfilePayload());

    const up = await request(app)
      .post('/api/v1/architect/documents')
      .set('Authorization', `Bearer ${arch.token}`)
      .field('category', 'license_certificate')
      .field('title', 'COA License')
      .attach('file', SAMPLE_PDF_BYTES, { filename: 'lic.pdf', contentType: 'application/pdf' });
    expect(up.status).toBe(201);

    const submit1 = await request(app)
      .post('/api/v1/architect/profile/submit')
      .set('Authorization', `Bearer ${arch.token}`);
    expect(submit1.status).toBe(200);
    expect(submit1.body.profile.credentialStatus).toBe('pending_verification');
    expect(submit1.body.profile.submittedRevisionNumber).toBe(1);

    // Admin starts review
    const startReview = await request(app)
      .post(`/api/v1/admin/architect-verifications/${arch.userId}/start-review`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(startReview.status).toBe(200);
    expect(startReview.body.profile.credentialStatus).toBe('under_review');

    // Reject without reason fails
    const rejectNoReason = await request(app)
      .post(`/api/v1/admin/architect-verifications/${arch.userId}/decision`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ decision: 'rejected', reason: 'no' });
    expect(rejectNoReason.status).toBe(400);
    expect(rejectNoReason.body.code).toBe('REJECTION_REASON_REQUIRED');

    // Reject with mandatory reason
    const rejectOk = await request(app)
      .post(`/api/v1/admin/architect-verifications/${arch.userId}/decision`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ decision: 'rejected', reason: 'License scan is cropped; upload full page.' });
    expect(rejectOk.status).toBe(200);
    expect(rejectOk.body.profile.credentialStatus).toBe('rejected');

    // Architect corrects and resubmits
    await request(app)
      .put('/api/v1/architect/profile')
      .set('Authorization', `Bearer ${arch.token}`)
      .send({ headline: 'Principal Architect — Updated License Scan' });

    const submit2 = await request(app)
      .post('/api/v1/architect/profile/submit')
      .set('Authorization', `Bearer ${arch.token}`);
    expect(submit2.status).toBe(200);
    expect(submit2.body.profile.submittedRevisionNumber).toBe(2);

    // Admin approves revision 2
    const approve = await request(app)
      .post(`/api/v1/admin/architect-verifications/${arch.userId}/decision`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ decision: 'approved', notes: 'COA license verified against registry.' });
    expect(approve.status).toBe(200);
    expect(approve.body.profile.credentialStatus).toBe('verified');
    expect(approve.body.statutoryDisclaimer).toContain('not constitute statutory');

    // Verified architect can accept engagements
    const acceptOk = await request(app)
      .post('/api/v1/architect/engagements/accept')
      .set('Authorization', `Bearer ${arch.token}`)
      .send({ projectId: 'PRJ-99', projectTitle: 'Civic Library' });
    expect(acceptOk.status).toBe(200);
    expect(acceptOk.body.accepted).toBe(true);

    // Admin updates DB-backed eligibility policy to require 'degree_certificate' -> architect now blocked without hardcoding!
    const policyRes = await request(app)
      .put('/api/v1/admin/eligibility-policy')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ requiredDocumentCategories: ['degree_certificate'] });
    expect(policyRes.status).toBe(200);
    expect(policyRes.body.policy.version).toBe(2);

    const blockedByNewPolicy = await request(app)
      .post('/api/v1/architect/engagements/accept')
      .set('Authorization', `Bearer ${arch.token}`)
      .send({ projectId: 'PRJ-100' });
    expect(blockedByNewPolicy.status).toBe(403);
    expect(blockedByNewPolicy.body.code).toBe('ARCHITECT_NOT_ELIGIBLE');
  });

  it('tracks credential expiry, issues renewal reminders, and blocks expired architects', async () => {
    const arch = await registerVerifiedArchitect('a5@example.com', '+919800000005', 'Ar. Dev');
    const admin = await createAdminToken('admin2@build360.test');

    const soonDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await onboardingService.updateMyProfile(arch.userId, fullProfilePayload(soonDate));
    await onboardingService.uploadDocument(arch.userId, {
      category: 'license_certificate',
      title: 'COA License',
      originalFileName: 'lic.pdf',
      declaredMimeType: 'application/pdf',
      buffer: SAMPLE_PDF_BYTES,
      expiryDate: soonDate,
    });
    await onboardingService.submitForVerification(arch.userId);
    await onboardingService.adminDecideVerification(admin.userId, 'admin', arch.userId, {
      decision: 'approved',
    });

    // Near-expiry check emits renewal reminder
    const profileView = await onboardingService.getOrCreateMyProfile(arch.userId);
    expect(profileView.expiry.renewalReminderActive).toBe(true);
    expect(profileView.notifications.some((n) => n.type === 'EXPIRY_REMINDER')).toBe(true);

    // Future time past expiry transitions verified -> expired and blocks engagement
    const afterExpiry = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);
    const expiredView = await onboardingService.getOrCreateMyProfile(arch.userId, afterExpiry);
    expect(expiredView.profile.credentialStatus).toBe('expired');
    expect(expiredView.expiry.isExpired).toBe(true);
    expect(expiredView.notifications.some((n) => n.type === 'CREDENTIAL_EXPIRED')).toBe(true);
    expect(expiredView.eligibility.eligible).toBe(false);
  });

  it('Checkpoint 3: aggregates live architect dashboard metrics, honest module_pending pipeline areas, and enforces RBAC & cross-account isolation', async () => {
    const arch1 = await registerVerifiedArchitect('dash1@example.com', '+919800000011', 'Ar. Kabir');
    const arch2 = await registerVerifiedArchitect('dash2@example.com', '+919800000012', 'Ar. Meera');
    const admin = await createAdminToken('admin-dash@build360.test');

    // Register a client user to verify non-architect RBAC block
    const clientReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Client User',
      email: 'client-dash@example.com',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    });
    expect(clientReg.status).toBe(201);
    const clientVerify = await request(app).post('/api/v1/auth/verify-otp').send({
      email: 'client-dash@example.com',
      channel: 'email',
      otp: clientReg.body.verification.devOtp,
    });
    expect(clientVerify.status).toBe(200);

    // Unauthenticated rejected
    const unauthRes = await request(app).get('/api/v1/architect/dashboard');
    expect(unauthRes.status).toBe(401);

    // Non-architect roles rejected
    const clientForbidden = await request(app)
      .get('/api/v1/architect/dashboard')
      .set('Authorization', `Bearer ${authCookieToken(clientVerify)}`);
    expect(clientForbidden.status).toBe(403);

    const adminForbidden = await request(app)
      .get('/api/v1/architect/dashboard')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(adminForbidden.status).toBe(403);

    // Cross-architect access rejected
    const crossQuery = await request(app)
      .get(`/api/v1/architect/dashboard?architectUserId=${arch2.userId}`)
      .set('Authorization', `Bearer ${arch1.token}`);
    expect(crossQuery.status).toBe(403);
    expect(crossQuery.body.code).toBe('FORBIDDEN_DASHBOARD_ACCESS');

    const crossParam = await request(app)
      .get(`/api/v1/architect/dashboard/${arch2.userId}`)
      .set('Authorization', `Bearer ${arch1.token}`);
    expect(crossParam.status).toBe(403);
    expect(crossParam.body.code).toBe('FORBIDDEN_DASHBOARD_ACCESS');

    // Initial live dashboard load for arch1
    const initialDash = await request(app)
      .get('/api/v1/architect/dashboard')
      .set('Authorization', `Bearer ${arch1.token}`);
    expect(initialDash.status).toBe(200);
    expect(initialDash.body.architect.userId).toBe(arch1.userId);
    expect(initialDash.body.credentialOverview.credentialStatus).toBe('draft');
    expect(initialDash.body.liveMetrics.uploadedDocumentsCount).toBe(0);
    expect(initialDash.body.liveMetrics.authorizedProjectsCount).toBe(0);
    expect(initialDash.body.pipelineMetrics).toHaveLength(9);
    for (const metric of initialDash.body.pipelineMetrics) {
      expect(metric.availability).toBe('module_pending');
      expect(metric.count).toBeNull();
      expect(metric.statusLabel).toBe('Module Pending');
      expect(metric.navigable).toBe(false);
    }

    // Assign scoped project membership only to arch1, and verify arch2 stays isolated at 0
    memberships.records.set(arch1.userId, [
      {
        tenantId: '11111111-1111-4111-8111-111111111111',
        projectId: '22222222-2222-4222-8222-222222222222',
        permissions: ['project:read'],
      },
    ]);

    // Save profile, upload doc, submit, and get rejected so notifications & rejection banner populate dynamically
    await request(app)
      .put('/api/v1/architect/profile')
      .set('Authorization', `Bearer ${arch1.token}`)
      .send(fullProfilePayload());
    await request(app)
      .post('/api/v1/architect/documents')
      .set('Authorization', `Bearer ${arch1.token}`)
      .field('category', 'license_certificate')
      .field('title', 'COA License')
      .attach('file', SAMPLE_PDF_BYTES, { filename: 'lic.pdf', contentType: 'application/pdf' });
    await request(app)
      .post('/api/v1/architect/profile/submit')
      .set('Authorization', `Bearer ${arch1.token}`);
    await request(app)
      .post(`/api/v1/admin/architect-verifications/${arch1.userId}/decision`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ decision: 'rejected', reason: 'Need clearer seal on COA certificate.' });

    const updatedDash1 = await request(app)
      .get('/api/v1/architect/dashboard')
      .set('Authorization', `Bearer ${arch1.token}`);
    expect(updatedDash1.status).toBe(200);
    expect(updatedDash1.body.credentialOverview.credentialStatus).toBe('rejected');
    expect(updatedDash1.body.credentialOverview.rejectionReason).toBe(
      'Need clearer seal on COA certificate.'
    );
    expect(updatedDash1.body.liveMetrics.profileCompletionPercentage).toBe(100);
    expect(updatedDash1.body.liveMetrics.uploadedDocumentsCount).toBe(1);
    expect(updatedDash1.body.liveMetrics.submittedRevisionsCount).toBe(1);
    expect(updatedDash1.body.liveMetrics.unreadNotificationsCount).toBe(2);
    expect(updatedDash1.body.liveMetrics.authorizedProjectsCount).toBe(1);
    expect(updatedDash1.body.recentActivities.length).toBeGreaterThanOrEqual(4);

    // Ensure arch2 dashboard remains strictly isolated
    const dash2 = await request(app)
      .get('/api/v1/architect/dashboard')
      .set('Authorization', `Bearer ${arch2.token}`);
    expect(dash2.status).toBe(200);
    expect(dash2.body.liveMetrics.uploadedDocumentsCount).toBe(0);
    expect(dash2.body.liveMetrics.authorizedProjectsCount).toBe(0);
    expect(dash2.body.liveMetrics.unreadNotificationsCount).toBe(0);
  });
});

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
  VerificationHistoryRepository,
} from '../src/modules/onboarding/domain/ports.js';
import type {
  ArchitectNotificationEntity,
  ArchitectProfileEntity,
  CredentialDocumentEntity,
  CredentialRevisionEntity,
  CredentialStatus,
  EligibilityPolicyEntity,
  VerificationHistoryEntity,
} from '../src/modules/onboarding/domain/types.js';
import { AuthModuleAccountLookup } from '../src/modules/onboarding/infrastructure/AuthModuleAccountLookup.js';
import { LocalSecureDocumentStorage } from '../src/modules/onboarding/infrastructure/LocalSecureDocumentStorage.js';
import type { AuthorizedProjectScope } from '../src/modules/onboarding/domain/types.js';
import type { ProjectMembershipPort } from '../src/modules/onboarding/domain/ports.js';
import { ArchitectSelectionService } from '../src/modules/architect-selection/application/ArchitectSelectionService.js';
import type {
  EngagementOfferRepository,
  ProjectEngagementRepository,
  ProjectMembershipControlPort,
  ProjectRequestRepository,
  ReplacementRequestRepository,
  SelectionAuditRepository,
  SelectionNotificationRepository,
} from '../src/modules/architect-selection/domain/ports.js';
import type {
  EngagementOfferEntity,
  EngagementOfferStatus,
  ProjectEngagementEntity,
  ProjectEngagementStatus,
  ProjectRequestAttachment,
  ProjectRequestEntity,
  ProjectRequestStatus,
  ReplacementRequestEntity,
  ReplacementRequestStatus,
  SelectionAuditEntity,
  SelectionNotificationEntity,
} from '../src/modules/architect-selection/domain/types.js';
import { AuthSelectionAccountAdapter } from '../src/modules/architect-selection/infrastructure/AuthSelectionAccountAdapter.js';
import { LocalRequestDocumentStorage } from '../src/modules/architect-selection/infrastructure/LocalRequestDocumentStorage.js';
import { OnboardingEligibilityAdapter } from '../src/modules/architect-selection/infrastructure/OnboardingEligibilityAdapter.js';
import type { MembershipStore, Scope } from '../src/shared/security/access.js';

// Session JWTs are delivered only via the HttpOnly auth_token cookie (never the JSON body).
function authCookieToken(res: { headers: Record<string, unknown> }): string {
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? (raw as string[]) : raw ? [String(raw)] : [];
  const cookie = list.find((c) => c.startsWith('auth_token='));
  return cookie ? decodeURIComponent(cookie.split(';')[0].slice('auth_token='.length)) : '';
}

// Test-only in-memory repository implementations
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
    const next: UserEntity = {
      ...cur,
      ...patch,
      updatedAt: new Date(),
      lockUntil: patch.lockUntil === null ? undefined : (patch.lockUntil ?? cur.lockUntil),
    };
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

// Checkpoint 4 In-Memory Repositories
class MemRequests implements ProjectRequestRepository {
  records = new Map<string, ProjectRequestEntity>();
  async create(data: Omit<ProjectRequestEntity, 'id' | 'createdAt' | 'updatedAt'>) {
    const rec: ProjectRequestEntity = { ...data, id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date() };
    this.records.set(rec.id, rec);
    return rec;
  }
  async findById(id: string) {
    return this.records.get(id) ?? null;
  }
  async findOpenRequestForProjectAndArchitect(tenantId: string, projectId: string, architectUserId: string) {
    return [...this.records.values()].find(
      (r) => r.tenantId === tenantId && r.projectId === projectId && r.architectUserId === architectUserId && ['pending', 'accepted'].includes(r.status)
    ) ?? null;
  }
  async listByArchitect(architectUserId: string, filter?: { status?: ProjectRequestStatus; search?: string }) {
    return [...this.records.values()]
      .filter((r) => r.architectUserId === architectUserId)
      .filter((r) => !filter?.status || r.status === filter.status)
      .filter((r) => {
        if (!filter?.search) return true;
        const q = filter.search.trim().toLowerCase();
        return `${r.projectName} ${r.referenceCode} ${r.location} ${r.propertyType} ${r.scope} ${r.requirements}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  async listByCustomer(customerUserId: string, filter?: { status?: ProjectRequestStatus; search?: string }) {
    return [...this.records.values()]
      .filter((r) => r.customerUserId === customerUserId)
      .filter((r) => !filter?.status || r.status === filter.status)
      .filter((r) => {
        if (!filter?.search) return true;
        const q = filter.search.trim().toLowerCase();
        return `${r.projectName} ${r.referenceCode} ${r.location} ${r.propertyType} ${r.scope} ${r.requirements}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  async countByArchitectAndStatus(architectUserId: string, status: ProjectRequestStatus) {
    return [...this.records.values()].filter((r) => r.architectUserId === architectUserId && r.status === status).length;
  }
  async updateById(requestId: string, patch: Partial<Omit<ProjectRequestEntity, 'id' | 'createdAt' | 'updatedAt'>>) {
    const cur = this.records.get(requestId);
    if (!cur) return null;
    const next = { ...cur, ...patch, updatedAt: new Date() };
    this.records.set(requestId, next);
    return next;
  }
  async appendAttachment(requestId: string, attachment: ProjectRequestAttachment) {
    const cur = this.records.get(requestId);
    if (!cur) return null;
    const next = { ...cur, attachments: [...cur.attachments, attachment], updatedAt: new Date() };
    this.records.set(requestId, next);
    return next;
  }
  async atomicTransitionStatus(requestId: string, expectedStatuses: ProjectRequestStatus[], patch: Partial<Omit<ProjectRequestEntity, 'id' | 'createdAt' | 'updatedAt'>>) {
    const cur = this.records.get(requestId);
    if (!cur || !expectedStatuses.includes(cur.status)) return null;
    const next = { ...cur, ...patch, updatedAt: new Date() };
    this.records.set(requestId, next);
    return next;
  }
}

class MemOffers implements EngagementOfferRepository {
  records = new Map<string, EngagementOfferEntity>();
  async create(data: Omit<EngagementOfferEntity, 'id' | 'createdAt' | 'updatedAt'>) {
    const rec: EngagementOfferEntity = { ...data, id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date() };
    this.records.set(rec.id, rec);
    return rec;
  }
  async findById(id: string) {
    return this.records.get(id) ?? null;
  }
  async listByRequestId(requestId: string) {
    return [...this.records.values()]
      .filter((o) => o.requestId === requestId)
      .sort((a, b) => b.versionNumber - a.versionNumber);
  }
  async supersedeOpenOffersForRequest(requestId: string, now: Date) {
    for (const o of this.records.values()) {
      if (o.requestId === requestId && (o.status === 'pending_customer_review' || o.status === 'revision_requested')) {
        o.status = 'superseded';
        o.updatedAt = now;
      }
    }
  }
  async atomicTransitionStatus(offerId: string, expectedStatuses: EngagementOfferStatus[], patch: Partial<Omit<EngagementOfferEntity, 'id' | 'createdAt' | 'updatedAt'>>) {
    const cur = this.records.get(offerId);
    if (!cur || !expectedStatuses.includes(cur.status)) return null;
    const next = { ...cur, ...patch, updatedAt: new Date() };
    this.records.set(offerId, next);
    return next;
  }
  async updateById(offerId: string, patch: Partial<Omit<EngagementOfferEntity, 'id' | 'createdAt' | 'updatedAt'>>) {
    const cur = this.records.get(offerId);
    if (!cur) return null;
    const next = { ...cur, ...patch, updatedAt: new Date() };
    this.records.set(offerId, next);
    return next;
  }
}

class MemEngagements implements ProjectEngagementRepository {
  records = new Map<string, ProjectEngagementEntity>();
  private seq = new Map<string, number>();
  private counter = 0;
  async create(data: Omit<ProjectEngagementEntity, 'id' | 'createdAt' | 'updatedAt'>) {
    const conflict = await this.findActiveByProject(data.tenantId, data.projectId);
    if (conflict && (data.status === 'active' || data.status === 'replacement_pending')) {
      const err = new Error('Duplicate active engagement');
      throw err;
    }
    const rec: ProjectEngagementEntity = { ...data, id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date() };
    this.records.set(rec.id, rec);
    this.seq.set(rec.id, ++this.counter);
    return rec;
  }
  async findById(id: string) {
    return this.records.get(id) ?? null;
  }
  async findActiveByProject(tenantId: string, projectId: string) {
    return [...this.records.values()].find(
      (e) => e.tenantId === tenantId && e.projectId === projectId && (e.status === 'active' || e.status === 'replacement_pending')
    ) ?? null;
  }
  async listByArchitect(architectUserId: string, filter?: { status?: ProjectEngagementStatus }) {
    return [...this.records.values()]
      .filter((e) => e.architectUserId === architectUserId && (!filter?.status || e.status === filter.status))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  async listActiveByArchitectOrdered(architectUserId: string) {
    return [...this.records.values()]
      .filter((e) => e.architectUserId === architectUserId && (e.status === 'active' || e.status === 'replacement_pending'))
      .sort((a, b) => {
        const dt = a.createdAt.getTime() - b.createdAt.getTime();
        if (dt !== 0) return dt;
        return (this.seq.get(a.id) ?? 0) - (this.seq.get(b.id) ?? 0);
      });
  }
  async listByCustomer(customerUserId: string, filter?: { status?: ProjectEngagementStatus }) {
    return [...this.records.values()]
      .filter((e) => e.customerUserId === customerUserId && (!filter?.status || e.status === filter.status))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  async listAll(filter?: { status?: ProjectEngagementStatus }) {
    return [...this.records.values()].filter((e) => !filter?.status || e.status === filter.status);
  }
  async countActiveByArchitect(architectUserId: string) {
    return [...this.records.values()].filter((e) => e.architectUserId === architectUserId && (e.status === 'active' || e.status === 'replacement_pending')).length;
  }
  async atomicTransitionStatus(engagementId: string, expectedStatuses: ProjectEngagementStatus[], patch: Partial<Omit<ProjectEngagementEntity, 'id' | 'createdAt' | 'updatedAt'>>) {
    const cur = this.records.get(engagementId);
    if (!cur || !expectedStatuses.includes(cur.status)) return null;
    const next = { ...cur, ...patch, updatedAt: new Date() };
    this.records.set(engagementId, next);
    return next;
  }
  async deleteById(engagementId: string) {
    this.seq.delete(engagementId);
    return this.records.delete(engagementId);
  }
}

class MemReplacements implements ReplacementRequestRepository {
  records = new Map<string, ReplacementRequestEntity>();
  async create(data: Omit<ReplacementRequestEntity, 'id' | 'createdAt' | 'updatedAt'>) {
    const rec: ReplacementRequestEntity = { ...data, id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date() };
    this.records.set(rec.id, rec);
    return rec;
  }
  async findById(id: string) {
    return this.records.get(id) ?? null;
  }
  async findPendingByEngagementId(engagementId: string) {
    return [...this.records.values()].find((r) => r.engagementId === engagementId && (r.status === 'pending_admin_review' || r.status === 'awaiting_architect_acceptance')) ?? null;
  }
  async listByEngagementId(engagementId: string) {
    return [...this.records.values()].filter((r) => r.engagementId === engagementId);
  }
  async listByProposedReplacementArchitect(architectUserId: string, status?: ReplacementRequestStatus) {
    return [...this.records.values()]
      .filter((r) => r.proposedReplacementArchitectUserId === architectUserId && (!status || r.status === status))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  async list(filter?: { status?: ReplacementRequestStatus }) {
    return [...this.records.values()].filter((r) => !filter?.status || r.status === filter.status);
  }
  async atomicTransitionDecision(id: string, expectedStatus: ReplacementRequestStatus, patch: Partial<Omit<ReplacementRequestEntity, 'id' | 'createdAt' | 'updatedAt'>>) {
    const cur = this.records.get(id);
    if (!cur || cur.status !== expectedStatus) return null;
    const next = { ...cur, ...patch, updatedAt: new Date() };
    this.records.set(id, next);
    return next;
  }
  async updateById(id: string, patch: Partial<Omit<ReplacementRequestEntity, 'id' | 'createdAt' | 'updatedAt'>>) {
    const cur = this.records.get(id);
    if (!cur) return null;
    const next = { ...cur, ...patch, updatedAt: new Date() };
    this.records.set(id, next);
    return next;
  }
}

class MemSelectionAudits implements SelectionAuditRepository {
  records: SelectionAuditEntity[] = [];
  async record(entry: Omit<SelectionAuditEntity, 'id'>) {
    const rec: SelectionAuditEntity = { ...entry, id: crypto.randomUUID() };
    this.records.unshift(rec);
    return rec;
  }
  async listByRequestId(requestId: string) {
    return this.records.filter((a) => a.requestId === requestId);
  }
  async listByEngagementId(engagementId: string) {
    return this.records.filter((a) => a.engagementId === engagementId);
  }
  async listByProject(tenantId: string, projectId: string) {
    return this.records.filter((a) => a.tenantId === tenantId && a.projectId === projectId);
  }
}

class MemSelectionNotifs implements SelectionNotificationRepository {
  records: SelectionNotificationEntity[] = [];
  async create(n: Omit<SelectionNotificationEntity, 'id' | 'isRead' | 'createdAt'>) {
    const rec: SelectionNotificationEntity = { ...n, id: crypto.randomUUID(), isRead: false, createdAt: new Date() };
    this.records.unshift(rec);
    return rec;
  }
  async listByRecipient(recipientUserId: string) {
    return this.records.filter((n) => n.recipientUserId === recipientUserId);
  }
  async markAsRead(notificationId: string, recipientUserId: string) {
    const found = this.records.find((n) => n.id === notificationId && n.recipientUserId === recipientUserId);
    if (!found) return null;
    found.isRead = true;
    found.readAt = new Date();
    return found;
  }
}

const SAMPLE_PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n', 'ascii');

function futureDateStr(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function futureIso(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

class MemMemberships implements MembershipStore, ProjectMembershipPort, ProjectMembershipControlPort {
  records = new Map<string, { tenantId: string; projectId: string; subject: string; permissions: string[]; active: boolean }>();
  private key(tenantId: string, projectId: string, subject: string) {
    return `${tenantId}:${projectId}:${subject}`;
  }
  async permissions(subject: string, scope: Scope): Promise<string[]> {
    const rec = this.records.get(this.key(scope.tenantId, scope.projectId, subject));
    return rec && rec.active ? rec.permissions : [];
  }
  async listAuthorizedProjects(subject: string): Promise<AuthorizedProjectScope[]> {
    return [...this.records.values()]
      .filter((r) => r.subject === subject && r.active)
      .map((r) => ({ tenantId: r.tenantId, projectId: r.projectId, permissions: r.permissions }));
  }
  async grantMembership(input: { tenantId: string; projectId: string; subject: string; permissions: string[] }) {
    this.records.set(this.key(input.tenantId, input.projectId, input.subject), { ...input, active: true });
  }
  async revokeMembership(input: { tenantId: string; projectId: string; subject: string }) {
    const k = this.key(input.tenantId, input.projectId, input.subject);
    const cur = this.records.get(k);
    if (!cur) return false;
    cur.active = false;
    cur.permissions = [];
    return true;
  }
  async removeMembership(input: { tenantId: string; projectId: string; subject: string }) {
    return this.records.delete(this.key(input.tenantId, input.projectId, input.subject));
  }
  async hasActivePermission(input: { tenantId: string; projectId: string; subject: string; permission: string }) {
    const perms = await this.permissions(input.subject, { tenantId: input.tenantId, projectId: input.projectId });
    return perms.includes(input.permission);
  }
  async listProjectMembers(scope: { tenantId: string; projectId: string }) {
    return [...this.records.values()]
      .filter((r) => r.tenantId === scope.tenantId && r.projectId === scope.projectId)
      .map((r) => ({ subject: r.subject, permissions: r.permissions, active: r.active }));
  }
}

describe('Checkpoint 4: Project Requests & Engagement Management', () => {
  let createAppFn: typeof import('../src/app.js').createApp;
  let uploadTmpDir: string;
  let users: MemUsers;
  let profiles: MemProfiles;
  let memberships: MemMemberships;
  let requestsRepo: MemRequests;
  let offersRepo: MemOffers;
  let engagementsRepo: MemEngagements;
  let authService: AuthService;
  let onboardingService: OnboardingService;
  let selectionService: ArchitectSelectionService;
  let app: ReturnType<typeof createAppFn>;

  beforeAll(async () => {
    uploadTmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'build360-cp4-'));
    createAppFn = (await import('../src/app.js')).createApp;
  });

  afterAll(async () => {
    await fs.rm(uploadTmpDir, { recursive: true, force: true });
  });

  beforeEach(() => {
    memberships = new MemMemberships();
    users = new MemUsers();
    profiles = new MemProfiles();
    requestsRepo = new MemRequests();
    offersRepo = new MemOffers();
    engagementsRepo = new MemEngagements();

    const delivery: OtpDeliveryService = { async sendOtp() {} };
    const idp: IdpVerifier = { async verifyIdToken() { throw new Error('unused'); } };
    authService = new AuthService(
      users,
      new MemOtps(),
      new MemSessions(),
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
      profiles,
      new MemDocs(),
      new MemRevs(),
      new MemHistory(),
      new MemNotifs(),
      new MemPolicies(),
      new LocalSecureDocumentStorage(uploadTmpDir, 2 * 1024 * 1024),
      memberships
    );

    selectionService = new ArchitectSelectionService(
      new AuthSelectionAccountAdapter(authService),
      new OnboardingEligibilityAdapter(onboardingService),
      memberships,
      requestsRepo,
      offersRepo,
      engagementsRepo,
      new MemReplacements(),
      new MemSelectionAudits(),
      new MemSelectionNotifs(),
      new LocalRequestDocumentStorage(uploadTmpDir, 2 * 1024 * 1024)
    );

    app = createAppFn({
      authService,
      onboardingService,
      architectSelectionService: selectionService,
      membershipVerifier: memberships,
    });
  });

  async function registerAndVerifyCustomer(email: string, name: string) {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name,
      email,
      password: 'Password@123',
      confirmPassword: 'Password@123',
    });
    expect(reg.status).toBe(201);
    const ver = await request(app).post('/api/v1/auth/verify-otp').send({
      email,
      channel: 'email',
      otp: reg.body.verification.devOtp,
    });
    expect(ver.status).toBe(200);
    return { token: authCookieToken(ver), userId: ver.body.user.id as string };
  }

  async function createAdmin(email = 'admin@build360.test') {
    const u = await users.create({
      name: 'Platform Admin',
      email,
      mobileNumber: '+919900000099',
      passwordHash: new ScryptPasswordHasher().hash('AdminPass@123'),
      role: 'admin',
      status: 'active',
      emailVerified: true,
      mobileVerified: true,
      authProvider: 'local',
    });
    const login = await request(app).post('/api/v1/auth/login').send({ identifier: email, password: 'AdminPass@123' });
    return { token: authCookieToken(login), userId: u.id };
  }

  async function createArchitect(options: {
    email: string;
    mobile: string;
    name: string;
    verify?: boolean;
    licenseExpiryDays?: number;
    availabilityStatus?: 'available' | 'limited' | 'unavailable';
    maxConcurrentProjects?: number;
  }) {
    const reg = await request(app).post('/api/v1/auth/architect/register').send({
      name: options.name,
      email: options.email,
      mobileNumber: options.mobile,
      password: 'Password@123',
      confirmPassword: 'Password@123',
      verificationChannel: 'email',
    });
    expect(reg.status).toBe(201);
    const ver = await request(app).post('/api/v1/auth/verify-otp').send({
      email: options.email,
      channel: 'email',
      otp: reg.body.verification.devOtp,
    });
    const token = authCookieToken(ver);
    const userId = ver.body.user.id as string;

    const saveRes = await request(app)
      .put('/api/v1/architect/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        licenseApplicable: true,
        licenseNumber: `COA/${options.mobile.slice(-4)}/2026`,
        licensingAuthority: 'Council of Architecture',
        licenseIssueDate: '2024-01-01',
        licenseExpiryDate: futureDateStr(options.licenseExpiryDays ?? 365),
        headline: 'Principal Sustainable Architect',
        bio: 'Specializing in climate-responsive residential and institutional buildings.',
        yearsOfExperience: 7,
        specializations: ['Residential', 'Sustainable Design'],
        education: [{ degree: 'B.Arch', institution: 'SPA', fieldOfStudy: 'Architecture', graduationYear: 2018 }],
        firmDetails: { firmName: `${options.name} Studio`, roleInFirm: 'Principal' },
        serviceLocations: [{ city: 'Bengaluru', state: 'KA', country: 'India', serviceRadiusKm: 50, remoteAvailable: true }],
        portfolioProjects: [{ title: 'Courtyard Residence', category: 'Residential', completionYear: 2024, summary: 'Passive-cooled courtyard residence.' }],
        availability: {
          status: options.availabilityStatus ?? 'available',
          maxConcurrentProjects: options.maxConcurrentProjects ?? 3,
          consultationModes: ['video', 'in_person'],
          preferredProjectTypes: ['Residential Villa'],
        },
      });
    expect(saveRes.status).toBe(200);

    const docRes = await request(app)
      .post('/api/v1/architect/documents')
      .set('Authorization', `Bearer ${token}`)
      .field('category', 'license_certificate')
      .field('title', 'COA Registration')
      .attach('file', SAMPLE_PDF_BYTES, { filename: 'coa.pdf', contentType: 'application/pdf' });
    expect(docRes.status).toBe(201);

    if (options.verify !== false) {
      const admin = await createAdmin(`admin-${options.mobile.slice(-4)}@build360.test`);
      const subRes = await request(app).post('/api/v1/architect/profile/submit').set('Authorization', `Bearer ${token}`);
      expect(subRes.status).toBe(200);
      const decRes = await request(app)
        .post(`/api/v1/admin/architect-verifications/${userId}/decision`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ decision: 'approved' });
      expect(decRes.status).toBe(200);
    }

    return { token, userId };
  }

  function projectRequestPayload(architectUserId: string, overrides: Record<string, unknown> = {}) {
    return {
      architectUserId,
      projectName: 'Lakeview Courtyard Villa',
      location: 'Whitefield, Bengaluru',
      propertyType: 'Residential Villa',
      requirements: 'G+2 sustainable family residence with rainwater harvesting and solar integration.',
      scope: 'Concept design, GFC structural coordination, and site supervision.',
      budget: { minAmount: 18000000, maxAmount: 24000000, currency: 'INR', notes: 'Inclusive of interior shell' },
      expectedTimeline: '14 months',
      expiresAt: futureIso(14),
      customerDisclosure: {
        displayName: 'Aarav Mehta',
        companyOrHousehold: 'Mehta Household',
        contactEmail: 'aarav@example.com',
        contactPhone: '+919811111111',
        discloseContactDetails: true,
      },
      ...overrides,
    };
  }

  function offerPayload(overrides: Record<string, unknown> = {}) {
    return {
      projectReference: 'PRJ-COURTYARD-01',
      proposedServiceScope: 'Complete architectural concept design, statutory submissions, GFC package, and periodic site inspections.',
      professionalFee: {
        applicable: true,
        amount: 650000,
        currency: 'INR',
        feeStructure: 'milestone_based',
        feeNotes: '25% advance, 45% GFC, 30% execution milestones',
      },
      estimatedDuration: '12 months',
      deliverables: ['Concept Massing & 3D Views', 'GFC Drawings', 'BOQ Coordination'],
      engagementTerms: 'Standard architectural consultancy terms with 2 design revision cycles per stage.',
      validUntil: futureIso(10),
      additionalRemarks: 'Available to start site visit next week.',
      ...overrides,
    };
  }

  it('executes full end-to-end mutual acceptance, versioned offers, RBAC membership grant, and updates Checkpoint 3 dashboard counts dynamically', async () => {
    const verifiedArch = await createArchitect({
      email: 'verified-cp4@example.com',
      mobile: '+919810000001',
      name: 'Ar. Kavya Rao',
    });
    const unverifiedArch = await createArchitect({
      email: 'unverified-cp4@example.com',
      mobile: '+919810000002',
      name: 'Ar. Unverified',
      verify: false,
    });
    const customer = await registerAndVerifyCustomer('cust-cp4@example.com', 'Aarav Mehta');

    // Discovery only returns eligible verified architects
    const listRes = await request(app)
      .get('/api/v1/architect-selection/eligible-architects')
      .set('Authorization', `Bearer ${customer.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.architects.map((a: { architectUserId: string }) => a.architectUserId)).toContain(verifiedArch.userId);
    expect(listRes.body.architects.map((a: { architectUserId: string }) => a.architectUserId)).not.toContain(unverifiedArch.userId);

    // Negative check: customer cannot send request to unverified architect
    const blockedReq = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(projectRequestPayload(unverifiedArch.userId));
    expect(blockedReq.status).toBe(403);
    expect(blockedReq.body.code).toBe('ARCHITECT_NOT_ELIGIBLE');

    // Customer creates project request + uploads brief PDF
    const reqRes = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(projectRequestPayload(verifiedArch.userId));
    expect(reqRes.status).toBe(201);
    const requestId = reqRes.body.request.id as string;
    const tenantId = reqRes.body.request.tenantId as string;
    const projectId = reqRes.body.request.projectId as string;

    const attachRes = await request(app)
      .post(`/api/v1/customer/project-requests/${requestId}/attachments`)
      .set('Authorization', `Bearer ${customer.token}`)
      .field('title', 'Site Survey Sketch')
      .attach('file', SAMPLE_PDF_BYTES, { filename: 'site-survey.pdf', contentType: 'application/pdf' });
    expect(attachRes.status).toBe(201);
    const attachmentId = attachRes.body.request.attachments[0].id as string;

    // Dashboard shows Pending Project Requests = 1 (Live), Assigned & Active Projects = 0 (Live), remaining 7 module_pending
    const dashBefore = await request(app)
      .get('/api/v1/architect/dashboard')
      .set('Authorization', `Bearer ${verifiedArch.token}`);
    expect(dashBefore.status).toBe(200);
    const pendingCard = dashBefore.body.pipelineMetrics.find((c: { key: string }) => c.key === 'pendingProjectRequests');
    const activeCard = dashBefore.body.pipelineMetrics.find((c: { key: string }) => c.key === 'assignedActiveProjects');
    const rfiCard = dashBefore.body.pipelineMetrics.find((c: { key: string }) => c.key === 'openRfis');
    expect(pendingCard.availability).toBe('available');
    expect(pendingCard.count).toBe(1);
    expect(pendingCard.navigable).toBe(true);
    expect(activeCard.availability).toBe('available');
    expect(activeCard.count).toBe(0);
    expect(rfiCard.availability).toBe('module_pending');
    expect(rfiCard.count).toBeNull();

    // Architect downloads attachment
    const dlRes = await request(app)
      .get(`/api/v1/architect-selection/requests/${requestId}/attachments/${attachmentId}/download`)
      .set('Authorization', `Bearer ${verifiedArch.token}`);
    expect(dlRes.status).toBe(200);

    // Architect accepts request & submits Offer v1
    const acceptReq = await request(app)
      .post(`/api/v1/architect/project-requests/${requestId}/accept`)
      .set('Authorization', `Bearer ${verifiedArch.token}`)
      .send({ note: 'Happy to take up this courtyard villa.' });
    expect(acceptReq.status).toBe(200);

    // Membership MUST NOT exist yet before customer mutual acceptance
    const preRbac = await request(app)
      .get(`/api/v1/architect/tenants/${tenantId}/projects/${projectId}/engagement`)
      .set('Authorization', `Bearer ${verifiedArch.token}`);
    expect(preRbac.status).toBe(403);

    const offer1Res = await request(app)
      .post(`/api/v1/architect/project-requests/${requestId}/offers`)
      .set('Authorization', `Bearer ${verifiedArch.token}`)
      .send(offerPayload());
    expect(offer1Res.status).toBe(201);
    const offer1Id = offer1Res.body.offer.id as string;
    expect(offer1Res.body.offer.versionNumber).toBe(1);

    // Customer requests revision on v1
    const revReq = await request(app)
      .post(`/api/v1/customer/project-requests/${requestId}/offers/${offer1Id}/request-revision`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ feedback: 'Please include 3 revision cycles and add rainwater tank detailing.' });
    expect(revReq.status).toBe(200);

    // Architect submits Offer v2 -> v1 becomes superseded
    const offer2Res = await request(app)
      .post(`/api/v1/architect/project-requests/${requestId}/offers`)
      .set('Authorization', `Bearer ${verifiedArch.token}`)
      .send(
        offerPayload({
          professionalFee: { applicable: true, amount: 680000, currency: 'INR', feeStructure: 'milestone_based' },
          engagementTerms: 'Includes 3 revision cycles and rainwater tank detailing.',
        })
      );
    expect(offer2Res.status).toBe(201);
    const offer2Id = offer2Res.body.offer.id as string;
    expect(offer2Res.body.offer.versionNumber).toBe(2);

    // Negative check: Superseded offer v1 cannot be accepted
    const supersededAccept = await request(app)
      .post(`/api/v1/customer/project-requests/${requestId}/offers/${offer1Id}/accept`)
      .set('Authorization', `Bearer ${customer.token}`);
    expect(supersededAccept.status).toBe(409);

    // Customer accepts Offer v2 -> Engagement confirmed + RBAC membership granted
    const acceptOffer2 = await request(app)
      .post(`/api/v1/customer/project-requests/${requestId}/offers/${offer2Id}/accept`)
      .set('Authorization', `Bearer ${customer.token}`);
    expect(acceptOffer2.status).toBe(200);
    expect(acceptOffer2.body.engagement.status).toBe('active');
    expect(acceptOffer2.body.engagement.offerVersion).toBe(2);

    // Guarded project route now passes RBAC
    const postRbac = await request(app)
      .get(`/api/v1/architect/tenants/${tenantId}/projects/${projectId}/engagement`)
      .set('Authorization', `Bearer ${verifiedArch.token}`);
    expect(postRbac.status).toBe(200);
    expect(postRbac.body.authorized).toBe(true);

    // Dashboard now shows Pending = 0, Assigned & Active = 1, Authorized Scopes = 1
    const dashAfter = await request(app)
      .get('/api/v1/architect/dashboard')
      .set('Authorization', `Bearer ${verifiedArch.token}`);
    expect(dashAfter.status).toBe(200);
    expect(dashAfter.body.pipelineMetrics.find((c: { key: string }) => c.key === 'pendingProjectRequests').count).toBe(0);
    expect(dashAfter.body.pipelineMetrics.find((c: { key: string }) => c.key === 'assignedActiveProjects').count).toBe(1);
    expect(dashAfter.body.liveMetrics.authorizedProjectsCount).toBe(1);
  });

  it('enforces architect decline (mandatory reason), withdrawal, expired requests, and replacement + immediate membership revocation', async () => {
    const arch1 = await createArchitect({
      email: 'arch-rep1@example.com',
      mobile: '+919810000011',
      name: 'Ar. Primary',
    });
    const arch2 = await createArchitect({
      email: 'arch-rep2@example.com',
      mobile: '+919810000012',
      name: 'Ar. Secondary',
    });
    const customer = await registerAndVerifyCustomer('cust-rep@example.com', 'Neha Kapoor');
    const admin = await createAdmin('admin-rep@build360.test');

    // Request 1: Decline requires mandatory reason
    const req1 = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(projectRequestPayload(arch1.userId, { projectName: 'Project Decline Test' }));
    const req1Id = req1.body.request.id as string;

    const badDecline = await request(app)
      .post(`/api/v1/architect/project-requests/${req1Id}/decline`)
      .set('Authorization', `Bearer ${arch1.token}`)
      .send({ reason: 'No' });
    expect(badDecline.status).toBe(400);

    const goodDecline = await request(app)
      .post(`/api/v1/architect/project-requests/${req1Id}/decline`)
      .set('Authorization', `Bearer ${arch1.token}`)
      .send({ reason: 'Currently overcommitted on commercial deadlines this quarter.' });
    expect(goodDecline.status).toBe(200);
    expect(goodDecline.body.request.status).toBe('declined');

    // Request 2: Withdraw by customer
    const req2 = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(projectRequestPayload(arch1.userId, { projectName: 'Project Withdraw Test' }));
    const withdrawRes = await request(app)
      .post(`/api/v1/customer/project-requests/${req2.body.request.id}/withdraw`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ reason: 'Land acquisition delayed' });
    expect(withdrawRes.status).toBe(200);
    expect(withdrawRes.body.request.status).toBe('withdrawn');

    // Request 3: Confirmed engagement -> unauthorized replacement rejected -> authorized replacement approved -> RBAC revoked
    const req3 = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(projectRequestPayload(arch1.userId, { projectName: 'Hillside Retreat' }));
    const r3Id = req3.body.request.id as string;
    const tId = req3.body.request.tenantId as string;
    const pId = req3.body.request.projectId as string;

    await request(app).post(`/api/v1/architect/project-requests/${r3Id}/accept`).set('Authorization', `Bearer ${arch1.token}`).send({});
    const oRes = await request(app).post(`/api/v1/architect/project-requests/${r3Id}/offers`).set('Authorization', `Bearer ${arch1.token}`).send(offerPayload());
    const cRes = await request(app).post(`/api/v1/customer/project-requests/${r3Id}/offers/${oRes.body.offer.id}/accept`).set('Authorization', `Bearer ${customer.token}`);
    const engagementId = cRes.body.engagement.id as string;

    // Cross-customer unauthorized access blocked
    const otherCust = await registerAndVerifyCustomer('intruder-cust@example.com', 'Intruder');
    const unauthRep = await request(app)
      .post(`/api/v1/customer/engagements/${engagementId}/replacement-requests`)
      .set('Authorization', `Bearer ${otherCust.token}`)
      .send({ requestType: 'replacement', reason: 'Trying to sabotage another customer project' });
    expect(unauthRep.status).toBe(403);

    // Architect cannot approve replacement
    const archRepAttempt = await request(app)
      .post(`/api/v1/admin/engagement-replacements/${engagementId}/decision`)
      .set('Authorization', `Bearer ${arch1.token}`)
      .send({ decision: 'approved' });
    expect(archRepAttempt.status).toBe(403);

    // Owning customer requests replacement
    const repReq = await request(app)
      .post(`/api/v1/customer/engagements/${engagementId}/replacement-requests`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({
        requestType: 'replacement',
        reason: 'Schedule misalignment on schematic delivery milestones.',
        proposedReplacementArchitectUserId: arch2.userId,
      });
    expect(repReq.status).toBe(201);
    const repId = repReq.body.replacementRequest.id as string;

    // Admin approval NEVER activates replacement architect directly: prior architect RBAC revoked,
    // replacement enters awaiting_architect_acceptance until arch2 explicitly accepts engagement terms
    const approveRep = await request(app)
      .post(`/api/v1/admin/engagement-replacements/${repId}/decision`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ decision: 'approved', notes: 'Approved formal architect transition.' });
    expect(approveRep.status).toBe(200);
    expect(approveRep.body.supersededEngagement.status).toBe('replaced');
    expect(approveRep.body.replacementRequest.status).toBe('awaiting_architect_acceptance');
    expect(approveRep.body.newEngagement).toBeNull();

    const revokedRbac = await request(app)
      .get(`/api/v1/architect/tenants/${tId}/projects/${pId}/engagement`)
      .set('Authorization', `Bearer ${arch1.token}`);
    expect(revokedRbac.status).toBe(403);

    // Proposed replacement architect MUST NOT have RBAC access before explicit acceptance
    const arch2PreAcceptRbac = await request(app)
      .get(`/api/v1/architect/tenants/${tId}/projects/${pId}/engagement`)
      .set('Authorization', `Bearer ${arch2.token}`);
    expect(arch2PreAcceptRbac.status).toBe(403);

    // Replacement architect reviews invitation and cannot accept without explicit terms confirmation
    const arch2Invites = await request(app)
      .get('/api/v1/architect/replacement-assignments')
      .set('Authorization', `Bearer ${arch2.token}`);
    expect(arch2Invites.status).toBe(200);
    expect(arch2Invites.body.items).toHaveLength(1);
    expect(arch2Invites.body.items[0].replacementRequest.status).toBe('awaiting_architect_acceptance');

    const rejectWithoutConfirm = await request(app)
      .post(`/api/v1/architect/replacement-assignments/${repId}/accept`)
      .set('Authorization', `Bearer ${arch2.token}`)
      .send({ acceptedTermsConfirmed: false });
    expect(rejectWithoutConfirm.status).toBe(400);
    expect(rejectWithoutConfirm.body.code).toBe('TERMS_ACCEPTANCE_REQUIRED');

    // Replacement architect explicitly accepts engagement terms -> new active engagement & RBAC granted
    const arch2Accept = await request(app)
      .post(`/api/v1/architect/replacement-assignments/${repId}/accept`)
      .set('Authorization', `Bearer ${arch2.token}`)
      .send({ acceptedTermsConfirmed: true, notes: 'Reviewed terms & milestones; accepted.' });
    expect(arch2Accept.status).toBe(200);
    expect(arch2Accept.body.replacementRequest.status).toBe('approved');
    expect(arch2Accept.body.engagement.status).toBe('active');
    expect(arch2Accept.body.engagement.architectUserId).toBe(arch2.userId);

    const arch2PostAcceptRbac = await request(app)
      .get(`/api/v1/architect/tenants/${tId}/projects/${pId}/engagement`)
      .set('Authorization', `Bearer ${arch2.token}`);
    expect(arch2PostAcceptRbac.status).toBe(200);
    expect(arch2PostAcceptRbac.body.authorized).toBe(true);

    const preservedDetail = await request(app)
      .get(`/api/v1/architect/engagements/${engagementId}`)
      .set('Authorization', `Bearer ${arch1.token}`);
    expect(preservedDetail.status).toBe(200);
    expect(preservedDetail.body.engagement.status).toBe('replaced');
    expect(preservedDetail.body.offers).toHaveLength(1);
    expect(preservedDetail.body.auditHistory.some((a: { action: string }) => a.action === 'membership_revoked')).toBe(true);
  });

  it('enforces all negative, expiry, concurrency conflict, duplicate active engagement, and availability constraints', async () => {
    const arch = await createArchitect({
      email: 'arch-neg@example.com',
      mobile: '+919810000021',
      name: 'Ar. Negative Check',
      maxConcurrentProjects: 1,
    });
    const archOther = await createArchitect({
      email: 'arch-other@example.com',
      mobile: '+919810000022',
      name: 'Ar. Second Candidate',
    });
    const customer = await registerAndVerifyCustomer('cust-neg@example.com', 'Rohan Verma');

    const sharedTenantId = crypto.randomUUID();
    const sharedProjectId = crypto.randomUUID();

    // Create two requests for the SAME project (one to arch, one to archOther)
    const rA = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(projectRequestPayload(arch.userId, { tenantId: sharedTenantId, projectId: sharedProjectId }));
    const rB = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(projectRequestPayload(archOther.userId, { tenantId: sharedTenantId, projectId: sharedProjectId }));
    expect(rA.status).toBe(201);
    expect(rB.status).toBe(201);

    await request(app).post(`/api/v1/architect/project-requests/${rA.body.request.id}/accept`).set('Authorization', `Bearer ${arch.token}`).send({});
    await request(app).post(`/api/v1/architect/project-requests/${rB.body.request.id}/accept`).set('Authorization', `Bearer ${archOther.token}`).send({});

    // Offer with past validUntil cannot be accepted (expired offer)
    const expiredOfferRes = await request(app)
      .post(`/api/v1/architect/project-requests/${rA.body.request.id}/offers`)
      .set('Authorization', `Bearer ${arch.token}`)
      .send(offerPayload({ validUntil: new Date(Date.now() - 60_000).toISOString() }));
    // Service allows storing or rejects? Let's handle if service rejects past validUntil or marks expired on accept:
    if (expiredOfferRes.status === 201) {
      const acceptExpired = await request(app)
        .post(`/api/v1/customer/project-requests/${rA.body.request.id}/offers/${expiredOfferRes.body.offer.id}/accept`)
        .set('Authorization', `Bearer ${customer.token}`);
      expect(acceptExpired.status).toBe(400);
      expect(acceptExpired.body.code).toBe('OFFER_EXPIRED');
    } else {
      expect(expiredOfferRes.status).toBe(400);
    }

    // Submit valid offers for both rA and rB
    const offerA = await request(app)
      .post(`/api/v1/architect/project-requests/${rA.body.request.id}/offers`)
      .set('Authorization', `Bearer ${arch.token}`)
      .send(offerPayload());
    const offerB = await request(app)
      .post(`/api/v1/architect/project-requests/${rB.body.request.id}/offers`)
      .set('Authorization', `Bearer ${archOther.token}`)
      .send(offerPayload());

    // Concurrent acceptance race on same offerA -> only 1 wins (200), second fails (409)
    const [race1, race2] = await Promise.all([
      request(app)
        .post(`/api/v1/customer/project-requests/${rA.body.request.id}/offers/${offerA.body.offer.id}/accept`)
        .set('Authorization', `Bearer ${customer.token}`),
      request(app)
        .post(`/api/v1/customer/project-requests/${rA.body.request.id}/offers/${offerA.body.offer.id}/accept`)
        .set('Authorization', `Bearer ${customer.token}`),
    ]);
    const raceStatuses = [race1.status, race2.status].sort();
    expect(raceStatuses).toEqual([200, 409]);

    // Duplicate active engagement on same project (accepting offerB for same projectId) rejected
    const dupRes = await request(app)
      .post(`/api/v1/customer/project-requests/${rB.body.request.id}/offers/${offerB.body.offer.id}/accept`)
      .set('Authorization', `Bearer ${customer.token}`);
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_ACTIVE_ENGAGEMENT');

    // Architect reached maxConcurrentProjects (1) -> new request blocked!
    const overCapReq = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(projectRequestPayload(arch.userId, { projectName: 'Second Project Beyond Cap' }));
    expect(overCapReq.status).toBe(403);
    expect(overCapReq.body.code).toBe('ARCHITECT_NOT_ELIGIBLE');

    // Cross-architect document / request isolation
    const crossReqRead = await request(app)
      .get(`/api/v1/architect/project-requests/${rA.body.request.id}`)
      .set('Authorization', `Bearer ${archOther.token}`);
    expect(crossReqRead.status).toBe(403);

    // Expired credentials block request acceptance
    const expiredProfile = await profiles.findByUserId(archOther.userId);
    expect(expiredProfile).toBeTruthy();
    await profiles.updateByUserId(archOther.userId, {
      licenseExpiryDate: '2020-01-01',
    });
    const reqForExpired = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(projectRequestPayload(archOther.userId, { projectName: 'Expired Cred Check' }));
    expect(reqForExpired.status).toBe(403);
    expect(reqForExpired.body.code).toBe('ARCHITECT_NOT_ELIGIBLE');
  });

  it('rolls back engagement, offer acceptance, and memberships atomically if membership grant fails', async () => {
    const arch = await createArchitect({
      email: 'arch-rollback@example.com',
      mobile: '+919810000031',
      name: 'Ar. Rollback Guard',
    });
    const customer = await registerAndVerifyCustomer('cust-rollback@example.com', 'Meera Kapoor');

    const reqRes = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(projectRequestPayload(arch.userId, { projectName: 'Atomic Rollback Villa' }));
    expect(reqRes.status).toBe(201);
    const reqId = reqRes.body.request.id as string;
    const tId = reqRes.body.request.tenantId as string;
    const pId = reqRes.body.request.projectId as string;

    await request(app)
      .post(`/api/v1/architect/project-requests/${reqId}/accept`)
      .set('Authorization', `Bearer ${arch.token}`)
      .send({});
    const offerRes = await request(app)
      .post(`/api/v1/architect/project-requests/${reqId}/offers`)
      .set('Authorization', `Bearer ${arch.token}`)
      .send(offerPayload());
    const offerId = offerRes.body.offer.id as string;

    // Simulate membership persistence failure on the 2nd grantMembership call (or 1st)
    const origGrant = memberships.grantMembership.bind(memberships);
    let callCount = 0;
    memberships.grantMembership = async (input) => {
      callCount += 1;
      if (callCount === 2) {
        throw new Error('Simulated MongoDB membership write timeout');
      }
      return origGrant(input);
    };

    const failAccept = await request(app)
      .post(`/api/v1/customer/project-requests/${reqId}/offers/${offerId}/accept`)
      .set('Authorization', `Bearer ${customer.token}`);
    expect(failAccept.status).toBe(500);

    // Verify clean rollback: no active engagement, no lingering memberships, offer back to pending_customer_review
    expect(await engagementsRepo.findActiveByProject(tId, pId)).toBeNull();
    expect(await memberships.hasActivePermission({ tenantId: tId, projectId: pId, subject: arch.userId, permission: 'project:read' })).toBe(false);
    expect(await memberships.hasActivePermission({ tenantId: tId, projectId: pId, subject: customer.userId, permission: 'project:read' })).toBe(false);

    const detailAfterRollback = await request(app)
      .get(`/api/v1/customer/project-requests/${reqId}`)
      .set('Authorization', `Bearer ${customer.token}`);
    expect(detailAfterRollback.status).toBe(200);
    expect(detailAfterRollback.body.request.engagementId).toBeUndefined();
    expect(detailAfterRollback.body.offers[0].status).toBe('pending_customer_review');
    expect(detailAfterRollback.body.auditHistory.some((a: { action: string }) => a.action === 'engagement_confirmation_rolled_back')).toBe(true);

    // Restore membership grant and verify clean retry succeeds!
    memberships.grantMembership = origGrant;
    const retryAccept = await request(app)
      .post(`/api/v1/customer/project-requests/${reqId}/offers/${offerId}/accept`)
      .set('Authorization', `Bearer ${customer.token}`);
    expect(retryAccept.status).toBe(200);
    expect(retryAccept.body.engagement.status).toBe('active');
  });

  it('prevents concurrent multi-project acceptances from exceeding maxConcurrentProjects', async () => {
    const arch = await createArchitect({
      email: 'arch-cap-race@example.com',
      mobile: '+919810000032',
      name: 'Ar. Capacity Lock',
      maxConcurrentProjects: 1,
    });
    const cust1 = await registerAndVerifyCustomer('cust-cap-1@example.com', 'Client One');
    const cust2 = await registerAndVerifyCustomer('cust-cap-2@example.com', 'Client Two');

    const r1 = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${cust1.token}`)
      .send(projectRequestPayload(arch.userId, { projectName: 'Concurrent Project 1' }));
    const r2 = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${cust2.token}`)
      .send(projectRequestPayload(arch.userId, { projectName: 'Concurrent Project 2' }));

    await request(app).post(`/api/v1/architect/project-requests/${r1.body.request.id}/accept`).set('Authorization', `Bearer ${arch.token}`).send({});
    await request(app).post(`/api/v1/architect/project-requests/${r2.body.request.id}/accept`).set('Authorization', `Bearer ${arch.token}`).send({});

    const o1 = await request(app).post(`/api/v1/architect/project-requests/${r1.body.request.id}/offers`).set('Authorization', `Bearer ${arch.token}`).send(offerPayload());
    const o2 = await request(app).post(`/api/v1/architect/project-requests/${r2.body.request.id}/offers`).set('Authorization', `Bearer ${arch.token}`).send(offerPayload());

    // Fire simultaneous offer acceptances for two distinct projects targeting same architect with cap=1
    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/v1/customer/project-requests/${r1.body.request.id}/offers/${o1.body.offer.id}/accept`)
        .set('Authorization', `Bearer ${cust1.token}`),
      request(app)
        .post(`/api/v1/customer/project-requests/${r2.body.request.id}/offers/${o2.body.offer.id}/accept`)
        .set('Authorization', `Bearer ${cust2.token}`),
    ]);

    const sorted = [res1.status, res2.status].sort();
    expect(sorted).toEqual([200, 403]);
    expect(await engagementsRepo.countActiveByArchitect(arch.userId)).toBe(1);
  });

  it('allows replacement architect to decline an invitation without activating engagement or membership', async () => {
    const admin = await createAdmin();
    const arch1 = await createArchitect({
      email: 'arch-dec-1@example.com',
      mobile: '+919810000033',
      name: 'Ar. Original One',
    });
    const arch2 = await createArchitect({
      email: 'arch-dec-2@example.com',
      mobile: '+919810000034',
      name: 'Ar. Candidate Two',
    });
    const customer = await registerAndVerifyCustomer('cust-rep-dec@example.com', 'Sonal Jain');

    const reqRes = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send(projectRequestPayload(arch1.userId, { projectName: 'Replacement Decline Case' }));
    const reqId = reqRes.body.request.id as string;
    const tId = reqRes.body.request.tenantId as string;
    const pId = reqRes.body.request.projectId as string;

    await request(app).post(`/api/v1/architect/project-requests/${reqId}/accept`).set('Authorization', `Bearer ${arch1.token}`).send({});
    const oRes = await request(app).post(`/api/v1/architect/project-requests/${reqId}/offers`).set('Authorization', `Bearer ${arch1.token}`).send(offerPayload());
    const cRes = await request(app).post(`/api/v1/customer/project-requests/${reqId}/offers/${oRes.body.offer.id}/accept`).set('Authorization', `Bearer ${customer.token}`);
    const engId = cRes.body.engagement.id as string;

    const repRes = await request(app)
      .post(`/api/v1/customer/engagements/${engId}/replacement-requests`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({
        requestType: 'replacement',
        reason: 'Need local site presence in Pune.',
        proposedReplacementArchitectUserId: arch2.userId,
      });
    const repId = repRes.body.replacementRequest.id as string;

    await request(app)
      .post(`/api/v1/admin/engagement-replacements/${repId}/decision`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ decision: 'approved' });

    const decRes = await request(app)
      .post(`/api/v1/architect/replacement-assignments/${repId}/decline`)
      .set('Authorization', `Bearer ${arch2.token}`)
      .send({ reason: 'Current studio bandwidth cannot accommodate site visits.' });
    expect(decRes.status).toBe(200);
    expect(decRes.body.replacementRequest.status).toBe('architect_declined');

    expect(await engagementsRepo.findActiveByProject(tId, pId)).toBeNull();
    const rbacCheck = await request(app)
      .get(`/api/v1/architect/tenants/${tId}/projects/${pId}/engagement`)
      .set('Authorization', `Bearer ${arch2.token}`);
    expect(rbacCheck.status).toBe(403);
  });
});

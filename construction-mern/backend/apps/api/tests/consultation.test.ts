import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import {
  ProjectEngagementModel,
  SelectionAuditModel,
  SelectionNotificationModel,
} from '../src/modules/architect-selection/index.js';
import { ScryptPasswordHasher } from '../src/modules/auth/infrastructure/authUtils.js';
import { AuthAuditLogModel, SessionModel, UserModel } from '../src/modules/auth/index.js';
import {
  ConsultationAppointmentModel,
  createDefaultConsultationPlanningService,
} from '../src/modules/consultation-planning/index.js';
import { CustomerProject } from '../src/modules/customer/index.js';
import { ArchitectProfileModel } from '../src/modules/onboarding/index.js';
import { ProjectScopeMappingModel } from '../src/modules/project-requirements/index.js';
import { membershipStore } from '../src/shared/persistence/membership.js';
import { Membership } from '../src/shared/persistence/records.js';

function buildIsolatedTestDbUri(baseUri: string, dbName: string): string {
  const url = new URL(baseUri);
  url.pathname = `/${dbName}`;
  return url.toString();
}

function extractCookiesMap(setCookieHeader: string[] | string | undefined): Record<string, string> {
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const result: Record<string, string> = {};
  for (const raw of list) {
    const firstPart = raw.split(';')[0] || '';
    const eqIdx = firstPart.indexOf('=');
    if (eqIdx > 0) {
      result[firstPart.slice(0, eqIdx).trim()] = decodeURIComponent(
        firstPart.slice(eqIdx + 1).trim()
      );
    }
  }
  return result;
}

const TEST_DB_NAME = `checkpoint6_consult_${Date.now()}`;
const passwordHasher = new ScryptPasswordHasher();
const TINY_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

describe('R02 Checkpoint 6: Customer Consultation & Shared M05 Verification', () => {
  let tmpUploadDir: string;
  let app: ReturnType<typeof createApp>;

  let customerId: string;
  let otherCustomerId: string;
  let architect1Id: string;
  let architect2Id: string;

  let tenant1Id: string;
  let project1Id: string;
  let customerProject1Id: string;
  let engagement1Id: string;

  let customerCookies: string;
  let customerCsrf: string;
  let architect1Cookies: string;
  let architect1Csrf: string;
  let architect2Cookies: string;
  let architect2Csrf: string;
  let otherCustomerCookies: string;
  let otherCustomerCsrf: string;

  beforeAll(async () => {
    tmpUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cp6-consult-uploads-'));
    const testUri = buildIsolatedTestDbUri(config.MONGO_URI, TEST_DB_NAME);
    await mongoose.connect(testUri);
    for (const model of [
      Membership,
      UserModel,
      SessionModel,
      AuthAuditLogModel,
      ArchitectProfileModel,
      CustomerProject,
      ProjectScopeMappingModel,
      ProjectEngagementModel,
      SelectionAuditModel,
      SelectionNotificationModel,
      ConsultationAppointmentModel,
    ]) {
      await model.createCollection();
      await model.createIndexes();
    }

    const consultationService = createDefaultConsultationPlanningService({
      uploadDir: tmpUploadDir,
      maxDocumentBytes: 2 * 1024 * 1024,
    });
    app = createApp({ consultationPlanningService: consultationService });
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
    await fs.rm(tmpUploadDir, { recursive: true, force: true }).catch(() => undefined);
  }, 30000);

  async function loginAs(email: string, passwordPlain: string) {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: email, password: passwordPlain });
    expect(res.status).toBe(200);
    const setCookies = res.headers['set-cookie'];
    const map = extractCookiesMap(setCookies);
    expect(map.auth_token).toBeTruthy();
    expect(map['XSRF-TOKEN']).toBeTruthy();
    const rawCookieHeader = `auth_token=${encodeURIComponent(map.auth_token)}; XSRF-TOKEN=${encodeURIComponent(map['XSRF-TOKEN'])}`;
    return {
      cookieHeader: rawCookieHeader,
      csrfToken: map['XSRF-TOKEN'],
      rawSetCookies: Array.isArray(setCookies) ? setCookies : [setCookies],
    };
  }

  beforeEach(async () => {
    await Promise.all([
      Membership.deleteMany({}),
      UserModel.deleteMany({}),
      SessionModel.deleteMany({}),
      AuthAuditLogModel.deleteMany({}),
      ArchitectProfileModel.deleteMany({}),
      CustomerProject.deleteMany({}),
      ProjectScopeMappingModel.deleteMany({}),
      ProjectEngagementModel.deleteMany({}),
      SelectionAuditModel.deleteMany({}),
      SelectionNotificationModel.deleteMany({}),
      ConsultationAppointmentModel.deleteMany({}),
    ]);

    const hashedPassword = await passwordHasher.hash('StrongPass#2026');
    const [cust, otherCust, arch1, arch2] = await Promise.all([
      UserModel.create({
        name: 'Meera Homeowner',
        email: 'meera.cp6@example.com',
        mobileNumber: '+919811110001',
        password: hashedPassword,
        authProvider: 'local',
        role: 'client',
        status: 'active',
        emailVerified: true,
        mobileVerified: true,
      }),
      UserModel.create({
        name: 'Vikram OtherClient',
        email: 'vikram.cp6@example.com',
        mobileNumber: '+919811110002',
        password: hashedPassword,
        authProvider: 'local',
        role: 'client',
        status: 'active',
        emailVerified: true,
        mobileVerified: true,
      }),
      UserModel.create({
        name: 'Ar. Ananya Sharma',
        email: 'ananya.arch.cp6@example.com',
        mobileNumber: '+919811110003',
        password: hashedPassword,
        authProvider: 'local',
        role: 'architect',
        status: 'active',
        emailVerified: true,
        mobileVerified: true,
      }),
      UserModel.create({
        name: 'Ar. Kabir Verma',
        email: 'kabir.arch.cp6@example.com',
        mobileNumber: '+919811110004',
        password: hashedPassword,
        authProvider: 'local',
        role: 'architect',
        status: 'active',
        emailVerified: true,
        mobileVerified: true,
      }),
    ]);

    customerId = String(cust._id);
    otherCustomerId = String(otherCust._id);
    architect1Id = String(arch1._id);
    architect2Id = String(arch2._id);

    await Promise.all([
      ArchitectProfileModel.create({
        userId: architect1Id,
        credentialStatus: 'verified',
        licenseApplicable: true,
        licenseNumber: 'COA-CP6-101',
        availability: {
          status: 'available',
          availableFrom: '2026-01-01',
          maxConcurrentProjects: 5,
          consultationModes: ['video', 'in_person', 'site_visit'],
        },
      }),
      ArchitectProfileModel.create({
        userId: architect2Id,
        credentialStatus: 'verified',
        licenseApplicable: true,
        licenseNumber: 'COA-CP6-202',
        availability: {
          status: 'unavailable',
          maxConcurrentProjects: 3,
          consultationModes: ['video'],
        },
      }),
    ]);

    const custProj = await CustomerProject.create({
      ownerId: customerId,
      name: 'Courtyard Villa — Indiranagar',
      location: 'Bengaluru, Karnataka',
      address: {
        addressLine1: '100 Feet Road, HAL 2nd Stage',
        city: 'Bengaluru',
        stateProvince: 'Karnataka',
        postalCode: '560038',
        country: 'India',
      },
      propertyType: 'Residential Villa',
      intendedUse: 'Residential',
      projectDescription: '3-storey sustainable courtyard residence with daylight atrium',
      projectObjectives: 'Zero-waste passive cooling design',
      totalBudget: 15000000,
      currency: 'INR',
      requirementsVersion: 3,
      scopeApproved: true,
      scopeApprovalStatus: 'approved',
      selectedArchitectId: architect1Id,
    });
    customerProject1Id = String(custProj._id);

    tenant1Id = crypto.randomUUID();
    project1Id = crypto.randomUUID();

    await ProjectScopeMappingModel.create({
      tenantId: tenant1Id,
      projectId: project1Id,
      customerProjectId: customerProject1Id,
      ownerId: customerId,
    });

    const eng = await ProjectEngagementModel.create({
      engagementCode: `ENG-CP6-${Date.now()}`,
      requestId: crypto.randomUUID(),
      offerId: crypto.randomUUID(),
      offerVersion: 1,
      tenantId: tenant1Id,
      projectId: project1Id,
      customerUserId: customerId,
      architectUserId: architect1Id,
      projectName: 'Courtyard Villa — Indiranagar',
      location: 'Bengaluru, Karnataka',
      propertyType: 'Residential Villa',
      agreedScope: 'Full architectural concept & detailed design',
      agreedFee: { applicable: true, amount: 850000, currency: 'INR', feeStructure: 'fixed' },
      agreedDeliverables: ['Concept Plans', '3D Massing'],
      agreedTerms: 'Standard R02 architectural engagement terms.',
      estimatedDuration: '6 months',
      status: 'active',
      confirmedAt: new Date(),
    });
    engagement1Id = String(eng._id);

    await membershipStore.grantMembership({
      tenantId: tenant1Id,
      projectId: project1Id,
      subject: architect1Id,
      permissions: ['project:read', 'consultation:write'],
    });

    const [cAuth, oAuth, a1Auth, a2Auth] = await Promise.all([
      loginAs('meera.cp6@example.com', 'StrongPass#2026'),
      loginAs('vikram.cp6@example.com', 'StrongPass#2026'),
      loginAs('ananya.arch.cp6@example.com', 'StrongPass#2026'),
      loginAs('kabir.arch.cp6@example.com', 'StrongPass#2026'),
    ]);

    customerCookies = cAuth.cookieHeader;
    customerCsrf = cAuth.csrfToken;
    otherCustomerCookies = oAuth.cookieHeader;
    otherCustomerCsrf = oAuth.csrfToken;
    architect1Cookies = a1Auth.cookieHeader;
    architect1Csrf = a1Auth.csrfToken;
    architect2Cookies = a2Auth.cookieHeader;
    architect2Csrf = a2Auth.csrfToken;
  }, 30000);

  it('enforces HttpOnly cookie auth, double-submit CSRF, role isolation, and session revocation', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'meera.cp6@example.com', password: 'StrongPass#2026' });
    const setCookies = Array.isArray(loginRes.headers['set-cookie'])
      ? loginRes.headers['set-cookie']
      : [];
    const authCookie = setCookies.find((c: string) => c.startsWith('auth_token='));
    const xsrfCookie = setCookies.find((c: string) => c.startsWith('XSRF-TOKEN='));
    expect(authCookie).toContain('HttpOnly');
    expect(authCookie).toContain('SameSite=Lax');
    expect(xsrfCookie).toContain('SameSite=Lax');
    expect(xsrfCookie).not.toContain('HttpOnly');

    // Missing CSRF header when auth_token cookie is sent -> 403 CSRF_TOKEN_INVALID
    const noCsrfRes = await request(app)
      .post('/api/v1/customer/consultation-planning/consultations')
      .set('Cookie', customerCookies)
      .send({
        projectId: project1Id,
        purpose: 'Initial design walkthrough',
        consultationDate: '2027-01-15',
        startTime: '10:00',
        endTime: '11:00',
        timezone: 'Asia/Kolkata',
        meetingMode: 'online',
      });
    expect(noCsrfRes.status).toBe(403);
    expect(noCsrfRes.body.code).toBe('CSRF_TOKEN_INVALID');

    // Role isolation: customer cannot hit architect consultation routes
    const roleEscalationRes = await request(app)
      .get('/api/v1/architect/consultations')
      .set('Cookie', customerCookies);
    expect(roleEscalationRes.status).toBe(403);

    // Session revocation on logout -> subsequent cookie request returns 401 SESSION_REVOKED
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', customerCookies)
      .set('x-csrf-token', customerCsrf);
    expect(logoutRes.status).toBe(200);

    const afterLogoutRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', customerCookies);
    expect(afterLogoutRes.status).toBe(401);
    expect(afterLogoutRes.body.code).toBe('SESSION_REVOKED');
  }, 30000);

  it('supports shared R01/R02 consultation scheduling using ObjectId and UUID, prevents conflicts/invalid availability, and enforces lifecycle transitions', async () => {
    // Architect authorized project list shows only assigned active engagement
    const archProjectsRes = await request(app)
      .get('/api/v1/architect/consultations/projects')
      .set('Cookie', architect1Cookies);
    expect(archProjectsRes.status).toBe(200);
    expect(archProjectsRes.body.projects).toHaveLength(1);
    expect(archProjectsRes.body.projects[0].currentRequirementsVersion).toBe(3);

    // Unassigned architect2 sees 0 projects
    const arch2ProjectsRes = await request(app)
      .get('/api/v1/architect/consultations/projects')
      .set('Cookie', architect2Cookies);
    expect(arch2ProjectsRes.status).toBe(200);
    expect(arch2ProjectsRes.body.projects).toHaveLength(0);

    // Customer requests consultation via R01 route using CustomerProject._id (MongoDB ObjectId)
    const custReqRes = await request(app)
      .post('/api/v1/customer/consultation-planning/consultations')
      .set('Cookie', customerCookies)
      .set('x-csrf-token', customerCsrf)
      .send({
        projectId: customerProject1Id,
        title: 'Courtyard Massing Discussion',
        purpose: 'Review courtyard sunlight orientation and setbacks',
        agenda: 'Solar path, setback margins, Vastu entry',
        requestedDate: '2027-02-10',
        requestedTimeSlot: '10:00 - 11:00',
        timezone: 'Asia/Kolkata',
        meetingMode: 'online',
      });
    expect(custReqRes.status).toBe(201);
    const consult1Id = custReqRes.body.consultation.id;
    expect(custReqRes.body.consultation.status).toBe('requested');
    expect(custReqRes.body.consultation.projectId).toBe(project1Id);
    expect(custReqRes.body.consultation.customerProjectId).toBe(customerProject1Id);
    expect(custReqRes.body.consultation.associatedRequirementsVersion).toBe(3);

    // Overlap check: architect tries to schedule 10:30 - 11:30 on same date -> 409
    const overlapRes = await request(app)
      .post('/api/v1/architect/consultations')
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({
        projectId: project1Id,
        purpose: 'Overlapping call',
        consultationDate: '2027-02-10',
        startTime: '10:30',
        endTime: '11:30',
        timezone: 'Asia/Kolkata',
        meetingMode: 'online',
      });
    expect(overlapRes.status).toBe(409);
    expect(overlapRes.body.code).toBe('CONSULTATION_SLOT_CONFLICT');

    // Duplicate booking check: exact same slot -> 409
    const dupRes = await request(app)
      .post('/api/v1/customer/consultations')
      .set('Cookie', customerCookies)
      .set('x-csrf-token', customerCsrf)
      .send({
        projectId: project1Id,
        purpose: 'Duplicate slot',
        consultationDate: '2027-02-10',
        startTime: '10:00',
        endTime: '11:00',
        timezone: 'Asia/Kolkata',
        meetingMode: 'online',
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_CONSULTATION_BOOKING');

    // Invalid time range -> 400
    const badRangeRes = await request(app)
      .post('/api/v1/architect/consultations')
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({
        projectId: project1Id,
        purpose: 'Bad range',
        consultationDate: '2027-02-11',
        startTime: '15:00',
        endTime: '14:00',
        timezone: 'Asia/Kolkata',
        meetingMode: 'online',
      });
    expect(badRangeRes.status).toBe(400);
    expect(badRangeRes.body.code).toBe('INVALID_TIME_RANGE');

    // Architect availability enforcement: mark architect1 unavailable, confirm fails with 409
    await ArchitectProfileModel.updateOne(
      { userId: architect1Id },
      { $set: { 'availability.status': 'unavailable' } }
    );
    const unavailableConfirm = await request(app)
      .post(`/api/v1/architect/consultations/${consult1Id}/confirm`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({ remarks: 'Confirming slot' });
    expect(unavailableConfirm.status).toBe(409);
    expect(unavailableConfirm.body.code).toBe('ARCHITECT_UNAVAILABLE');

    // Restore availability & confirm
    await ArchitectProfileModel.updateOne(
      { userId: architect1Id },
      { $set: { 'availability.status': 'available' } }
    );
    const confirmRes = await request(app)
      .post(`/api/v1/architect/consultations/${consult1Id}/confirm`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({ remarks: 'Confirmed with solar study ready' });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.consultation.status).toBe('confirmed');

    // Architect proposes reschedule -> customer accepts -> status becomes rescheduled, history saved
    const proposeRes = await request(app)
      .post(`/api/v1/architect/consultations/${consult1Id}/reschedule`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({
        proposedDate: '2027-02-12',
        proposedStartTime: '14:00',
        proposedEndTime: '15:00',
        proposedTimezone: 'Asia/Kolkata',
        proposedMode: 'site_visit',
        reason: 'Conduct initial site visit alongside courtyard discussion',
      });
    expect(proposeRes.status).toBe(200);
    expect(proposeRes.body.consultation.status).toBe('reschedule_requested');

    // Architect cannot self-approve own reschedule proposal
    const selfApprove = await request(app)
      .post(`/api/v1/architect/consultations/${consult1Id}/reschedule/respond`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({ decision: 'accept' });
    expect(selfApprove.status).toBe(403);

    // Customer accepts reschedule
    const acceptRes = await request(app)
      .post(`/api/v1/customer/consultation-planning/consultations/${consult1Id}/reschedule/respond`)
      .set('Cookie', customerCookies)
      .set('x-csrf-token', customerCsrf)
      .send({ decision: 'accept', remarks: 'Site visit at 2 PM works well' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.consultation.status).toBe('rescheduled');
    expect(acceptRes.body.consultation.consultationDate).toBe('2027-02-12');
    expect(acceptRes.body.consultation.meetingMode).toBe('site_visit');
    expect(acceptRes.body.consultation.reschedulingHistory).toHaveLength(1);
    expect(acceptRes.body.consultation.reschedulingHistory[0].status).toBe('accepted');

    // Second consultation cancelled & guard against completing cancelled consultation
    const sched2Res = await request(app)
      .post('/api/v1/architect/consultations')
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({
        projectId: project1Id,
        title: 'Material Palette Quick Sync',
        purpose: 'Review stone samples',
        consultationDate: '2027-02-14',
        startTime: '16:00',
        endTime: '17:00',
        timezone: 'Asia/Kolkata',
        meetingMode: 'office_meeting',
      });
    expect(sched2Res.status).toBe(201);
    const consult2Id = sched2Res.body.consultation.id;

    const cancelRes = await request(app)
      .post(`/api/v1/customer/consultation-planning/consultations/${consult2Id}/cancel`)
      .set('Cookie', customerCookies)
      .set('x-csrf-token', customerCsrf)
      .send({ reason: 'Postponing material palette selection until next week' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.consultation.status).toBe('cancelled');

    const completeCancelled = await request(app)
      .post(`/api/v1/architect/consultations/${consult2Id}/complete`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({ discussionSummary: 'Trying to complete cancelled consultation' });
    expect(completeCancelled.status).toBe(409);
    expect(completeCancelled.body.code).toBe('INVALID_STATE_TRANSITION');
  }, 30000);

  it('protects canonical brief, isolates internalNotes, handles action items & documents, enforces completion summary, and revokes architect access on engagement termination', async () => {
    const schedRes = await request(app)
      .post('/api/v1/architect/consultations')
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({
        projectId: project1Id,
        title: 'Concept Brief & Requirements Alignment',
        purpose: 'Walk through structural constraints and preferences',
        consultationDate: '2027-03-05',
        startTime: '11:00',
        endTime: '12:00',
        timezone: 'Asia/Kolkata',
        meetingMode: 'online',
      });
    expect(schedRes.status).toBe(201);
    const consultId = schedRes.body.consultation.id;

    // Cannot complete without discussionSummary
    const earlyComplete = await request(app)
      .post(`/api/v1/architect/consultations/${consultId}/complete`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({});
    expect(earlyComplete.status).toBe(400);
    expect(earlyComplete.body.code).toBe('DISCUSSION_SUMMARY_REQUIRED');

    // Reject direct mutation of approved canonical brief fields
    const mutateBriefRes = await request(app)
      .patch(`/api/v1/architect/consultations/${consultId}/notes`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({
        totalBudget: 25000000,
        discussionSummary: 'Attempted overwrite',
      });
    expect(mutateBriefRes.status).toBe(403);
    expect(mutateBriefRes.body.code).toBe('CANONICAL_BRIEF_READ_ONLY');

    // Verify canonical CustomerProject untouched
    const canonicalProjectAfter = await CustomerProject.findById(customerProject1Id).lean();
    expect(canonicalProjectAfter?.totalBudget).toBe(15000000);
    expect(canonicalProjectAfter?.requirementsVersion).toBe(3);

    // Record notes with internalNotes, preferences, and brief revision flag
    const notesRes = await request(app)
      .patch(`/api/v1/architect/consultations/${consultId}/notes`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({
        discussionSummary: 'Agreed on central double-height courtyard and passive shading.',
        architectNotes: 'Proceed with solar azimuth modeling before schematic plans.',
        internalNotes: 'INTERNAL ONLY: Structural engineer fee buffer +10% needed.',
        capturedPreferences: ['Exposed brick', 'Natural ventilation'],
        designExpectations: ['Rainwater harvesting pit', 'Northeast entrance'],
        functionalRequirements: ['Home office acoustic glazing'],
        requiresBriefRevision: true,
        suggestedRevisionSummary: 'Customer to confirm EV charger capacity in R01 brief.',
      });
    expect(notesRes.status).toBe(200);
    expect(notesRes.body.consultation.internalNotes).toContain('INTERNAL ONLY');
    expect(notesRes.body.consultation.associatedRequirementsVersion).toBe(3);

    // Customer MUST NOT receive internalNotes
    const custViewRes = await request(app)
      .get(`/api/v1/customer/consultation-planning/consultations/${consultId}`)
      .set('Cookie', customerCookies);
    expect(custViewRes.status).toBe(200);
    expect(custViewRes.body.consultation.internalNotes).toBeUndefined();
    expect('internalNotes' in custViewRes.body.consultation).toBe(false);
    expect(custViewRes.body.consultation.discussionSummary).toContain('central double-height courtyard');

    // Action items: customer & architect items
    const custItemRes = await request(app)
      .post(`/api/v1/architect/consultations/${consultId}/action-items`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({
        title: 'Provide geotechnical soil test report',
        responsibleRole: 'customer',
        dueDate: '2027-03-12',
      });
    expect(custItemRes.status).toBe(201);
    const custActionItemId = custItemRes.body.consultation.actionItems[0].id;

    const archItemRes = await request(app)
      .post(`/api/v1/architect/consultations/${consultId}/action-items`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({
        title: 'Prepare schematic massing options',
        responsibleRole: 'architect',
        dueDate: '2027-03-15',
      });
    expect(archItemRes.status).toBe(201);
    const archActionItemId = archItemRes.body.consultation.actionItems[1].id;

    // Customer updates own action item -> succeeds; tries updating architect's item -> 403
    const custUpdateOwn = await request(app)
      .patch(
        `/api/v1/customer/consultation-planning/consultations/${consultId}/action-items/${custActionItemId}`
      )
      .set('Cookie', customerCookies)
      .set('x-csrf-token', customerCsrf)
      .send({ status: 'completed', progressNote: 'Uploaded latest bore-log PDF' });
    expect(custUpdateOwn.status).toBe(200);
    expect(custUpdateOwn.body.consultation.actionItems[0].status).toBe('completed');

    const custUpdateArch = await request(app)
      .patch(
        `/api/v1/customer/consultation-planning/consultations/${consultId}/action-items/${archActionItemId}`
      )
      .set('Cookie', customerCookies)
      .set('x-csrf-token', customerCsrf)
      .send({ status: 'completed' });
    expect(custUpdateArch.status).toBe(403);

    // Upload supporting documents (customer-visible PNG + internal-only PNG)
    const visUploadRes = await request(app)
      .post(`/api/v1/architect/consultations/${consultId}/documents`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .field('title', 'Concept Courtyard Sketch')
      .field('customerVisible', 'true')
      .attach('file', TINY_PNG_BUFFER, { filename: 'sketch.png', contentType: 'image/png' });
    expect(visUploadRes.status).toBe(201);
    const visDocId = visUploadRes.body.consultation.supportingDocuments[0].id;

    const internalUploadRes = await request(app)
      .post(`/api/v1/architect/consultations/${consultId}/documents`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .field('title', 'Internal Cost Worksheet')
      .field('customerVisible', 'false')
      .attach('file', TINY_PNG_BUFFER, { filename: 'internal.png', contentType: 'image/png' });
    expect(internalUploadRes.status).toBe(201);
    const internalDocId = internalUploadRes.body.consultation.supportingDocuments[1].id;

    // Customer can download shared doc, blocked from internal doc
    const custDlOk = await request(app)
      .get(
        `/api/v1/customer/consultation-planning/consultations/${consultId}/documents/${visDocId}/download`
      )
      .set('Cookie', customerCookies);
    expect(custDlOk.status).toBe(200);
    expect(custDlOk.headers['cache-control']).toBe('private, no-store');

    const custDlForbidden = await request(app)
      .get(
        `/api/v1/customer/consultation-planning/consultations/${consultId}/documents/${internalDocId}/download`
      )
      .set('Cookie', customerCookies);
    expect(custDlForbidden.status).toBe(403);

    // Cross-tenant / unauthorized user isolation checks
    const otherCustRead = await request(app)
      .get(`/api/v1/customer/consultation-planning/consultations/${consultId}`)
      .set('Cookie', otherCustomerCookies);
    expect(otherCustRead.status).toBe(403);

    const otherArchRead = await request(app)
      .get(`/api/v1/architect/consultations/${consultId}`)
      .set('Cookie', architect2Cookies);
    expect(otherArchRead.status).toBe(403);

    // Complete consultation -> moves from upcoming to past
    const completeRes = await request(app)
      .post(`/api/v1/architect/consultations/${consultId}/complete`)
      .set('Cookie', architect1Cookies)
      .set('x-csrf-token', architect1Csrf)
      .send({});
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.consultation.status).toBe('completed');

    const archListAfter = await request(app)
      .get('/api/v1/architect/consultations')
      .set('Cookie', architect1Cookies);
    expect(archListAfter.status).toBe(200);
    expect(archListAfter.body.upcoming).toHaveLength(0);
    expect(archListAfter.body.past).toHaveLength(1);

    // Audit & notifications recorded
    const detailAfter = await request(app)
      .get(`/api/v1/architect/consultations/${consultId}`)
      .set('Cookie', architect1Cookies);
    expect(detailAfter.status).toBe(200);
    expect(detailAfter.body.auditHistory.length).toBeGreaterThanOrEqual(5);

    const custNotifs = await SelectionNotificationModel.find({
      recipientUserId: customerId,
      type: { $regex: /^CONSULTATION_/ },
    }).lean();
    expect(custNotifs.length).toBeGreaterThanOrEqual(2);

    // Item #30: Engagement termination & membership revocation revokes architect read/write access
    // while preserving historical read access for project owner and blocking mutations
    await ProjectEngagementModel.updateOne(
      { _id: engagement1Id },
      { $set: { status: 'terminated', terminationOrReplacementReason: 'Scope ended' } }
    );
    await membershipStore.revokeMembership({
      tenantId: tenant1Id,
      projectId: project1Id,
      subject: architect1Id,
    });

    const revokedArchRead = await request(app)
      .get(`/api/v1/architect/consultations/${consultId}`)
      .set('Cookie', architect1Cookies);
    expect(revokedArchRead.status).toBe(403);
    expect(revokedArchRead.body.code).toBe('CONSULTATION_ACCESS_REVOKED');

    const revokedArchList = await request(app)
      .get('/api/v1/architect/consultations')
      .set('Cookie', architect1Cookies);
    expect(revokedArchList.status).toBe(200);
    expect(revokedArchList.body.items).toHaveLength(0);

    // Owner still retains historical read access
    const ownerHistoryRead = await request(app)
      .get(`/api/v1/customer/consultation-planning/consultations/${consultId}`)
      .set('Cookie', customerCookies);
    expect(ownerHistoryRead.status).toBe(200);

    // Owner cannot mutate or schedule new consultations on terminated engagement
    const ownerMutateTerminated = await request(app)
      .post('/api/v1/customer/consultation-planning/consultations')
      .set('Cookie', customerCookies)
      .set('x-csrf-token', customerCsrf)
      .send({
        projectId: project1Id,
        purpose: 'New call after termination',
        consultationDate: '2027-04-01',
        startTime: '10:00',
        endTime: '11:00',
        timezone: 'Asia/Kolkata',
        meetingMode: 'online',
      });
    expect(ownerMutateTerminated.status).toBe(409);
    expect(ownerMutateTerminated.body.code).toBe('ENGAGEMENT_NOT_ACTIVE');
  }, 30000);
});

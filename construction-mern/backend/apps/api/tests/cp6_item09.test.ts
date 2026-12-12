import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
import { Membership } from '../src/shared/persistence/records.js';
import { membershipStore } from '../src/shared/persistence/membership.js';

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

const TEST_DB_NAME = `cp6_item09_${Date.now()}`;
const passwordHasher = new ScryptPasswordHasher();

describe('R02 Checkpoint 6 Item 09 - DB Level Conflict Prevention', () => {
  let tmpUploadDir: string;
  let app: ReturnType<typeof createApp>;
  let architectId: string;
  let customerId: string;
  let customerProject1Id: string;
  let project1Id: string;
  let architectCookies: string;
  let architectCsrf: string;

  beforeAll(async () => {
    tmpUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cp6-item09-'));
    const testUri = buildIsolatedTestDbUri(config.MONGO_URI, TEST_DB_NAME);
    await mongoose.connect(testUri);

    for (const model of [
      Membership, UserModel, SessionModel, AuthAuditLogModel,
      ArchitectProfileModel, CustomerProject, ProjectScopeMappingModel,
      ProjectEngagementModel, SelectionAuditModel, SelectionNotificationModel,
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

    // Seed data
    const hashedPassword = await passwordHasher.hash('StrongPass#2026');
    const cust = await UserModel.create({
      name: 'Cust1', email: 'cust1@example.com', mobileNumber: '+919999999991',
      password: hashedPassword, authProvider: 'local', role: 'client', status: 'active'
    });
    const arch = await UserModel.create({
      name: 'Arch1', email: 'arch1@example.com', mobileNumber: '+919999999992',
      password: hashedPassword, authProvider: 'local', role: 'architect', status: 'active'
    });
    customerId = String(cust._id);
    architectId = String(arch._id);

    await ArchitectProfileModel.create({
      userId: architectId,
      availability: { status: 'available' }
    });

    const cp = await CustomerProject.create({
      ownerId: customerId,
      canonicalId: 'canonical-1',
      name: 'Test Project',
      location: 'Test Location',
      projectCategory: 'residential',
      totalBudget: 10000000,
      briefStatus: 'approved'
    });
    customerProject1Id = String(cp._id);

    const eng = await ProjectEngagementModel.create({
      engagementCode: `ENG-CP6-${Date.now()}`,
      requestId: crypto.randomUUID(),
      offerId: crypto.randomUUID(),
      offerVersion: 1,
      tenantId: 'tenant-1',
      projectId: 'proj-1',
      customerUserId: customerId,
      architectUserId: architectId,
      projectName: 'Test Project',
      location: 'Test Location',
      propertyType: 'Residential Villa',
      agreedScope: 'Full architectural concept & detailed design',
      agreedFee: { applicable: true, amount: 850000, currency: 'INR', feeStructure: 'fixed' },
      agreedDeliverables: ['Concept Plans', '3D Massing'],
      agreedTerms: 'Standard R02 architectural engagement terms.',
      estimatedDuration: '6 months',
      status: 'active',
      confirmedAt: new Date(),
    });
    project1Id = 'proj-1';

    await membershipStore.grantMembership({
      tenantId: 'tenant-1',
      projectId: project1Id,
      subject: architectId,
      permissions: ['project:read', 'consultation:write']
    });

    // Login Architect
    const res = await request(app).post('/api/v1/auth/login').send({ identifier: 'arch1@example.com', password: 'StrongPass#2026' });
    const map = extractCookiesMap(res.headers['set-cookie']);
    architectCookies = `auth_token=${encodeURIComponent(map.auth_token)}; XSRF-TOKEN=${encodeURIComponent(map['XSRF-TOKEN'])}`;
    architectCsrf = map['XSRF-TOKEN'];
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
    await fs.rm(tmpUploadDir, { recursive: true, force: true }).catch(() => undefined);
  });

  it('verifies DB multikey index prevents overlapping concurrent requests with different start times', async () => {
    // 1. Attempt to schedule two overlapping appointments simultaneously
    // One from 10:00 to 11:30 and one from 11:00 to 12:00.
    // They share activeMinutes [660, 661...689]. The DB index will reject the second one.

    const req1 = request(app)
      .post('/api/v1/architect/consultations')
      .set('Cookie', architectCookies)
      .set('x-csrf-token', architectCsrf)
      .send({
        projectId: project1Id, title: 'Session A', purpose: 'A',
        consultationDate: '2028-05-15', startTime: '10:00', endTime: '11:30',
        timezone: 'Asia/Kolkata', meetingMode: 'online'
      });

    const req2 = request(app)
      .post('/api/v1/architect/consultations')
      .set('Cookie', architectCookies)
      .set('x-csrf-token', architectCsrf)
      .send({
        projectId: project1Id, title: 'Session B', purpose: 'B',
        consultationDate: '2028-05-15', startTime: '11:00', endTime: '12:00',
        timezone: 'Asia/Kolkata', meetingMode: 'online'
      });

    const [res1, res2] = await Promise.all([req1, req2]);

    console.log('Result 1 status:', res1.status, res1.body.code);
    console.log('Result 2 status:', res2.status, res2.body.code);

    const successCodes = [res1.status, res2.status];
    expect(successCodes).toContain(201);
    expect(successCodes).toContain(409);

    const conflictRes = res1.status === 409 ? res1 : res2;
    expect(conflictRes.body.code).toBe('CONSULTATION_SLOT_CONFLICT');

    // 2. Ensure cancelled appointments release their slots
    const successRes = res1.status === 201 ? res1 : res2;
    const consultId = successRes.body.consultation.id;

    // Cancel it
    await ConsultationAppointmentModel.updateOne({ _id: consultId }, { $set: { status: 'cancelled' } });

    // Try same overlapping time again
    const req3 = await request(app)
      .post('/api/v1/architect/consultations')
      .set('Cookie', architectCookies)
      .set('x-csrf-token', architectCsrf)
      .send({
        projectId: project1Id, title: 'Session C', purpose: 'C',
        consultationDate: '2028-05-15', startTime: '11:00', endTime: '12:00',
        timezone: 'Asia/Kolkata', meetingMode: 'online'
      });
    expect(req3.status).toBe(201);
  }, 30000);
});

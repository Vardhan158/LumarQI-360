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
import { AuthAuditLogModel, SessionModel, UserModel } from '../src/modules/auth/index.js';
import { ScryptPasswordHasher } from '../src/modules/auth/infrastructure/authUtils.js';
import {
  ConsultationAppointmentModel,
  createDefaultConsultationPlanningService,
  createDefaultSiteAssessmentService,
  SiteAssessmentModel,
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

const TEST_DB_NAME = `cp7_site_assessment_${Date.now()}`;
const passwordHasher = new ScryptPasswordHasher();

interface LoginSession {
  cookies: string;
  csrf: string;
}

async function loginAs(
  app: ReturnType<typeof createApp>,
  identifier: string,
  password: string
): Promise<LoginSession> {
  const res = await request(app).post('/api/v1/auth/login').send({ identifier, password });
  expect(res.status).toBe(200);
  const map = extractCookiesMap(res.headers['set-cookie']);
  return {
    cookies: `auth_token=${encodeURIComponent(map.auth_token)}; XSRF-TOKEN=${encodeURIComponent(map['XSRF-TOKEN'])}`,
    csrf: map['XSRF-TOKEN'],
  };
}

describe('R02 Checkpoint 7 — Site Assessment & Survey (Checklist Items 01-35)', () => {
  let tmpUploadDir: string;
  let app: ReturnType<typeof createApp>;

  let customerId: string;
  let otherCustomerId: string;
  let architectId: string;
  let unassignedArchitectId: string;
  let reviewerArchitectId: string;
  let adminId: string;

  let customerSession: LoginSession;
  let otherCustomerSession: LoginSession;
  let architectSession: LoginSession;
  let unassignedArchitectSession: LoginSession;
  let reviewerSession: LoginSession;
  let adminSession: LoginSession;

  const tenantId = '11111111-1111-4111-8111-111111111111';
  const projectId = '22222222-2222-4222-8222-222222222222';
  let customerProjectId: string;
  let engagementId: string;

  let siteVisitId: string;
  let draftRev1Id: string;
  let reportReference: string;
  let rev2Id: string;
  let missingInfoId: string;
  let investigationId: string;
  let publicDocId: string;
  let internalDocId: string;

  beforeAll(async () => {
    tmpUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cp7-site-assessment-'));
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
      SiteAssessmentModel,
    ]) {
      await model.createCollection();
      await model.createIndexes();
    }

    const consultationPlanningService = createDefaultConsultationPlanningService({
      uploadDir: tmpUploadDir,
      maxDocumentBytes: 2 * 1024 * 1024,
    });
    const siteAssessmentService = createDefaultSiteAssessmentService({
      uploadDir: tmpUploadDir,
      maxDocumentBytes: 2 * 1024 * 1024,
    });

    app = createApp({
      consultationPlanningService,
      siteAssessmentService,
    });

    const hashedPassword = await passwordHasher.hash('StrongPass#2026');

    const [cust, otherCust, arch, unassignedArch, revArch, admin] = await Promise.all([
      UserModel.create({
        name: 'Meera Homeowner',
        email: 'meera.cp7@example.com',
        mobileNumber: '+919900000101',
        password: hashedPassword,
        authProvider: 'local',
        role: 'client',
        status: 'active',
      }),
      UserModel.create({
        name: 'Other Customer',
        email: 'other.cp7@example.com',
        mobileNumber: '+919900000102',
        password: hashedPassword,
        authProvider: 'local',
        role: 'client',
        status: 'active',
      }),
      UserModel.create({
        name: 'Ar. Kabir Verma',
        email: 'kabir.cp7@example.com',
        mobileNumber: '+919900000103',
        password: hashedPassword,
        authProvider: 'local',
        role: 'architect',
        status: 'active',
      }),
      UserModel.create({
        name: 'Ar. Unassigned',
        email: 'unassigned.cp7@example.com',
        mobileNumber: '+919900000104',
        password: hashedPassword,
        authProvider: 'local',
        role: 'architect',
        status: 'active',
      }),
      UserModel.create({
        name: 'Ar. Reviewer',
        email: 'reviewer.cp7@example.com',
        mobileNumber: '+919900000105',
        password: hashedPassword,
        authProvider: 'local',
        role: 'architect',
        status: 'active',
      }),
      UserModel.create({
        name: 'LumarQI Admin',
        email: 'admin.cp7@example.com',
        mobileNumber: '+919900000106',
        password: hashedPassword,
        authProvider: 'local',
        role: 'admin',
        status: 'active',
      }),
    ]);

    customerId = String(cust._id);
    otherCustomerId = String(otherCust._id);
    architectId = String(arch._id);
    unassignedArchitectId = String(unassignedArch._id);
    reviewerArchitectId = String(revArch._id);
    adminId = String(admin._id);

    await ArchitectProfileModel.create([
      { userId: architectId, availability: { status: 'available' } },
      { userId: unassignedArchitectId, availability: { status: 'available' } },
      { userId: reviewerArchitectId, availability: { status: 'available' } },
    ]);

    const cp = await CustomerProject.create({
      ownerId: customerId,
      name: 'Indiranagar Eco Residence',
      location: '100 Feet Road, Indiranagar, Bengaluru, Karnataka, 560038, India',
      address: {
        addressLine1: '100 Feet Road, Indiranagar',
        country: 'IN',
        stateProvince: 'Karnataka',
        city: 'Bengaluru',
        postalCode: '560038',
      },
      propertyType: 'Residential Villa',
      intendedUse: 'Residential',
      ownershipType: 'Sole Ownership',
      titleEvidenceVerified: true,
      ownershipVerificationStatus: 'Verified',
      ownershipDocuments: [
        {
          id: 'own-doc-1',
          documentType: 'Sale Deed',
          filename: 'sale-deed.pdf',
          verificationStatus: 'Verified',
        },
      ],
      plotShape: 'Rectangular',
      plotLength: 60,
      plotWidth: 40,
      dimensionUnit: 'Feet',
      totalPlotArea: 2400,
      areaUnit: 'Square Feet',
      plotSizeSqFt: 2400,
      totalBudget: 15000000,
      currency: 'INR',
      requirementsVersion: 2,
      submittedRequirementsVersion: 2,
      submissionStatus: 'submitted',
      scopeApproved: true,
      scopeApprovalStatus: 'approved',
      scopeVersion: 'v1.1',
      feasibilityStatus: 'under_review',
      feasibilityReviewerId: reviewerArchitectId,
      feasibilityConditions: [
        {
          id: 'cond-1',
          text: 'Maintain 3m setback on east boundary',
          status: 'open',
          createdBy: adminId,
          createdAt: new Date(),
        },
      ],
      drawings: [
        {
          id: 'drw-1',
          title: 'Initial Concept Plan',
          version: 'v1',
          status: 'pending',
        },
      ],
      status: 'in_progress',
      currentPhase: 'onboarding',
    });
    customerProjectId = String(cp._id);

    await ProjectScopeMappingModel.create({
      tenantId,
      projectId,
      customerProjectId,
      ownerId: customerId,
    });

    const eng = await ProjectEngagementModel.create({
      engagementCode: `ENG-CP7-${Date.now()}`,
      requestId: crypto.randomUUID(),
      offerId: crypto.randomUUID(),
      offerVersion: 1,
      tenantId,
      projectId,
      customerUserId: customerId,
      architectUserId: architectId,
      projectName: 'Indiranagar Eco Residence',
      location: '100 Feet Road, Indiranagar, Bengaluru',
      propertyType: 'Residential Villa',
      agreedScope: 'Architectural concept, site survey & feasibility coordination',
      agreedFee: { applicable: true, amount: 950000, currency: 'INR', feeStructure: 'fixed' },
      agreedDeliverables: ['Site Assessment Report', 'Concept Design'],
      agreedTerms: 'Standard R02 engagement terms',
      estimatedDuration: '6 months',
      status: 'active',
      confirmedAt: new Date(),
    });
    engagementId = String(eng._id);

    await Promise.all([
      membershipStore.grantMembership({
        tenantId,
        projectId,
        subject: customerId,
        permissions: ['project:read', 'requirements:write', 'consultation:write'],
      }),
      membershipStore.grantMembership({
        tenantId,
        projectId,
        subject: architectId,
        permissions: ['project:read', 'requirements:read', 'consultation:write'],
      }),
    ]);

    [
      customerSession,
      otherCustomerSession,
      architectSession,
      unassignedArchitectSession,
      reviewerSession,
      adminSession,
    ] = await Promise.all([
      loginAs(app, 'meera.cp7@example.com', 'StrongPass#2026'),
      loginAs(app, 'other.cp7@example.com', 'StrongPass#2026'),
      loginAs(app, 'kabir.cp7@example.com', 'StrongPass#2026'),
      loginAs(app, 'unassigned.cp7@example.com', 'StrongPass#2026'),
      loginAs(app, 'reviewer.cp7@example.com', 'StrongPass#2026'),
      loginAs(app, 'admin.cp7@example.com', 'StrongPass#2026'),
    ]);
  }, 45000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
    await fs.rm(tmpUploadDir, { recursive: true, force: true }).catch(() => undefined);
  });

  it('Items 01-08 & 34: enforces assigned access, retrieves canonical R01 project context, schedules site visits with CP6 conflict prevention, notifies customer, and buckets visits', async () => {
    // 1. Canonical project context access for assigned architect (Items 01, 02, 08)
    const ctxRes = await request(app)
      .get(`/api/v1/architect/site-assessments/projects/${projectId}/context`)
      .set('Cookie', architectSession.cookies);
    expect(ctxRes.status).toBe(200);
    expect(ctxRes.body.project.projectName).toBe('Indiranagar Eco Residence');
    expect(ctxRes.body.project.approvedRequirementsVersion).toBe(2);
    expect(ctxRes.body.project.customerPlot.plotShape).toBe('Rectangular');
    expect(ctxRes.body.project.customerPlot.totalPlotArea).toBe(2400);
    expect(ctxRes.body.feasibility.status).toBe('under_review');
    expect(ctxRes.body.discrepancyPolicy.advisoryOnly).toBe(true);
    expect(ctxRes.body.discrepancyPolicy.significantThresholdPercent).toBe(
      config.SITE_ASSESSMENT_DISCREPANCY_SIGNIFICANT_PCT
    );
    expect(ctxRes.body.configurationStatus.defaultTimezone).toBe(
      config.SITE_ASSESSMENT_DEFAULT_TIMEZONE
    );

    // Unassigned architect blocked (Item 01, 34)
    const unauthCtx = await request(app)
      .get(`/api/v1/architect/site-assessments/projects/${projectId}/context`)
      .set('Cookie', unassignedArchitectSession.cookies);
    expect(unauthCtx.status).toBe(403);

    // Other customer blocked (tenant/ownership isolation Item 34)
    const otherCustCtx = await request(app)
      .get(`/api/v1/customer/consultation-planning/site-assessments/projects/${projectId}/context`)
      .set('Cookie', otherCustomerSession.cookies);
    expect(otherCustCtx.status).toBe(403);

    // CSRF protection preserved on mutations (Mandatory rule 13)
    const missingCsrf = await request(app)
      .post('/api/v1/architect/site-visits')
      .set('Cookie', architectSession.cookies)
      .send({
        projectId,
        purpose: 'Boundary & soil walkdown',
        visitDate: '2028-06-20',
        startTime: '09:00',
        endTime: '10:30',
      });
    expect(missingCsrf.status).toBe(403);

    // 2. Schedule Site Visit reusing CP6 infrastructure (Items 03, 04, 05, 06)
    const visitRes = await request(app)
      .post('/api/v1/architect/site-visits')
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        projectId,
        purpose: 'Physical plot boundary, setback & level survey',
        visitDate: '2028-06-20',
        startTime: '09:00',
        endTime: '10:30',
        timezone: 'Asia/Kolkata',
        assignedAssessorName: 'Ar. Kabir Verma & Lead Surveyor',
        siteLocation: '100 Feet Road, Indiranagar, Bengaluru',
      });
    expect(visitRes.status).toBe(201);
    siteVisitId = visitRes.body.siteVisit.id;
    expect(visitRes.body.siteVisit.meetingMode).toBe('site_visit');
    expect(visitRes.body.siteVisit.visitCategory).toBe('site_assessment');
    expect(visitRes.body.siteVisit.assignedAssessorName).toBe('Ar. Kabir Verma & Lead Surveyor');
    expect(visitRes.body.siteVisit.siteLocation).toContain('Indiranagar');

    // Concurrent/overlapping booking prevention (Item 04)
    const conflictRes = await request(app)
      .post('/api/v1/architect/site-visits')
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        projectId,
        purpose: 'Overlapping check',
        visitDate: '2028-06-20',
        startTime: '10:00',
        endTime: '11:30',
        timezone: 'Asia/Kolkata',
      });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.code).toBe('CONSULTATION_SLOT_CONFLICT');

    // Verify CP6 activeMinutes unique multikey index exists and concurrent overlapping bookings race safely (Closure Item 7)
    const indexes = await ConsultationAppointmentModel.collection.indexes();
    const slotIndex = indexes.find((idx) => idx.name === 'uniq_active_architect_consultation_slot');
    expect(slotIndex).toBeTruthy();
    expect(slotIndex?.unique).toBe(true);
    expect(slotIndex?.key).toEqual({ architectUserId: 1, activeMinutes: 1 });

    const [concA, concB] = await Promise.all([
      request(app)
        .post('/api/v1/architect/site-visits')
        .set('Cookie', architectSession.cookies)
        .set('x-csrf-token', architectSession.csrf)
        .send({
          projectId,
          purpose: 'Concurrent visit A',
          visitDate: '2028-06-21',
          startTime: '14:00',
          endTime: '15:30',
          timezone: 'Asia/Kolkata',
        }),
      request(app)
        .post('/api/v1/architect/site-visits')
        .set('Cookie', architectSession.cookies)
        .set('x-csrf-token', architectSession.csrf)
        .send({
          projectId,
          purpose: 'Concurrent visit B',
          visitDate: '2028-06-21',
          startTime: '15:00',
          endTime: '16:00',
          timezone: 'Asia/Kolkata',
        }),
    ]);
    expect([concA.status, concB.status].sort((a, b) => a - b)).toEqual([201, 409]);
    const concConflict = concA.status === 409 ? concA : concB;
    expect(concConflict.body.code).toBe('CONSULTATION_SLOT_CONFLICT');

    // Customer notification received (Item 06) — 1 original + 1 winning concurrent visit = 2 upcoming
    const custVisitsRes = await request(app)
      .get('/api/v1/customer/consultation-planning/site-visits')
      .set('Cookie', customerSession.cookies);
    expect(custVisitsRes.status).toBe(200);
    expect(custVisitsRes.body.upcoming.length).toBe(2);
    expect(
      custVisitsRes.body.notifications.some((n: { type: string }) => n.type === 'SITE_VISIT_SCHEDULED')
    ).toBe(true);

    // 3. Complete the site visit via CP6 lifecycle and verify buckets (Item 07)
    const completeRes = await request(app)
      .post(`/api/v1/architect/consultations/${siteVisitId}/complete`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        discussionSummary: 'Measured full plot boundaries, checked street access and drainage.',
        capturedPreferences: ['Preserve neem tree on north-west corner'],
      });
    expect(completeRes.status).toBe(200);

    const archBuckets = await request(app)
      .get('/api/v1/architect/site-visits')
      .set('Cookie', architectSession.cookies);
    expect(archBuckets.status).toBe(200);
    expect(archBuckets.body.completed.length).toBe(1);
    expect(archBuckets.body.upcoming.length).toBe(1);
  }, 30000);

  it('Items 09-24 & 33: supports surveyed measurements, discrepancy detection without mutating R01 requirements, observations, missing info, specialist requests, private uploads, draft/submit & tamper guards', async () => {
    // 1. Tamper attempt rejected (Protected fields)
    const tamperRes = await request(app)
      .post('/api/v1/architect/site-assessments')
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        projectId,
        feasibilityStatus: 'feasible',
      });
    expect(tamperRes.status).toBe(403);
    expect(tamperRes.body.code).toBe('PROTECTED_FIELD_MUTATION');

    // 2. Invalid square/irregular rule from R01 fails validation (Item 10)
    const badSquareRes = await request(app)
      .post('/api/v1/architect/site-assessments')
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        projectId,
        siteVisitId,
        surveyedMeasurements: {
          plotShape: 'Square',
          surveyedLength: 50,
          surveyedWidth: 40,
          dimensionUnit: 'Feet',
          surveyedArea: 2000,
          areaUnit: 'Square Feet',
        },
      });
    expect(badSquareRes.status).toBe(400);
    expect(badSquareRes.body.code).toBe('INVALID_SURVEY_MEASUREMENTS');

    // 3. Create Draft Assessment with Metres/SqM surveyed measurements (different from customer Feet/SqFt) (Items 09, 10, 11, 17, 18)
    const createRes = await request(app)
      .post('/api/v1/architect/site-assessments')
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        projectId,
        siteVisitId,
        surveyedMeasurements: {
          plotShape: 'Rectangular',
          surveyedLength: 17.5,
          surveyedWidth: 11.8,
          dimensionUnit: 'Metres',
          surveyedArea: 206.5, // ~2222.75 sq.ft vs customer 2400 sq.ft (~7.39% variance)
          areaUnit: 'Square Metres',
          measurementSource: 'Total Station EDM Survey',
        },
        manualDiscrepancyNotes: 'Actual compound wall encroaches 0.78m on west setback.',
        observations: {
          existingStructures: 'Dilapidated single-room shed along south edge',
          roadAccess: '12m wide asphalt municipal road on east boundary',
          siteAccessibility: 'Heavy material truck access feasible from east gate',
          waterAvailability: 'BWSSB municipal line + existing borewell casing',
          electricityAvailability: 'BESCOM 3-phase pole at NE corner',
          drainageConditions: 'Stormwater drain exists along eastern frontage; mild slope to SW',
          terrainConditions: 'Relatively flat red laterite soil; ~0.4m drop westwards',
          environmentalConditions: 'Mature neem tree near NW corner',
          surroundingConditions: '2-storey residential houses on north & south sides',
          identifiedConstraints: ['West boundary wall overlap', '3m setback requirement'],
          additionalObservations: 'Overhead LT cable needs shifting before crane setup.',
        },
        assessmentSummary:
          'Site is suitable for G+2 residential villa subject to soil bearing confirmation and west boundary reconciliation.',
        identifiedRisks: [
          {
            title: 'West boundary setback variance',
            severity: 'high',
            description: 'Measured area is 7.39% smaller than customer brief area.',
            recommendedAction: 'Route measurement revision & adjust ground footprint setback.',
          },
        ],
        recommendedActions: ['Verify soil SBC via SPT boreholes', 'Update plot footprint drawings'],
        feasibilityRecommendation: 'conditionally_feasible',
        applicableConditions: ['Submit geotechnical SBC report before foundation design'],
      });
    expect(createRes.status).toBe(201);
    draftRev1Id = createRes.body.assessment.id;
    reportReference = createRes.body.assessment.reportReference;
    expect(reportReference).toMatch(/^SAR-\d{4}-/);
    expect(createRes.body.assessment.revisionNumber).toBe(1);
    expect(createRes.body.assessment.status).toBe('draft');
    expect(createRes.body.assessment.measurementDiscrepancies.length).toBeGreaterThanOrEqual(1);

    // Ensure R01 approved customer requirements were NOT overwritten (Item 11, Mandatory Rule 9)
    const cpAfterDraft = await CustomerProject.findById(customerProjectId).lean();
    expect(cpAfterDraft?.totalPlotArea).toBe(2400);
    expect(cpAfterDraft?.requirementsVersion).toBe(2);

    // Ensure Irregular plot configuration is also supported via PATCH (Item 10)
    const patchIrr = await request(app)
      .patch(`/api/v1/architect/site-assessments/${draftRev1Id}`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        surveyedMeasurements: {
          plotShape: 'Irregular',
          surveyedLength: 18,
          surveyedWidth: 12,
          dimensionUnit: 'Metres',
          surveyedArea: 210,
          areaUnit: 'Square Metres',
        },
      });
    expect(patchIrr.status).toBe(200);
    expect(patchIrr.body.assessment.surveyedMeasurements.plotShape).toBe('Irregular');

    // 4. Customer CANNOT access Draft report (Item 31, 34)
    const custDraftGet = await request(app)
      .get(`/api/v1/customer/consultation-planning/site-assessments/${draftRev1Id}`)
      .set('Cookie', customerSession.cookies);
    expect(custDraftGet.status).toBe(403);

    // 5. Request Missing Information (Item 15)
    const missingRes = await request(app)
      .post(`/api/v1/architect/site-assessments/${draftRev1Id}/missing-info`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        title: 'Registered Sale Deed Sketch',
        description: 'Need legible survey sketch showing exact west boundary dimension.',
        requestedFrom: 'customer',
      });
    expect(missingRes.status).toBe(201);
    missingInfoId = missingRes.body.assessment.missingInformationRequests[0].id;

    // 6. Flag Specialist Investigation required before progression (Items 21, 30)
    const invRes = await request(app)
      .post(`/api/v1/architect/site-assessments/${draftRev1Id}/investigations`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        discipline: 'geotechnical',
        title: 'Soil Bearing Capacity (SBC) & Borehole Investigation',
        reason: 'Laterite fill observed along SW quadrant requires geotechnical verification.',
        requiredBeforeProgression: true,
      });
    expect(invRes.status).toBe(201);
    investigationId = invRes.body.assessment.specialistInvestigations[0].id;

    // 7. Upload private site photo (customerVisible=true) & internal memo (customerVisible=false) (Item 16)
    const pngHeader = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489', 'hex');
    const pubUpload = await request(app)
      .post(`/api/v1/architect/site-assessments/${draftRev1Id}/documents`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .field('title', 'East Road Frontage Photo')
      .field('category', 'site_photograph')
      .field('customerVisible', 'true')
      .attach('file', pngHeader, { filename: 'east-frontage.png', contentType: 'image/png' });
    expect(pubUpload.status).toBe(201);
    publicDocId = pubUpload.body.assessment.supportingDocuments[0].id;

    const privUpload = await request(app)
      .post(`/api/v1/architect/site-assessments/${draftRev1Id}/documents`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .field('title', 'Internal Field Risk Checklist')
      .field('category', 'supporting_document')
      .field('customerVisible', 'false')
      .attach('file', Buffer.from('%PDF-1.4\n%test\n'), {
        filename: 'internal-notes.pdf',
        contentType: 'application/pdf',
      });
    expect(privUpload.status).toBe(201);
    internalDocId = privUpload.body.assessment.supportingDocuments[1].id;

    // 8. Submit report (Item 22)
    const submitRes = await request(app)
      .post(`/api/v1/architect/site-assessments/${draftRev1Id}/submit`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.assessment.status).toBe('submitted');
    expect(submitRes.body.assessment.submittedAt).toBeTruthy();

    // Submission must NOT auto-approve R01 feasibility (Mandatory rule 10)
    const cpAfterSubmit = await CustomerProject.findById(customerProjectId).lean();
    expect(cpAfterSubmit?.feasibilityStatus).toBe('under_review');
    expect(cpAfterSubmit?.siteAssessmentRequiredInvestigations?.length).toBe(1);

    // 9. Customer can view submitted report, respond to missing info, download public doc & PDF report, but NOT internal doc (Items 16, 23, 31)
    const custDetail = await request(app)
      .get(`/api/v1/customer/consultation-planning/site-assessments/${draftRev1Id}`)
      .set('Cookie', customerSession.cookies);
    expect(custDetail.status).toBe(200);
    expect(custDetail.body.assessment.supportingDocuments.length).toBe(1);

    const custMissingRes = await request(app)
      .patch(`/api/v1/customer/consultation-planning/site-assessments/${draftRev1Id}/missing-info/${missingInfoId}`)
      .set('Cookie', customerSession.cookies)
      .set('x-csrf-token', customerSession.csrf)
      .send({ status: 'provided', responseNotes: 'Attached sale deed sketch in portal.' });
    expect(custMissingRes.status).toBe(200);

    const pubDl = await request(app)
      .get(`/api/v1/customer/consultation-planning/site-assessments/${draftRev1Id}/documents/${publicDocId}/download`)
      .set('Cookie', customerSession.cookies);
    expect(pubDl.status).toBe(200);

    const privDl = await request(app)
      .get(`/api/v1/customer/consultation-planning/site-assessments/${draftRev1Id}/documents/${internalDocId}/download`)
      .set('Cookie', customerSession.cookies);
    expect(privDl.status).toBe(403);

    const pdfRes = await request(app)
      .get(`/api/v1/customer/consultation-planning/site-assessments/${draftRev1Id}/report?format=pdf`)
      .set('Cookie', customerSession.cookies);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.body.toString('utf8', 0, 8)).toContain('%PDF-1.4');
  }, 30000);

  it('Items 25-35: enforces independent reviewer & RBAC certification isolation, revision history without overwriting, R01 revision routing, progression holds & release, and revocation on engagement termination', async () => {
    // 1. Author architect CANNOT self-review (Item 29, Mandatory rule 12)
    const selfReview = await request(app)
      .post(`/api/v1/architect/site-assessments/${draftRev1Id}/review`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({ decision: 'accepted', remarks: 'Self approve attempt' });
    expect(selfReview.status).toBe(403);

    // 2. Assigned independent reviewer requests revision on Rev #1 (Items 25, 27, 32)
    const reqRev = await request(app)
      .post(`/api/v1/architect/site-assessments/${draftRev1Id}/review`)
      .set('Cookie', reviewerSession.cookies)
      .set('x-csrf-token', reviewerSession.csrf)
      .send({
        decision: 'revision_required',
        remarks: 'Please clarify overhead LT line clearance and confirm road width.',
      });
    expect(reqRev.status).toBe(200);
    expect(reqRev.body.assessment.status).toBe('revision_required');

    // Cannot overwrite submitted/revision_required Rev #1 directly (Item 32)
    const overwriteAttempt = await request(app)
      .patch(`/api/v1/architect/site-assessments/${draftRev1Id}`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({ assessmentSummary: 'Attempted overwrite' });
    expect(overwriteAttempt.status).toBe(409);

    // 3. Create Revision #2, update, and resubmit -> Rev #1 becomes superseded without losing data (Item 32)
    const revCreateRes = await request(app)
      .post(`/api/v1/architect/site-assessments/${draftRev1Id}/revisions`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});
    expect(revCreateRes.status).toBe(201);
    rev2Id = revCreateRes.body.assessment.id;
    expect(revCreateRes.body.assessment.revisionNumber).toBe(2);
    expect(revCreateRes.body.assessment.reportReference).toBe(reportReference);

    await request(app)
      .patch(`/api/v1/architect/site-assessments/${rev2Id}`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        assessmentSummary:
          'Updated Rev #2: Verified 12.1m eastern road width and 4.5m LT line clearance.',
      });

    const resubmitRes = await request(app)
      .post(`/api/v1/architect/site-assessments/${rev2Id}/submit`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});
    expect(resubmitRes.status).toBe(200);
    expect(resubmitRes.body.assessment.status).toBe('resubmitted');

    const rev1AfterResubmit = await SiteAssessmentModel.findById(draftRev1Id).lean();
    expect(rev1AfterResubmit?.status).toBe('superseded');
    expect(rev1AfterResubmit?.supersededByAssessmentId).toBe(rev2Id);
    expect(rev1AfterResubmit?.assessmentSummary).toContain('G+2 residential villa');

    // 4. Reviewer accepts Rev #2 — STILL must NOT auto-approve R01 feasibilityStatus (Mandatory rule 10)
    const acceptRev2 = await request(app)
      .post(`/api/v1/architect/site-assessments/${rev2Id}/review`)
      .set('Cookie', reviewerSession.cookies)
      .set('x-csrf-token', reviewerSession.csrf)
      .send({ decision: 'accepted', remarks: 'Site survey & risks properly documented.' });
    expect(acceptRev2.status).toBe(200);
    expect(acceptRev2.body.assessment.status).toBe('accepted');

    const cpStillUnderReview = await CustomerProject.findById(customerProjectId).lean();
    expect(cpStillUnderReview?.feasibilityStatus).toBe('under_review');

    // 5. Route measurement discrepancy to R01 revision workflow without mutating requirements (Item 28)
    const routeRes = await request(app)
      .post(`/api/v1/architect/site-assessments/${rev2Id}/route-revision`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        summary: 'Update plot area to 210 sq.m (2260 sq.ft) per EDM survey',
        reason: 'Measured compound wall sits inside customer brief boundary by 0.78m.',
        impact: 'Ground coverage budget changes slightly; setbacks remain compliant.',
        proposedChanges: {
          plotShape: 'Irregular',
          plotLength: 18,
          plotWidth: 12,
          dimensionUnit: 'Metres',
          totalPlotArea: 210,
          areaUnit: 'Square Metres',
        },
      });
    expect(routeRes.status).toBe(201);
    const cpWithRevReq = await CustomerProject.findById(customerProjectId).lean();
    expect(cpWithRevReq?.projectDetailRevisionRequests?.length).toBeGreaterThanOrEqual(1);
    expect(cpWithRevReq?.totalPlotArea).toBe(2400); // Unchanged!

    // 6. Architect, independent reviewer (without specialist:certify), & Customer BLOCKED from certifying specialist investigation (Item 29, Closure Item 11)
    const archCertAttempt = await request(app)
      .patch(`/api/v1/architect/site-assessments/${rev2Id}/investigations/${investigationId}`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({ status: 'completed', findingsSummary: 'Architect trying to self-certify' });
    expect(archCertAttempt.status).toBe(403);
    expect(archCertAttempt.body.code).toBe('FORBIDDEN_SPECIALIST_CERTIFICATION');

    const reviewerCertAttempt = await request(app)
      .patch(`/api/v1/architect/site-assessments/${rev2Id}/investigations/${investigationId}`)
      .set('Cookie', reviewerSession.cookies)
      .set('x-csrf-token', reviewerSession.csrf)
      .send({ status: 'completed', findingsSummary: 'Reviewer without specialist:certify perm' });
    expect(reviewerCertAttempt.status).toBe(403);
    expect(reviewerCertAttempt.body.code).toBe('FORBIDDEN_SPECIALIST_CERTIFICATION');

    const custCertAttempt = await request(app)
      .patch(`/api/v1/customer/consultation-planning/site-assessments/${rev2Id}/investigations/${investigationId}`)
      .set('Cookie', customerSession.cookies)
      .set('x-csrf-token', customerSession.csrf)
      .send({ status: 'completed', findingsSummary: 'Customer trying to certify' });
    expect(custCertAttempt.status).toBe(403);

    // 7. Progression check AND actual dependent R01 backend operation (approve-drawing) BLOCKED (409) while specialist investigation & feasibility unresolved (Item 30, Closure Item 8)
    const blockedProg = await request(app)
      .post(`/api/v1/architect/site-assessments/projects/${projectId}/progression-check`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});
    expect(blockedProg.status).toBe(409);
    expect(blockedProg.body.code).toBe('PROJECT_PROGRESSION_BLOCKED');

    const blockedDrawingApprove1 = await request(app)
      .post(`/api/v1/customer/projects/${customerProjectId}/approve-drawing`)
      .set('Cookie', customerSession.cookies)
      .set('x-csrf-token', customerSession.csrf)
      .send({ drawingId: 'drw-1' });
    expect(blockedDrawingApprove1.status).toBe(409);
    expect(blockedDrawingApprove1.body.code).toBe('PROJECT_PROGRESSION_BLOCKED');

    // 8. Admin certifies completed specialist investigation; dependent backend operation STILL blocked until authorized R01 feasibility decision is recorded (Items 25, 29, 30, Closure Item 8)
    const adminCertRes = await request(app)
      .patch(`/api/v1/admin/site-assessments/${rev2Id}/investigations/${investigationId}`)
      .set('Cookie', adminSession.cookies)
      .set('x-csrf-token', adminSession.csrf)
      .send({
        status: 'completed',
        findingsSummary: 'Geotechnical lab verified SBC = 220 kN/m2 at 1.8m depth.',
      });
    expect(adminCertRes.status).toBe(200);
    expect(adminCertRes.body.assessment.specialistInvestigations[0].certifiedByRole).toBe('admin');

    const blockedDrawingApprove2 = await request(app)
      .post(`/api/v1/customer/projects/${customerProjectId}/approve-drawing`)
      .set('Cookie', customerSession.cookies)
      .set('x-csrf-token', customerSession.csrf)
      .send({ drawingId: 'drw-1' });
    expect(blockedDrawingApprove2.status).toBe(409);
    expect(blockedDrawingApprove2.body.code).toBe('PROJECT_PROGRESSION_BLOCKED');

    // Authorized R01 feasibility decision via customer feasibility-review endpoint
    const feasRes = await request(app)
      .post(`/api/v1/customer/projects/${customerProjectId}/feasibility-review`)
      .set('Cookie', reviewerSession.cookies)
      .set('x-csrf-token', reviewerSession.csrf)
      .send({
        outcome: 'feasible',
        remarks: 'Geotechnical report verified and site assessment Rev #2 accepted.',
      });
    expect(feasRes.status).toBe(200);

    // Progression check AND dependent R01 backend operation (approve-drawing) now PASS (200)
    const allowedProg = await request(app)
      .post(`/api/v1/architect/site-assessments/projects/${projectId}/progression-check`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});
    expect(allowedProg.status).toBe(200);
    expect(allowedProg.body.allowed).toBe(true);

    const allowedDrawingApprove = await request(app)
      .post(`/api/v1/customer/projects/${customerProjectId}/approve-drawing`)
      .set('Cookie', customerSession.cookies)
      .set('x-csrf-token', customerSession.csrf)
      .send({ drawingId: 'drw-1' });
    expect(allowedDrawingApprove.status).toBe(200);
    expect(
      allowedDrawingApprove.body.data.drawings.find((d: { id: string }) => d.id === 'drw-1')?.status
    ).toBe('approved');

    // 9. Access revocation after architect termination / replacement (Item 34)
    await ProjectEngagementModel.updateOne(
      { _id: engagementId },
      { $set: { status: 'terminated' } }
    );
    await membershipStore.revokeMembership(tenantId, projectId, architectId);

    const revokedRead = await request(app)
      .get(`/api/v1/architect/site-assessments/${rev2Id}`)
      .set('Cookie', architectSession.cookies);
    expect(revokedRead.status).toBe(403);

    const revokedList = await request(app)
      .get('/api/v1/architect/site-assessments')
      .set('Cookie', architectSession.cookies);
    expect(revokedList.status).toBe(200);
    expect(revokedList.body.assessments.length).toBe(0);

    // 10. Session revocation after logout (Mandatory rule 15)
    await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', customerSession.cookies)
      .set('x-csrf-token', customerSession.csrf);

    const afterLogout = await request(app)
      .get('/api/v1/customer/consultation-planning/site-assessments')
      .set('Cookie', customerSession.cookies);
    expect(afterLogout.status).toBe(401);
  }, 30000);

  it('Closure Items 10 & 11: supports configurable discrepancy thresholds without blocking and explicit specialist:certify RBAC authorization', async () => {
    // Re-activate engagement & grant explicit specialist:certify to reviewerArchitect for isolated verification
    await ProjectEngagementModel.updateOne({ _id: engagementId }, { $set: { status: 'active' } });
    await membershipStore.grantMembership({
      tenantId,
      projectId,
      subject: architectId,
      permissions: ['project:read', 'requirements:read', 'consultation:write'],
    });
    await membershipStore.grantMembership({
      tenantId,
      projectId,
      subject: reviewerArchitectId,
      permissions: ['project:read', 'specialist:certify'],
    });

    const customService = createDefaultSiteAssessmentService({
      uploadDir: tmpUploadDir,
      maxDocumentBytes: 2 * 1024 * 1024,
      discrepancyDetectionPercent: 0.1,
      discrepancySignificantPercent: 15,
      discrepancyStandardsApprovalRef: '',
    });

    // ~7.39% variance should classify as 'minor' (advisory) when significantThresholdPercent=15
    const customDraft = await customService.createDraftSiteAssessment(architectId, {
      projectId,
      surveyedMeasurements: {
        plotShape: 'Rectangular',
        surveyedLength: 17.5,
        surveyedWidth: 11.8,
        dimensionUnit: 'Metres',
        surveyedArea: 206.5,
        areaUnit: 'Square Metres',
      },
      assessmentSummary: 'Configurable threshold check draft.',
    });
    const areaDisc = customDraft.measurementDiscrepancies.find((d) => d.field === 'totalPlotArea');
    expect(areaDisc).toBeTruthy();
    expect(areaDisc?.severity).toBe('minor');
    expect(areaDisc?.note).toContain('advisory comparison');

    const customInvDraft = await customService.requestSpecialistInvestigation(
      architectId,
      customDraft.id,
      {
        discipline: 'structural',
        title: 'Column Footing Inspection',
        reason: 'Verify adjacent foundation depth.',
        requiredBeforeProgression: true,
      }
    );
    const invId = customInvDraft.specialistInvestigations[0].id;

    // Reviewer with explicit specialist:certify RBAC permission succeeds
    const certified = await customService.resolveSpecialistInvestigation(
      reviewerArchitectId,
      customDraft.id,
      invId,
      { status: 'completed', findingsSummary: 'Certified with explicit RBAC permission.' }
    );
    expect(certified.specialistInvestigations[0].status).toBe('completed');
    expect(certified.specialistInvestigations[0].certifiedByUserId).toBe(reviewerArchitectId);
  }, 30000);
});

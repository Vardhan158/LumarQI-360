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
  ArchitecturalDesignPackageModel,
  ConsultationAppointmentModel,
  createDefaultArchitecturalDesignService,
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

function extractCookiesMap(
  setCookieHeader: string[] | string | undefined
): Record<string, string> {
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

const TEST_DB_NAME = `cp8_arch_design_${Date.now()}`;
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

// Valid magic-byte buffers for all supported formats
const PDF_BUF = Buffer.from('%PDF-1.4\n%CP8 architectural drawing test\n%%EOF\n');
const PDF_REV2_BUF = Buffer.from('%PDF-1.4\n%CP8 architectural drawing R2 updated layout\n%%EOF\n');
const PNG_BUF = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const JPG_BUF = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const WEBP_BUF = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 \x18\x00\x00\x00', 'binary');
const DWG_BUF = Buffer.concat([Buffer.from('AC1032', 'ascii'), Buffer.alloc(32, 0x01)]);
const DXF_ASCII_BUF = Buffer.from('  0\nSECTION\n  2\nHEADER\n  0\nENDSEC\n  0\nEOF\n', 'ascii');
const DXF_BIN_BUF = Buffer.from('AutoCAD Binary DXF\r\n\x1a\x00dummy', 'binary');
const FAKE_EXE_BUF = Buffer.from('MZ\x90\x00\x03\x00\x00\x00fake-executable', 'binary');

describe('R02 Checkpoint 8 — Architectural Design (Checklist Items 01-40)', () => {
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
  let adminSession: LoginSession;

  const tenantId = '11111111-1111-4111-8111-111111111111';
  const projectId = '33333333-3333-4333-8333-333333333333';
  let customerProjectId: string;
  let engagementId: string;
  let assessmentId: string;

  let draftPkgId: string;
  let packageReference: string;
  let floorPlanDrawingId: string;
  let dwgDrawingId: string;
  let dxfDrawingId: string;
  let pkgV2Id: string;

  beforeAll(async () => {
    tmpUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cp8-arch-design-'));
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
      ArchitecturalDesignPackageModel,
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
    const architecturalDesignService = createDefaultArchitecturalDesignService({
      uploadDir: tmpUploadDir,
      maxDrawingBytes: 2 * 1024 * 1024,
    });

    app = createApp({
      consultationPlanningService,
      siteAssessmentService,
      architecturalDesignService,
    });

    const hashedPassword = await passwordHasher.hash('StrongPass#2026');

    const [cust, otherCust, arch, unassignedArch, revArch, admin] = await Promise.all([
      UserModel.create({
        name: 'Asha Homeowner',
        email: 'asha.cp8@example.com',
        mobileNumber: '+919900000201',
        password: hashedPassword,
        authProvider: 'local',
        role: 'client',
        status: 'active',
      }),
      UserModel.create({
        name: 'Other Homeowner',
        email: 'other.cp8@example.com',
        mobileNumber: '+919900000202',
        password: hashedPassword,
        authProvider: 'local',
        role: 'client',
        status: 'active',
      }),
      UserModel.create({
        name: 'Ar. Vikram Rao',
        email: 'vikram.cp8@example.com',
        mobileNumber: '+919900000203',
        password: hashedPassword,
        authProvider: 'local',
        role: 'architect',
        status: 'active',
      }),
      UserModel.create({
        name: 'Ar. Unassigned',
        email: 'unassigned.cp8@example.com',
        mobileNumber: '+919900000204',
        password: hashedPassword,
        authProvider: 'local',
        role: 'architect',
        status: 'active',
      }),
      UserModel.create({
        name: 'Ar. Feasibility Reviewer',
        email: 'reviewer.cp8@example.com',
        mobileNumber: '+919900000205',
        password: hashedPassword,
        authProvider: 'local',
        role: 'architect',
        status: 'active',
      }),
      UserModel.create({
        name: 'LumarQI Admin',
        email: 'admin.cp8@example.com',
        mobileNumber: '+919900000206',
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

    // Start with unverified ownership, unapproved scope, pending feasibility so progression gates trigger cleanly
    const cp = await CustomerProject.create({
      ownerId: customerId,
      name: 'Koramangala Courtyard Villa',
      location: '12th Main, Koramangala 4th Block, Bengaluru, Karnataka, 560034, India',
      address: {
        addressLine1: '12th Main, Koramangala 4th Block',
        country: 'IN',
        stateProvince: 'Karnataka',
        city: 'Bengaluru',
        postalCode: '560034',
      },
      propertyType: 'Residential Villa',
      intendedUse: 'Residential',
      ownershipType: 'Joint Ownership',
      titleEvidenceVerified: false,
      ownershipVerificationStatus: 'Pending Verification',
      coOwners: [
        {
          id: 'co-1',
          fullName: 'Rohan Homeowner',
          relationshipToProperty: 'Spouse',
          emailAddress: 'rohan.cp8@example.com',
          mobileNumber: '+919900000299',
          ownershipShare: 50,
          authorizationStatus: 'Pending Verification',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      plotShape: 'Rectangular',
      plotLength: 60,
      plotWidth: 40,
      dimensionUnit: 'Feet',
      totalPlotArea: 2400,
      areaUnit: 'Square Feet',
      plotSizeSqFt: 2400,
      totalBudget: 18000000,
      currency: 'INR',
      numberOfFloors: 2,
      architectureTheme: 'Contemporary Courtyard',
      architecturalPreferences: 'Natural ventilation, central skylight courtyard, exposed brick',
      roomRequirements: ['Living Room', 'Kitchen', '4 Bedrooms'],
      projectDescription: 'G+1 sustainable residence with rainwater harvesting',
      projectObjectives: 'Passive cooling and Vastu-compliant spatial zoning',
      requirementsVersion: 2,
      submittedRequirementsVersion: 2,
      submissionStatus: 'submitted',
      scopeApproved: false,
      scopeApprovalStatus: 'pending',
      scopeVersion: 'v1.2',
      feasibilityStatus: 'under_review',
      feasibilityReviewedRequirementsVersion: 1,
      feasibilityReviewerId: reviewerArchitectId,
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
      engagementCode: `ENG-CP8-${Date.now()}`,
      requestId: crypto.randomUUID(),
      offerId: crypto.randomUUID(),
      offerVersion: 1,
      tenantId,
      projectId,
      customerUserId: customerId,
      architectUserId: architectId,
      projectName: 'Koramangala Courtyard Villa',
      location: 'Koramangala 4th Block, Bengaluru',
      propertyType: 'Residential Villa',
      agreedScope: 'Full architectural design across concept, preliminary & detailed stages',
      agreedFee: { applicable: true, amount: 1200000, currency: 'INR', feeStructure: 'fixed' },
      agreedDeliverables: ['Concept Design', 'Preliminary Design', 'Detailed Design'],
      agreedTerms: 'Standard R02 engagement terms',
      estimatedDuration: '8 months',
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

    // Seed consultation outcomes (including internalNotes that MUST be stripped from design context)
    await ConsultationAppointmentModel.create({
      tenantId,
      projectId,
      customerProjectId,
      engagementId,
      projectName: 'Koramangala Courtyard Villa',
      customerUserId: customerId,
      customerName: 'Asha Homeowner',
      architectUserId: architectId,
      architectName: 'Ar. Vikram Rao',
      title: 'Initial Spatial Brief & Lifestyle Consultation',
      purpose: 'Align on courtyard placement and bedroom orientation',
      consultationDate: '2026-06-10',
      requestedDate: '2026-06-10',
      startTime: '10:00',
      endTime: '11:00',
      requestedTimeSlot: '10:00-11:00',
      timezone: 'Asia/Kolkata',
      meetingMode: 'online',
      status: 'completed',
      initiatedBy: 'architect',
      associatedRequirementsVersion: 2,
      discussionSummary: 'Customer prefers double-height living facing east courtyard.',
      capturedPreferences: ['East-facing entrance', 'Double-height courtyard'],
      designExpectations: ['Skylight passive stack cooling'],
      functionalRequirements: ['Dedicated home office on ground floor'],
      internalNotes: 'CONFIDENTIAL ARCHITECT INTERNAL MARGIN NOTE — DO NOT EXPOSE',
      createdByUserId: architectId,
      createdByRole: 'architect',
    });

    // Seed a site assessment initially in revision_required with an open geotechnical investigation
    const sa = await SiteAssessmentModel.create({
      tenantId,
      projectId,
      customerProjectId,
      engagementId,
      customerUserId: customerId,
      customerName: 'Asha Homeowner',
      architectUserId: architectId,
      architectName: 'Ar. Vikram Rao',
      reportReference: `SAR-2026-${Date.now().toString().slice(-4)}`,
      revisionNumber: 1,
      associatedRequirementsVersion: 2,
      status: 'revision_required',
      submittedAt: new Date(),
      projectSnapshot: {
        projectName: 'Koramangala Courtyard Villa',
        customerName: 'Asha Homeowner',
        propertyAddress: '12th Main, Koramangala 4th Block, Bengaluru',
        propertyType: 'Residential Villa',
        intendedUse: 'Residential',
        requirementsVersion: 2,
        customerPlotShape: 'Rectangular',
        customerPlotLength: 60,
        customerPlotWidth: 40,
        customerDimensionUnit: 'Feet',
        customerTotalPlotArea: 2400,
        customerAreaUnit: 'Square Feet',
      },
      surveyedMeasurements: {
        plotShape: 'Rectangular',
        surveyedLength: 58.5,
        surveyedWidth: 40,
        dimensionUnit: 'Feet',
        surveyedArea: 2340,
        areaUnit: 'Square Feet',
        normalizedAreaSqFt: 2340,
      },
      observations: {
        identifiedConstraints: ['Existing neem tree at NE corner', '1.5m east setback storm drain'],
      },
      specialistInvestigations: [
        {
          id: 'inv-soil-1',
          discipline: 'geotechnical',
          title: 'Soil Bearing Capacity Test',
          reason: 'Verify foundation depth for G+1 courtyard load',
          requiredBeforeProgression: true,
          status: 'open',
          requestedByUserId: architectId,
          requestedAt: new Date(),
        },
      ],
      createdByUserId: architectId,
    });
    assessmentId = String(sa._id);

    [
      customerSession,
      otherCustomerSession,
      architectSession,
      unassignedArchitectSession,
      adminSession,
    ] = await Promise.all([
      loginAs(app, 'asha.cp8@example.com', 'StrongPass#2026'),
      loginAs(app, 'other.cp8@example.com', 'StrongPass#2026'),
      loginAs(app, 'vikram.cp8@example.com', 'StrongPass#2026'),
      loginAs(app, 'unassigned.cp8@example.com', 'StrongPass#2026'),
      loginAs(app, 'admin.cp8@example.com', 'StrongPass#2026'),
    ]);
  }, 45000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
    await fs.rm(tmpUploadDir, { recursive: true, force: true }).catch(() => undefined);
  });

  it('Section A (Items 01-09): enforces project membership, surfaces canonical context/outcomes/site assessments/feasibility, and blocks design progression until all gates clear', async () => {
    // Item 01: Only assigned projects with active engagements & membership appear
    const listProjRes = await request(app)
      .get('/api/v1/architect/architectural-designs/projects')
      .set('Cookie', architectSession.cookies);
    expect(listProjRes.status).toBe(200);
    expect(listProjRes.body.projects).toHaveLength(1);
    expect(listProjRes.body.projects[0].projectId).toBe(projectId);

    const unassignedProjRes = await request(app)
      .get('/api/v1/architect/architectural-designs/projects')
      .set('Cookie', unassignedArchitectSession.cookies);
    expect(unassignedProjRes.status).toBe(200);
    expect(unassignedProjRes.body.projects).toHaveLength(0);

    const unassignedCtxRes = await request(app)
      .get(`/api/v1/architect/architectural-designs/projects/${projectId}/context`)
      .set('Cookie', unassignedArchitectSession.cookies);
    expect([403, 404]).toContain(unassignedCtxRes.status);

    // Items 02-06: Context retrieves canonical brief, version, consultation outcomes (without internalNotes), site assessment & feasibility
    const ctxRes = await request(app)
      .get(`/api/v1/architect/architectural-designs/projects/${projectId}/context`)
      .set('Cookie', architectSession.cookies);
    expect(ctxRes.status).toBe(200);
    expect(ctxRes.body.project.projectName).toBe('Koramangala Courtyard Villa');
    expect(ctxRes.body.project.approvedRequirementsVersion).toBe(2);
    expect(
      ctxRes.body.approvedRequirements.architecturalPreferences.stylePreferences.join(' ')
    ).toContain('Courtyard');
    expect(ctxRes.body.consultationOutcomes).toHaveLength(1);
    expect(ctxRes.body.consultationOutcomes[0].discussionSummary).toContain('double-height living');
    expect(ctxRes.body.consultationOutcomes[0].internalNotes).toBeUndefined();
    expect(ctxRes.body.siteAssessments).toHaveLength(1);
    expect(ctxRes.body.siteAssessments[0].surveyedMeasurements.surveyedArea).toBe(2340);
    expect(ctxRes.body.siteAssessments[0].identifiedConstraints).toContain(
      'Existing neem tree at NE corner'
    );
    expect(ctxRes.body.feasibility.status).toBe('under_review');
    expect(ctxRes.body.outstandingSpecialistInvestigations).toHaveLength(1);

    // Items 07-09: All gates block progression & package creation with clear reasons + correctiveActions
    const readinessRes = await request(app)
      .get(`/api/v1/architect/architectural-designs/projects/${projectId}/readiness`)
      .set('Cookie', architectSession.cookies);
    expect(readinessRes.status).toBe(200);
    expect(readinessRes.body.readiness.canProceedToArchitecturalDesign).toBe(false);
    const categories = readinessRes.body.readiness.unresolvedBlockers.map(
      (b: { category: string; correctiveAction: string }) => {
        expect(b.correctiveAction.length).toBeGreaterThan(5);
        return b.category;
      }
    );
    expect(categories).toEqual(
      expect.arrayContaining([
        'ownership',
        'co_owner',
        'feasibility',
        'scope',
        'site_assessment',
        'specialist_investigation',
      ])
    );

    const progBlockedRes = await request(app)
      .post(`/api/v1/architect/architectural-designs/projects/${projectId}/progression-check`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});
    expect(progBlockedRes.status).toBe(409);
    expect(progBlockedRes.body.code).toBe('PROJECT_PROGRESSION_BLOCKED');

    const createBlockedRes = await request(app)
      .post('/api/v1/architect/architectural-designs')
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        projectId,
        title: 'Blocked Preliminary Set',
        designStage: 'preliminary_design',
        applicableScope: 'G+1 Residence',
      });
    expect(createBlockedRes.status).toBe(409);
    expect(createBlockedRes.body.code).toBe('PROJECT_PROGRESSION_BLOCKED');

    // Clear all gates cleanly (ownership, co-owner, feasibility, scope, site assessment, specialist investigation)
    await CustomerProject.findByIdAndUpdate(customerProjectId, {
      $set: {
        titleEvidenceVerified: true,
        ownershipVerificationStatus: 'Verified',
        ownershipDocuments: [
          {
            id: 'own-doc-1',
            documentType: 'Sale Deed',
            filename: 'sale-deed.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 1024,
            verificationStatus: 'Verified',
            uploadedAt: new Date(),
          },
        ],
        'coOwners.0.authorizationStatus': 'Verified',
        scopeApproved: true,
        scopeApprovalStatus: 'approved',
        submissionStatus: 'reviewed',
        feasibilityStatus: 'feasible',
        feasibilityReviewedRequirementsVersion: 2,
      },
    });
    await SiteAssessmentModel.findByIdAndUpdate(assessmentId, {
      $set: {
        status: 'accepted',
        acceptedAt: new Date(),
        'specialistInvestigations.0.status': 'completed',
        'specialistInvestigations.0.findingsSummary': 'SBC 220 kN/m2 verified',
        'specialistInvestigations.0.certifiedByUserId': adminId,
        'specialistInvestigations.0.certifiedByRole': 'admin',
        'specialistInvestigations.0.certifiedAt': new Date(),
      },
    });

    const progAllowedRes = await request(app)
      .post(`/api/v1/architect/architectural-designs/projects/${projectId}/progression-check`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});
    expect(progAllowedRes.status).toBe(200);
    expect(progAllowedRes.body.allowed).toBe(true);
    expect(progAllowedRes.body.readiness.unresolvedBlockers).toHaveLength(0);
  }, 45000);

  it('Section B (Items 10-17): creates draft design packages with unique reference, stage validation, draft updates, optimistic concurrency & protected-field tamper rejection', async () => {
    // Reject invalid stage
    const badStageRes = await request(app)
      .post('/api/v1/architect/architectural-designs')
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        projectId,
        title: 'Invalid Stage Package',
        designStage: 'construction_as_built',
        applicableScope: 'Invalid stage test',
      });
    expect(badStageRes.status).toBe(400);
    expect(badStageRes.body.code).toBe('INVALID_DESIGN_STAGE');

    // Reject protected status tamper & record audit entry
    const tamperRes = await request(app)
      .post('/api/v1/architect/architectural-designs')
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        projectId,
        title: 'Tampered Package',
        designStage: 'concept_design',
        applicableScope: 'Concept phase',
        status: 'approved',
      });
    expect(tamperRes.status).toBe(403);
    expect(tamperRes.body.code).toBe('PROTECTED_FIELD_MUTATION');

    const tamperAudit = await SelectionAuditModel.findOne({
      projectId,
      action: 'architectural_design_tamper_blocked',
    });
    expect(tamperAudit).toBeTruthy();

    // Item 10-15: Create incomplete draft design package
    const createRes = await request(app)
      .post('/api/v1/architect/architectural-designs')
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        projectId,
        title: 'Concept & Preliminary Design Package',
        description: 'Initial courtyard concept massing and preliminary floor plans',
        designStage: 'concept_design',
        applicableScope: 'G+1 Residential Villa architectural package',
        designNotes: 'Aligned to surveyed 58.5ft x 40ft plot',
        architectInternalNotes: 'Internal studio review check pending structural grid',
        linkedSiteAssessmentId: assessmentId,
      });
    expect(createRes.status).toBe(201);
    const created = createRes.body.designPackage;
    draftPkgId = created.id;
    packageReference = created.packageReference;

    expect(created.packageReference).toMatch(/^ADP-\d{4}-[A-Z0-9]+$/);
    expect(created.packageVersion).toBe(1);
    expect(created.status).toBe('draft');
    expect(created.associatedRequirementsVersion).toBe(2);
    expect(created.engagementId).toBe(engagementId);
    expect(created.architectUserId).toBe(architectId);
    expect(created.createdAt).toBeTruthy();
    expect(created.updatedAt).toBeTruthy();

    // Item 16: Update authorized draft package + optimistic concurrency check
    const staleRes = await request(app)
      .patch(`/api/v1/architect/architectural-designs/${draftPkgId}`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        title: 'Stale Edit',
        expectedConcurrencyVersion: 99,
      });
    expect(staleRes.status).toBe(409);
    expect(staleRes.body.code).toBe('STALE_DESIGN_PACKAGE_REVISION');

    const updateRes = await request(app)
      .patch(`/api/v1/architect/architectural-designs/${draftPkgId}`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        title: 'Preliminary Architectural Design Package',
        designStage: 'preliminary_design',
        applicableScope: 'G+1 Courtyard Villa — Plans, Elevations, Sections & Site Layout',
        expectedConcurrencyVersion: created.concurrencyVersion,
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.designPackage.designStage).toBe('preliminary_design');
    expect(updateRes.body.designPackage.concurrencyVersion).toBe(
      created.concurrencyVersion + 1
    );
  }, 45000);

  it('Section C (Items 18-28): supports all 7 drawing categories, PDF/PNG/JPG/WEBP/DWG/DXF magic-byte validation, private storage, and inline preview vs CAD download', async () => {
    // Reject spoofed file format
    const spoofRes = await request(app)
      .post(`/api/v1/architect/architectural-designs/${draftPkgId}/drawings`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .field('title', 'Malicious File')
      .field('category', 'floor_plan')
      .attach('file', FAKE_EXE_BUF, { filename: 'plan.pdf', contentType: 'application/pdf' });
    expect(spoofRes.status).toBe(400);
    expect(spoofRes.body.code).toBe('INVALID_FILE_TYPE');

    // Upload drawings across categories & formats (PDF, PNG, JPG, WEBP, DWG, ASCII DXF, Binary DXF)
    const uploads: Array<{
      title: string;
      category: string;
      fileName: string;
      mime: string;
      buf: Buffer;
      sheetNumber: string;
    }> = [
      {
        title: 'Concept Massing Diagram',
        category: 'concept_drawing',
        fileName: 'concept-massing.webp',
        mime: 'image/webp',
        buf: WEBP_BUF,
        sheetNumber: 'A-001',
      },
      {
        title: 'Ground & First Floor Plans',
        category: 'floor_plan',
        fileName: 'floor-plans.pdf',
        mime: 'application/pdf',
        buf: PDF_BUF,
        sheetNumber: 'A-101',
      },
      {
        title: 'North & East Elevations',
        category: 'elevation_drawing',
        fileName: 'elevations.png',
        mime: 'image/png',
        buf: PNG_BUF,
        sheetNumber: 'A-201',
      },
      {
        title: 'Cross Section AA',
        category: 'sectional_drawing',
        fileName: 'section-aa.jpg',
        mime: 'image/jpeg',
        buf: JPG_BUF,
        sheetNumber: 'A-301',
      },
      {
        title: 'Site Layout & Setbacks Plan',
        category: 'site_layout_plan',
        fileName: 'site-layout.dwg',
        mime: 'application/acad',
        buf: DWG_BUF,
        sheetNumber: 'A-010',
      },
      {
        title: 'Courtyard Louver Joinery Detail',
        category: 'detail_drawing',
        fileName: 'louver-detail.dxf',
        mime: 'application/dxf',
        buf: DXF_ASCII_BUF,
        sheetNumber: 'A-501',
      },
      {
        title: 'Architectural Finishes Specification',
        category: 'specification',
        fileName: 'finishes-spec.dxf',
        mime: 'application/dxf',
        buf: DXF_BIN_BUF,
        sheetNumber: 'A-900',
      },
    ];

    let latestPkg: Record<string, unknown> = {};
    for (const u of uploads) {
      const upRes = await request(app)
        .post(`/api/v1/architect/architectural-designs/${draftPkgId}/drawings`)
        .set('Cookie', architectSession.cookies)
        .set('x-csrf-token', architectSession.csrf)
        .field('title', u.title)
        .field('category', u.category)
        .field('description', `${u.title} for courtyard villa`)
        .field('sheetNumber', u.sheetNumber)
        .field('scale', '1:100')
        .attach('file', u.buf, { filename: u.fileName, contentType: u.mime });
      expect(upRes.status).toBe(201);
      latestPkg = upRes.body.designPackage;
    }

    // Verify storageKey is completely absent in JSON DTOs (Item 27)
    expect(JSON.stringify(latestPkg)).not.toContain('storageKey');
    const drawings = latestPkg.drawings as Array<{
      id: string;
      drawingReference: string;
      category: string;
      latestRevision: { fileFormat: string; previewSupported: boolean };
    }>;
    expect(drawings).toHaveLength(7);
    for (const d of drawings) {
      expect(d.drawingReference).toMatch(/^DRW-\d{4}-[A-Z0-9]+$/);
    }

    floorPlanDrawingId = drawings.find((d) => d.category === 'floor_plan')!.id;
    dwgDrawingId = drawings.find((d) => d.category === 'site_layout_plan')!.id;
    dxfDrawingId = drawings.find((d) => d.category === 'detail_drawing')!.id;

    // Item 28: Inline preview succeeds for PDF/image, returns 415 for CAD, while CAD download succeeds
    const pdfInlineRes = await request(app)
      .get(
        `/api/v1/architect/architectural-designs/${draftPkgId}/drawings/${floorPlanDrawingId}/download?inline=1`
      )
      .set('Cookie', architectSession.cookies);
    expect(pdfInlineRes.status).toBe(200);
    expect(pdfInlineRes.headers['content-disposition']).toContain('inline;');
    expect(pdfInlineRes.headers['x-content-type-options']).toBe('nosniff');

    const dwgInlineRes = await request(app)
      .get(
        `/api/v1/architect/architectural-designs/${draftPkgId}/drawings/${dwgDrawingId}/download?inline=1`
      )
      .set('Cookie', architectSession.cookies);
    expect(dwgInlineRes.status).toBe(415);
    expect(dwgInlineRes.body.code).toBe('PREVIEW_NOT_SUPPORTED');

    const binaryParser = (res: NodeJS.ReadableStream, cb: (err: Error | null, body: Buffer) => void) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer | string) =>
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
      );
      res.on('end', () => cb(null, Buffer.concat(chunks)));
      res.on('error', (err) => cb(err, Buffer.alloc(0)));
    };

    const dwgDownloadRes = await request(app)
      .get(
        `/api/v1/architect/architectural-designs/${draftPkgId}/drawings/${dwgDrawingId}/download`
      )
      .set('Cookie', architectSession.cookies)
      .buffer(true)
      .parse(binaryParser);
    expect(dwgDownloadRes.status).toBe(200);
    expect(dwgDownloadRes.headers['content-disposition']).toContain('attachment;');
    expect(Buffer.compare(dwgDownloadRes.body, DWG_BUF)).toBe(0);

    const dxfDownloadRes = await request(app)
      .get(
        `/api/v1/architect/architectural-designs/${draftPkgId}/drawings/${dxfDrawingId}/download`
      )
      .set('Cookie', architectSession.cookies)
      .buffer(true)
      .parse(binaryParser);
    expect(dxfDownloadRes.status).toBe(200);
    expect(Buffer.compare(dxfDownloadRes.body, DXF_ASCII_BUF)).toBe(0);
  }, 45000);

  it('Section D & E (Items 29-40): preserves immutable drawing revision history, evaluates completeness, submits without auto-approval, notifies customer, enforces R01 isolation, and handles revocation', async () => {
    // Item 29-32: Upload drawing revision R2 while keeping R1 intact and unapproved
    const metaUpdateRes = await request(app)
      .patch(
        `/api/v1/architect/architectural-designs/${draftPkgId}/drawings/${floorPlanDrawingId}`
      )
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        title: 'Ground & First Floor Plans (Revised Courtyard)',
      });
    expect(metaUpdateRes.status).toBe(200);

    const rev2Res = await request(app)
      .post(
        `/api/v1/architect/architectural-designs/${draftPkgId}/drawings/${floorPlanDrawingId}/revisions`
      )
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .field('revisionRemarks', 'Adjusted east setback to 3.0m per site survey')
      .attach('file', PDF_REV2_BUF, {
        filename: 'floor-plans-r2.pdf',
        contentType: 'application/pdf',
      });
    expect(rev2Res.status).toBe(201);
    const updatedDrawing = rev2Res.body.designPackage.drawings.find(
      (d: { id: string }) => d.id === floorPlanDrawingId
    );
    expect(updatedDrawing.currentRevisionNumber).toBe(2);
    expect(updatedDrawing.approvedRevisionNumber).toBeUndefined();
    expect(updatedDrawing.revisions).toHaveLength(2);
    expect(updatedDrawing.revisions[0].revisionLabel).toBe('R1');
    expect(updatedDrawing.revisions[1].revisionLabel).toBe('R2');
    expect(updatedDrawing.revisions[1].revisionRemarks).toContain('east setback');

    // Download historical R1 and R2 separately and verify exact bytes
    const r1Dl = await request(app)
      .get(
        `/api/v1/architect/architectural-designs/${draftPkgId}/drawings/${floorPlanDrawingId}/revisions/1/download`
      )
      .set('Cookie', architectSession.cookies);
    expect(r1Dl.status).toBe(200);
    expect(Buffer.compare(r1Dl.body, PDF_BUF)).toBe(0);

    const r2Dl = await request(app)
      .get(
        `/api/v1/architect/architectural-designs/${draftPkgId}/drawings/${floorPlanDrawingId}/revisions/2/download`
      )
      .set('Cookie', architectSession.cookies);
    expect(r2Dl.status).toBe(200);
    expect(Buffer.compare(r2Dl.body, PDF_REV2_BUF)).toBe(0);

    // Item 35: Completeness evaluation
    const compRes = await request(app)
      .get(`/api/v1/architect/architectural-designs/${draftPkgId}/completeness`)
      .set('Cookie', architectSession.cookies);
    expect(compRes.status).toBe(200);
    expect(compRes.body.completeness.complete).toBe(true);
    expect(compRes.body.completeness.missingCategories).toHaveLength(0);

    // Customer CANNOT access draft package (Item 37)
    const custDraftRes = await request(app)
      .get(`/api/v1/customer/consultation-planning/architectural-designs/${draftPkgId}`)
      .set('Cookie', customerSession.cookies);
    expect(custDraftRes.status).toBe(403);
    expect(custDraftRes.body.code).toBe('FORBIDDEN_DRAFT_ACCESS');

    // Item 36: Submit design package — status becomes 'submitted', NEVER auto-approved
    const submitRes = await request(app)
      .post(`/api/v1/architect/architectural-designs/${draftPkgId}/submit`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.designPackage.status).toBe('submitted');
    expect(submitRes.body.designPackage.submittedAt).toBeTruthy();
    expect(submitRes.body.designPackage.approvedAt).toBeUndefined();
    expect(
      submitRes.body.designPackage.drawings.every(
        (d: { approvedRevisionNumber?: number }) => d.approvedRevisionNumber === undefined
      )
    ).toBe(true);

    // Check approval-check integration gate on submitted package
    const approvalCheckRes = await request(app)
      .post(`/api/v1/architect/architectural-designs/${draftPkgId}/approval-check`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});
    expect(approvalCheckRes.status).toBe(200);
    expect(approvalCheckRes.body.allowed).toBe(true);

    // Submitted package cannot be edited directly (immutability)
    const editSubmittedRes = await request(app)
      .patch(`/api/v1/architect/architectural-designs/${draftPkgId}`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({ title: 'Mutating Submitted Package' });
    expect(editSubmittedRes.status).toBe(409);
    expect(editSubmittedRes.body.code).toBe('IMMUTABLE_DESIGN_PACKAGE');

    // Item 36 & 37: Customer receives notifications and sees submitted package (with internalNotes stripped)
    const custListRes = await request(app)
      .get('/api/v1/customer/consultation-planning/architectural-designs')
      .set('Cookie', customerSession.cookies);
    expect(custListRes.status).toBe(200);
    expect(custListRes.body.packages).toHaveLength(1);
    expect(custListRes.body.packages[0].architectInternalNotes).toBeUndefined();
    expect(
      custListRes.body.notifications.some(
        (n: { type: string }) => n.type === 'ARCHITECTURAL_DESIGN_SUBMITTED'
      )
    ).toBe(true);
    expect(
      custListRes.body.notifications.some(
        (n: { type: string }) => n.type === 'ARCHITECTURAL_DRAWING_REVISION_UPLOADED'
      )
    ).toBe(true);

    // Customer downloads R2 floor plan
    const custDlRes = await request(app)
      .get(
        `/api/v1/customer/consultation-planning/architectural-designs/${draftPkgId}/drawings/${floorPlanDrawingId}/revisions/2/download`
      )
      .set('Cookie', customerSession.cookies);
    expect(custDlRes.status).toBe(200);
    expect(Buffer.compare(custDlRes.body, PDF_REV2_BUF)).toBe(0);

    // Cross-customer access blocked
    const otherCustRes = await request(app)
      .get(`/api/v1/customer/consultation-planning/architectural-designs/${draftPkgId}`)
      .set('Cookie', otherCustomerSession.cookies);
    expect(otherCustRes.status).toBe(403);

    // Admin sees submitted package
    const adminListRes = await request(app)
      .get('/api/v1/admin/architectural-designs')
      .set('Cookie', adminSession.cookies);
    expect(adminListRes.status).toBe(200);
    expect(adminListRes.body.packages.some((p: { id: string }) => p.id === draftPkgId)).toBe(
      true
    );

    // Create v2 draft package revision, cannot delete drawing with submitted history, submit v2 -> supersedes v1
    const branchV2Res = await request(app)
      .post(`/api/v1/architect/architectural-designs/${draftPkgId}/revisions`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});
    expect(branchV2Res.status).toBe(201);
    pkgV2Id = branchV2Res.body.designPackage.id;
    expect(branchV2Res.body.designPackage.packageReference).toBe(packageReference);
    expect(branchV2Res.body.designPackage.packageVersion).toBe(2);
    expect(branchV2Res.body.designPackage.status).toBe('draft');

    const deleteSubmittedHistoryRes = await request(app)
      .delete(
        `/api/v1/architect/architectural-designs/${pkgV2Id}/drawings/${floorPlanDrawingId}`
      )
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf);
    expect(deleteSubmittedHistoryRes.status).toBe(409);
    expect(deleteSubmittedHistoryRes.body.code).toBe('IMMUTABLE_DRAWING_HISTORY');

    const submitV2Res = await request(app)
      .post(`/api/v1/architect/architectural-designs/${pkgV2Id}/submit`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});
    expect(submitV2Res.status).toBe(200);
    expect(submitV2Res.body.designPackage.status).toBe('submitted');

    const v1AfterRes = await request(app)
      .get(`/api/v1/architect/architectural-designs/${draftPkgId}`)
      .set('Cookie', architectSession.cookies);
    expect(v1AfterRes.status).toBe(200);
    expect(v1AfterRes.body.designPackage.status).toBe('superseded');

    // Item 38: Route scope/requirements revision to R01 without overwriting approved requirementsVersion
    const routeRevRes = await request(app)
      .post(`/api/v1/architect/architectural-designs/${pkgV2Id}/route-revision`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        summary: 'Adjust east terrace projection for setback compliance',
        reason: 'Detailed elevation confirms eave overhang crosses 3m setback line.',
        impact: 'Reduces terrace overhang by 0.4m; requires customer brief confirmation.',
      });
    expect(routeRevRes.status).toBe(201);
    expect(routeRevRes.body.revisionReferral.currentRequirementsVersion).toBe(2);

    const cpAfter = await CustomerProject.findById(customerProjectId).lean();
    expect(cpAfter?.requirementsVersion).toBe(2);
    expect((cpAfter?.projectDetailRevisionRequests || []).length).toBeGreaterThanOrEqual(1);

    // Approved deliverables policy enforcement test
    const enforcedService = createDefaultArchitecturalDesignService({
      uploadDir: tmpUploadDir,
      maxDrawingBytes: 2 * 1024 * 1024,
      deliverablesApprovalRef: 'R02-CP08-BD-002',
    });
    const enforcedApp = createApp({
      consultationPlanningService: createDefaultConsultationPlanningService({
        uploadDir: tmpUploadDir,
      }),
      siteAssessmentService: createDefaultSiteAssessmentService({
        uploadDir: tmpUploadDir,
      }),
      architecturalDesignService: enforcedService,
    });
    const enforcedDraftRes = await request(enforcedApp)
      .post('/api/v1/architect/architectural-designs')
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({
        projectId,
        title: 'Incomplete Detailed Package',
        designStage: 'detailed_design',
        applicableScope: 'Detailed design enforcement check',
      });
    expect(enforcedDraftRes.status).toBe(201);
    const enforcedPkgId = enforcedDraftRes.body.designPackage.id;

    const addOnlyFloorPlan = await request(enforcedApp)
      .post(`/api/v1/architect/architectural-designs/${enforcedPkgId}/drawings`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .field('title', 'Only Floor Plan')
      .field('category', 'floor_plan')
      .attach('file', PDF_BUF, { filename: 'only-fp.pdf', contentType: 'application/pdf' });
    expect(addOnlyFloorPlan.status).toBe(201);

    const incompleteSubmitRes = await request(enforcedApp)
      .post(`/api/v1/architect/architectural-designs/${enforcedPkgId}/submit`)
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});
    expect(incompleteSubmitRes.status).toBe(400);
    expect(incompleteSubmitRes.body.code).toBe('INCOMPLETE_STAGE_DELIVERABLES');

    // Item 39 & 40: Engagement revocation & session invalidation on logout
    await ProjectEngagementModel.findByIdAndUpdate(engagementId, {
      $set: { status: 'terminated' },
    });
    await membershipStore.revokeMembership({ tenantId, projectId, subject: architectId });

    const revokedListRes = await request(app)
      .get('/api/v1/architect/architectural-designs/projects')
      .set('Cookie', architectSession.cookies);
    expect(revokedListRes.status).toBe(200);
    expect(revokedListRes.body.projects).toHaveLength(0);

    const revokedCtxRes = await request(app)
      .get(`/api/v1/architect/architectural-designs/projects/${projectId}/context`)
      .set('Cookie', architectSession.cookies);
    expect([403, 404]).toContain(revokedCtxRes.status);

    // Logout invalidates session
    await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', architectSession.cookies)
      .set('x-csrf-token', architectSession.csrf)
      .send({});

    const afterLogoutRes = await request(app)
      .get('/api/v1/architect/architectural-designs/projects')
      .set('Cookie', architectSession.cookies);
    expect(afterLogoutRes.status).toBe(401);
  }, 60000);
});

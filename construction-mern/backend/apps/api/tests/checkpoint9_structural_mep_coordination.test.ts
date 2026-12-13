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
  createDefaultCoordinationService,
  createDefaultSiteAssessmentService,
  SiteAssessmentModel,
  StructuralMepCoordinationModel,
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
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : setCookieHeader ? [setCookieHeader] : [];
  const result: Record<string, string> = {};
  for (const raw of list) {
    const firstPart = raw.split(';')[0] || '';
    const eqIdx = firstPart.indexOf('=');
    if (eqIdx > 0) {
      result[firstPart.slice(0, eqIdx).trim()] = decodeURIComponent(firstPart.slice(eqIdx + 1).trim());
    }
  }
  return result;
}

interface LoginSession {
  cookies: string;
  csrf: string;
}

const TEST_DB_NAME = `cp9_coordination_${Date.now()}`;
const PASSWORD = 'StrongPass#2026';
const passwordHasher = new ScryptPasswordHasher();

const pdf = (label: string) => Buffer.from(`%PDF-1.4\n%CP9 ${label}\n%%EOF\n`);
const FAKE_EXE_BUF = Buffer.from('MZ\x90\x00\x03\x00\x00\x00fake-executable', 'binary');

const ARCH = '/api/v1/architect/coordination';
const CUST = '/api/v1/customer/consultation-planning/coordination';
const ADMIN = '/api/v1/admin/coordination';

describe('R02 Checkpoint 9 — Structural & MEP Coordination (Checklist Items 01-40)', () => {
  let tmpUploadDir: string;
  let app: ReturnType<typeof createApp>;

  const tenantId = '19191919-1919-4191-8191-191919191919';
  const projectId = '29292929-2929-4292-8292-292929292929';
  let customerProjectId: string;

  const ids: Record<string, string> = {};
  const s: Record<string, LoginSession> = {};

  let designPackageId: string;
  let floorPlanDrawingId: string;
  let elevationDrawingId: string;
  let assessmentId: string;
  let coordinationId: string;
  let concurrencyVersion: number;
  const docIds: Record<string, string> = {};
  let assignmentIds: Record<string, string> = {};
  let issueId: string;

  async function loginAs(email: string): Promise<LoginSession> {
    const res = await request(app).post('/api/v1/auth/login').send({ identifier: email, password: PASSWORD });
    expect(res.status).toBe(200);
    // HttpOnly cookie auth + double-submit CSRF
    expect(String(res.headers['set-cookie'])).toMatch(/auth_token=[^;]+;.*HttpOnly/i);
    const map = extractCookiesMap(res.headers['set-cookie']);
    return {
      cookies: `auth_token=${encodeURIComponent(map.auth_token)}; XSRF-TOKEN=${encodeURIComponent(map['XSRF-TOKEN'])}`,
      csrf: map['XSRF-TOKEN'],
    };
  }

  const get = (who: string, url: string) => request(app).get(url).set('Cookie', s[who].cookies);
  const post = (who: string, url: string) =>
    request(app).post(url).set('Cookie', s[who].cookies).set('x-csrf-token', s[who].csrf);

  async function refreshVersion(): Promise<void> {
    const rec = await StructuralMepCoordinationModel.findById(coordinationId).lean();
    concurrencyVersion = rec!.concurrencyVersion;
  }

  beforeAll(async () => {
    tmpUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cp9-coordination-'));
    await mongoose.connect(buildIsolatedTestDbUri(config.MONGO_URI, TEST_DB_NAME));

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
      StructuralMepCoordinationModel,
    ]) {
      await model.createCollection();
      await model.createIndexes();
    }

    const architecturalDesignService = createDefaultArchitecturalDesignService({
      uploadDir: tmpUploadDir,
      maxDrawingBytes: 2 * 1024 * 1024,
    });
    app = createApp({
      consultationPlanningService: createDefaultConsultationPlanningService({ uploadDir: tmpUploadDir }),
      siteAssessmentService: createDefaultSiteAssessmentService({ uploadDir: tmpUploadDir }),
      architecturalDesignService,
      coordinationService: createDefaultCoordinationService({
        uploadDir: tmpUploadDir,
        maxFileBytes: 2 * 1024 * 1024,
        architecturalDesignService,
      }),
    });

    const hashed = await passwordHasher.hash(PASSWORD);
    const people: Array<[string, string, 'client' | 'architect' | 'admin']> = [
      ['customer', 'Meera Homeowner', 'client'],
      ['otherCustomer', 'Other Homeowner', 'client'],
      ['architect', 'Ar. Kiran Das', 'architect'],
      ['structural', 'Er. Sana Structural', 'architect'],
      ['mechanical', 'Er. Omar Mechanical', 'architect'],
      ['electrical', 'Er. Lata Electrical', 'architect'],
      ['plumbing', 'Er. Ravi Plumbing', 'architect'],
      ['reviewer', 'Er. Devika Independent Reviewer', 'architect'],
      ['unverified', 'Er. Unverified Candidate', 'architect'],
      ['admin', 'Platform Admin', 'admin'],
    ];
    let n = 300;
    for (const [key, name, role] of people) {
      const u = await UserModel.create({
        name,
        email: `${key}.cp9@example.com`,
        mobileNumber: `+9199000${n++}`,
        password: hashed,
        authProvider: 'local',
        role,
        status: 'active',
      });
      ids[key] = String(u._id);
    }

    const verifiedProfile = (key: string, spec: string) => ({
      userId: ids[key],
      availability: { status: 'available' },
      credentialStatus: 'verified',
      licenseNumber: `LIC-${key.toUpperCase()}-001`,
      licenseExpiryDate: '2030-12-31',
      specializations: [spec],
      verifiedAt: new Date(),
    });
    await ArchitectProfileModel.create([
      { userId: ids.architect, availability: { status: 'available' }, credentialStatus: 'verified' },
      verifiedProfile('structural', 'Structural Engineering'),
      verifiedProfile('mechanical', 'HVAC & Mechanical'),
      verifiedProfile('electrical', 'Electrical Systems'),
      verifiedProfile('plumbing', 'Plumbing & Drainage'),
      verifiedProfile('reviewer', 'Multi-discipline Review'),
      { userId: ids.unverified, availability: { status: 'available' }, credentialStatus: 'pending_verification' },
    ]);

    // Checkpoint 1-7 gates already satisfied (ownership, scope, feasibility, site assessment)
    const cp = await CustomerProject.create({
      ownerId: ids.customer,
      name: 'Indiranagar Garden House',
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
          mimeType: 'application/pdf',
          sizeBytes: 1024,
          verificationStatus: 'Verified',
          uploadedAt: new Date(),
        },
      ],
      plotShape: 'Rectangular',
      plotLength: 50,
      plotWidth: 40,
      dimensionUnit: 'Feet',
      totalPlotArea: 2000,
      areaUnit: 'Square Feet',
      plotSizeSqFt: 2000,
      totalBudget: 15000000,
      currency: 'INR',
      numberOfFloors: 2,
      architectureTheme: 'Tropical Modern',
      architecturalPreferences: 'Deep verandahs, cross ventilation',
      roomRequirements: ['Living Room', 'Kitchen', '3 Bedrooms'],
      projectDescription: 'G+1 family home with rooftop solar',
      projectObjectives: 'Low-energy cooling',
      requirementsVersion: 1,
      submittedRequirementsVersion: 1,
      submissionStatus: 'reviewed',
      scopeApproved: true,
      scopeApprovalStatus: 'approved',
      scopeVersion: 'v1.0',
      feasibilityStatus: 'feasible',
      feasibilityReviewedRequirementsVersion: 1,
      status: 'in_progress',
      currentPhase: 'onboarding',
    });
    customerProjectId = String(cp._id);

    await ProjectScopeMappingModel.create({ tenantId, projectId, customerProjectId, ownerId: ids.customer });
    const eng = await ProjectEngagementModel.create({
      engagementCode: `ENG-CP9-${Date.now()}`,
      requestId: crypto.randomUUID(),
      offerId: crypto.randomUUID(),
      offerVersion: 1,
      tenantId,
      projectId,
      customerUserId: ids.customer,
      architectUserId: ids.architect,
      projectName: 'Indiranagar Garden House',
      location: 'Indiranagar, Bengaluru',
      propertyType: 'Residential Villa',
      agreedScope: 'Architectural design with structural & MEP coordination',
      agreedFee: { applicable: true, amount: 900000, currency: 'INR', feeStructure: 'fixed' },
      agreedDeliverables: ['Concept Design', 'Detailed Design'],
      agreedTerms: 'Standard R02 engagement terms',
      estimatedDuration: '6 months',
      status: 'active',
      confirmedAt: new Date(),
    });

    await Promise.all([
      membershipStore.grantMembership({
        tenantId,
        projectId,
        subject: ids.customer,
        permissions: ['project:read', 'requirements:write', 'consultation:write'],
      }),
      membershipStore.grantMembership({
        tenantId,
        projectId,
        subject: ids.architect,
        permissions: ['project:read', 'requirements:read', 'consultation:write'],
      }),
    ]);

    const sa = await SiteAssessmentModel.create({
      tenantId,
      projectId,
      customerProjectId,
      engagementId: String(eng._id),
      customerUserId: ids.customer,
      customerName: 'Meera Homeowner',
      architectUserId: ids.architect,
      architectName: 'Ar. Kiran Das',
      reportReference: `SAR-2026-${Date.now().toString().slice(-4)}`,
      revisionNumber: 1,
      associatedRequirementsVersion: 1,
      status: 'accepted',
      submittedAt: new Date(),
      acceptedAt: new Date(),
      projectSnapshot: {
        projectName: 'Indiranagar Garden House',
        customerName: 'Meera Homeowner',
        propertyAddress: '100 Feet Road, Indiranagar, Bengaluru',
        propertyType: 'Residential Villa',
        intendedUse: 'Residential',
        requirementsVersion: 1,
        customerPlotShape: 'Rectangular',
        customerPlotLength: 50,
        customerPlotWidth: 40,
        customerDimensionUnit: 'Feet',
        customerTotalPlotArea: 2000,
        customerAreaUnit: 'Square Feet',
      },
      surveyedMeasurements: {
        plotShape: 'Rectangular',
        surveyedLength: 50,
        surveyedWidth: 40,
        dimensionUnit: 'Feet',
        surveyedArea: 2000,
        areaUnit: 'Square Feet',
        normalizedAreaSqFt: 2000,
      },
      observations: { identifiedConstraints: ['High water table during monsoon'] },
      specialistInvestigations: [],
      createdByUserId: ids.architect,
    });
    assessmentId = String(sa._id);

    for (const [key] of people) {
      s[key] = await loginAs(`${key}.cp9@example.com`);
    }

    // Checkpoint 8: architectural design package with one drawing, submitted (not approved)
    const pkgRes = await post('architect', '/api/v1/architect/architectural-designs').send({
      projectId,
      title: 'Detailed Design Package',
      designStage: 'detailed_design',
      applicableScope: 'G+1 residence detailed architectural set',
    });
    expect(pkgRes.status).toBe(201);
    designPackageId = pkgRes.body.designPackage.id;

    const drawingRes = await post('architect', `/api/v1/architect/architectural-designs/${designPackageId}/drawings`)
      .field('title', 'Ground & First Floor Plans')
      .field('category', 'floor_plan')
      .attach('file', pdf('floor plan R1'), { filename: 'floor-plans.pdf', contentType: 'application/pdf' });
    expect(drawingRes.status).toBe(201);
    floorPlanDrawingId = drawingRes.body.designPackage.drawings[0].id;
    const elevRes = await post('architect', `/api/v1/architect/architectural-designs/${designPackageId}/drawings`)
      .field('title', 'North & East Elevations')
      .field('category', 'elevation_drawing')
      .attach('file', pdf('elevation R1'), { filename: 'elevations.pdf', contentType: 'application/pdf' });
    expect(elevRes.status).toBe(201);
    elevationDrawingId = elevRes.body.designPackage.drawings.find(
      (d: { category: string }) => d.category === 'elevation_drawing'
    ).id;

    const submitRes = await post('architect', `/api/v1/architect/architectural-designs/${designPackageId}/submit`).send({});
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.designPackage.status).toBe('submitted');
  }, 90000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
    await fs.rm(tmpUploadDir, { recursive: true, force: true }).catch(() => undefined);
  });

  it('Section A (Items 01-06): project access, canonical context, eligible packages, progression gates and initiation', async () => {
    // Item 01: assigned architect sees the project; an unassigned architect does not
    const projRes = await get('architect', `${ARCH}/projects`);
    expect(projRes.status).toBe(200);
    expect(projRes.body.projects.map((p: { projectId: string }) => p.projectId)).toContain(projectId);
    const unassignedProj = await get('structural', `${ARCH}/projects`);
    expect(unassignedProj.status).toBe(200);
    expect(unassignedProj.body.projects).toHaveLength(0);
    expect((await get('structural', `${ARCH}/projects/${projectId}/context`)).status).toBe(403);

    // Items 02-04: canonical R01 requirements, feasibility, site assessment and eligible design package
    const ctx = await get('architect', `${ARCH}/projects/${projectId}/context`);
    expect(ctx.status).toBe(200);
    expect(ctx.body.project.customerProjectId).toBe(customerProjectId);
    expect(ctx.body.project.projectName).toBe('Indiranagar Garden House');
    expect(ctx.body.project.approvedRequirementsVersion).toBe(1);
    expect(ctx.body.project.scopeApproved).toBe(true);
    expect(ctx.body.feasibility.status).toBe('feasible');
    expect(ctx.body.siteAssessments[0].identifiedConstraints).toContain('High water table during monsoon');
    expect(Array.isArray(ctx.body.siteAssessments[0].specialistInvestigations)).toBe(true);
    expect(ctx.body.eligibleDesignPackages.map((p: { id: string }) => p.id)).toContain(designPackageId);
    expect(ctx.body.coordinationRecords).toHaveLength(0);
    expect(ctx.body.actorContext.isPrimaryArchitect).toBe(true);

    // Item 05: Checkpoint 7 progression gate blocks coordination when a gate regresses
    await CustomerProject.findByIdAndUpdate(customerProjectId, { $set: { scopeApproved: false, scopeApprovalStatus: 'pending' } });
    const blocked = await post('architect', ARCH).send({ projectId, designPackageId });
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('PROJECT_PROGRESSION_BLOCKED');
    await CustomerProject.findByIdAndUpdate(customerProjectId, { $set: { scopeApproved: true, scopeApprovalStatus: 'approved' } });

    // Tamper: protected fields in the request body are rejected and audited
    const tamper = await post('architect', ARCH).send({ projectId, designPackageId, finalDesignApprovalGranted: true });
    expect(tamper.status).toBe(403);
    expect(tamper.body.code).toBe('PROTECTED_FIELD_MUTATION');

    // Item 06: initiation creates one record per design package version
    const init = await post('architect', ARCH).send({
      projectId,
      designPackageId,
      coordinationScopeSummary: 'Coordinate structural grid, HVAC, electrical and plumbing with detailed design',
      internalCoordinationNotes: 'INTERNAL — structural grid still tentative',
    });
    expect(init.status).toBe(201);
    coordinationId = init.body.coordination.id;
    expect(init.body.coordination.coordinationReference).toBeTruthy();
    expect(init.body.coordination.packageVersion).toBe(1);
    expect(init.body.coordination.activePackageVersion).toBe(1);
    expect(init.body.coordination.packageVersionHistory).toHaveLength(1);
    expect(init.body.coordination.readiness.readyForDesignApprovalReview).toBe(false);
    expect(init.body.coordination.readiness.finalDesignApprovalGranted).toBe(false);

    const dup = await post('architect', ARCH).send({ projectId, designPackageId });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('DUPLICATE_COORDINATION_RECORD');

    // Customers cannot initiate coordination
    expect((await post('customer', ARCH).send({ projectId, designPackageId })).status).toBe(403);
  }, 60000);

  it('Section B (Items 07-14): specialist eligibility, assignment and configurable RBAC permissions', async () => {
    const grant = (target: string, perms: string[]) =>
      post('admin', `${ADMIN}/specialist-permissions`).send({ projectId, targetUserId: ids[target], grantPermissions: perms });

    // Correction 6: verified credentials alone do not qualify anyone for a discipline
    const before = await get('architect', `${ARCH}/specialists?discipline=structural&projectId=${projectId}`);
    expect(before.status).toBe(200);
    const beforeS = before.body.specialists.find((c: { userId: string }) => c.userId === ids.structural);
    expect(beforeS.eligible).toBe(false);
    expect(beforeS.ineligibilityReason).toContain('coordination:structural:upload');
    const noAuth = await post('architect', `${ARCH}/${coordinationId}/specialists/assignments`).send({
      discipline: 'structural',
      specialistUserId: ids.structural,
      scopeSummary: 'Foundation and RCC frame design',
    });
    expect(noAuth.status).toBe(403);
    expect(noAuth.body.code).toBe('SPECIALIST_DISCIPLINE_NOT_AUTHORIZED');

    // Explicit, discipline-specific admin authorization (configurable RBAC permission)
    for (const d of ['structural', 'mechanical', 'electrical', 'plumbing']) {
      expect((await grant(d, [`coordination:${d}:upload`])).status).toBe(200);
    }
    expect((await grant('unverified', ['coordination:structural:upload'])).status).toBe(200);
    // Primary architect can never receive specialist or certification authority
    const selfGrant = await grant('architect', ['coordination:structural:signoff']);
    expect(selfGrant.status).toBe(409);
    expect(selfGrant.body.code).toBe('PRIMARY_ARCHITECT_NOT_ELIGIBLE');

    // Items 07-12: eligibility = verified credentials + explicit discipline authorization
    const list = await get('architect', `${ARCH}/specialists?discipline=structural&projectId=${projectId}`);
    expect(list.status).toBe(200);
    const byId = new Map(list.body.specialists.map((c: { userId: string }) => [c.userId, c]));
    expect((byId.get(ids.structural) as { eligible: boolean }).eligible).toBe(true);
    expect((byId.get(ids.mechanical) as { eligible: boolean }).eligible).toBe(false);
    expect((byId.get(ids.unverified) as { eligible: boolean }).eligible).toBe(false);
    expect(byId.has(ids.architect)).toBe(false);

    // Item 08: request coordination for a discipline (requested status)
    const reqRes = await post('architect', `${ARCH}/${coordinationId}/specialists/requests`).send({
      discipline: 'structural',
      scopeSummary: 'Foundation and RCC frame design for G+1',
      dueDate: '2027-01-15',
    });
    expect(reqRes.status).toBe(201);
    expect(reqRes.body.coordination.specialistAssignments[0].status).toBe('requested');

    // Item 09: ineligible candidates and non-professional roles are rejected
    const inelig = await post('architect', `${ARCH}/${coordinationId}/specialists/assignments`).send({
      discipline: 'structural',
      specialistUserId: ids.unverified,
      scopeSummary: 'Foundation and RCC frame design',
    });
    expect(inelig.status).toBe(409);
    expect(inelig.body.code).toBe('SPECIALIST_CREDENTIAL_INELIGIBLE');
    const wrongRole = await post('architect', `${ARCH}/${coordinationId}/specialists/assignments`).send({
      discipline: 'structural',
      specialistUserId: ids.customer,
      scopeSummary: 'Foundation and RCC frame design',
    });
    expect(wrongRole.status).toBe(403);

    // Item 10: assign one verified specialist per discipline
    assignmentIds = {};
    for (const d of ['structural', 'mechanical', 'electrical', 'plumbing']) {
      const res = await post('architect', `${ARCH}/${coordinationId}/specialists/assignments`).send({
        discipline: d,
        specialistUserId: ids[d],
        scopeSummary: `${d} coordination deliverables for detailed design`,
      });
      expect(res.status).toBe(201);
      const a = res.body.coordination.specialistAssignments.find(
        (x: { discipline: string; status: string }) => x.discipline === d && x.status === 'assigned'
      );
      expect(a.specialistUserId).toBe(ids[d]);
      expect(a.credentialSnapshot.credentialStatus).toBe('verified');
      expect(a.scopeSummary).toContain(d);
      assignmentIds[d] = a.id;
    }

    // Item 11: authority comes from membership RBAC; assignment never adds sign-off authority
    const perms = await membershipStore.permissions(ids.structural, { tenantId, projectId });
    expect(perms).toEqual(expect.arrayContaining(['project:read', 'coordination:read', 'coordination:structural:upload']));
    expect(perms).not.toContain('coordination:structural:signoff');
    expect(perms).not.toContain('coordination:mechanical:upload');

    // Item 12: second specialist for an occupied discipline is rejected
    // electrical specialist is explicitly authorized for structural too, so only the duplicate rule applies
    expect((await grant('electrical', ['coordination:structural:upload'])).status).toBe(200);
    const dupDisc = await post('architect', `${ARCH}/${coordinationId}/specialists/assignments`).send({
      discipline: 'structural',
      specialistUserId: ids.electrical,
      scopeSummary: 'Duplicate structural',
    });
    expect(dupDisc.status).toBe(409);

    // Item 13: specialist sees only their assigned discipline context; cannot assign others
    const sCtx = await get('structural', `${ARCH}/projects/${projectId}/context`);
    expect(sCtx.status).toBe(200);
    expect(sCtx.body.actorContext.isPrimaryArchitect).toBe(false);
    expect(sCtx.body.actorContext.assignedDisciplines).toEqual(['structural']);
    const sAssign = await post('structural', `${ARCH}/${coordinationId}/specialists/assignments`).send({
      discipline: 'mechanical',
      specialistUserId: ids.reviewer,
      scopeSummary: 'Not allowed',
    });
    expect(sAssign.status).toBe(403);

    // Item 14: only admins grant sign-off permissions (configurable RBAC, no new role)
    const archGrant = await post('architect', `${ADMIN}/specialist-permissions`).send({
      projectId,
      targetUserId: ids.reviewer,
      grantPermissions: ['coordination:structural:signoff'],
    });
    expect(archGrant.status).toBe(403);
    const badPerm = await post('admin', `${ADMIN}/specialist-permissions`).send({
      projectId,
      targetUserId: ids.reviewer,
      grantPermissions: ['admin:everything'],
    });
    expect(badPerm.status).toBe(400);
    const reviewerGrant = await post('admin', `${ADMIN}/specialist-permissions`).send({
      projectId,
      targetUserId: ids.reviewer,
      grantPermissions: [
        'coordination:structural:signoff',
        'coordination:mechanical:signoff',
        'coordination:electrical:signoff',
        'coordination:plumbing:signoff',
      ],
    });
    expect(reviewerGrant.status).toBe(200);
    expect(reviewerGrant.body.permissions).toContain('coordination:structural:signoff');
    const reviewerUser = await UserModel.findById(ids.reviewer).lean();
    expect(reviewerUser?.role).toBe('architect');
  }, 60000);

  it('Section C (Items 15-22): discipline deliverables, file validation, private storage and immutable revisions', async () => {
    // Item 15: the architect cannot impersonate a specialist by uploading their deliverable
    const archUpload = await post('architect', `${ARCH}/${coordinationId}/documents`)
      .field('discipline', 'structural')
      .field('category', 'foundation_plan')
      .field('title', 'Foundation Plan')
      .attach('file', pdf('arch impersonation'), { filename: 'fp.pdf', contentType: 'application/pdf' });
    expect(archUpload.status).toBe(403);
    expect(archUpload.body.code).toBe('ARCHITECT_CANNOT_IMPERSONATE_SPECIALIST');

    // Item 16: specialists cannot upload outside their discipline
    const cross = await post('mechanical', `${ARCH}/${coordinationId}/documents`)
      .field('discipline', 'structural')
      .field('category', 'foundation_plan')
      .field('title', 'Foundation Plan')
      .attach('file', pdf('cross'), { filename: 'fp.pdf', contentType: 'application/pdf' });
    expect(cross.status).toBe(403);
    expect(cross.body.code).toBe('FORBIDDEN_DISCIPLINE_UPLOAD');

    // Item 17: magic-byte validation rejects spoofed files
    const spoof = await post('structural', `${ARCH}/${coordinationId}/documents`)
      .field('discipline', 'structural')
      .field('category', 'foundation_plan')
      .field('title', 'Foundation Plan')
      .attach('file', FAKE_EXE_BUF, { filename: 'fp.pdf', contentType: 'application/pdf' });
    expect(spoof.status).toBe(400);

    // Items 18-19: each specialist submits a deliverable linked to exact architectural drawing revisions
    const deliverables: Array<[string, string, string, boolean]> = [
      ['structural', 'foundation_plan', 'Foundation & Footing Plan', true],
      ['mechanical', 'hvac_layout', 'HVAC Ducting Layout', false],
      ['electrical', 'electrical_single_line_diagram', 'Electrical Single Line Diagram', true],
      ['plumbing', 'plumbing_riser_diagram', 'Plumbing Riser Diagram', false],
    ];
    for (const [d, category, title, visible] of deliverables) {
      const res = await post(d, `${ARCH}/${coordinationId}/documents`)
        .field('discipline', d)
        .field('category', category)
        .field('title', title)
        .field('customerVisible', String(visible))
        .field('revisionRemarks', 'Initial submission')
        .field('associatedDrawingIds', JSON.stringify([d === 'mechanical' ? elevationDrawingId : floorPlanDrawingId]))
        .attach('file', pdf(`${d} R1`), { filename: `${d}-r1.pdf`, contentType: 'application/pdf' });
      expect(res.status).toBe(201);
      const doc = res.body.coordination.technicalDocuments.find((x: { title: string }) => x.title === title);
      expect(doc.discipline).toBe(d);
      expect(doc.customerVisible).toBe(visible);
      expect(doc.currentRevisionNumber).toBe(1);
      expect(doc.associatedArchitecturalDrawings[0]).toMatchObject({
        drawingId: d === 'mechanical' ? elevationDrawingId : floorPlanDrawingId,
        revisionNumber: 1,
      });
      expect(doc.associatedPackageVersion).toBe(1);
      expect(doc.latestRevision.uploadedByUserId).toBe(ids[d]);
      expect(doc.documentReference).toBeTruthy();
      expect(JSON.stringify(res.body)).not.toContain('storageKey');
      docIds[d] = doc.id;
    }

    // Item 20: specialists mark work submitted
    const st = await post('structural', `${ARCH}/${coordinationId}/specialists/assignments/${assignmentIds.structural}/status`).send({
      status: 'submitted',
    });
    expect(st.status).toBe(200);

    // Item 21: new revision preserves the immutable R1 history and file hash
    const r2 = await post('structural', `${ARCH}/${coordinationId}/documents/${docIds.structural}/revisions`)
      .field('revisionRemarks', 'Increased footing depth for high water table')
      .attach('file', pdf('structural R2'), { filename: 'structural-r2.pdf', contentType: 'application/pdf' });
    expect(r2.status).toBe(201);
    const sDoc = r2.body.coordination.technicalDocuments.find((x: { id: string }) => x.id === docIds.structural);
    expect(sDoc.currentRevisionNumber).toBe(2);
    expect(sDoc.revisions).toHaveLength(2);
    expect(sDoc.revisions[0].sha256).not.toBe(sDoc.revisions[1].sha256);
    const r1Dl = await get('architect', `${ARCH}/${coordinationId}/documents/${docIds.structural}/revisions/1/download`);
    expect(r1Dl.status).toBe(200);
    expect(r1Dl.body.toString()).toContain('structural R1');
    expect(r1Dl.headers['cache-control']).toContain('no-store');

    // Item 22: stale concurrency versions are rejected
    const stale = await post('structural', `${ARCH}/${coordinationId}/documents/${docIds.structural}/revisions`)
      .field('revisionRemarks', 'Stale attempt')
      .field('expectedConcurrencyVersion', '1')
      .attach('file', pdf('stale'), { filename: 's.pdf', contentType: 'application/pdf' });
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe('STALE_COORDINATION_REVISION');
  }, 60000);

  it('Section D (Items 23-30): coordination issues, responsible specialists, resolutions and verification', async () => {
    // Items 23-24: architect raises a critical structural issue against exact deliverable revisions
    const created = await post('architect', `${ARCH}/${coordinationId}/issues`).send({
      title: 'Beam clashes with HVAC duct at first-floor living',
      description: 'Primary beam B4 depth leaves insufficient clearance for the main supply duct.',
      discipline: 'structural',
      priority: 'critical',
      affectedLocation: 'First floor, grid C-4',
      affectedTechnicalDocumentIds: [docIds.structural, docIds.mechanical],
      affectedDrawingIds: [floorPlanDrawingId],
      responsibleUserId: ids.structural,
      dueDate: '2027-01-10',
      customerVisible: true,
    });
    expect(created.status).toBe(201);
    const issue = created.body.coordination.coordinationIssues[0];
    issueId = issue.id;
    expect(issue.issueReference).toBeTruthy();
    expect(issue.status).toBe('assigned');
    expect(issue.responsibleUserId).toBe(ids.structural);
    expect(issue.affectedTechnicalDocuments.find((d: { documentId: string }) => d.documentId === docIds.structural).revisionNumber).toBe(2);

    // Item 25: a critical open issue blocks readiness with a corrective action
    const ready1 = await get('architect', `${ARCH}/${coordinationId}/readiness`);
    expect(ready1.body.readiness.readyForDesignApprovalReview).toBe(false);
    expect(ready1.body.readiness.criticalIssuesOpen).toBe(1);

    // Item 26: only the responsible specialist may progress the issue, within the state machine
    const other = await post('mechanical', `${ARCH}/${coordinationId}/issues/${issueId}/transition`).send({ status: 'in_progress' });
    expect(other.status).toBe(403);
    const selfResolve = await post('structural', `${ARCH}/${coordinationId}/issues/${issueId}/transition`).send({
      status: 'resolved',
      verificationRemarks: 'self',
    });
    expect(selfResolve.status).toBe(409);
    expect(selfResolve.body.code).toBe('INVALID_ISSUE_TRANSITION');
    expect((await post('structural', `${ARCH}/${coordinationId}/issues/${issueId}/transition`).send({ status: 'in_progress' })).status).toBe(200);

    // Item 27: supporting documents and discussion
    const att = await post('structural', `${ARCH}/${coordinationId}/issues/${issueId}/attachments`)
      .field('title', 'Beam section sketch')
      .field('customerVisible', 'false')
      .attach('file', pdf('beam sketch'), { filename: 'beam.pdf', contentType: 'application/pdf' });
    expect(att.status).toBe(201);
    const comment = await post('structural', `${ARCH}/${coordinationId}/issues/${issueId}/comments`).send({
      message: 'Proposing a deeper, narrower beam with a duct sleeve.',
    });
    expect(comment.status).toBe(201);

    // Item 28: specialist submits a revised document as resolution evidence
    const r3 = await post('structural', `${ARCH}/${coordinationId}/documents/${docIds.structural}/revisions`)
      .field('revisionRemarks', 'Beam B4 revised with duct sleeve')
      .attach('file', pdf('structural R3'), { filename: 'structural-r3.pdf', contentType: 'application/pdf' });
    expect(r3.status).toBe(201);
    const submitted = await post('structural', `${ARCH}/${coordinationId}/issues/${issueId}/transition`).send({
      status: 'resolution_submitted',
      proposedResolutionSummary: 'Beam B4 resized with 200mm duct sleeve; see revision R3.',
      resolutionDocumentId: docIds.structural,
    });
    expect(submitted.status).toBe(200);
    const subIssue = submitted.body.coordination.coordinationIssues[0];
    expect(subIssue.status).toBe('resolution_submitted');
    expect(subIssue.resolutionRevisionNumber).toBe(3);

    // Item 29: architect reviews; resolution requires verification remarks; invalid jumps rejected
    const back = await post('architect', `${ARCH}/${coordinationId}/issues/${issueId}/transition`).send({ status: 'in_progress' });
    expect(back.status).toBe(409);
    const noRemarks = await post('architect', `${ARCH}/${coordinationId}/issues/${issueId}/transition`).send({ status: 'resolved' });
    expect(noRemarks.status).toBe(400);
    expect((await post('architect', `${ARCH}/${coordinationId}/issues/${issueId}/transition`).send({ status: 'under_review' })).status).toBe(200);
    const resolved = await post('architect', `${ARCH}/${coordinationId}/issues/${issueId}/transition`).send({
      status: 'resolved',
      verificationRemarks: 'Clearance verified against HVAC layout.',
    });
    expect(resolved.status).toBe(200);
    const closed = await post('architect', `${ARCH}/${coordinationId}/issues/${issueId}/transition`).send({
      status: 'closed',
      remarks: 'Closed after verification.',
    });
    expect(closed.status).toBe(200);
    const finalIssue = closed.body.coordination.coordinationIssues[0];
    expect(finalIssue.status).toBe('closed');
    expect(finalIssue.verifiedByUserId).toBe(ids.architect);
    const statuses = finalIssue.activityHistory.map((h: { toStatus?: string }) => h.toStatus).filter(Boolean);
    expect(statuses).toEqual(['assigned', 'in_progress', 'resolution_submitted', 'under_review', 'resolved', 'closed']);

    // Item 30: customers cannot alter issue workflow
    expect((await post('customer', `${ARCH}/${coordinationId}/issues/${issueId}/transition`).send({ status: 'reopened' })).status).toBe(403);
  }, 60000);

  it('Section E (Items 31-37): professional sign-offs on exact revisions, integrity guards, readiness and re-review', async () => {
    const signOff = (who: string, d: string, extra: Record<string, string> = {}) => {
      const fields: Record<string, string> = {
        discipline: d,
        documentId: docIds[d],
        outcome: 'approved',
        remarks: `${d} deliverable reviewed against detailed design`,
        ...extra,
      };
      let r = post(who, `${ARCH}/${coordinationId}/sign-offs`);
      for (const [k, v] of Object.entries(fields)) r = r.field(k, v);
      return r;
    };

    // Item 31: the architect cannot sign off a specialist discipline
    const arch = await signOff('architect', 'structural');
    expect(arch.status).toBe(403);
    expect(arch.body.code).toBe('ARCHITECT_CANNOT_IMPERSONATE_SPECIALIST');

    // Item 32: sign-off requires the admin-granted discipline sign-off permission
    const noPerm = await signOff('structural', 'structural');
    expect(noPerm.status).toBe(403);
    expect(noPerm.body.code).toBe('FORBIDDEN_SIGN_OFF');

    // Item 33: sign-offs must target the latest revision
    const stale = await signOff('reviewer', 'structural', { documentRevisionNumber: '1' });
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe('STALE_REVISION_SIGN_OFF');

    // Item 34: authorized reviewer records an actual decision with conditions & certification evidence
    const signed = await signOff('reviewer', 'structural', {
      documentRevisionNumber: '3',
      outcome: 'approved_with_conditions',
      conditions: JSON.stringify(['Site verification of footing depth before casting']),
      certificationTitle: 'Structural review certificate',
    }).attach('certificationFile', pdf('certificate'), { filename: 'certificate.pdf', contentType: 'application/pdf' });
    expect(signed.status).toBe(201);
    const so = signed.body.coordination.professionalSignOffs[0];
    expect(so).toMatchObject({
      discipline: 'structural',
      documentId: docIds.structural,
      documentRevisionNumber: 3,
      designPackageId,
      packageVersion: 1,
      reviewerUserId: ids.reviewer,
      outcome: 'approved_with_conditions',
      status: 'active',
    });
    expect(so.reviewerPermissionUsed).toBe('coordination:structural:signoff');
    expect(so.reviewerCredentialRef).toContain('LIC-REVIEWER-001');
    expect(so.conditions).toEqual(['Site verification of footing depth before casting']);
    expect(Math.abs(Date.parse(so.signedOffAt) - Date.now())).toBeLessThan(60000);
    expect(so.certificationDocument.downloadPath).toContain('/certification/download');
    expect(JSON.stringify(so)).not.toContain('storageKey');

    // Item 35: duplicate and concurrent conflicting decisions are prevented
    const dup = await signOff('reviewer', 'structural');
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('DUPLICATE_ACTIVE_SIGN_OFF');
    await refreshVersion();
    const [c1, c2] = await Promise.all([
      signOff('reviewer', 'mechanical', { expectedConcurrencyVersion: String(concurrencyVersion) }),
      signOff('reviewer', 'electrical', { expectedConcurrencyVersion: String(concurrencyVersion) }),
    ]);
    expect([c1.status, c2.status].sort()).toEqual([201, 409]);
    for (const d of ['mechanical', 'electrical']) {
      const rec = await StructuralMepCoordinationModel.findById(coordinationId).lean();
      if (!rec!.professionalSignOffs.some((x) => x.discipline === d)) {
        expect((await signOff('reviewer', d)).status).toBe(201);
      }
    }
    expect((await signOff('reviewer', 'plumbing')).status).toBe(201);

    // Item 36: an unresolved required specialist investigation blocks readiness (CP7/CP8 gate reused)
    await SiteAssessmentModel.findByIdAndUpdate(assessmentId, {
      $push: {
        specialistInvestigations: {
          id: 'inv-geo-cp9',
          discipline: 'geotechnical',
          title: 'Soil bearing capacity test',
          reason: 'Confirm footing depth',
          requiredBeforeProgression: true,
          status: 'open',
          requestedByUserId: ids.architect,
          requestedAt: new Date(),
        },
      },
    });
    const invBlocked = await get('architect', `${ARCH}/${coordinationId}/readiness`);
    expect(invBlocked.body.readiness.readyForDesignApprovalReview).toBe(false);
    expect(invBlocked.body.readiness.blockers.some((b: { id: string }) => b.id.startsWith('design_gate:'))).toBe(true);
    expect((await post('architect', `${ARCH}/${coordinationId}/progression-check`).send({})).status).toBe(409);
    await SiteAssessmentModel.findByIdAndUpdate(assessmentId, {
      $set: {
        'specialistInvestigations.0.status': 'completed',
        'specialistInvestigations.0.findingsSummary': 'SBC 200 kN/m2 verified',
        'specialistInvestigations.0.certifiedByUserId': ids.admin,
        'specialistInvestigations.0.certifiedByRole': 'admin',
        'specialistInvestigations.0.certifiedAt': new Date(),
      },
    });

    // Item 36: readiness validated by backend; never grants final design approval
    const ready = await get('architect', `${ARCH}/${coordinationId}/readiness`);
    expect(ready.status).toBe(200);
    expect(ready.body.readiness.blockers).toEqual([]);
    expect(ready.body.readiness.readyForDesignApprovalReview).toBe(true);
    expect(ready.body.readiness.finalDesignApprovalGranted).toBe(false);
    const prog = await post('architect', `${ARCH}/${coordinationId}/progression-check`).send({});
    expect(prog.status).toBe(200);
    expect(prog.body.allowed).toBe(true);
    const pkgAfter = await ArchitecturalDesignPackageModel.findById(designPackageId).lean();
    expect(pkgAfter?.status).toBe('submitted');

    // Item 37: architectural design change forces re-review and blocks progression with reasons
    const branch = await post('architect', `/api/v1/architect/architectural-designs/${designPackageId}/revisions`).send({});
    expect(branch.status).toBe(201);
    const v2Id = branch.body.designPackage.id;
    const v2Drawing = branch.body.designPackage.drawings.find(
      (d: { category: string }) => d.category === 'floor_plan'
    );
    const rev = await post('architect', `/api/v1/architect/architectural-designs/${v2Id}/drawings/${v2Drawing.id}/revisions`)
      .field('revisionRemarks', 'Living room enlarged by 600mm')
      .attach('file', pdf('floor plan R2'), { filename: 'floor-plans-r2.pdf', contentType: 'application/pdf' });
    expect(rev.status).toBe(201);
    expect((await post('architect', `/api/v1/architect/architectural-designs/${v2Id}/submit`).send({})).status).toBe(200);

    const after = await get('architect', `${ARCH}/${coordinationId}`);
    expect(after.status).toBe(200);
    const coord = after.body.coordination;
    // Correction 4: current version tracked; original association and history preserved
    expect(coord.designPackageId).toBe(designPackageId);
    expect(coord.packageVersion).toBe(1);
    expect(coord.activeDesignPackageId).toBe(v2Id);
    expect(coord.activePackageVersion).toBe(2);
    expect(coord.packageVersionHistory.map((h: { packageVersion: number }) => h.packageVersion)).toEqual([1, 2]);
    expect(coord.readiness.packageVersion).toBe(2);
    expect(coord.readiness.linkedPackageVersion).toBe(1);
    // Affected sign-offs (floor plan) need re-review; unaffected (elevation-only mechanical) stay valid
    const bySignOffDiscipline = (d: string) => coord.professionalSignOffs.filter((x: { discipline: string }) => x.discipline === d);
    for (const d of ['structural', 'electrical', 'plumbing']) {
      expect(bySignOffDiscipline(d).every((x: { status: string }) => x.status === 're_review_required')).toBe(true);
    }
    expect(bySignOffDiscipline('mechanical')[0].status).toBe('active');
    expect(coord.readiness.readyForDesignApprovalReview).toBe(false);
    expect(coord.readiness.reReviewRequiredTotal).toBe(3);
    // Historical v1 sign-offs keep their original package association
    expect(bySignOffDiscipline('structural').every((x: { packageVersion: number }) => x.packageVersion === 1)).toBe(true);

    // One coordination source of truth per package lineage
    const dupLineage = await post('architect', ARCH).send({ projectId, designPackageId: v2Id });
    expect(dupLineage.status).toBe(409);
    expect(dupLineage.body.code).toBe('DUPLICATE_COORDINATION_RECORD');
    const blockedProg = await post('architect', `${ARCH}/${coordinationId}/progression-check`).send({});
    expect(blockedProg.status).toBe(409);
    // Discipline-wise pending corrective actions are surfaced
    expect(after.body.coordination.readiness.pendingCorrectiveActions.length).toBeGreaterThan(0);

    // Affected specialist re-submits against the changed design, and a fresh review is accepted
    const reSubmit = await post('structural', `${ARCH}/${coordinationId}/documents/${docIds.structural}/revisions`)
      .field('revisionRemarks', 'Updated for enlarged living room')
      .attach('file', pdf('structural R4'), { filename: 'structural-r4.pdf', contentType: 'application/pdf' });
    expect(reSubmit.status).toBe(201);
    const reDoc = reSubmit.body.coordination.technicalDocuments.find((x: { id: string }) => x.id === docIds.structural);
    expect(reDoc.currentRevisionNumber).toBe(4);
    expect(reDoc.architecturalReferenceOutdated).toBe(false);
    expect(reDoc.latestRevision.associatedPackageVersion).toBe(2);
    expect(reDoc.latestRevision.associatedArchitecturalDrawings[0].revisionNumber).toBe(2);
    expect(reDoc.revisions[0].associatedPackageVersion).toBe(1);
    const reSign = await signOff('reviewer', 'structural', { documentRevisionNumber: '4' });
    expect(reSign.status).toBe(201);
    const newest = reSign.body.coordination.professionalSignOffs.at(-1);
    expect(newest.packageVersion).toBe(2);
    expect(newest.designPackageId).toBe(v2Id);
    const historical = reSign.body.coordination.professionalSignOffs.filter((x: { discipline: string }) => x.discipline === 'structural');
    expect(historical.map((x: { documentRevisionNumber: number }) => x.documentRevisionNumber)).toEqual([3, 4]);
  }, 90000);

  it('Section F (Items 38-40): R01 customer view, persistence, isolation and access revocation', async () => {
    // Item 38: customer sees only authorized deliverables, review statuses and progress
    const ctx = await get('customer', `${CUST}/projects/${customerProjectId}/context`);
    expect(ctx.status).toBe(200);
    const rec = ctx.body.coordinationRecords[0];
    expect(rec.id).toBe(coordinationId);
    expect(rec.technicalDocuments.map((d: { discipline: string }) => d.discipline).sort()).toEqual(['electrical', 'structural']);
    expect(rec.internalCoordinationNotes).toBeUndefined();
    expect(rec.activityHistory).toEqual([]);
    expect(rec.specialistAssignments.every((a: { specialistEmail?: string; credentialSnapshot?: unknown }) => !a.specialistEmail && !a.credentialSnapshot)).toBe(true);
    expect(rec.professionalSignOffs.every((x: { documentId: string }) => [docIds.structural, docIds.electrical].includes(x.documentId))).toBe(true);
    expect(rec.coordinationIssues[0].attachments).toHaveLength(0);
    expect(rec.readiness.finalDesignApprovalGranted).toBe(false);
    expect(ctx.body.eligibleSpecialists).toEqual([]);
    const raw = JSON.stringify(ctx.body);
    expect(raw).not.toContain('storageKey');
    expect(raw).not.toContain('INTERNAL — structural grid');
    // Restricted document references and counts never leak through readiness text
    const hiddenRefs = (await StructuralMepCoordinationModel.findById(coordinationId).lean())!
      .technicalDocuments.filter((d) => !d.customerVisible).map((d) => d.documentReference);
    for (const ref of hiddenRefs) expect(raw).not.toContain(ref);
    const plumbingSummary = rec.readiness.disciplines.find((d: { discipline: string }) => d.discipline === 'plumbing');
    expect(plumbingSummary.documentCount).toBe(0);

    const detail = await get('customer', `${CUST}/${coordinationId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.auditHistory).toEqual([]);

    const okDl = await get('customer', `${CUST}/${coordinationId}/documents/${docIds.structural}/revisions/1/download`);
    expect(okDl.status).toBe(200);
    const hiddenDl = await get('customer', `${CUST}/${coordinationId}/documents/${docIds.mechanical}/revisions/1/download`);
    expect([403, 404]).toContain(hiddenDl.status);

    // Tenant/project isolation: another customer has no access
    expect((await get('otherCustomer', `${CUST}/${coordinationId}`)).status).toBe(403);
    expect((await get('otherCustomer', `${CUST}/projects/${customerProjectId}/context`)).status).toBe(403);

    // Items 28-29 / Correction 5: routing through canonical CP8 drawing revision + R01 requirements workflows
    const issue2 = await post('architect', `${ARCH}/${coordinationId}/issues`).send({
      title: 'Plumbing shaft conflicts with living room enlargement',
      description: 'Enlarged living room overlaps the wet-wall plumbing shaft.',
      discipline: 'plumbing',
      priority: 'high',
      affectedLocation: 'Ground floor, grid B-2',
      affectedTechnicalDocumentIds: [docIds.plumbing],
      affectedDrawingIds: [floorPlanDrawingId],
      responsibleUserId: ids.plumbing,
    });
    expect(issue2.status).toBe(201);
    const issue2Id = issue2.body.coordination.coordinationIssues.at(-1).id;
    const issue2Ref = issue2.body.coordination.coordinationIssues.at(-1).issueReference;
    expect((await post('customer', `${ARCH}/${coordinationId}/issues/${issue2Id}/route-to-design`).send({ remarks: 'customer attempt' })).status).toBe(403);
    const toDesign = await post('architect', `${ARCH}/${coordinationId}/issues/${issue2Id}/route-to-design`).send({
      remarks: 'Shift the shaft 600mm east in the next drawing revision.',
    });
    expect(toDesign.status).toBe(200);
    expect(toDesign.body.routedDesignPackage.packageVersion).toBe(2);
    const routedPkg = await ArchitecturalDesignPackageModel.findById(toDesign.body.routedDesignPackage.designPackageId).lean();
    expect(routedPkg?.status).toBe('revision_required');
    expect(routedPkg?.activityHistory.some((h: { action: string; remarks?: string }) => h.action === 'coordination_issue_routed' && h.remarks?.includes(issue2Ref))).toBe(true);
    // Existing drawing revisions are preserved
    expect(routedPkg?.drawings.find((d: { category: string }) => d.category === 'floor_plan')?.revisions.length).toBe(2);

    const cpBefore = await CustomerProject.findById(customerProjectId).lean();
    const toReq = await post('architect', `${ARCH}/${coordinationId}/issues/${issue2Id}/route-to-requirements`).send({
      summary: 'Confirm reduced living room depth',
      reason: 'Plumbing shaft cannot move further without structural change.',
      impact: 'Living room loses 300mm depth; customer confirmation required.',
    });
    expect(toReq.status).toBe(200);
    const cpAfter = await CustomerProject.findById(customerProjectId).lean();
    expect(cpAfter?.requirementsVersion).toBe(cpBefore?.requirementsVersion);
    const referral = (cpAfter?.projectDetailRevisionRequests || []).find(
      (r: { id: string }) => r.id === toReq.body.revisionReferral.requestId
    ) as { issueReference: string; reason: string; status: string } | undefined;
    expect(referral?.issueReference).toBe(issue2Ref);
    expect(referral?.status).toBe('pending');
    expect(referral?.reason).toContain('Plumbing shaft');
    const routeAudits = await SelectionAuditModel.find({
      projectId,
      action: { $in: ['coordination_issue_routed_to_design', 'coordination_issue_routed_to_requirements'] },
    }).lean();
    expect(routeAudits).toHaveLength(2);
    for (const a of routeAudits) {
      const meta = a.metadata as { issueReference: string; affectedArchitecturalDrawings: unknown[]; affectedTechnicalDocuments: Array<{ revisionNumber: number }> };
      expect(meta.issueReference).toBe(issue2Ref);
      expect(meta.affectedArchitecturalDrawings).toHaveLength(1);
      expect(meta.affectedTechnicalDocuments[0].revisionNumber).toBe(1);
      expect(a.reason).toBeTruthy();
    }
    expect(await SelectionNotificationModel.countDocuments({ recipientUserId: ids.plumbing, type: 'COORDINATION_ARCHITECTURAL_REVISION_REQUIRED' })).toBe(1);

    // Item 39: everything is persisted in the single shared coordination record + audit + notifications
    const stored = await StructuralMepCoordinationModel.findById(coordinationId).lean();
    expect(stored!.customerProjectId).toBe(customerProjectId);
    expect(stored!.specialistAssignments.length).toBeGreaterThanOrEqual(4);
    expect(stored!.technicalDocuments).toHaveLength(4);
    expect(stored!.coordinationIssues).toHaveLength(2);
    expect(stored!.professionalSignOffs.length).toBe(5);
    expect(await StructuralMepCoordinationModel.countDocuments({ projectId })).toBe(1);
    const actions = await SelectionAuditModel.distinct('action', { projectId });
    expect(actions).toEqual(
      expect.arrayContaining([
        'coordination_initiated',
        'coordination_specialist_assigned',
        'coordination_document_uploaded',
        'coordination_issue_created',
        'coordination_signoff_recorded',
        'coordination_signoff_invalidated',
        'coordination_package_version_advanced',
        'coordination_tamper_blocked',
      ])
    );
    expect(await SelectionNotificationModel.countDocuments({ recipientUserId: ids.customer, type: 'COORDINATION_INITIATED' })).toBe(1);
    expect(await SelectionNotificationModel.countDocuments({ recipientUserId: ids.structural })).toBeGreaterThan(0);

    // Access revocation: revoked specialist loses project access and upload rights
    const revoke = await post('architect', `${ARCH}/${coordinationId}/specialists/assignments/${assignmentIds.plumbing}/revoke`).send({
      reason: 'Specialist replaced at customer request',
    });
    expect(revoke.status).toBe(200);
    const pPerms = await membershipStore.permissions(ids.plumbing, { tenantId, projectId });
    expect(pPerms).not.toContain('coordination:plumbing:upload');
    const pCtx = await get('plumbing', `${ARCH}/projects/${projectId}/context`);
    expect(pCtx.status).toBe(403);
    const pUpload = await post('plumbing', `${ARCH}/${coordinationId}/documents/${docIds.plumbing}/revisions`)
      .field('revisionRemarks', 'After revocation')
      .attach('file', pdf('plumbing R2'), { filename: 'p.pdf', contentType: 'application/pdf' });
    expect(pUpload.status).toBe(403);

    // Account suspension revokes the session immediately
    await UserModel.findByIdAndUpdate(ids.mechanical, { $set: { status: 'suspended' } });
    expect([401, 403]).toContain((await get('mechanical', `${ARCH}/${coordinationId}`)).status);

    // Item 40: empty states come from real data, not fabricated records
    const emptyCustomer = await get('otherCustomer', '/api/v1/architect/coordination/projects');
    expect(emptyCustomer.status).toBe(403);
    const adminRevoke = await post('admin', `${ADMIN}/specialist-permissions`).send({
      projectId,
      targetUserId: ids.unverified,
      revokePermissions: ['coordination:structural:upload', 'coordination:read', 'project:read'],
    });
    expect(adminRevoke.status).toBe(200);
    const reviewerList = await get('unverified', `${ARCH}/projects`);
    expect(reviewerList.status).toBe(200);
    expect(reviewerList.body.projects).toEqual([]);
  }, 60000);
});

import crypto from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import type {
  CanonicalProjectBriefSnapshot,
  ProjectBriefReadPort,
  ProjectBriefReadResult,
} from '../src/modules/architect-selection/index.js';
import {
  CanonicalProjectBriefUnavailableAdapter,
  ProjectEngagementModel,
  RequirementsReviewObservationModel,
  SelectionAuditModel,
  SelectionNotificationModel,
} from '../src/modules/architect-selection/index.js';
import {
  JoseTokenService,
  ScryptPasswordHasher,
} from '../src/modules/auth/infrastructure/authUtils.js';
import { SessionModel, UserModel } from '../src/modules/auth/index.js';
import { membershipStore } from '../src/shared/persistence/membership.js';
import { Membership } from '../src/shared/persistence/records.js';

function buildIsolatedTestDbUri(baseUri: string, dbName: string): string {
  const url = new URL(baseUri);
  url.pathname = `/${dbName}`;
  return url.toString();
}

const TEST_DB_NAME = `checkpoint5_verify_${Date.now()}`;
const tokenService = new JoseTokenService();
const passwordHasher = new ScryptPasswordHasher();

class ContractBriefTestPort implements ProjectBriefReadPort {
  constructor(private readonly snapshots: Map<string, CanonicalProjectBriefSnapshot>) {}

  async getProjectBriefByScope(input: {
    tenantId: string;
    projectId: string;
    architectPermissions: readonly string[];
  }): Promise<ProjectBriefReadResult> {
    const key = `${input.tenantId}:${input.projectId}`;
    const snap = this.snapshots.get(key);
    if (!snap) {
      return {
        available: false,
        blockerCode: 'PROJECT_BRIEF_NOT_FOUND',
        moduleStatus: 'missing-brief',
        reason: `No brief found for (${input.tenantId}, ${input.projectId})`,
      };
    }
    return { available: true, brief: snap };
  }

  async getSupportingDocumentContent(input: {
    tenantId: string;
    projectId: string;
    documentId: string;
    architectPermissions: readonly string[];
  }) {
    if (input.documentId === 'doc-survey-1') {
      return {
        fileName: 'site-survey-v2.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4\n%Mock survey stream for contract test\n', 'utf8'),
      };
    }
    return null;
  }
}

describe('R02 Checkpoint 5: Project Requirements Review (Isolated MongoDB Verification)', () => {
  let tenantA: string;
  let tenantB: string;
  let projectA1: string;
  let projectA2: string;
  let projectB1: string;
  let customerUserId: string;
  let architect1Id: string;
  let architect2Id: string;
  let architect1Token: string;
  let architect2Token: string;
  let engagementA1Id: string;

  beforeAll(async () => {
    const testUri = buildIsolatedTestDbUri(config.MONGO_URI, TEST_DB_NAME);
    await mongoose.connect(testUri);
    for (const model of [
      Membership,
      UserModel,
      SessionModel,
      ProjectEngagementModel,
      RequirementsReviewObservationModel,
      SelectionAuditModel,
      SelectionNotificationModel,
    ]) {
      await model.createCollection();
      await model.createIndexes();
    }
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
    }
    await mongoose.disconnect();
  });

  beforeEach(async () => {
    await Promise.all([
      Membership.deleteMany({}),
      UserModel.deleteMany({}),
      SessionModel.deleteMany({}),
      ProjectEngagementModel.deleteMany({}),
      RequirementsReviewObservationModel.deleteMany({}),
      SelectionAuditModel.deleteMany({}),
      SelectionNotificationModel.deleteMany({}),
    ]);

    tenantA = crypto.randomUUID();
    tenantB = crypto.randomUUID();
    projectA1 = crypto.randomUUID();
    projectA2 = crypto.randomUUID();
    projectB1 = crypto.randomUUID();

    const password = await passwordHasher.hash('StrongPass#2026');
    const [customer, arch1, arch2] = await Promise.all([
      UserModel.create({
        name: 'Asha Homeowner',
        email: 'asha.cp5@example.com',
        mobileNumber: '+919800000101',
        password,
        authProvider: 'local',
        role: 'client',
        status: 'active',
        emailVerified: true,
        mobileVerified: true,
      }),
      UserModel.create({
        name: 'Ar. Vikram Mehta',
        email: 'vikram.cp5@example.com',
        mobileNumber: '+919800000102',
        password,
        authProvider: 'local',
        role: 'architect',
        status: 'active',
        emailVerified: true,
        mobileVerified: true,
      }),
      UserModel.create({
        name: 'Ar. Priya Nair',
        email: 'priya.cp5@example.com',
        mobileNumber: '+919800000103',
        password,
        authProvider: 'local',
        role: 'architect',
        status: 'active',
        emailVerified: true,
        mobileVerified: true,
      }),
    ]);

    customerUserId = String(customer._id);
    architect1Id = String(arch1._id);
    architect2Id = String(arch2._id);

    const session1Id = crypto.randomUUID();
    const session2Id = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 24 * 3600 * 1000);
    await Promise.all([
      SessionModel.create({
        sessionId: session1Id,
        userId: architect1Id,
        tokenVersion: 0,
        expiresAt,
      }),
      SessionModel.create({
        sessionId: session2Id,
        userId: architect2Id,
        tokenVersion: 0,
        expiresAt,
      }),
    ]);

    architect1Token = await tokenService.signSessionToken({
      sub: architect1Id,
      jti: session1Id,
      role: 'architect',
      email: 'vikram.cp5@example.com',
      name: 'Ar. Vikram Mehta',
      tokenVersion: 0,
    });
    architect2Token = await tokenService.signSessionToken({
      sub: architect2Id,
      jti: session2Id,
      role: 'architect',
      email: 'priya.cp5@example.com',
      name: 'Ar. Priya Nair',
      tokenVersion: 0,
    });

    const engA1 = await ProjectEngagementModel.create({
      engagementCode: `ENG-${Date.now()}-A1`,
      requestId: crypto.randomUUID(),
      offerId: crypto.randomUUID(),
      offerVersion: 1,
      tenantId: tenantA,
      projectId: projectA1,
      customerUserId,
      architectUserId: architect1Id,
      projectName: 'Mehta Courtyard Residence',
      location: 'Bengaluru, Karnataka',
      propertyType: 'Residential Villa',
      agreedScope: 'Concept through GFC architectural drawings',
      agreedFee: { applicable: true, amount: 450000, currency: 'INR', feeStructure: 'fixed' },
      agreedDeliverables: ['Site Layout', 'Architectural Plans', 'GFC Drawings'],
      agreedTerms: 'Standard architectural services terms',
      estimatedDuration: '8 months',
      status: 'active',
      confirmedAt: new Date(),
    });
    engagementA1Id = String(engA1._id);

    // Separate project in same tenant assigned to architect2
    await ProjectEngagementModel.create({
      engagementCode: `ENG-${Date.now()}-A2`,
      requestId: crypto.randomUUID(),
      offerId: crypto.randomUUID(),
      offerVersion: 1,
      tenantId: tenantA,
      projectId: projectA2,
      customerUserId,
      architectUserId: architect2Id,
      projectName: 'Nair Commercial Loft',
      location: 'Bengaluru, Karnataka',
      propertyType: 'Commercial',
      agreedScope: 'Interior and structural coordination',
      agreedFee: { applicable: true, amount: 300000, currency: 'INR', feeStructure: 'fixed' },
      agreedDeliverables: ['Concept Design'],
      agreedTerms: 'Standard terms',
      estimatedDuration: '4 months',
      status: 'active',
      confirmedAt: new Date(),
    });

    // Separate tenant project assigned to architect2
    await ProjectEngagementModel.create({
      engagementCode: `ENG-${Date.now()}-B1`,
      requestId: crypto.randomUUID(),
      offerId: crypto.randomUUID(),
      offerVersion: 1,
      tenantId: tenantB,
      projectId: projectB1,
      customerUserId,
      architectUserId: architect2Id,
      projectName: 'Tenant B Warehouse',
      location: 'Chennai, Tamil Nadu',
      propertyType: 'Industrial',
      agreedScope: 'Full architectural package',
      agreedFee: { applicable: true, amount: 600000, currency: 'INR', feeStructure: 'fixed' },
      agreedDeliverables: ['Full Drawings'],
      agreedTerms: 'Standard terms',
      estimatedDuration: '10 months',
      status: 'active',
      confirmedAt: new Date(),
    });

    await Promise.all([
      membershipStore.grantMembership({
        tenantId: tenantA,
        projectId: projectA1,
        subject: architect1Id,
        permissions: ['project:read', 'project:engagement:read', 'project:deliverables:read'],
      }),
      membershipStore.grantMembership({
        tenantId: tenantA,
        projectId: projectA2,
        subject: architect2Id,
        permissions: ['project:read', 'project:engagement:read'],
      }),
      membershipStore.grantMembership({
        tenantId: tenantB,
        projectId: projectB1,
        subject: architect2Id,
        permissions: ['project:read', 'project:engagement:read'],
      }),
    ]);
  });

  it('returns fail-closed 404 PROJECT_BRIEF_NOT_FOUND in default wiring when unmapped and 503 when R01 adapter is explicitly unavailable', async () => {
    const defaultApp = createApp();
    const unmappedRes = await request(defaultApp)
      .get(`/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review`)
      .set('Authorization', `Bearer ${architect1Token}`);

    expect(unmappedRes.status).toBe(404);
    expect(unmappedRes.body.code).toBe('PROJECT_BRIEF_NOT_FOUND');

    const unavailableApp = createApp({
      projectBriefReadPort: new CanonicalProjectBriefUnavailableAdapter(),
    });
    const res = await request(unavailableApp)
      .get(`/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review`)
      .set('Authorization', `Bearer ${architect1Token}`);

    expect(res.status).toBe(503);
    expect(res.body.code).toBe('R01_PROJECT_REQUIREMENTS_UNAVAILABLE');
    expect(res.body.details?.integrationBlocker?.module).toBe('project-requirements');
    expect(res.body.details?.integrationBlocker?.status).toBe('not-implemented');

    const postRes = await request(unavailableApp)
      .post(
        `/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review/observations`
      )
      .set('Authorization', `Bearer ${architect1Token}`)
      .send({
        reviewedBriefVersion: 1,
        observationType: 'clarification_request',
        targetSection: 'plot',
        summary: 'Need plot setbacks clarification',
        details: 'Attempted while canonical R01 brief is unavailable.',
      });

    expect(postRes.status).toBe(503);
    expect(postRes.body.code).toBe('R01_PROJECT_REQUIREMENTS_UNAVAILABLE');

    const audits = await SelectionAuditModel.find({ tenantId: tenantA, projectId: projectA1 }).lean();
    expect(audits.some((a) => a.action === 'requirements_review_viewed')).toBe(true);
  });

  it('enforces RBAC, active engagement, cross-project/cross-tenant isolation, versioned observations, read-only canonical protection, audit logs, and customer notifications via ProjectBriefReadPort', async () => {
    const canonicalSnapshot: CanonicalProjectBriefSnapshot = {
      tenantId: tenantA,
      projectId: projectA1,
      briefId: 'BRIEF-2026-001',
      currentVersion: 2,
      customerApprovalStatus: 'approved',
      approvedAt: new Date('2026-12-10T10:00:00Z').toISOString(),
      projectName: 'Mehta Courtyard Residence',
      propertyAddress: {
        addressLine1: 'Plot 42, Indiranagar 12th Main',
        city: 'Bengaluru',
        district: 'Bengaluru Urban',
        state: 'Karnataka',
        postalCode: '560038',
        country: 'India',
      },
      plot: {
        shape: 'rectangular',
        dimensions: { length: 60, width: 40, unit: 'ft' },
        area: { value: 2400, unit: 'sq_ft' },
        roadFacing: 'East',
        setbacks: 'Front 3m, Sides 1.5m',
      },
      propertyType: 'Residential',
      intendedUse: 'Primary single-family residence',
      ownershipReadiness: {
        ownershipType: 'joint_ownership',
        verificationStatus: 'verified',
        coOwnersApplicable: true,
        coOwnerCount: 2,
        coOwnerVerificationStatus: 'verified',
        readinessSummary: 'Primary owner and 1 co-owner verified; title readiness confirmed.',
      },
      constructionRequirements: {
        summary: 'G+1 sustainable RCC frame residence with central courtyard',
        constructionType: 'new_build',
        floorsPlanned: 2,
        builtUpAreaTarget: { value: 3100, unit: 'sq_ft' },
        structuralPreferences: ['RCC framed', 'Rainwater harvesting sump'],
      },
      architecturalPreferences: {
        stylePreferences: ['Tropical Modernism', 'Exposed brick'],
        amenities: ['Home Office', 'Solar Rooftop Provision', 'EV Charger'],
        functionalRequirements: ['3 Bedrooms', 'Double-height Living', 'Utility Courtyard'],
      },
      estimatedBudget: {
        minAmount: 8500000,
        maxAmount: 10500000,
        currency: 'INR',
        notes: 'Excluding interior loose furniture',
      },
      expectedTimeline: {
        targetStartWindow: 'Q1 2027',
        expectedDuration: '14 months',
      },
      supportingDocuments: [
        {
          documentId: 'doc-survey-1',
          title: 'Topographic Site Survey',
          category: 'survey_plan',
          mimeType: 'application/pdf',
          sizeBytes: 20480,
          uploadedAt: new Date('2026-12-09T09:00:00Z').toISOString(),
          requiredPermission: 'project:read',
          accessibleToArchitect: true,
        },
        {
          documentId: 'doc-deed-sensitive',
          title: 'Raw Registered Sale Deed & Owner PAN',
          category: 'sensitive_ownership_deed',
          mimeType: 'application/pdf',
          sizeBytes: 51200,
          uploadedAt: new Date('2026-12-09T09:00:00Z').toISOString(),
          requiredPermission: 'project:ownership:sensitive',
          accessibleToArchitect: true, // adapter flagged true; service MUST still enforce RBAC!
        },
      ],
      customerResponses: [
        {
          responseId: 'RESP-1',
          briefVersionAtResponse: 1,
          resultingBriefVersion: 2,
          respondedByUserId: customerUserId,
          respondedAt: new Date('2026-12-10T09:30:00Z').toISOString(),
          message: 'Updated plot setbacks and confirmed EV charger provision in v2.',
          revisedFields: ['plot.setbacks', 'architecturalPreferences.amenities'],
        },
      ],
      versionHistory: [
        {
          version: 1,
          updatedAt: new Date('2026-12-08T10:00:00Z').toISOString(),
          updatedByUserId: customerUserId,
          changeSummary: 'Initial brief submission',
          customerApprovalStatus: 'revision_requested',
        },
        {
          version: 2,
          updatedAt: new Date('2026-12-10T10:00:00Z').toISOString(),
          updatedByUserId: customerUserId,
          changeSummary: 'Added setback measurements and EV provision',
          customerApprovalStatus: 'approved',
        },
      ],
      lastUpdatedAt: new Date('2026-12-10T10:00:00Z').toISOString(),
    };

    const app = createApp({
      projectBriefReadPort: new ContractBriefTestPort(
        new Map([[`${tenantA}:${projectA1}`, canonicalSnapshot]])
      ),
    });

    // 1. Assigned architect with active engagement + valid membership succeeds
    const okRes = await request(app)
      .get(`/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review`)
      .set('Authorization', `Bearer ${architect1Token}`);

    expect(okRes.status).toBe(200);
    expect(okRes.body.brief.projectName).toBe('Mehta Courtyard Residence');
    expect(okRes.body.brief.plot.area.value).toBe(2400);
    expect(okRes.body.brief.plot.area.unit).toBe('sq_ft');
    expect(okRes.body.brief.ownershipReadiness.coOwnerVerificationStatus).toBe('verified');
    expect(okRes.body.readOnlyProtections).toEqual({
      canModifyRequirements: false,
      canModifyOwnershipVerification: false,
      canModifyCustomerApprovalStatus: false,
    });

    // Supporting document RBAC filtering (doc-deed-sensitive blocked!)
    const surveyDoc = okRes.body.brief.supportingDocuments.find(
      (d: { documentId: string }) => d.documentId === 'doc-survey-1'
    );
    const sensitiveDoc = okRes.body.brief.supportingDocuments.find(
      (d: { documentId: string }) => d.documentId === 'doc-deed-sensitive'
    );
    expect(surveyDoc.accessibleToArchitect).toBe(true);
    expect(surveyDoc.downloadPath).toBeTruthy();
    expect(sensitiveDoc.accessibleToArchitect).toBe(false);
    expect(sensitiveDoc.downloadPath).toBeUndefined();

    // Permitted supporting document download works and records audit
    const dlOk = await request(app)
      .get(
        `/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review/documents/doc-survey-1/download`
      )
      .set('Authorization', `Bearer ${architect1Token}`);
    expect(dlOk.status).toBe(200);

    // Restricted document download denied with 403
    const dlDenied = await request(app)
      .get(
        `/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review/documents/doc-deed-sensitive/download`
      )
      .set('Authorization', `Bearer ${architect1Token}`);
    expect(dlDenied.status).toBe(403);

    // 2. Cross-project and cross-tenant isolation
    const crossProj = await request(app)
      .get(`/api/v1/architect/tenants/${tenantA}/projects/${projectA2}/requirements-review`)
      .set('Authorization', `Bearer ${architect1Token}`);
    expect(crossProj.status).toBe(403);

    const crossTenant = await request(app)
      .get(`/api/v1/architect/tenants/${tenantB}/projects/${projectB1}/requirements-review`)
      .set('Authorization', `Bearer ${architect1Token}`);
    expect(crossTenant.status).toBe(403);

    // Unassigned architect2 trying to access tenantA/projectA1 is blocked
    const unassignedArch = await request(app)
      .get(`/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review`)
      .set('Authorization', `Bearer ${architect2Token}`);
    expect(unassignedArch.status).toBe(403);

    // 3. Stale version mismatch rejected (must match exact reviewedBriefVersion)
    const staleObs = await request(app)
      .post(
        `/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review/observations`
      )
      .set('Authorization', `Bearer ${architect1Token}`)
      .send({
        reviewedBriefVersion: 1,
        observationType: 'clarification_request',
        targetSection: 'plot',
        summary: 'Confirm east road width',
        details: 'Need exact width of abutting road for setback compliance.',
      });
    expect(staleObs.status).toBe(409);
    expect(staleObs.body.code).toBe('BRIEF_VERSION_MISMATCH');

    // 4. Valid observation + correction request pinned to v2 persists & notifies customer
    const correctionRes = await request(app)
      .post(
        `/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review/observations`
      )
      .set('Authorization', `Bearer ${architect1Token}`)
      .send({
        reviewedBriefVersion: 2,
        observationType: 'correction_request',
        targetSection: 'plot',
        missingFields: ['plot.roadFacingWidth'],
        summary: 'Add exact abutting road width for setback verification',
        details: 'Municipal FAR calculation requires exact road width alongside the East boundary.',
        requestedCorrection: 'Please confirm the abutting road width in meters or feet in R01.',
      });
    expect(correctionRes.status).toBe(201);
    expect(correctionRes.body.observation.reviewedBriefVersion).toBe(2);

    const savedObs = await RequirementsReviewObservationModel.find({
      tenantId: tenantA,
      projectId: projectA1,
    }).lean();
    expect(savedObs).toHaveLength(1);
    expect(savedObs[0].reviewedBriefVersion).toBe(2);

    const customerNotifs = await SelectionNotificationModel.find({
      recipientUserId: customerUserId,
      type: 'REQUIREMENTS_CORRECTION_REQUESTED',
    }).lean();
    expect(customerNotifs).toHaveLength(1);

    // 5. Read-only protections: direct mutation of brief/ownership/approval status blocked
    const mutateBrief = await request(app)
      .put(`/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review/brief`)
      .set('Authorization', `Bearer ${architect1Token}`)
      .send({ propertyType: 'Commercial' });
    expect(mutateBrief.status).toBe(403);
    expect(mutateBrief.body.code).toBe('READ_ONLY_CANONICAL_FIELD');

    const mutateStatusViaObs = await request(app)
      .post(
        `/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review/observations`
      )
      .set('Authorization', `Bearer ${architect1Token}`)
      .send({
        reviewedBriefVersion: 2,
        observationType: 'observation',
        targetSection: 'general',
        summary: 'Attempting illicit status override',
        details: 'Testing read-only enforcement on customerApprovalStatus.',
        customerApprovalStatus: 'revision_requested',
      });
    expect(mutateStatusViaObs.status).toBe(403);
    expect(mutateStatusViaObs.body.code).toBe('READ_ONLY_CANONICAL_FIELD');

    // 6. Access revoked immediately when engagement is terminated/replaced
    await ProjectEngagementModel.findByIdAndUpdate(engagementA1Id, {
      $set: { status: 'terminated', terminationOrReplacementReason: 'Governance test termination' },
    });
    const afterTerminationWithoutRevoke = await request(app)
      .get(`/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review`)
      .set('Authorization', `Bearer ${architect1Token}`);
    expect(afterTerminationWithoutRevoke.status).toBe(403);

    await membershipStore.revokeMembership({
      tenantId: tenantA,
      projectId: projectA1,
      subject: architect1Id,
    });
    const afterRevoke = await request(app)
      .get(`/api/v1/architect/tenants/${tenantA}/projects/${projectA1}/requirements-review`)
      .set('Authorization', `Bearer ${architect1Token}`);
    expect(afterRevoke.status).toBe(403);

    // Confirm persisted activity logs recorded review, document download, mutation block, and denial
    const audits = await SelectionAuditModel.find({ tenantId: tenantA, projectId: projectA1 }).lean();
    const actions = new Set(audits.map((a) => a.action));
    expect(actions.has('requirements_review_viewed')).toBe(true);
    expect(actions.has('requirements_document_reviewed')).toBe(true);
    expect(actions.has('requirements_correction_requested')).toBe(true);
    expect(actions.has('requirements_mutation_blocked')).toBe(true);
    expect(actions.has('requirements_access_denied')).toBe(true);
  });
});

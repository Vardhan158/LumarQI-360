import crypto from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import {
  EngagementOfferModel,
  ProjectEngagementModel,
  ProjectRequestModel,
  ReplacementRequestModel,
  RequirementsReviewObservationModel,
  SelectionAuditModel,
  SelectionNotificationModel,
} from '../src/modules/architect-selection/index.js';
import {
  JoseTokenService,
  ScryptPasswordHasher,
} from '../src/modules/auth/infrastructure/authUtils.js';
import { SessionModel, UserModel } from '../src/modules/auth/index.js';
import { CustomerProject } from '../src/modules/customer/index.js';
import {
  ArchitectProfileModel,
  CredentialDocumentModel,
  EligibilityPolicyModel,
} from '../src/modules/onboarding/index.js';
import {
  defaultProjectRequirementsFacade,
  ProjectScopeMappingModel,
} from '../src/modules/project-requirements/index.js';
import { Membership } from '../src/shared/persistence/records.js';

function buildIsolatedTestDbUri(baseUri: string, dbName: string): string {
  const url = new URL(baseUri);
  url.pathname = `/${dbName}`;
  return url.toString();
}

const TEST_DB_NAME = `canonical_r02_cp5_${Date.now()}`;
const tokenService = new JoseTokenService();
const passwordHasher = new ScryptPasswordHasher();

const SAMPLE_PDF_BUFFER = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF',
  'utf8'
);

async function createUserAndToken(params: {
  name: string;
  email: string;
  role: 'client' | 'architect' | 'admin';
  mobileNumber: string;
}) {
  const password = await passwordHasher.hash('SecurePass123!');
  const user = await UserModel.create({
    name: params.name,
    email: params.email,
    mobileNumber: params.mobileNumber,
    role: params.role,
    password,
    authProvider: 'local',
    emailVerified: true,
    mobileVerified: true,
    status: 'active',
  });
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await SessionModel.create({
    sessionId,
    userId: user._id.toString(),
    tokenVersion: 0,
    expiresAt,
  });
  const token = await tokenService.signSessionToken({
    sub: user._id.toString(),
    jti: sessionId,
    role: params.role,
    email: params.email,
    name: params.name,
    tokenVersion: 0,
  });
  return { userId: user._id.toString(), token };
}

async function seedVerifiedArchitectProfile(userId: string, fullName: string) {
  const profile = await ArchitectProfileModel.create({
    userId,
    credentialStatus: 'verified',
    licenseApplicable: true,
    licenseNumber: `COA-${userId.slice(-6).toUpperCase()}`,
    licensingAuthority: 'Council of Architecture India',
    licenseIssueDate: '2018-01-15',
    licenseExpiryDate: '2029-12-31',
    headline: `${fullName} — Principal Architect`,
    bio: 'Sustainable residential and commercial design studio.',
    yearsOfExperience: 9,
    specializations: ['Residential', 'Sustainable'],
    education: [
      {
        id: crypto.randomUUID(),
        degree: 'B.Arch',
        institution: 'SPA Delhi',
        fieldOfStudy: 'Architecture',
        graduationYear: 2016,
      },
    ],
    firmDetails: {
      firmName: `${fullName} Studio`,
      roleInFirm: 'Principal Architect',
    },
    serviceLocations: [
      {
        city: 'Bengaluru',
        state: 'Karnataka',
        country: 'India',
        serviceRadiusKm: 150,
        remoteAvailable: true,
      },
    ],
    portfolioProjects: [
      {
        id: crypto.randomUUID(),
        title: 'Terracotta Courtyard Villa',
        category: 'Residential Villa',
        location: 'Bengaluru',
        completionYear: 2024,
        areaSqFt: 3200,
        summary: 'Passive-cooled courtyard home.',
      },
    ],
    availability: {
      status: 'available',
      maxConcurrentProjects: 5,
      consultationModes: ['in_person', 'video'],
    },
    completionPercentage: 100,
    submittedRevisionNumber: 1,
    verifiedAt: new Date(),
  });

  await CredentialDocumentModel.create({
    architectUserId: userId,
    profileId: profile._id.toString(),
    category: 'license_certificate',
    title: 'COA Registration Certificate',
    originalFileName: 'coa-license.pdf',
    storageKey: `test-coa-${userId}.pdf`,
    mimeType: 'application/pdf',
    sizeBytes: SAMPLE_PDF_BUFFER.length,
    sha256: crypto.createHash('sha256').update(SAMPLE_PDF_BUFFER).digest('hex'),
    issueDate: '2018-01-15',
    expiryDate: '2029-12-31',
    uploadedBy: userId,
    uploadedAt: new Date(),
  });
}

function makeProjectPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Mehta Courtyard Residence',
    propertyType: 'Residential Villa',
    intendedUse: 'Residential',
    ownershipType: 'Joint Ownership',
    address: {
      addressLine1: 'Plot 42, Indiranagar 12th Main',
      addressLine2: 'HAL 2nd Stage',
      country: 'IN',
      stateProvince: 'Karnataka',
      city: 'Bengaluru',
      postalCode: '560038',
    },
    plotShape: 'Rectangular',
    plotLength: 60,
    plotWidth: 40,
    dimensionUnit: 'Feet',
    totalPlotArea: 2400,
    areaUnit: 'Square Feet',
    totalBudget: 6500000,
    currency: 'INR',
    expectedStartDate: '2027-02-01',
    expectedCompletionDate: '2028-04-30',
    targetTimeline: '15 months',
    projectDescription: 'G+1 sustainable RCC residence with central skylight courtyard.',
    projectObjectives: 'Passive natural cooling, solar rooftop readiness, and multi-generational living.',
    numberOfFloors: 2,
    roomRequirements: ['Living Courtyard', '3 Bedrooms', 'Home Studio'],
    architectureTheme: 'Tropical Modernism',
    architecturalPreferences: 'Exposed brick accents and timber louvers',
    structuralRequirements: 'G+1 RCC frame with seismic zone-II compliance',
    materialPreferences: ['Fly-ash bricks', 'Low-VOC lime plaster'],
    amenities: ['Rainwater Harvesting', 'Solar Rooftop', 'EV Charging Bay'],
    interiorDesignRequirements: 'Open kitchen dining spine overlooking courtyard',
    accessibilityRequirements: 'Step-free ground floor bedroom and 1000mm doorways',
    additionalRequirementsNotes: 'Preserve existing neem tree on north-east corner.',
    ...overrides,
  };
}

describe('Canonical R01 + R02 Checkpoint 5 Integration', () => {
  const testDbUri = buildIsolatedTestDbUri(config.MONGO_URI, TEST_DB_NAME);

  beforeAll(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    await mongoose.connect(testDbUri, { autoIndex: false });
    await Promise.all(
      [
        UserModel,
        SessionModel,
        ArchitectProfileModel,
        CredentialDocumentModel,
        EligibilityPolicyModel,
        CustomerProject,
        ProjectScopeMappingModel,
        ProjectRequestModel,
        EngagementOfferModel,
        ProjectEngagementModel,
        ReplacementRequestModel,
        RequirementsReviewObservationModel,
        SelectionAuditModel,
        SelectionNotificationModel,
        Membership,
      ].map(async (model) => {
        await model.createCollection();
        await model.createIndexes();
      })
    );
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  }, 20000);

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      SessionModel.deleteMany({}),
      ArchitectProfileModel.deleteMany({}),
      CredentialDocumentModel.deleteMany({}),
      EligibilityPolicyModel.deleteMany({}),
      CustomerProject.deleteMany({}),
      ProjectScopeMappingModel.deleteMany({}),
      ProjectRequestModel.deleteMany({}),
      EngagementOfferModel.deleteMany({}),
      ProjectEngagementModel.deleteMany({}),
      ReplacementRequestModel.deleteMany({}),
      RequirementsReviewObservationModel.deleteMany({}),
      SelectionAuditModel.deleteMany({}),
      SelectionNotificationModel.deleteMany({}),
      Membership.deleteMany({}),
    ]);
    await EligibilityPolicyModel.create({
      policyKey: 'default',
      version: 1,
      requireVerifiedCredentials: true,
      requireActiveAccount: true,
      requireValidLicenseWhenApplicable: true,
      allowEngagementWithExpiredCredentials: false,
      minimumCompletionPercentage: 80,
    });
  }, 15000);

  it(
    'reports project-requirements as implemented, preserves feasibility reviewer isolation, executes full canonical brief review, protects sensitive ownership docs, and supports customer clarification revisions',
    async () => {
    const app = createApp();

    const customer = await createUserAndToken({
      name: 'Aarav Mehta',
      email: 'aarav.canonical@example.com',
      role: 'client',
      mobileNumber: '9800010001',
    });
    const architect1 = await createUserAndToken({
      name: 'Kavya Nair',
      email: 'kavya.architect@example.com',
      role: 'architect',
      mobileNumber: '9800010002',
    });
    const feasibilityReviewer = await createUserAndToken({
      name: 'Rohan Kulkarni',
      email: 'rohan.reviewer@example.com',
      role: 'architect',
      mobileNumber: '9800010003',
    });
    const admin = await createUserAndToken({
      name: 'Platform Admin',
      email: 'admin.canonical@example.com',
      role: 'admin',
      mobileNumber: '9800010004',
    });

    await Promise.all([
      seedVerifiedArchitectProfile(architect1.userId, 'Kavya Nair'),
      seedVerifiedArchitectProfile(feasibilityReviewer.userId, 'Rohan Kulkarni'),
    ]);

    // 1. Modules endpoint reports project-requirements implemented
    const modulesRes = await request(app)
      .get('/api/v1/modules')
      .set('Authorization', `Bearer ${customer.token}`);
    expect(modulesRes.status).toBe(200);
    const prModule = (modulesRes.body as Array<{ name: string; status: string }>).find(
      (m) => m.name === 'project-requirements'
    );
    expect(prModule?.status).toBe('implemented');

    // 2. Customer creates canonical R01 CustomerProject
    const createProjectRes = await request(app)
      .post('/api/v1/customer/projects')
      .set('Authorization', `Bearer ${customer.token}`)
      .set('Idempotency-Key', `idem-canonical-${Date.now()}`)
      .send(makeProjectPayload());
    expect(createProjectRes.status).toBe(201);
    const customerProjectId = String(createProjectRes.body.data._id);
    expect(createProjectRes.body.data.requirementsVersion).toBe(1);

    // 3. Customer adds co-owner and uploads primary Title Deed + Co-owner Authorization + Architectural PDF
    const addCoOwnerRes = await request(app)
      .post(`/api/v1/customer/projects/${customerProjectId}/co-owners`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({
        fullName: 'Meera Mehta',
        relationshipToProperty: 'Spouse',
        emailAddress: 'meera.coowner@example.com',
        mobileNumber: '9800010099',
        ownershipShare: 50,
      });
    expect(addCoOwnerRes.status).toBe(201);
    const coOwnerId = String(addCoOwnerRes.body.data.coOwners[0].id);

    const uploadPrimaryRes = await request(app)
      .post(`/api/v1/customer/projects/${customerProjectId}/ownership-documents`)
      .set('Authorization', `Bearer ${customer.token}`)
      .field('documentType', 'Title Deed')
      .attach('files', SAMPLE_PDF_BUFFER, {
        filename: 'title-deed-sensitive.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadPrimaryRes.status).toBe(201);
    const primaryOwnershipDocId = String(uploadPrimaryRes.body.data.ownershipDocuments[0].id);

    const uploadCoOwnerDocRes = await request(app)
      .post(`/api/v1/customer/projects/${customerProjectId}/ownership-documents`)
      .set('Authorization', `Bearer ${customer.token}`)
      .field('documentType', 'Co-owner Consent/Authorization')
      .field('coOwnerId', coOwnerId)
      .attach('files', SAMPLE_PDF_BUFFER, {
        filename: 'coowner-consent-private.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadCoOwnerDocRes.status).toBe(201);
    const coOwnerDocId = String(uploadCoOwnerDocRes.body.data.ownershipDocuments[1].id);

    const uploadReqDocRes = await request(app)
      .post(`/api/v1/customer/projects/${customerProjectId}/requirement-documents`)
      .set('Authorization', `Bearer ${customer.token}`)
      .field('category', 'Architecture')
      .attach('files', SAMPLE_PDF_BUFFER, {
        filename: 'courtyard-sketch-brief.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadReqDocRes.status).toBe(201);
    const reqDocId = String(uploadReqDocRes.body.data.projectRequirementDocuments[0].id);
    expect(uploadReqDocRes.body.data.requirementsVersion).toBe(2);

    // 4. Admin verifies both ownership docs, customer submits for feasibility
    for (const docId of [primaryOwnershipDocId, coOwnerDocId]) {
      const reviewRes = await request(app)
        .patch(
          `/api/v1/customer/projects/${customerProjectId}/ownership-documents/${docId}/review`
        )
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ decision: 'Verified', remarks: 'Authentic verified deed' });
      expect(reviewRes.status).toBe(200);
    }

    const submitFeasRes = await request(app)
      .post(`/api/v1/customer/projects/${customerProjectId}/submit-feasibility`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({});
    expect(submitFeasRes.status).toBe(200);

    // 5. Admin assigns feasibilityReviewer -> MUST NOT grant Membership or CP5 project:read
    const assignFeasRes = await request(app)
      .post(`/api/v1/customer/projects/${customerProjectId}/feasibility-review/assign`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ architectId: feasibilityReviewer.userId });
    expect(assignFeasRes.status).toBe(200);

    const reviewerMemberships = await Membership.find({
      subject: feasibilityReviewer.userId,
    }).lean();
    expect(reviewerMemberships).toHaveLength(0);

    const decideFeasRes = await request(app)
      .post(`/api/v1/customer/projects/${customerProjectId}/feasibility-review`)
      .set('Authorization', `Bearer ${feasibilityReviewer.token}`)
      .send({
        outcome: 'feasible',
        remarks: 'Plot setbacks and structural envelope verified feasible.',
      });
    expect(decideFeasRes.status).toBe(200);

    const scopeVersion = String(decideFeasRes.body.data.scopeVersion);
    const approveScopeRes = await request(app)
      .post(`/api/v1/customer/projects/${customerProjectId}/scope-approve`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ scopeVersion });
    expect(approveScopeRes.status).toBe(200);
    expect(approveScopeRes.body.data.scopeApproved).toBe(true);

    // 6. Customer selects verified Architect 1 directly from canonical CustomerProject (without duplicate brief)
    const createReqRes = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send({
        architectUserId: architect1.userId,
        customerProjectId,
      });
    expect(createReqRes.status).toBe(201);
    const requestId = String(createReqRes.body.request.id);
    const tenantId = String(createReqRes.body.request.tenantId);
    const projectId = String(createReqRes.body.request.projectId);
    expect(createReqRes.body.request.customerProjectId).toBe(customerProjectId);
    expect(createReqRes.body.request.projectName).toBe('Mehta Courtyard Residence');

    // Verify persistent ObjectId <-> UUID scope mapping and zero duplicate CustomerProject
    const mapping = await ProjectScopeMappingModel.findOne({ customerProjectId }).lean();
    expect(mapping).toBeTruthy();
    expect(mapping?.tenantId).toBe(tenantId);
    expect(mapping?.projectId).toBe(projectId);
    expect(await CustomerProject.countDocuments({})).toBe(1);

    // Feasibility reviewer is STILL blocked with 403 on CP5 requirements review even after mapping exists
    const reviewerCp5Res = await request(app)
      .get(`/api/v1/architect/tenants/${tenantId}/projects/${projectId}/requirements-review`)
      .set('Authorization', `Bearer ${feasibilityReviewer.token}`);
    expect(reviewerCp5Res.status).toBe(403);

    // 7. Architect 1 accepts request, submits offer, customer accepts offer -> engagement active + selectedArchitectId synced
    const acceptReqRes = await request(app)
      .post(`/api/v1/architect/project-requests/${requestId}/accept`)
      .set('Authorization', `Bearer ${architect1.token}`)
      .send({});
    expect(acceptReqRes.status).toBe(200);

    const submitOfferRes = await request(app)
      .post(`/api/v1/architect/project-requests/${requestId}/offers`)
      .set('Authorization', `Bearer ${architect1.token}`)
      .send({
        projectReference: 'MCR-2026-01',
        proposedServiceScope: 'Full architectural concept, municipal sanction drawings, and GFC package.',
        professionalFee: {
          applicable: true,
          amount: 480000,
          currency: 'INR',
          feeStructure: 'milestone_based',
        },
        estimatedDuration: '14 months',
        deliverables: ['Concept Package', 'GFC Drawings'],
        engagementTerms: 'Standard COA milestone deliverables and design review cadence.',
        validUntil: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      });
    expect(submitOfferRes.status).toBe(201);
    const offerId = String(submitOfferRes.body.offer.id);

    const acceptOfferRes = await request(app)
      .post(`/api/v1/customer/project-requests/${requestId}/offers/${offerId}/accept`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({});
    expect(acceptOfferRes.status).toBe(200);
    const engagementId = String(acceptOfferRes.body.engagement.id);

    const updatedCustomerProject = await CustomerProject.findById(customerProjectId).lean();
    expect(updatedCustomerProject?.selectedArchitectId).toBe(architect1.userId);

    // 8. Engaged Architect 1 accesses CP5 workspace & sees canonical brief + aggregated ownership readiness (no raw ownership docs)
    const cp5Res = await request(app)
      .get(`/api/v1/architect/tenants/${tenantId}/projects/${projectId}/requirements-review`)
      .set('Authorization', `Bearer ${architect1.token}`);
    expect(cp5Res.status).toBe(200);
    const brief = cp5Res.body.brief;
    expect(brief.currentVersion).toBe(2);
    expect(brief.customerApprovalStatus).toBe('approved');
    expect(brief.propertyAddress.city).toBe('Bengaluru');
    expect(brief.propertyAddress.postalCode).toBe('560038');
    expect(brief.plot.shape).toBe('Rectangular');
    expect(brief.plot.dimensions).toEqual({ length: 60, width: 40, unit: 'Feet' });
    expect(brief.plot.area).toEqual({ value: 2400, unit: 'Square Feet' });
    expect(brief.ownershipReadiness.ownershipType).toBe('Joint Ownership');
    expect(brief.ownershipReadiness.verificationStatus).toBe('verified');
    expect(brief.ownershipReadiness.coOwnerVerificationStatus).toBe('verified');
    expect(brief.architecturalPreferences.amenities).toContain('Rainwater Harvesting');
    expect(brief.estimatedBudget.minAmount).toBe(6500000);
    expect(brief.estimatedBudget.maxAmount).toBe(6500000);
    expect(brief.estimatedBudget.currency).toBe('INR');

    // Sensitive ownership documents MUST NOT appear in supportingDocuments and download MUST return 403
    const supportingIds = (brief.supportingDocuments as Array<{ documentId: string }>).map(
      (d) => d.documentId
    );
    expect(supportingIds).toContain(reqDocId);
    expect(supportingIds).not.toContain(primaryOwnershipDocId);
    expect(supportingIds).not.toContain(coOwnerDocId);

    const reqDocDownloadRes = await request(app)
      .get(
        `/api/v1/architect/tenants/${tenantId}/projects/${projectId}/requirements-review/documents/${reqDocId}/download`
      )
      .set('Authorization', `Bearer ${architect1.token}`);
    expect(reqDocDownloadRes.status).toBe(200);
    expect(Buffer.from(reqDocDownloadRes.body).toString('utf8')).toContain('%PDF-1.4');

    // HTTP endpoint returns 404 (not in architect's supportingDocuments) AND facade directly guards with 403
    const sensitiveDocDownloadRes = await request(app)
      .get(
        `/api/v1/architect/tenants/${tenantId}/projects/${projectId}/requirements-review/documents/${primaryOwnershipDocId}/download`
      )
      .set('Authorization', `Bearer ${architect1.token}`);
    expect(sensitiveDocDownloadRes.status).toBe(404);
    expect(sensitiveDocDownloadRes.body.code).toBe('DOCUMENT_NOT_FOUND');

    await expect(
      defaultProjectRequirementsFacade.getSupportingDocumentContent({
        tenantId,
        projectId,
        documentId: primaryOwnershipDocId,
        architectPermissions: ['project:read'],
      })
    ).rejects.toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN_DOCUMENT_ACCESS',
    });

    // 9. Bidirectional Clarification & Brief Revision Loop (v2 -> v3)
    const obsRes = await request(app)
      .post(
        `/api/v1/architect/tenants/${tenantId}/projects/${projectId}/requirements-review/observations`
      )
      .set('Authorization', `Bearer ${architect1.token}`)
      .send({
        reviewedBriefVersion: 2,
        observationType: 'clarification_request',
        targetSection: 'architectural_preferences',
        missingFields: ['rainwaterTankCapacity', 'solarBatteryProvision'],
        summary: 'Confirm rainwater sump capacity and solar inverter alcove',
        details: 'Please confirm underground sump volume and whether rooftop includes battery backup.',
        requestedCorrection: 'Update architectural preferences and amenities with sump capacity.',
      });
    expect(obsRes.status).toBe(201);
    const observationId = String(obsRes.body.observation.id);

    const custObsRes = await request(app)
      .get(`/api/v1/customer/engagements/${engagementId}/requirements-observations`)
      .set('Authorization', `Bearer ${customer.token}`);
    expect(custObsRes.status).toBe(200);
    expect(custObsRes.body.observations).toHaveLength(1);

    const clarifyRes = await request(app)
      .post(`/api/v1/customer/engagements/${engagementId}/requirements-clarifications`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({
        observationId,
        message: 'Confirmed 10,000L underground rainwater sump and utility alcove for 5kWh inverter.',
        revisions: {
          amenities: ['Rainwater Harvesting (10,000L Sump)', 'Solar Rooftop + Battery', 'EV Charging Bay'],
          architecturalPreferences: 'Exposed brick accents, timber louvers, and dedicated inverter alcove',
          totalBudget: 6800000,
        },
      });
    expect(clarifyRes.status).toBe(201);
    expect(clarifyRes.body.clarification.briefVersionAtResponse).toBe(2);
    expect(clarifyRes.body.clarification.resultingBriefVersion).toBe(3);
    expect(clarifyRes.body.observation.status).toBe('customer_responded');

    const cp5AfterRevision = await request(app)
      .get(`/api/v1/architect/tenants/${tenantId}/projects/${projectId}/requirements-review`)
      .set('Authorization', `Bearer ${architect1.token}`);
    expect(cp5AfterRevision.status).toBe(200);
    expect(cp5AfterRevision.body.brief.currentVersion).toBe(3);
    expect(cp5AfterRevision.body.brief.estimatedBudget.minAmount).toBe(6800000);
    expect(cp5AfterRevision.body.brief.estimatedBudget.maxAmount).toBe(6800000);
    expect(cp5AfterRevision.body.brief.architecturalPreferences.amenities).toContain(
      'Rainwater Harvesting (10,000L Sump)'
    );
    expect(cp5AfterRevision.body.brief.customerResponses).toHaveLength(1);
    expect(cp5AfterRevision.body.brief.customerResponses[0].resultingBriefVersion).toBe(3);
    expect(cp5AfterRevision.body.observations[0].status).toBe('customer_responded');
  },
  45000
);

  it(
    'reconciles a legacy CP4 temporary brief to a canonical R01 CustomerProject preserving tenantId, projectId, engagement, and membership without duplicates',
    async () => {
    const app = createApp();
    const customer = await createUserAndToken({
      name: 'Legacy Customer',
      email: 'legacy.cust@example.com',
      role: 'client',
      mobileNumber: '9800020001',
    });
    const architect = await createUserAndToken({
      name: 'Siddharth Rao',
      email: 'siddharth.arch@example.com',
      role: 'architect',
      mobileNumber: '9800020002',
    });
    await seedVerifiedArchitectProfile(architect.userId, 'Siddharth Rao');

    // Create temporary CP4 brief (no customerProjectId yet)
    const tempReqRes = await request(app)
      .post('/api/v1/customer/project-requests')
      .set('Authorization', `Bearer ${customer.token}`)
      .send({
        architectUserId: architect.userId,
        projectName: 'Temp CP4 Brief Studio',
        location: 'Hyderabad, Telangana',
        propertyType: 'Commercial Office',
        requirements: 'Initial temporary commercial studio brief prior to canonical R01 binding.',
        scope: 'Concept & permit drawings',
        budget: { minAmount: 3000000, maxAmount: 4200000, currency: 'INR' },
        expectedTimeline: '9 months',
      });
    expect(tempReqRes.status).toBe(201);
    const requestId = String(tempReqRes.body.request.id);
    const originalTenantId = String(tempReqRes.body.request.tenantId);
    const originalProjectId = String(tempReqRes.body.request.projectId);

    // Accept request -> submit offer -> accept offer -> active engagement & membership
    await request(app)
      .post(`/api/v1/architect/project-requests/${requestId}/accept`)
      .set('Authorization', `Bearer ${architect.token}`)
      .send({});

    const offerRes = await request(app)
      .post(`/api/v1/architect/project-requests/${requestId}/offers`)
      .set('Authorization', `Bearer ${architect.token}`)
      .send({
        projectReference: 'TMP-2026-09',
        proposedServiceScope: 'Commercial shell and facade design package.',
        professionalFee: { applicable: true, amount: 350000, currency: 'INR', feeStructure: 'fixed' },
        estimatedDuration: '9 months',
        deliverables: ['Facade Package'],
        engagementTerms: 'Milestone terms apply.',
        validUntil: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
      });
    await request(app)
      .post(
        `/api/v1/customer/project-requests/${requestId}/offers/${String(offerRes.body.offer.id)}/accept`
      )
      .set('Authorization', `Bearer ${customer.token}`)
      .send({});

    // Create canonical CustomerProject and reconcile the existing CP4 brief to it
    const canonProjectRes = await request(app)
      .post('/api/v1/customer/projects')
      .set('Authorization', `Bearer ${customer.token}`)
      .set('Idempotency-Key', `idem-reconcile-${Date.now()}`)
      .send(
        makeProjectPayload({
          name: 'Canonical Hyderabad Studio',
          propertyType: 'Commercial Office',
          intendedUse: 'Commercial',
          ownershipType: 'Sole Ownership',
          address: {
            addressLine1: 'Plot 88, Jubilee Hills',
            country: 'IN',
            stateProvince: 'Telangana',
            city: 'Hyderabad',
            postalCode: '500033',
          },
        })
      );
    expect(canonProjectRes.status).toBe(201);
    const canonicalProjectId = String(canonProjectRes.body.data._id);

    const reconcileRes = await request(app)
      .post(`/api/v1/customer/project-requests/${requestId}/reconcile-brief`)
      .set('Authorization', `Bearer ${customer.token}`)
      .send({ customerProjectId: canonicalProjectId });
    expect(reconcileRes.status).toBe(200);
    expect(reconcileRes.body.request.customerProjectId).toBe(canonicalProjectId);
    expect(reconcileRes.body.request.tenantId).toBe(originalTenantId);
    expect(reconcileRes.body.request.projectId).toBe(originalProjectId);

    // Engagement count, Membership count, and CustomerProject count remain 1 (zero duplicates)
    expect(await ProjectEngagementModel.countDocuments({ status: 'active' })).toBe(1);
    expect(await Membership.countDocuments({ projectId: originalProjectId, subject: architect.userId })).toBe(1);
    expect(await CustomerProject.countDocuments({})).toBe(1);

    const reconciledProject = await CustomerProject.findById(canonicalProjectId).lean();
    expect(reconciledProject?.selectedArchitectId).toBe(architect.userId);

    // CP5 now immediately resolves the canonical brief using the preserved (tenantId, projectId)!
    const cp5Res = await request(app)
      .get(
        `/api/v1/architect/tenants/${originalTenantId}/projects/${originalProjectId}/requirements-review`
      )
      .set('Authorization', `Bearer ${architect.token}`);
    expect(cp5Res.status).toBe(200);
    expect(cp5Res.body.brief.projectName).toBe('Canonical Hyderabad Studio');
    expect(cp5Res.body.brief.propertyAddress.city).toBe('Hyderabad');
  },
  45000
);
});

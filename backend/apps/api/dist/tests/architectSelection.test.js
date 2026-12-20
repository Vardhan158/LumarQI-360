import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { CustomerProject } from '../modules/customer/domain/CustomerProject.js';
import { User } from '../modules/auth/domain/User.js';
import { ArchitectProfileModel } from '../modules/onboarding/infrastructure/models/ArchitectProfileModel.js';
import { ProjectEngagementModel } from '../modules/architect-selection/infrastructure/models/ProjectEngagementModel.js';
import { SelectionNotificationModel } from '../modules/architect-selection/infrastructure/models/SelectionNotificationModel.js';
import { SelectionAuditModel } from '../modules/architect-selection/infrastructure/models/SelectionAuditModel.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
let app;
let clientToken;
let architectToken;
let adminToken;
const clientId = '507f1f77bcf86cd799439011';
const architectId = 'arch-1';
const adminId = '507f1f77bcf86cd799439033';
beforeAll(async () => {
    app = (await import('../app.js')).app;
    clientToken = await generateToken({ id: clientId, email: 'client@example.com', name: 'Test Client', role: 'client' });
    architectToken = await generateToken({ id: architectId, email: 'architect@example.com', name: 'Test Architect', role: 'architect' });
    adminToken = await generateToken({ id: adminId, email: 'admin@example.com', name: 'Test Admin', role: 'admin' });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    vi.spyOn(SelectionNotificationModel, 'create').mockResolvedValue({});
    vi.spyOn(SelectionAuditModel, 'create').mockResolvedValue({});
    vi.spyOn(User, 'findById').mockImplementation((id) => ({
        select: vi.fn().mockImplementation(async () => ({
            _id: String(id),
            role: String(id) === adminId ? 'admin' : String(id) === architectId ? 'architect' : 'client',
            status: 'active',
        })),
    }));
});
describe('Checkpoint 4: Architect Selection & Verification Tests', () => {
    it('1. GET /api/v1/customer/eligible-architects returns active verified architects from database', async () => {
        const mockArchitects = [
            { _id: '507f1f77bcf86cd799439099', name: 'Architect Alpha', email: 'alpha@example.com', phone: '+15551112222', status: 'active', isVerified: true, createdAt: new Date() },
        ];
        vi.spyOn(User, 'find').mockReturnValue({
            select: vi.fn().mockReturnValue({
                sort: vi.fn().mockResolvedValue(mockArchitects),
            }),
        });
        vi.spyOn(ArchitectProfileModel, 'find').mockReturnValue({
            select: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue([{ userId: '507f1f77bcf86cd799439099' }]),
            }),
        });
        const res = await request(app)
            .get('/api/v1/customer/eligible-architects')
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(Array.isArray(res.body.data)).toBe(true);
        expect(res.body.data.length).toBe(1);
        expect(res.body.data[0].name).toBe('Architect Alpha');
        expect(res.body.data[0].isVerified).toBe(true);
    });
    it('2. POST /api/v1/customer/projects/:id/select-architect enforces mutual engagement acceptance check', async () => {
        const mockProject = {
            _id: '607f1f77bcf86cd799439008',
            ownerId: clientId,
            scopeApproved: true,
            scopeApprovalStatus: 'approved',
            currentPhase: 'onboarding',
            status: 'active',
            ownershipVerificationStatus: 'Verified',
            ownershipDocuments: [{ id: 'doc-1', verificationStatus: 'Verified' }],
            feasibilityStatus: 'feasible',
            submissionStatus: 'reviewed',
            requirementsVersion: 1,
            submittedRequirementsVersion: 1,
            feasibilityReviewedRequirementsVersion: 1,
            architects: [],
            selectedArchitectId: undefined,
            activityLog: [],
            progressionHolds: [],
            markModified: vi.fn(),
            save: vi.fn().mockResolvedValue(true),
            toObject: function () { return this; },
        };
        vi.spyOn(CustomerProject, 'findOne').mockResolvedValue(mockProject);
        // Direct assignment without mutual engagement acceptance is rejected
        vi.spyOn(ProjectEngagementModel, 'findOne').mockResolvedValue(null);
        const res = await request(app)
            .post('/api/v1/customer/projects/607f1f77bcf86cd799439008/select-architect')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ architectId: 'arch-1' });
        expect(res.status).toBe(409);
        expect(res.body.code).toBe('MUTUAL_ACCEPTANCE_REQUIRED');
    });
    it('3. POST /api/v1/customer/projects/:id/select-architect verifies confirmed mutual engagement', async () => {
        const mockProject = {
            _id: '607f1f77bcf86cd799439008',
            ownerId: clientId,
            scopeApproved: true,
            scopeApprovalStatus: 'approved',
            currentPhase: 'onboarding',
            status: 'active',
            ownershipVerificationStatus: 'Verified',
            ownershipDocuments: [{ id: 'doc-1', verificationStatus: 'Verified' }],
            feasibilityStatus: 'feasible',
            submissionStatus: 'reviewed',
            requirementsVersion: 1,
            submittedRequirementsVersion: 1,
            feasibilityReviewedRequirementsVersion: 1,
            architects: [],
            selectedArchitectId: undefined,
            activityLog: [],
            progressionHolds: [],
            markModified: vi.fn(),
            save: vi.fn().mockResolvedValue(true),
            toObject: function () { return this; },
        };
        const mockEngagement = {
            id: 'eng-1',
            engagementCode: 'ENG-100',
            projectId: '607f1f77bcf86cd799439008',
            customerUserId: clientId,
            architectUserId: 'arch-1',
            status: 'active',
        };
        vi.spyOn(CustomerProject, 'findOne').mockResolvedValue(mockProject);
        vi.spyOn(ProjectEngagementModel, 'findOne').mockResolvedValue(mockEngagement);
        const res = await request(app)
            .post('/api/v1/customer/projects/607f1f77bcf86cd799439008/select-architect')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ architectId: 'arch-1' });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(mockProject.selectedArchitectId).toBe('arch-1');
    });
    it('4. POST /api/v1/customer/projects/:id/select-architect blocks selection before scope approval', async () => {
        const mockUnapprovedProject = {
            _id: '607f1f77bcf86cd799439009',
            ownerId: clientId,
            scopeApproved: false,
            scopeApprovalStatus: 'pending',
            currentPhase: 'onboarding',
            status: 'draft',
            progressionHolds: [],
            markModified: vi.fn(),
            save: vi.fn().mockResolvedValue(true),
            toObject: function () { return this; },
        };
        vi.spyOn(CustomerProject, 'findOne').mockResolvedValue(mockUnapprovedProject);
        const res = await request(app)
            .post('/api/v1/customer/projects/607f1f77bcf86cd799439009/select-architect')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ architectId: 'arch-1' });
        expect(res.status).toBe(409);
        expect(res.body.error).toContain('Project progression is blocked');
    });
    it('5. GET /api/v1/customer/architect-selection/engagements/:id/closure-readiness returns closure verification (ARC-307 - ARC-312)', async () => {
        const mockEngagement = {
            _id: 'eng-100',
            id: 'eng-100',
            engagementCode: 'ENG-100',
            requestId: 'req-1',
            offerId: 'off-1',
            offerVersion: 1,
            tenantId: '507f1f77bcf86cd799439011',
            projectId: '607f1f77bcf86cd799439008',
            customerUserId: clientId,
            architectUserId: architectId,
            projectName: 'Serene Villa',
            location: 'Gachibowli',
            propertyType: 'villa',
            agreedScope: 'Full Architectural Design',
            agreedFee: { applicable: true, amount: 150000, currency: 'INR', feeStructure: 'milestone_based' },
            agreedDeliverables: ['Concept', 'GFC', 'As-Built'],
            agreedTerms: 'Standard Terms',
            estimatedDuration: '6 months',
            status: 'active',
            confirmedAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        vi.spyOn(ProjectEngagementModel, 'findById').mockResolvedValue(mockEngagement);
        const res = await request(app)
            .get('/api/v1/customer/architect-selection/engagements/eng-100/closure-readiness')
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.readiness.isReady).toBe(true);
        expect(res.body.readiness.deliverablesCompleted).toBe(true);
        expect(Array.isArray(res.body.readiness.feeMilestones)).toBe(true);
    });
    it('6. POST /api/v1/architect/selection/engagements/:id/submit-completion submits architect service completion (ARC-313)', async () => {
        const mockEngagement = {
            _id: 'eng-100',
            id: 'eng-100',
            engagementCode: 'ENG-100',
            requestId: 'req-1',
            offerId: 'off-1',
            offerVersion: 1,
            tenantId: '507f1f77bcf86cd799439011',
            projectId: '607f1f77bcf86cd799439008',
            customerUserId: clientId,
            architectUserId: architectId,
            projectName: 'Serene Villa',
            location: 'Gachibowli',
            propertyType: 'villa',
            agreedScope: 'Full Architectural Design',
            agreedFee: { applicable: true, amount: 150000, currency: 'INR' },
            agreedDeliverables: ['Concept', 'GFC'],
            agreedTerms: 'Terms',
            estimatedDuration: '6 months',
            status: 'active',
            confirmedAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        vi.spyOn(ProjectEngagementModel, 'findById').mockResolvedValue(mockEngagement);
        vi.spyOn(ProjectEngagementModel, 'findByIdAndUpdate').mockResolvedValue({
            ...mockEngagement,
            serviceCompletion: {
                submittedAt: new Date(),
                completionReport: 'All architectural blueprints & site inspections completed.',
                deliverablesSummary: ['Concept', 'GFC'],
                warrantyPeriodMonths: 12,
            },
        });
        const res = await request(app)
            .post('/api/v1/architect/selection/engagements/eng-100/submit-completion')
            .set('Authorization', `Bearer ${architectToken}`)
            .send({
            completionReport: 'All architectural blueprints & site inspections completed.',
            deliverablesSummary: ['Concept', 'GFC'],
            warrantyPeriodMonths: 12,
        });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.engagement.serviceCompletion).toBeDefined();
    });
    it('7. POST /api/v1/customer/architect-selection/engagements/:id/confirm-closure confirms closure & archives records (ARC-314 - ARC-316)', async () => {
        const mockEngagement = {
            _id: 'eng-100',
            id: 'eng-100',
            engagementCode: 'ENG-100',
            requestId: 'req-1',
            offerId: 'off-1',
            offerVersion: 1,
            tenantId: '507f1f77bcf86cd799439011',
            projectId: '607f1f77bcf86cd799439008',
            customerUserId: clientId,
            architectUserId: architectId,
            projectName: 'Serene Villa',
            location: 'Gachibowli',
            propertyType: 'villa',
            agreedScope: 'Full Architectural Design',
            agreedFee: { applicable: true, amount: 150000, currency: 'INR' },
            agreedDeliverables: ['Concept', 'GFC'],
            agreedTerms: 'Terms',
            estimatedDuration: '6 months',
            status: 'active',
            serviceCompletion: {
                submittedAt: new Date(),
                completionReport: 'All architectural blueprints completed.',
                deliverablesSummary: ['Concept', 'GFC'],
                warrantyPeriodMonths: 12,
            },
            confirmedAt: new Date(),
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        vi.spyOn(ProjectEngagementModel, 'findById').mockResolvedValue(mockEngagement);
        vi.spyOn(ProjectEngagementModel, 'findByIdAndUpdate').mockResolvedValue({
            ...mockEngagement,
            status: 'archived',
            closureConfirmation: {
                confirmedAt: new Date(),
                rating: 5,
                customerFeedback: 'Outstanding architectural work & coordination.',
                closedBy: clientId,
            },
            archivedAt: new Date(),
        });
        const res = await request(app)
            .post('/api/v1/customer/architect-selection/engagements/eng-100/confirm-closure')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({
            feedback: 'Outstanding architectural work & coordination.',
            rating: 5,
            confirmArchive: true,
        });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.engagement.status).toBe('archived');
    });
    it('8. POST /api/v1/customer/architect-selection/engagements/:id/warranty-queries submits warranty query (ARC-318)', async () => {
        const mockEngagement = {
            _id: 'eng-100',
            id: 'eng-100',
            tenantId: '507f1f77bcf86cd799439011',
            projectId: '607f1f77bcf86cd799439008',
            customerUserId: clientId,
            architectUserId: architectId,
            status: 'archived',
            warrantyQueries: [],
        };
        vi.spyOn(ProjectEngagementModel, 'findById').mockResolvedValue(mockEngagement);
        vi.spyOn(ProjectEngagementModel, 'findByIdAndUpdate').mockResolvedValue({
            ...mockEngagement,
            warrantyQueries: [
                {
                    id: 'WRN-1',
                    submittedBy: clientId,
                    subject: 'Roof Waterproofing Expansion Joint Clarification',
                    description: 'Observation regarding thermal expansion joint membrane layering.',
                    priority: 'high',
                    status: 'open',
                    submittedAt: new Date(),
                    updatedAt: new Date(),
                },
            ],
        });
        const res = await request(app)
            .post('/api/v1/customer/architect-selection/engagements/eng-100/warranty-queries')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({
            subject: 'Roof Waterproofing Expansion Joint Clarification',
            description: 'Observation regarding thermal expansion joint membrane layering.',
            priority: 'high',
        });
        expect(res.status).toBe(201);
        expect(res.body.status).toBe('success');
        expect(res.body.query.subject).toBe('Roof Waterproofing Expansion Joint Clarification');
    });
    it('9. POST /api/v1/admin/selection/backup-recovery/verify returns database backup audit verification (ARC-340)', async () => {
        const res = await request(app)
            .post('/api/v1/admin/selection/backup-recovery/verify')
            .set('Authorization', `Bearer ${adminToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.audit.backupStatus).toBe('verified');
    });
    it('10. Enforces Role-Based Access Control and blocks unauthorized project access (ARC-319, ARC-321)', async () => {
        const mockEngagement = {
            _id: 'eng-999',
            id: 'eng-999',
            customerUserId: 'other-client-id',
            architectUserId: 'other-architect-id',
            status: 'active',
        };
        vi.spyOn(ProjectEngagementModel, 'findById').mockResolvedValue(mockEngagement);
        const res = await request(app)
            .post('/api/v1/customer/architect-selection/engagements/eng-999/confirm-closure')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ feedback: 'Unauthorized attempt', rating: 5 });
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('FORBIDDEN_ENGAGEMENT_ACCESS');
    });
    it('11. Enforces Zod input validation and workflow bypass prevention (ARC-324, ARC-332)', async () => {
        // 1. Rejects invalid rating < 1 or invalid feedback
        const resInvalid = await request(app)
            .post('/api/v1/customer/architect-selection/engagements/eng-100/confirm-closure')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ feedback: 'Too', rating: 10 });
        expect(resInvalid.status).toBe(400);
        expect(resInvalid.body.code).toBe('VALIDATION_ERROR');
        // 2. Blocks confirming closure before architect service completion submission (workflow bypass prevention)
        const mockUncompletedEngagement = {
            _id: 'eng-100',
            id: 'eng-100',
            customerUserId: clientId,
            architectUserId: architectId,
            status: 'active',
            serviceCompletion: undefined,
        };
        vi.spyOn(ProjectEngagementModel, 'findById').mockResolvedValue(mockUncompletedEngagement);
        const resBypass = await request(app)
            .post('/api/v1/customer/architect-selection/engagements/eng-100/confirm-closure')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ feedback: 'Valid closure feedback text', rating: 5 });
        expect(resBypass.status).toBe(400);
        expect(resBypass.body.code).toBe('WORKFLOW_BYPASS_ATTEMPT');
    });
});

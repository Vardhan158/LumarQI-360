import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { CustomerProject } from '../modules/customer/index.js';
import { User } from '../modules/auth/index.js';
import { ProjectEngagementModel } from '../modules/architect-selection/infrastructure/models/ProjectEngagementModel.js';
import { ArchitectProfileModel } from '../modules/onboarding/infrastructure/models/ArchitectProfileModel.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
let app;
let clientToken;
const clientId = '507f1f77bcf86cd799439011';
const adminId = '507f1f77bcf86cd799439033';
beforeAll(async () => {
    app = (await import('../app.js')).app;
    clientToken = await generateToken({ id: clientId, email: 'client@example.com', name: 'Test Client', role: 'client' });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    vi.spyOn(User, 'findById').mockImplementation(((id) => ({
        select: vi.fn().mockImplementation(async () => ({
            _id: String(id),
            role: String(id) === adminId ? 'admin' : 'client',
            status: 'active',
        })),
    })));
});
describe('Checkpoint 4: Architect Selection & Verification Tests', () => {
    it('1. GET /api/v1/customer/eligible-architects returns active verified architects from database', async () => {
        const mockArchitects = [
            { _id: '507f1f77bcf86cd799439099', name: 'Architect Alpha', email: 'alpha@example.com', mobileNumber: '+15551112222', status: 'active', emailVerified: true, createdAt: new Date() },
        ];
        vi.spyOn(User, 'find').mockReturnValue({
            select: vi.fn().mockReturnValue({
                sort: vi.fn().mockResolvedValue(mockArchitects),
            }),
        });
        vi.spyOn(ArchitectProfileModel, 'find').mockReturnValue({
            select: vi.fn().mockResolvedValue([]),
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
});

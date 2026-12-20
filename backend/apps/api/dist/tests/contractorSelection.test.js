import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { CustomerProject } from '../modules/customer/domain/CustomerProject.js';
import { User } from '../modules/auth/domain/User.js';
import { ContractorProjectEngagementModel } from '../modules/contractor-selection/infrastructure/models/ContractorProjectEngagementModel.js';
import { ContractorProfileModel } from '../modules/contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { ContractorCredentialDocumentModel } from '../modules/contractor-selection/infrastructure/models/ContractorCredentialDocumentModel.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
let app;
let clientToken;
let adminToken;
const clientId = '507f1f77bcf86cd799439011';
const adminId = '507f1f77bcf86cd799439033';
beforeAll(async () => {
    app = (await import('../app.js')).app;
    clientToken = await generateToken({ id: clientId, email: 'client@example.com', name: 'Test Client', role: 'client' });
    adminToken = await generateToken({ id: adminId, email: 'admin@example.com', name: 'Test Admin', role: 'admin' });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    vi.spyOn(User, 'findById').mockImplementation((id) => ({
        select: vi.fn().mockImplementation(async () => ({
            _id: String(id),
            role: String(id) === adminId ? 'admin' : 'client',
            status: 'active',
        })),
    }));
});
describe('Checkpoint 5: Contractor Selection & Verification Tests', () => {
    it('1. GET /api/v1/customer/eligible-contractors returns active verified contractors from database', async () => {
        const mockContractorUsers = [
            { _id: '507f1f77bcf86cd799439088', name: 'Contractor Beta', email: 'beta@example.com', phone: '+15559998888', role: 'contractor', status: 'active', isVerified: true, createdAt: new Date() },
        ];
        vi.spyOn(User, 'find').mockReturnValue({
            sort: vi.fn().mockResolvedValue(mockContractorUsers),
        });
        vi.spyOn(ContractorProfileModel, 'find').mockResolvedValue([
            { contractorUserId: '507f1f77bcf86cd799439088', companyName: 'Contractor Beta', specializations: ['Residential'], yearsOfExperience: 5, credentialStatus: 'verified', status: 'verified', serviceRegions: [{ city: 'Bengaluru', country: 'India' }] },
        ]);
        vi.spyOn(ContractorCredentialDocumentModel, 'find').mockResolvedValue([
            { contractorUserId: '507f1f77bcf86cd799439088', category: 'license', verified: true },
            { contractorUserId: '507f1f77bcf86cd799439088', category: 'insurance', verified: true },
        ]);
        const res = await request(app)
            .get('/api/v1/customer/eligible-contractors')
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(Array.isArray(res.body.data)).toBe(true);
        expect(res.body.data.length).toBe(1);
        expect(res.body.data[0].name).toBe('Contractor Beta');
    });
    it('2. POST /api/v1/customer/projects/:id/select-contractor rejects direct assignment without mutual acceptance (Item 057)', async () => {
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
            contractors: [],
            selectedContractorId: undefined,
            activityLog: [],
            progressionHolds: [],
            markModified: vi.fn(),
            save: vi.fn().mockResolvedValue(true),
            toObject: function () { return this; },
        };
        vi.spyOn(CustomerProject, 'findOne').mockResolvedValue(mockProject);
        vi.spyOn(ContractorProjectEngagementModel, 'findOne').mockResolvedValue(null);
        const res = await request(app)
            .post('/api/v1/customer/projects/607f1f77bcf86cd799439008/select-contractor')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ contractorId: 'con-1' });
        expect(res.status).toBe(409);
        expect(res.body.code).toBe('MUTUAL_ACCEPTANCE_REQUIRED');
    });
    it('3. POST /api/v1/customer/projects/:id/select-contractor accepts verified mutual engagement (Item 057)', async () => {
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
            contractors: [],
            selectedContractorId: undefined,
            activityLog: [],
            progressionHolds: [],
            markModified: vi.fn(),
            save: vi.fn().mockResolvedValue(true),
            toObject: function () { return this; },
        };
        const mockEngagement = {
            id: 'eng-con-1',
            engagementCode: 'ENG-CON-100',
            projectId: '607f1f77bcf86cd799439008',
            customerUserId: clientId,
            contractorUserId: 'con-1',
            status: 'active',
        };
        vi.spyOn(CustomerProject, 'findOne').mockResolvedValue(mockProject);
        vi.spyOn(ContractorProjectEngagementModel, 'findOne').mockResolvedValue(mockEngagement);
        const res = await request(app)
            .post('/api/v1/customer/projects/607f1f77bcf86cd799439008/select-contractor')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ contractorId: 'con-1' });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(mockProject.selectedContractorId).toBe('con-1');
    });
});

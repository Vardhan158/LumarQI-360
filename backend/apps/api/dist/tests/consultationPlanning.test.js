import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { CustomerProject } from '../modules/customer/domain/CustomerProject.js';
import { User } from '../modules/auth/domain/User.js';
import { DrawingPackageModel } from '../modules/consultation-planning/infrastructure/models/DrawingPackageModel.js';
import { DesignApprovalHistoryModel } from '../modules/consultation-planning/infrastructure/models/DesignApprovalHistoryModel.js';
import { SiteSurveyReportModel } from '../modules/consultation-planning/infrastructure/models/SiteSurveyReportModel.js';
import { RfiModel } from '../modules/consultation-planning/infrastructure/models/RfiModel.js';
import { membershipStore } from '../shared/persistence/membership.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
let app;
let clientToken;
let architectToken;
const clientId = '507f1f77bcf86cd799439011';
const architectId = '507f1f77bcf86cd799439022';
const projectId = '607f1f77bcf86cd799439008';
beforeAll(async () => {
    app = (await import('../app.js')).app;
    clientToken = await generateToken({ id: clientId, email: 'client@example.com', name: 'Test Client', role: 'client' });
    architectToken = await generateToken({ id: architectId, email: 'architect@example.com', name: 'Test Architect', role: 'architect' });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    vi.spyOn(membershipStore, 'permissions').mockResolvedValue(['project:read', 'project:write']);
    vi.spyOn(RfiModel, 'find').mockReturnValue({
        sort: vi.fn().mockResolvedValue([]),
    });
    vi.spyOn(DesignApprovalHistoryModel, 'find').mockReturnValue({
        sort: vi.fn().mockResolvedValue([]),
    });
    const createMockUser = (id) => {
        const userIdStr = typeof id === 'object' && id?._id ? String(id._id) : String(id);
        const isArch = userIdStr === architectId;
        const userDoc = {
            _id: userIdStr,
            id: userIdStr,
            name: isArch ? 'Test Architect' : 'Test Client',
            role: isArch ? 'architect' : 'client',
            status: 'active',
            permissions: [],
            specialistDisciplines: [],
            toObject: function () { return this; },
        };
        userDoc.select = vi.fn().mockImplementation(async () => userDoc);
        return userDoc;
    };
    vi.spyOn(User, 'findById').mockImplementation((id) => createMockUser(id));
    if (mongoose.models.User) {
        vi.spyOn(mongoose.models.User, 'findById').mockImplementation((id) => createMockUser(id));
    }
});
describe('Checkpoint 6: Consultation & Planning Tests', () => {
    it('1. GET /api/v1/customer/consultation-planning/projects/:id/site-survey returns site survey report (Item 060)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            selectedArchitectId: architectId,
            feasibilityStatus: 'feasible',
            projectDescription: 'Residential Villa Site Survey',
            plotLength: 50,
            plotWidth: 30,
            plotAreaSqFt: 1500,
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(SiteSurveyReportModel, 'findOne').mockResolvedValue(null);
        vi.spyOn(SiteSurveyReportModel, 'create').mockImplementation(async (data) => ({
            _id: 'survey-1',
            ...data,
            toObject: function () { return this; },
        }));
        const res = await request(app)
            .get(`/api/v1/customer/consultation-planning/projects/${projectId}/site-survey`)
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.projectId).toBe(projectId);
        expect(res.body.data.status).toBe('feasible');
    });
    it('2. POST /api/v1/customer/consultation-planning/drawings/:id/approve rejects stale design versions (Item 071)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            selectedArchitectId: architectId,
        };
        const mockDrawing = {
            _id: 'drw-100',
            id: 'drw-100',
            projectId,
            title: 'Ground Floor Architectural Plan',
            versionNumber: 2, // Current latest is v2
            isLatest: true,
            status: 'pending_customer_review',
            professionalSignoffs: [{ signoffType: 'architect', signedOffByUserId: architectId, signedOffByName: 'Test Architect', signedOffAt: new Date() }],
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(DrawingPackageModel, 'findById').mockResolvedValue(mockDrawing);
        // Client attempts to approve v1 when latest is v2 (stale version)
        const res = await request(app)
            .post('/api/v1/customer/consultation-planning/drawings/drw-100/approve')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ expectedVersionNumber: 1 });
        expect(res.status).toBe(409);
        expect(res.body.code).toBe('STALE_DESIGN_VERSION');
    });
    it('3. POST /api/v1/customer/consultation-planning/drawings/:id/approve blocks customer approval without professional sign-off (Item 072)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            selectedArchitectId: architectId,
        };
        const mockDrawingNoSignoff = {
            _id: 'drw-101',
            id: 'drw-101',
            projectId,
            title: 'Structural Foundation Plan',
            category: 'structural',
            versionNumber: 1,
            isLatest: true,
            status: 'pending_customer_review',
            professionalSignoffs: [], // No professional sign-off
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(DrawingPackageModel, 'findById').mockResolvedValue(mockDrawingNoSignoff);
        const res = await request(app)
            .post('/api/v1/customer/consultation-planning/drawings/drw-101/approve')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ expectedVersionNumber: 1 });
        expect(res.status).toBe(409);
        expect(res.body.code).toBe('PROFESSIONAL_SIGNOFF_REQUIRED');
    });
    it('4. POST /api/v1/customer/consultation-planning/drawings/:id/professional-signoff rejects customer sign-off attempt (Item 072)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            selectedArchitectId: architectId,
        };
        const mockDrawing = {
            _id: 'drw-102',
            id: 'drw-102',
            projectId,
            title: 'MEP Electrical Plan',
            versionNumber: 1,
            isLatest: true,
            status: 'pending_customer_review',
            professionalSignoffs: [],
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(DrawingPackageModel, 'findById').mockResolvedValue(mockDrawing);
        // Customer (client) attempts professional sign-off
        const res = await request(app)
            .post('/api/v1/customer/consultation-planning/drawings/drw-102/professional-signoff')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ signoffType: 'mep_engineer' });
        expect(res.status).toBe(403);
        expect(res.body.error).toContain('Requires architect or admin role privileges');
    });
    it('5. POST /api/v1/customer/consultation-planning/drawings/:id/professional-signoff blocks architect from structural sign-off without specialist permission (Item 072)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            selectedArchitectId: architectId,
        };
        const mockDrawing = {
            _id: 'drw-103',
            id: 'drw-103',
            projectId,
            title: 'Structural Foundation Plan',
            versionNumber: 1,
            isLatest: true,
            status: 'pending_customer_review',
            professionalSignoffs: [],
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(DrawingPackageModel, 'findById').mockResolvedValue(mockDrawing);
        // Architect role without structural specialist permission attempts structural sign-off
        const res = await request(app)
            .post('/api/v1/customer/consultation-planning/drawings/drw-103/professional-signoff')
            .set('Authorization', `Bearer ${architectToken}`)
            .send({ signoffType: 'structural_engineer' });
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('MISSING_SPECIALIST_COMPETENCY');
    });
    it('6. GET /api/v1/customer/consultation-planning/projects/:id/progression-gates evaluates all 11 backend mandatory progression gates (Section 7)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            selectedArchitectId: architectId,
            ownershipVerificationStatus: 'Verified',
            feasibilityStatus: 'feasible',
            scopeApproved: true,
            status: 'active',
            ownershipDocuments: [{ id: 'doc-1' }],
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(SiteSurveyReportModel, 'findOne').mockResolvedValue({
            _id: 'survey-1',
            projectId,
            status: 'feasible',
            feasibilityVerdict: 'feasible',
            createdAt: new Date(),
        });
        vi.spyOn(DrawingPackageModel, 'find').mockReturnValue({
            sort: vi.fn().mockResolvedValue([
                { _id: 'd1', category: 'concept', status: 'approved', professionalSignoffs: [{ signoffType: 'architect' }], createdAt: new Date(), updatedAt: new Date() },
                { _id: 'd2', category: 'schematic', status: 'approved', professionalSignoffs: [{ signoffType: 'architect' }], createdAt: new Date(), updatedAt: new Date() },
                { _id: 'd3', category: 'detailed', status: 'approved', professionalSignoffs: [{ signoffType: 'structural_engineer' }], createdAt: new Date(), updatedAt: new Date() },
            ]),
        });
        const res = await request(app)
            .get(`/api/v1/customer/consultation-planning/projects/${projectId}/progression-gates`)
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(Array.isArray(res.body.gates)).toBe(true);
        expect(res.body.gates.length).toBe(11);
        expect(res.body.gates[0].stage).toBe('project_engagement');
        expect(res.body.gates[0].satisfied).toBe(true);
        expect(res.body.gates[1].stage).toBe('feasibility_completion');
        expect(res.body.gates[1].satisfied).toBe(true);
    });
});

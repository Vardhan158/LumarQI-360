import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { CustomerProject } from '../modules/customer/index.js';
import { User } from '../modules/auth/index.js';
import { GovernmentApplicationModel } from '../modules/government-approvals/infrastructure/models/GovernmentApplicationModel.js';
import { DrawingPackageModel } from '../modules/consultation-planning/infrastructure/models/DrawingPackageModel.js';
import { ContractDocumentModel } from '../modules/quotation-contracts/infrastructure/models/ContractDocumentModel.js';
import { ChangeOrderModel } from '../modules/quotation-contracts/infrastructure/models/ChangeOrderModel.js';
import { membershipStore } from '../shared/persistence/membership.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
let app;
let clientToken;
let assistantToken;
const clientId = '507f1f77bcf86cd799439011';
const assistantId = '507f1f77bcf86cd799439055';
const projectId = '607f1f77bcf86cd799439008';
beforeAll(async () => {
    app = (await import('../app.js')).app;
    clientToken = await generateToken({ id: clientId, email: 'client@example.com', name: 'Test Client', role: 'client' });
    assistantToken = await generateToken({ id: assistantId, email: 'assistant@example.com', name: 'Government Assistant', role: 'government_assistant' });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    vi.spyOn(membershipStore, 'permissions').mockResolvedValue(['project:read', 'project:write']);
    vi.spyOn(DrawingPackageModel, 'find').mockResolvedValue([]);
    vi.spyOn(ContractDocumentModel, 'findOne').mockResolvedValue(null);
    vi.spyOn(ChangeOrderModel, 'find').mockResolvedValue([]);
    const createMockUser = (id) => {
        const userIdStr = typeof id === 'object' && id !== null && '_id' in id ? String(id._id) : String(id);
        const isAssistant = userIdStr === assistantId;
        const isAdmin = userIdStr === '507f1f77bcf86cd799439099';
        const userDoc = {
            _id: userIdStr,
            id: userIdStr,
            name: isAssistant ? 'Government Assistant' : isAdmin ? 'Admin' : 'Test Client',
            role: isAssistant ? 'government_assistant' : isAdmin ? 'admin' : 'client',
            status: 'active',
            permissions: [],
            specialistDisciplines: [],
            toObject: function () { return this; },
        };
        userDoc.select = vi.fn().mockImplementation(async () => userDoc);
        return userDoc;
    };
    vi.spyOn(User, 'findById').mockImplementation(((id) => createMockUser(id)));
    if (mongoose.models.User) {
        vi.spyOn(mongoose.models.User, 'findById').mockImplementation(((id) => createMockUser(id)));
    }
});
describe('Checkpoint 8: Government Approval Tracking Tests', () => {
    it('1. GET /api/v1/customer/government-approvals/projects/:id/checklist generates statutory checklist and applications (Item 087)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            propertyType: 'Residential',
            numberOfFloors: 2,
        };
        const createdApps = [];
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(GovernmentApplicationModel, 'find').mockImplementation((() => ({
            sort: vi.fn().mockResolvedValue(createdApps),
        })));
        vi.spyOn(GovernmentApplicationModel, 'create').mockImplementation((async (data) => {
            const appDoc = { _id: `gov-${createdApps.length + 1}`, ...data, toObject: function () { return this; } };
            createdApps.push(appDoc);
            return appDoc;
        }));
        const res = await request(app)
            .get(`/api/v1/customer/government-approvals/projects/${projectId}/checklist`)
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(Array.isArray(res.body.data.checklist)).toBe(true);
        expect(res.body.data.checklist.length).toBeGreaterThan(0);
    });
    it('2. GET /api/v1/customer/government-approvals/projects/:id/work-hold-status enforces construction authorization work hold gate (Item 096)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            scopeApproved: false, // Scope not approved -> blocks work
            contractSigned: false, // Contract not signed -> blocks work
        };
        const mockApps = [
            {
                _id: 'gov-100',
                id: 'gov-100',
                permitType: 'Building Plan Sanction',
                authorityName: 'Municipal Corporation',
                requirementLevel: 'mandatory',
                status: 'documents_required',
                workHoldBlocked: true,
            },
        ];
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(GovernmentApplicationModel, 'find').mockReturnValue({
            sort: vi.fn().mockResolvedValue(mockApps),
        });
        const res = await request(app)
            .get(`/api/v1/customer/government-approvals/projects/${projectId}/work-hold-status`)
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.data.constructionAuthorized).toBe(false);
        expect(res.body.data.workHoldBlocked).toBe(true);
        expect(res.body.data.blockingReasons.length).toBeGreaterThan(0);
    });
    it('3. POST /api/v1/customer/government-approvals/applications/:id/issue-permit rejects customer self-certification attempt (Item 098)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
        };
        const mockApp = {
            _id: 'gov-101',
            id: 'gov-101',
            projectId,
            permitType: 'NOC Fire & Safety',
            status: 'under_review',
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(GovernmentApplicationModel, 'findById').mockResolvedValue(mockApp);
        // Customer (client) attempts to self-issue permit
        const res = await request(app)
            .post('/api/v1/customer/government-approvals/applications/gov-101/issue-permit')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ permitNumber: 'PERMIT-999', issuingAuthority: 'State Fire Dept', issueDate: new Date() });
        expect(res.status).toBe(403);
        expect(res.body.error).toContain('Requires government_assistant or admin role privileges');
    });
    it('4. POST /api/v1/customer/government-approvals/applications/:id/issue-permit allows authorized R05 assistant to issue verified permit (Item 094 & 098)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
        };
        const mockApp = {
            _id: 'gov-101',
            id: 'gov-101',
            projectId,
            permitType: 'NOC Fire & Safety',
            status: 'under_review',
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(GovernmentApplicationModel, 'findById').mockResolvedValue(mockApp);
        vi.spyOn(GovernmentApplicationModel, 'findByIdAndUpdate').mockImplementation(((_id, updates) => ({
            ...mockApp,
            ...updates.$set,
            status: 'approved',
            workHoldBlocked: false,
        })));
        vi.spyOn(CustomerProject, 'findByIdAndUpdate').mockResolvedValue(true);
        const res = await request(app)
            .post('/api/v1/customer/government-approvals/applications/gov-101/issue-permit')
            .set('Authorization', `Bearer ${assistantToken}`)
            .send({ permitNumber: 'PERMIT-999', issuingAuthority: 'State Fire Dept', issueDate: new Date() });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.status).toBe('approved');
        expect(res.body.data.workHoldBlocked).toBe(false);
    });
    it('5. POST /api/v1/customer/government-approvals/applications/:id/issue-permit blocks admin without statutory:verify permission (Item 094 & 098)', async () => {
        const adminToken = await generateToken({ id: '507f1f77bcf86cd799439099', email: 'admin@example.com', name: 'Admin', role: 'admin' });
        const mockProject = { _id: projectId, ownerId: clientId };
        const mockApp = { _id: 'gov-102', id: 'gov-102', projectId, permitType: 'NOC Fire & Safety', status: 'under_review' };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(GovernmentApplicationModel, 'findById').mockResolvedValue(mockApp);
        const res = await request(app)
            .post('/api/v1/customer/government-approvals/applications/gov-102/issue-permit')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ permitNumber: 'PERMIT-999', issuingAuthority: 'State Fire Dept', issueDate: new Date() });
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('MISSING_STATUTORY_VERIFICATION_PERMISSIONS');
    });
});

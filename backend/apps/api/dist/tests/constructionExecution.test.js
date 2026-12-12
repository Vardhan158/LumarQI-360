import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { CustomerProject } from '../modules/customer/domain/CustomerProject.js';
import { User } from '../modules/auth/domain/User.js';
import { ConstructionScheduleModel } from '../modules/construction-execution/infrastructure/models/ConstructionScheduleModel.js';
import { WorkPackageModel } from '../modules/construction-execution/infrastructure/models/WorkPackageModel.js';
import { ConstructionMilestoneModel } from '../modules/construction-execution/infrastructure/models/ConstructionMilestoneModel.js';
import { DailyLogModel } from '../modules/construction-execution/infrastructure/models/DailyLogModel.js';
import { SiteEvidenceModel } from '../modules/construction-execution/infrastructure/models/SiteEvidenceModel.js';
import { DrawingPackageModel } from '../modules/consultation-planning/infrastructure/models/DrawingPackageModel.js';
import { ContractDocumentModel } from '../modules/quotation-contracts/infrastructure/models/ContractDocumentModel.js';
import { GovernmentApplicationModel } from '../modules/government-approvals/infrastructure/models/GovernmentApplicationModel.js';
import { ChangeOrderModel } from '../modules/quotation-contracts/infrastructure/models/ChangeOrderModel.js';
import { membershipStore } from '../shared/persistence/membership.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
let app;
let clientToken;
let contractorToken;
const clientId = '507f1f77bcf86cd799439011';
const contractorId = '507f1f77bcf86cd799439088';
const projectId = '607f1f77bcf86cd799439008';
beforeAll(async () => {
    app = (await import('../app.js')).app;
    clientToken = await generateToken({ id: clientId, email: 'client@example.com', name: 'Test Client', role: 'client' });
    contractorToken = await generateToken({ id: contractorId, email: 'contractor@example.com', name: 'Test Contractor', role: 'contractor' });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    vi.spyOn(membershipStore, 'permissions').mockResolvedValue(['project:read', 'project:write']);
    vi.spyOn(DrawingPackageModel, 'find').mockResolvedValue([
        { title: 'Architectural Plan', category: 'architectural', versionNumber: 1, isLatest: true, status: 'approved', approvedByUserId: clientId, professionalSignoffs: [{ signoffType: 'architect', signedOffByUserId: 'arch-1' }] },
    ]);
    vi.spyOn(ContractDocumentModel, 'findOne').mockResolvedValue({ status: 'signed', contractSigned: true });
    vi.spyOn(GovernmentApplicationModel, 'find').mockResolvedValue([
        { permitType: 'Building Plan Sanction', authorityName: 'Municipal', requirementLevel: 'mandatory', status: 'approved', workHoldBlocked: false },
    ]);
    vi.spyOn(ChangeOrderModel, 'find').mockResolvedValue([]);
    const createMockUser = (id) => {
        const userIdStr = typeof id === 'object' && id?._id ? String(id._id) : String(id);
        const isContractor = userIdStr === contractorId;
        const userDoc = {
            _id: userIdStr,
            id: userIdStr,
            name: isContractor ? 'Test Contractor' : 'Test Client',
            role: isContractor ? 'contractor' : 'client',
            status: 'active',
            permissions: ['delivery:record', 'procurement:issue'],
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
describe('Checkpoint 10: Construction Progress Tracking Tests', () => {
    it('1. GET /api/v1/customer/construction-execution/projects/:id/summary retrieves construction schedule, packages, and work hold report (Item 111-119)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            scopeApproved: true,
            contractSigned: true,
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(ConstructionScheduleModel, 'find').mockResolvedValue([
            { phaseName: 'Phase 1', activityName: 'Excavation', plannedStartDate: new Date(), plannedEndDate: new Date(), status: 'in_progress' },
        ]);
        vi.spyOn(WorkPackageModel, 'find').mockResolvedValue([
            { packageName: 'Foundation', scope: 'Piling', status: 'in_progress' },
        ]);
        vi.spyOn(ConstructionMilestoneModel, 'find').mockResolvedValue([
            { title: 'Milestone 1', progressPercent: 30, status: 'in_progress' },
        ]);
        vi.spyOn(DailyLogModel, 'find').mockReturnValue({
            sort: vi.fn().mockResolvedValue([]),
        });
        vi.spyOn(SiteEvidenceModel, 'find').mockReturnValue({
            sort: vi.fn().mockResolvedValue([]),
        });
        const res = await request(app)
            .get(`/api/v1/customer/construction-execution/projects/${projectId}/summary`)
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.schedule.length).toBeGreaterThan(0);
        expect(res.body.data.workHoldReport).toBeDefined();
    });
    it('2. POST /api/v1/customer/construction-execution/projects/:id/daily-logs blocks customer log creation (Item 115 & 122)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        const res = await request(app)
            .post(`/api/v1/customer/construction-execution/projects/${projectId}/daily-logs`)
            .set('Authorization', `Bearer ${clientToken}`)
            .send({
            summary: 'Excavation completed',
            weather: 'Sunny',
            workersOnSite: 25,
            equipmentAvailable: ['Excavator', 'Dump Truck'],
            issuesAndDelays: [],
        });
        expect(res.status).toBe(403);
        expect(res.body.error).toContain('Requires contractor or admin role privileges');
    });
});

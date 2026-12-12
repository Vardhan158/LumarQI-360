import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { CustomerProject } from '../modules/customer/domain/CustomerProject.js';
import { User } from '../modules/auth/domain/User.js';
import { InteriorScopeModel } from '../modules/interior-design/infrastructure/models/InteriorScopeModel.js';
import { RoomRequirementModel } from '../modules/interior-design/infrastructure/models/RoomRequirementModel.js';
import { InteriorProposalModel } from '../modules/interior-design/infrastructure/models/InteriorProposalModel.js';
import { InteriorSelectionModel } from '../modules/interior-design/infrastructure/models/InteriorSelectionModel.js';
import { InteriorInstallationModel } from '../modules/interior-design/infrastructure/models/InteriorInstallationModel.js';
import { InteriorAcceptanceModel } from '../modules/interior-design/infrastructure/models/InteriorAcceptanceModel.js';
import { DrawingPackageModel } from '../modules/consultation-planning/infrastructure/models/DrawingPackageModel.js';
import { ContractDocumentModel } from '../modules/quotation-contracts/infrastructure/models/ContractDocumentModel.js';
import { QuotationPackageModel } from '../modules/quotation-contracts/infrastructure/models/QuotationPackageModel.js';
import { GovernmentApplicationModel } from '../modules/government-approvals/infrastructure/models/GovernmentApplicationModel.js';
import { ChangeOrderModel } from '../modules/quotation-contracts/infrastructure/models/ChangeOrderModel.js';
import { DefectNcrModel } from '../modules/quality-inspection/infrastructure/models/DefectNcrModel.js';
import { QualityInspectionModel } from '../modules/quality-inspection/infrastructure/models/QualityInspectionModel.js';
import { QualityCertificateModel } from '../modules/quality-inspection/infrastructure/models/QualityCertificateModel.js';
import { ConstructionScheduleModel } from '../modules/construction-execution/infrastructure/models/ConstructionScheduleModel.js';
import { WorkPackageModel } from '../modules/construction-execution/infrastructure/models/WorkPackageModel.js';
import { membershipStore } from '../shared/persistence/membership.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
let app;
let clientToken;
let contractorToken;
const clientId = '507f1f77bcf86cd799439011';
const contractorId = '507f1f77bcf86cd799439088';
const projectId = '607f1f77bcf86cd799439008';
const mockQuery = (data = []) => {
    const p = Promise.resolve(data);
    p.sort = vi.fn().mockResolvedValue(data);
    p.session = vi.fn().mockReturnThis();
    p.select = vi.fn().mockResolvedValue(data);
    return p;
};
const mockProjectQuery = (proj) => {
    const q = Promise.resolve(proj);
    q.select = vi.fn().mockResolvedValue(proj);
    return q;
};
beforeAll(async () => {
    app = (await import('../app.js')).app;
    clientToken = await generateToken({ id: clientId, email: 'client@example.com', name: 'Test Client', role: 'client' });
    contractorToken = await generateToken({ id: contractorId, email: 'contractor@example.com', name: 'Test Contractor', role: 'contractor' });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    vi.spyOn(membershipStore, 'permissions').mockResolvedValue(['project:read', 'project:write']);
    vi.spyOn(DrawingPackageModel, 'find').mockImplementation(() => mockQuery([
        { _id: 'dwg-1', versionNumber: 1, category: 'architecture', approvedByUserId: 'arch-1', professionalSignoffs: [{ signoffType: 'architect', signedOffByUserId: 'arch-1' }] },
    ]));
    vi.spyOn(DrawingPackageModel, 'findOne').mockResolvedValue({ versionNumber: 1, status: 'approved' });
    vi.spyOn(ContractDocumentModel, 'findOne').mockImplementation(() => mockQuery({ status: 'signed', contractSigned: true, contractVersion: 1, _id: 'cont-1' }));
    vi.spyOn(QuotationPackageModel, 'findOne').mockImplementation(() => mockQuery({ totalAmount: 100000, versionNumber: 1, _id: 'quot-1', isApprovedBaseline: true, status: 'approved' }));
    vi.spyOn(GovernmentApplicationModel, 'find').mockImplementation(() => mockQuery([
        { permitType: 'Building Plan Sanction', authorityName: 'Municipal', requirementLevel: 'mandatory', status: 'approved', workHoldBlocked: false },
    ]));
    vi.spyOn(ChangeOrderModel, 'find').mockImplementation(() => mockQuery([]));
    vi.spyOn(DefectNcrModel, 'find').mockImplementation(() => mockQuery([]));
    vi.spyOn(QualityInspectionModel, 'find').mockImplementation(() => mockQuery([
        { _id: 'insp-1', inspectionReference: 'Q-1', status: 'passed', evidenceKeys: ['photo1.jpg'], specVersion: 'v1.0', qualityPurpose: 'predecessor', workPackageId: 'wp-1', inspectionType: 'Structural Foundation Rebar & Concrete Inspection' },
    ]));
    vi.spyOn(QualityCertificateModel, 'find').mockImplementation(() => mockQuery([]));
    vi.spyOn(QualityCertificateModel, 'findOne').mockImplementation(() => mockQuery(null));
    vi.spyOn(ConstructionScheduleModel, 'find').mockImplementation(() => mockQuery([{ status: 'completed' }]));
    vi.spyOn(WorkPackageModel, 'find').mockImplementation(() => mockQuery([{ status: 'completed' }]));
    vi.spyOn(InteriorAcceptanceModel, 'findOne').mockImplementation(() => mockQuery(null));
    vi.spyOn(InteriorScopeModel, 'findOne').mockResolvedValue({
        projectId,
        interiorIncluded: true,
        scopeNotes: 'Package A',
        scopeVersion: 'v1.0',
        status: 'approved',
        mandatoryInstallationRequirements: [
            {
                requirementId: 'req-1',
                description: 'Foundation and Rebar Inspection',
                predecessorWorkPackageIds: ['wp-1'],
                installationWorkPackageIds: ['wp-2'],
                workPackageVersions: { 'wp-1': 1 },
                requiredInspectionTypes: ['Structural Foundation Rebar & Concrete Inspection'],
                requiredDocumentTypes: ['blueprint.pdf'],
            },
        ],
    });
    vi.spyOn(RoomRequirementModel, 'find').mockImplementation(() => mockQuery([{ roomName: 'Living Room' }]));
    vi.spyOn(InteriorProposalModel, 'find').mockImplementation(() => mockQuery([{ proposalReference: 'INT-PROP-101', title: 'Concept v1', status: 'approved', versionNumber: 1, scopeVersion: 'v1.0', drawingPackageIds: ['dwg-1'] }]));
    vi.spyOn(InteriorProposalModel, 'findOne').mockImplementation(() => mockQuery(null));
    vi.spyOn(InteriorSelectionModel, 'find').mockImplementation(() => mockQuery([{ category: 'Flooring', itemName: 'Tile', status: 'selected' }]));
    vi.spyOn(InteriorInstallationModel, 'find').mockImplementation(() => mockQuery([{ activityName: 'Framing', status: 'completed' }]));
    vi.spyOn(InteriorProposalModel, 'findOneAndUpdate').mockResolvedValue({
        _id: 'prop-101',
        proposalReference: 'INT-PROP-101',
        projectId,
        title: 'Concept v1',
        versionNumber: 1,
        drawings: [],
        status: 'approved',
        scopeVersion: 'v1.0',
        createdAt: new Date(),
        updatedAt: new Date(),
    });
    const createMockUser = (id) => {
        const userIdStr = typeof id === 'object' && id?._id ? String(id._id) : String(id);
        const isContractor = userIdStr === contractorId;
        const userDoc = {
            _id: userIdStr,
            id: userIdStr,
            name: isContractor ? 'Test Contractor' : 'Test Client',
            role: isContractor ? 'contractor' : 'client',
            status: 'active',
            permissions: ['project:read', 'project:write'],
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
    vi.spyOn(CustomerProject, 'findById').mockImplementation((id) => mockProjectQuery({
        _id: id || projectId,
        ownerId: clientId,
        scopeVersion: 'v1.0',
        scopeApproved: true,
        interiorAcceptanceRevision: 0,
    }));
    vi.spyOn(CustomerProject, 'findOne').mockImplementation(() => mockProjectQuery({
        _id: projectId,
        ownerId: clientId,
        scopeVersion: 'v1.0',
        scopeApproved: true,
        scopeApprovalStatus: 'approved',
        interiorAcceptanceRevision: 0,
    }));
    vi.spyOn(CustomerProject, 'findOneAndUpdate').mockImplementation(() => mockProjectQuery({
        _id: projectId,
        ownerId: clientId,
        scopeVersion: 'v1.0',
        scopeApproved: true,
        interiorAcceptanceRevision: 1,
    }));
    if (mongoose.models.CustomerProject) {
        vi.spyOn(mongoose.models.CustomerProject, 'findById').mockImplementation((id) => mockProjectQuery({
            _id: id || projectId,
            ownerId: clientId,
            scopeVersion: 'v1.0',
            scopeApproved: true,
            interiorAcceptanceRevision: 0,
        }));
    }
});
describe('Checkpoint 12: Interior Design & Installation Tests', () => {
    it('1. GET /api/v1/customer/interior-design/projects/:id/summary retrieves interior scope, rooms, and proposals (Item 135-138)', async () => {
        const res = await request(app)
            .get(`/api/v1/customer/interior-design/projects/${projectId}/summary`)
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.scope).toBeDefined();
        expect(res.body.data.rooms.length).toBeGreaterThan(0);
    }, 20000);
    it('2. POST /api/v1/customer/interior-design/proposals/:id/approve allows customer proposal approval (Item 142)', async () => {
        const mockProposal = {
            _id: 'prop-101',
            id: 'prop-101',
            proposalReference: 'INT-PROP-101',
            projectId,
            versionNumber: 1,
            scopeVersion: 'v1.0',
            status: 'pending',
            drawingPackageIds: ['dwg-1'],
            customerDecisionStatus: 'pending',
            toObject: function () { return this; },
        };
        vi.spyOn(InteriorProposalModel, 'findById').mockResolvedValue(mockProposal);
        vi.spyOn(InteriorProposalModel, 'find').mockImplementation(() => mockQuery([mockProposal]));
        const res = await request(app)
            .post('/api/v1/customer/interior-design/proposals/prop-101/approve')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ versionNumber: 1 });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.status).toBe('approved');
    }, 20000);
});

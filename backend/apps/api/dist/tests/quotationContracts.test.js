import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { CustomerProject } from '../modules/customer/index.js';
import { User } from '../modules/auth/index.js';
import { QuotationPackageModel } from '../modules/quotation-contracts/infrastructure/models/QuotationPackageModel.js';
import { ContractDocumentModel } from '../modules/quotation-contracts/infrastructure/models/ContractDocumentModel.js';
import { ChangeOrderModel } from '../modules/quotation-contracts/infrastructure/models/ChangeOrderModel.js';
import { QuotationAuditModel } from '../modules/quotation-contracts/infrastructure/models/QuotationAuditModel.js';
import { DrawingPackageModel } from '../modules/consultation-planning/infrastructure/models/DrawingPackageModel.js';
import { ContractorProjectEngagementModel } from '../modules/contractor-selection/infrastructure/models/ContractorProjectEngagementModel.js';
import { InteriorAcceptanceModel } from '../modules/interior-design/infrastructure/models/InteriorAcceptanceModel.js';
import { InteriorProposalModel } from '../modules/interior-design/infrastructure/models/InteriorProposalModel.js';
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
    vi.spyOn(QuotationAuditModel, 'create').mockResolvedValue(true);
    vi.spyOn(CustomerProject, 'findByIdAndUpdate').mockResolvedValue(true);
    vi.spyOn(CustomerProject, 'findOneAndUpdate').mockResolvedValue({ _id: projectId, scopeVersion: 'v1' });
    vi.spyOn(InteriorAcceptanceModel, 'findOne').mockResolvedValue(null);
    vi.spyOn(InteriorProposalModel, 'updateMany').mockResolvedValue({ acknowledged: true, modifiedCount: 0 });
    vi.spyOn(DrawingPackageModel, 'findOne').mockResolvedValue({ status: 'approved' });
    vi.spyOn(ContractorProjectEngagementModel, 'findOne').mockResolvedValue({ status: 'active' });
    const createMockUser = (id) => {
        const userIdStr = typeof id === 'object' && id !== null && '_id' in id ? String(id._id) : String(id);
        const isContractor = userIdStr === contractorId;
        const userDoc = {
            _id: userIdStr,
            id: userIdStr,
            name: isContractor ? 'Test Contractor' : 'Test Client',
            role: isContractor ? 'contractor' : 'client',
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
describe('Checkpoint 7: Quotation & Contract Approval Tests', () => {
    it('1. POST /api/v1/customer/quotation-contracts/projects/:id/quotations submits BOQ with backend line total calculations (Item 073 & 074)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            selectedContractorId: contractorId,
            scopeApproved: true,
            currency: 'INR',
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(QuotationPackageModel, 'findOne').mockResolvedValue(null);
        vi.spyOn(QuotationPackageModel, 'create').mockImplementation((async (data) => ({
            _id: 'q-100',
            ...data,
            toObject: function () { return this; },
        })));
        const res = await request(app)
            .post(`/api/v1/customer/quotation-contracts/projects/${projectId}/quotations`)
            .set('Authorization', `Bearer ${contractorToken}`)
            .send({
            boqItems: [
                { description: 'Concrete Material', category: 'material', quantity: 100, unit: 'bags', unitRate: 350 },
                { description: 'Masonry Labour', category: 'labour', quantity: 5, unit: 'days', unitRate: 1000 },
            ],
            taxRatePercent: 18,
            discountAmount: 0,
            currency: 'INR',
            validUntil: new Date(Date.now() + 15 * 86400000).toISOString(),
        });
        expect(res.status).toBe(201);
        expect(res.body.status).toBe('success');
        expect(res.body.data.subtotal).toBe(40000); // 35000 + 5000
        expect(res.body.data.taxAmount).toBe(7200); // 18% of 40000
        expect(res.body.data.finalAmount).toBe(47200);
    });
    it('2. POST /api/v1/customer/quotation-contracts/quotations/:id/approve rejects stale quotation versions (Item 086)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            scopeApproved: true,
            currency: 'INR',
        };
        const mockQuotation = {
            _id: 'q-101',
            id: 'q-101',
            projectId,
            versionNumber: 2, // Current latest is v2
            isLatest: true,
            status: 'pending_customer_review',
            validUntil: new Date(Date.now() + 15 * 86400000),
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(QuotationPackageModel, 'findById').mockResolvedValue(mockQuotation);
        // Customer attempts to approve v1 when latest is v2 (stale version)
        const res = await request(app)
            .post('/api/v1/customer/quotation-contracts/quotations/q-101/approve')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({ expectedVersionNumber: 1 });
        expect(res.status).toBe(409);
        expect(res.body.code).toBe('STALE_QUOTATION_VERSION');
    });
    it('3. POST /api/v1/customer/quotation-contracts/contracts/:id/sign requires both client and contractor digital signatures (Item 080)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            selectedContractorId: contractorId,
        };
        const mockContract = {
            _id: 'ctr-100',
            id: 'ctr-100',
            projectId,
            clientSignedAt: undefined,
            contractorSignedAt: undefined,
            contractSigned: false,
            status: 'pending_signature',
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(ContractDocumentModel, 'findById').mockResolvedValue(mockContract);
        vi.spyOn(ContractDocumentModel, 'findByIdAndUpdate').mockImplementation(((_id, updates) => ({
            ...mockContract,
            ...updates.$set,
        })));
        // Step 1: Customer signs contract
        const resClient = await request(app)
            .post('/api/v1/customer/quotation-contracts/contracts/ctr-100/sign')
            .set('Authorization', `Bearer ${clientToken}`);
        expect(resClient.status).toBe(200);
        expect(resClient.body.data.contractSigned).toBe(false); // Not fully signed until contractor also signs!
        // Step 2: Contractor signs contract
        const mockContractWithClientSigned = {
            ...mockContract,
            clientSignedAt: new Date(),
        };
        vi.spyOn(ContractDocumentModel, 'findById').mockResolvedValue(mockContractWithClientSigned);
        const resContractor = await request(app)
            .post('/api/v1/customer/quotation-contracts/contracts/ctr-100/sign')
            .set('Authorization', `Bearer ${contractorToken}`);
        expect(resContractor.status).toBe(200);
        expect(resContractor.body.data.contractSigned).toBe(true); // Fully signed after both parties accept!
    });
    it('4. POST /api/v1/customer/quotation-contracts/change-orders/:id/approve approves change order while preserving original estimated budget (Item 079 & 084)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            totalBudget: 500000,
            currency: 'INR',
            variationOrders: [{ id: 'co-100', title: 'Foundation Extension', amount: 25000, status: 'pending' }],
        };
        const mockChangeOrder = {
            _id: 'co-100',
            id: 'co-100',
            projectId,
            costImpactAmount: 25000,
            scheduleImpactDays: 10,
            status: 'pending_customer_review',
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(ChangeOrderModel, 'findById').mockResolvedValue(mockChangeOrder);
        vi.spyOn(ChangeOrderModel, 'findOneAndUpdate').mockResolvedValue({
            ...mockChangeOrder,
            status: 'approved',
            changeApprovalBlocked: false,
        });
        vi.spyOn(CustomerProject, 'findByIdAndUpdate').mockResolvedValue(true);
        const res = await request(app)
            .post('/api/v1/customer/quotation-contracts/change-orders/co-100/approve')
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.status).toBe('approved');
        // Original estimated totalBudget (500000) MUST NOT be modified!
        expect(mockProject.totalBudget).toBe(500000);
    });
});

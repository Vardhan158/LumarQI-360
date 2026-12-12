import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { CustomerProject } from '../modules/customer/domain/CustomerProject.js';
import { User } from '../modules/auth/domain/User.js';
import { PurchaseOrderModel } from '../modules/material-procurement/infrastructure/models/PurchaseOrderModel.js';
import { MaterialDeliveryModel } from '../modules/material-procurement/infrastructure/models/MaterialDeliveryModel.js';
import { MaterialSubstitutionModel } from '../modules/material-procurement/infrastructure/models/MaterialSubstitutionModel.js';
import { membershipStore } from '../shared/persistence/membership.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
let app;
let clientToken;
let contractorToken;
let inspectorToken;
const clientId = '507f1f77bcf86cd799439011';
const contractorId = '507f1f77bcf86cd799439088';
const inspectorId = '507f1f77bcf86cd799439077';
const projectId = '607f1f77bcf86cd799439008';
beforeAll(async () => {
    app = (await import('../app.js')).app;
    clientToken = await generateToken({ id: clientId, email: 'client@example.com', name: 'Test Client', role: 'client' });
    contractorToken = await generateToken({ id: contractorId, email: 'contractor@example.com', name: 'Test Contractor', role: 'contractor' });
    inspectorToken = await generateToken({ id: inspectorId, email: 'inspector@example.com', name: 'Quality Inspector', role: 'quality_inspector' });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    vi.spyOn(membershipStore, 'permissions').mockResolvedValue(['project:read', 'project:write']);
    vi.spyOn(PurchaseOrderModel, 'findOneAndUpdate').mockReturnValue({
        exec: async () => ({
            _id: 'po-100',
            orderedQuantity: 100,
            totalDeliveredQuantity: 70,
            remainingQuantity: 30,
            status: 'partially_delivered',
            toObject: function () { return this; },
        }),
    });
    const createMockUser = (id) => {
        const userIdStr = typeof id === 'object' && id?._id ? String(id._id) : String(id);
        const isContractor = userIdStr === contractorId;
        const isInspector = userIdStr === inspectorId;
        const userDoc = {
            _id: userIdStr,
            id: userIdStr,
            name: isContractor ? 'Test Contractor' : isInspector ? 'Quality Inspector' : 'Test Client',
            role: isContractor ? 'contractor' : isInspector ? 'quality_inspector' : 'client',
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
describe('Checkpoint 9: Material Procurement Tracking Tests', () => {
    it('1. GET /api/v1/customer/material-procurement/projects/:id/requirements retrieves approved BOQ material requirements (Item 099)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            boq: [
                { id: 'b1', description: 'Grade 53 Cement', category: 'Raw Material', quantity: 500, unit: 'bags', amount: 175000 },
            ],
            variationOrders: [
                { id: 'vo1', title: 'Waterproof Cement Coating', description: 'Add waterproof coating', amount: 25000, status: 'approved' },
            ],
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        const res = await request(app)
            .get(`/api/v1/customer/material-procurement/projects/${projectId}/requirements`)
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.length).toBe(2);
        expect(res.body.data[0].materialName).toBe('Grade 53 Cement');
        expect(res.body.data[1].isRevision).toBe(true);
    });
    it('2. POST /api/v1/customer/material-procurement/projects/:id/purchase-orders blocks customer PO creation (Item 100 & 109)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        // Customer attempts to issue purchase order
        const res = await request(app)
            .post(`/api/v1/customer/material-procurement/projects/${projectId}/purchase-orders`)
            .set('Authorization', `Bearer ${clientToken}`)
            .send({
            supplierName: 'ABC Steel Ltd',
            materialName: 'TMD Rebar 12mm',
            category: 'Steel',
            specification: 'FE 500D',
            unit: 'tons',
            orderedQuantity: 10,
            unitRate: 65000,
            expectedDeliveryDate: new Date(Date.now() + 7 * 86400000).toISOString(),
        });
        expect(res.status).toBe(403);
        expect(res.body.error).toContain('Requires contractor or architect or admin role privileges');
    });
    it('3. POST /api/v1/customer/material-procurement/purchase-orders/:id/deliveries updates cumulative delivered quantity without double counting (Item 102 & 103)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
            selectedContractorId: contractorId,
        };
        const mockPO = {
            _id: 'po-100',
            id: 'po-100',
            projectId,
            orderedQuantity: 100,
            totalDeliveredQuantity: 30,
            remainingQuantity: 70,
            status: 'partially_delivered',
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(PurchaseOrderModel, 'findById').mockResolvedValue(mockPO);
        vi.spyOn(MaterialDeliveryModel, 'create').mockImplementation(async (data) => ({
            _id: 'del-101',
            ...data,
            toObject: function () { return this; },
        }));
        vi.spyOn(MaterialDeliveryModel, 'find').mockResolvedValue([
            { deliveredQuantity: 30 },
        ]);
        vi.spyOn(PurchaseOrderModel, 'findByIdAndUpdate').mockResolvedValue(true);
        const res = await request(app)
            .post('/api/v1/customer/material-procurement/purchase-orders/po-100/deliveries')
            .set('Authorization', `Bearer ${contractorToken}`)
            .send({
            dispatchedQuantity: 40,
            deliveredQuantity: 40,
            expectedDeliveryDate: new Date().toISOString(),
        });
        expect(res.status).toBe(201);
        expect(res.body.status).toBe('success');
        expect(PurchaseOrderModel.findOneAndUpdate).toHaveBeenCalled();
    });
    it('4. POST /api/v1/customer/material-procurement/substitutions/:id/approve allows customer to approve material substitution (Item 108)', async () => {
        const mockProject = {
            _id: projectId,
            ownerId: clientId,
        };
        const mockProposal = {
            _id: 'sub-100',
            id: 'sub-100',
            projectId,
            technicalApprovalStatus: 'approved',
            status: 'pending',
        };
        vi.spyOn(CustomerProject, 'findById').mockResolvedValue(mockProject);
        vi.spyOn(MaterialSubstitutionModel, 'findById').mockResolvedValue(mockProposal);
        vi.spyOn(MaterialSubstitutionModel, 'findOneAndUpdate').mockResolvedValue({
            ...mockProposal,
            customerApprovalStatus: 'approved',
            status: 'approved',
        });
        const res = await request(app)
            .post('/api/v1/customer/material-procurement/substitutions/sub-100/approve')
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.status).toBe('approved');
    });
});

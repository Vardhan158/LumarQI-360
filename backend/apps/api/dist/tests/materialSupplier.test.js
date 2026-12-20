import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { User } from '../modules/auth/domain/User.js';
import { SupplierProfileModel } from '../modules/material-supplier/infrastructure/models/SupplierProfileModel.js';
import { SupplierCatalogueModel } from '../modules/material-supplier/infrastructure/models/SupplierCatalogueModel.js';
import { SupplierRfqModel } from '../modules/material-supplier/infrastructure/models/SupplierRfqModel.js';
import { SupplierQuotationModel } from '../modules/material-supplier/infrastructure/models/SupplierQuotationModel.js';
import { SupplierInvoiceModel } from '../modules/material-supplier/infrastructure/models/SupplierInvoiceModel.js';
import { SupplierPerformanceModel } from '../modules/material-supplier/infrastructure/models/SupplierPerformanceModel.js';
import { PurchaseOrderModel } from '../modules/material-procurement/infrastructure/models/PurchaseOrderModel.js';
import { MaterialDeliveryModel } from '../modules/material-procurement/infrastructure/models/MaterialDeliveryModel.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
let app;
let supplierToken;
let contractorToken;
let adminToken;
const supplierUserId = '507f1f77bcf86cd799439055';
const contractorId = '507f1f77bcf86cd799439088';
const adminId = '507f1f77bcf86cd799439099';
const projectId = '607f1f77bcf86cd799439008';
beforeAll(async () => {
    app = (await import('../app.js')).app;
    supplierToken = await generateToken({ id: supplierUserId, email: 'supplier@example.com', name: 'Test Supplier', role: 'supplier' });
    contractorToken = await generateToken({ id: contractorId, email: 'contractor@example.com', name: 'Test Contractor', role: 'contractor' });
    adminToken = await generateToken({ id: adminId, email: 'admin@example.com', name: 'Test Admin', role: 'admin' });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    const createMockUser = (id) => {
        const userIdStr = typeof id === 'object' && id?._id ? String(id._id) : String(id);
        const isSupplier = userIdStr === supplierUserId;
        const isAdmin = userIdStr === adminId;
        const userDoc = {
            _id: userIdStr,
            name: isSupplier ? 'Test Supplier' : isAdmin ? 'Test Admin' : 'Test Contractor',
            email: isSupplier ? 'supplier@example.com' : isAdmin ? 'admin@example.com' : 'contractor@example.com',
            role: isSupplier ? 'supplier' : isAdmin ? 'admin' : 'contractor',
            status: 'active',
            isVerified: true,
            toObject: function () { return this; },
        };
        return {
            select: vi.fn().mockImplementation(() => ({
                exec: async () => userDoc,
                then: (cb) => Promise.resolve(userDoc).then(cb),
            })),
            exec: async () => userDoc,
            then: (cb) => Promise.resolve(userDoc).then(cb),
        };
    };
    vi.spyOn(User, 'findById').mockImplementation(createMockUser);
    vi.spyOn(SupplierProfileModel, 'findOne').mockResolvedValue({
        _id: 'prof-101',
        userId: supplierUserId,
        companyName: 'Apex Material Supplies',
        verificationStatus: 'verified',
        ratingAverage: 5.0,
        totalRatingsCount: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
    });
});
describe('R04 — Material Supplier Integration Tests', () => {
    it('1. GET /api/v1/supplier/profile returns default or existing supplier profile', async () => {
        vi.spyOn(SupplierProfileModel, 'findOne').mockResolvedValue(null);
        vi.spyOn(SupplierProfileModel, 'findOneAndUpdate').mockResolvedValue({
            _id: 'prof-101',
            userId: supplierUserId,
            companyName: 'Default Supplier Enterprise',
            verificationStatus: 'verified',
            ratingAverage: 5.0,
            totalRatingsCount: 1,
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        const res = await request(app)
            .get('/api/v1/supplier/profile')
            .set('Authorization', `Bearer ${supplierToken}`);
        expect(res.status).toBe(200);
        expect(res.body.userId).toBe(supplierUserId);
        expect(res.body.verificationStatus).toBe('verified');
    });
    it('2. POST /api/v1/supplier/kyc submits company KYC documents', async () => {
        vi.spyOn(SupplierProfileModel, 'findOneAndUpdate').mockResolvedValue({
            _id: 'prof-101',
            userId: supplierUserId,
            companyName: 'Apex Material Supplies',
            gstin: '29AAAAA0000A1Z5',
            verificationStatus: 'pending',
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        const res = await request(app)
            .post('/api/v1/supplier/kyc')
            .set('Authorization', `Bearer ${supplierToken}`)
            .send({
            companyName: 'Apex Material Supplies',
            gstin: '29AAAAA0000A1Z5',
            tradeLicenseNumber: 'TL-8820',
            bankDetails: {
                accountHolderName: 'Apex Material Supplies',
                accountNumber: '9988112233',
                ifscCode: 'SBIN0001234',
                bankName: 'State Bank of India',
                branchName: 'Main Branch',
            },
            documents: [{ documentType: 'GSTIN', documentUrl: '/docs/gst.pdf' }],
        });
        expect(res.status).toBe(200);
        expect(res.body.companyName).toBe('Apex Material Supplies');
        expect(res.body.verificationStatus).toBe('pending');
    });
    it('3. POST /api/v1/supplier/catalogue adds new material catalogue item', async () => {
        vi.spyOn(SupplierCatalogueModel, 'create').mockResolvedValue({
            _id: 'cat-101',
            supplierUserId,
            materialName: 'OPC 53 Grade Cement',
            category: 'Cement & Concrete',
            specification: 'IS 12269 certified',
            brandManufacturer: 'UltraTech',
            uom: 'Bags',
            unitRate: 380,
            minimumOrderQuantity: 10,
            leadTimeDays: 2,
            stockStatus: 'in_stock',
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        const res = await request(app)
            .post('/api/v1/supplier/catalogue')
            .set('Authorization', `Bearer ${supplierToken}`)
            .send({
            materialName: 'OPC 53 Grade Cement',
            category: 'Cement & Concrete',
            specification: 'IS 12269 certified',
            brandManufacturer: 'UltraTech',
            uom: 'Bags',
            unitRate: 380,
            minimumOrderQuantity: 10,
            leadTimeDays: 2,
            stockStatus: 'in_stock',
        });
        expect(res.status).toBe(201);
        expect(res.body.materialName).toBe('OPC 53 Grade Cement');
        expect(res.body.unitRate).toBe(380);
    });
    it('4. POST /api/v1/supplier/rfqs creates an RFQ for material requirements', async () => {
        vi.spyOn(SupplierRfqModel, 'create').mockResolvedValue({
            _id: 'rfq-101',
            rfqCode: 'RFQ-998822',
            requesterUserId: contractorId,
            requesterRole: 'contractor',
            projectId,
            title: 'Bulk Cement Requirement for Slab Casting',
            items: [
                {
                    materialName: 'OPC 53 Cement',
                    category: 'Cement & Concrete',
                    specification: '50kg bag',
                    requiredQuantity: 500,
                    uom: 'Bags',
                },
            ],
            deliveryLocation: 'Plot 42, Hitec City',
            requiredDeliveryDate: new Date(),
            status: 'open',
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        const res = await request(app)
            .post('/api/v1/supplier/rfqs')
            .set('Authorization', `Bearer ${contractorToken}`)
            .send({
            projectId,
            title: 'Bulk Cement Requirement for Slab Casting',
            items: [
                {
                    materialName: 'OPC 53 Cement',
                    category: 'Cement & Concrete',
                    specification: '50kg bag',
                    requiredQuantity: 500,
                    uom: 'Bags',
                },
            ],
            deliveryLocation: 'Plot 42, Hitec City',
            requiredDeliveryDate: new Date().toISOString(),
        });
        expect(res.status).toBe(201);
        expect(res.body.rfqCode).toBe('RFQ-998822');
        expect(res.body.status).toBe('open');
    });
    it('5. POST /api/v1/supplier/quotations submits rate quotation for an RFQ', async () => {
        vi.spyOn(SupplierRfqModel, 'findById').mockResolvedValue({
            _id: 'rfq-101',
            rfqCode: 'RFQ-998822',
            requesterUserId: contractorId,
            requesterRole: 'contractor',
            projectId,
            title: 'Bulk Cement Requirement',
            items: [],
            deliveryLocation: 'Site A',
            requiredDeliveryDate: new Date(),
            status: 'open',
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        vi.spyOn(SupplierRfqModel, 'findByIdAndUpdate').mockResolvedValue({});
        vi.spyOn(SupplierQuotationModel, 'create').mockResolvedValue({
            _id: 'quo-101',
            quotationCode: 'QUO-88221',
            rfqId: 'rfq-101',
            supplierUserId,
            projectId,
            items: [
                {
                    materialName: 'OPC 53 Cement',
                    category: 'Cement & Concrete',
                    specification: '50kg bag',
                    quantity: 500,
                    uom: 'Bags',
                    unitRate: 360,
                    totalPrice: 180000,
                    leadTimeDays: 2,
                },
            ],
            subtotal: 180000,
            taxAmount: 32400,
            freightCharges: 2500,
            totalAmount: 214900,
            validityDate: new Date(),
            paymentTerms: 'Net 30 Days',
            revisionNumber: 1,
            status: 'submitted',
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        const res = await request(app)
            .post('/api/v1/supplier/quotations')
            .set('Authorization', `Bearer ${supplierToken}`)
            .send({
            rfqId: 'rfq-101',
            projectId,
            items: [
                {
                    materialName: 'OPC 53 Cement',
                    category: 'Cement & Concrete',
                    specification: '50kg bag',
                    quantity: 500,
                    uom: 'Bags',
                    unitRate: 360,
                    leadTimeDays: 2,
                },
            ],
            taxAmount: 32400,
            freightCharges: 2500,
            paymentTerms: 'Net 30 Days',
        });
        expect(res.status).toBe(201);
        expect(res.body.quotationCode).toBe('QUO-88221');
        expect(res.body.totalAmount).toBe(214900);
    });
    it('6. POST /api/v1/supplier/dispatch creates a dispatch challan against a purchase order', async () => {
        vi.spyOn(PurchaseOrderModel, 'findById').mockResolvedValue({
            _id: 'po-100',
            poReferenceCode: 'PO-2025-010',
            status: 'issued',
            save: async function () { this.status = 'partially_delivered'; return this; },
        });
        vi.spyOn(MaterialDeliveryModel, 'create').mockResolvedValue({
            _id: 'del-101',
            deliveryReferenceCode: 'DEL-990011',
            purchaseOrderId: 'po-100',
            projectId,
            dispatchedQuantity: 250,
            deliveredQuantity: 0,
            status: 'dispatched',
        });
        const res = await request(app)
            .post('/api/v1/supplier/dispatch')
            .set('Authorization', `Bearer ${supplierToken}`)
            .send({
            poId: 'po-100',
            projectId,
            dispatchedQuantity: 250,
            vehicleNumber: 'KA-01-EA-9920',
            driverName: 'Ramesh Kumar',
            driverPhone: '+919988776655',
            millTestCertificates: ['MTC-8891'],
        });
        expect(res.status).toBe(201);
        expect(res.body.delivery.deliveryReferenceCode).toBe('DEL-990011');
        expect(res.body.dispatchDetails.vehicleNumber).toBe('KA-01-EA-9920');
    });
    it('7. POST /api/v1/supplier/invoices creates a tax invoice for supplied materials', async () => {
        vi.spyOn(SupplierInvoiceModel, 'create').mockResolvedValue({
            _id: 'inv-101',
            invoiceCode: 'INV-887711',
            poId: 'po-100',
            poReferenceCode: 'PO-2025-010',
            supplierUserId,
            customerOrContractorUserId: contractorId,
            projectId,
            subtotal: 90000,
            taxAmount: 16200,
            freightCharges: 1500,
            totalAmount: 107700,
            amountPaid: 0,
            balanceDue: 107700,
            status: 'submitted',
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        const res = await request(app)
            .post('/api/v1/supplier/invoices')
            .set('Authorization', `Bearer ${supplierToken}`)
            .send({
            poId: 'po-100',
            poReferenceCode: 'PO-2025-010',
            customerOrContractorUserId: contractorId,
            projectId,
            lineItems: [
                { description: 'OPC 53 Grade Cement', quantity: 250, unitRate: 360, total: 90000 },
            ],
            taxAmount: 16200,
            freightCharges: 1500,
        });
        expect(res.status).toBe(201);
        expect(res.body.invoiceCode).toBe('INV-887711');
        expect(res.body.totalAmount).toBe(107700);
    });
    it('8. POST /api/v1/supplier/performance records evaluator rating for supplier', async () => {
        vi.spyOn(SupplierPerformanceModel, 'create').mockResolvedValue({
            _id: 'perf-101',
            supplierUserId,
            projectId,
            evaluatorUserId: contractorId,
            evaluatorRole: 'contractor',
            onTimeDeliveryScore: 5,
            qualityAcceptanceScore: 5,
            pricingCompetitivenessScore: 4,
            overallRating: 4.7,
            createdAt: new Date(),
        });
        vi.spyOn(SupplierPerformanceModel, 'find').mockResolvedValue([
            { overallRating: 4.7 },
        ]);
        vi.spyOn(SupplierProfileModel, 'findOneAndUpdate').mockResolvedValue({});
        const res = await request(app)
            .post('/api/v1/supplier/performance')
            .set('Authorization', `Bearer ${contractorToken}`)
            .send({
            supplierUserId,
            projectId,
            onTimeDeliveryScore: 5,
            qualityAcceptanceScore: 5,
            pricingCompetitivenessScore: 4,
            reviewComments: 'Exceeded expected delivery timelines with zero defects.',
        });
        expect(res.status).toBe(201);
        expect(res.body.overallRating).toBe(4.7);
    });
});

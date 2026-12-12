import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { CustomerProject } from '../modules/customer/domain/CustomerProject.js';
import { User } from '../modules/auth/domain/User.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
let app;
let clientToken;
let architectToken;
let adminToken;
const clientId = '507f1f77bcf86cd799439011';
const architectId = '507f1f77bcf86cd799439022';
const adminId = '507f1f77bcf86cd799439033';
beforeAll(async () => {
    process.env.PROJECT_CURRENCY_APPROVAL_REFERENCE = 'R01-CP03-BD-001';
    process.env.SUPPORTED_PROJECT_CURRENCIES = 'INR,USD';
    process.env.PRIMARY_PROJECT_CURRENCY = 'INR';
    process.env.PROJECT_TIMELINE_APPROVAL_REFERENCE = 'R01-CP03-BD-001';
    process.env.REQUIRED_FEASIBILITY_REQUIREMENT_FIELDS = 'projectDescription,projectObjectives';
    process.env.PROJECT_REQUIREMENTS_APPROVAL_REFERENCE = 'R01-CP03-BD-001';
    app = (await import('../app.js')).app;
    clientToken = await generateToken({ id: clientId, email: 'client@example.com', name: 'Test Client', role: 'client' });
    architectToken = await generateToken({ id: architectId, email: 'architect@example.com', name: 'Test Architect', role: 'architect' });
    adminToken = await generateToken({ id: adminId, email: 'admin@example.com', name: 'Test Admin', role: 'admin' });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    vi.spyOn(User, 'findById').mockImplementation((id) => ({
        select: vi.fn().mockImplementation(async () => ({
            _id: String(id),
            role: String(id) === architectId ? 'architect' : String(id) === adminId ? 'admin' : 'client',
            status: 'active',
        })),
    }));
});
describe('Item 027 (Budget & Timeline) & Item 028 (Project Requirements) Verification', () => {
    it('1. GET /api/v1/customer/project-config returns active approved business configuration', async () => {
        const res = await request(app)
            .get('/api/v1/customer/project-config')
            .set('Authorization', `Bearer ${clientToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.currencies).toEqual(['INR', 'USD']);
        expect(res.body.data.primaryCurrency).toBe('INR');
        expect(res.body.data.requireExpectedProjectDates).toBe(true);
        expect(res.body.data.feasibilityRequiredFields).toEqual(['projectDescription', 'projectObjectives']);
        expect(res.body.data.approvalReference).toBe('R01-CP03-BD-001');
    });
    it('2. Item 027: Allows saving incomplete budget and timeline during draft saving', async () => {
        vi.spyOn(CustomerProject, 'findOne').mockReturnValue({ select: vi.fn().mockResolvedValue(null) });
        vi.spyOn(CustomerProject.prototype, 'save').mockImplementation(async function () {
            this._id ||= '607f1f77bcf86cd799439001';
            return this;
        });
        const res = await request(app)
            .post('/api/v1/customer/projects/drafts')
            .set('Authorization', `Bearer ${clientToken}`)
            .set('Idempotency-Key', 'draft-key-027-001-abcdef123456')
            .send({
            name: 'Draft Villa Project',
            propertyType: 'Residential Villa',
            intendedUse: 'Residential',
            // totalBudget and expected dates omitted for draft
        });
        expect(res.status).toBe(201);
        expect(res.body.status).toBe('success');
    });
    it('3. Item 027: Rejects budget <= 0 or invalid currency on final submission', async () => {
        const mockProject = {
            _id: '607f1f77bcf86cd799439002',
            ownerId: clientId,
            name: 'Villa Submission Test',
            propertyType: 'Residential Villa',
            intendedUse: 'Residential',
            ownershipType: 'Sole Ownership',
            totalBudget: -500,
            currency: 'EUR',
            status: 'draft',
            submissionStatus: 'draft',
            toObject: function () { return this; },
            markModified: vi.fn(),
            save: vi.fn().mockResolvedValue(true),
        };
        vi.spyOn(CustomerProject, 'findOne').mockResolvedValue(mockProject);
        const res = await request(app)
            .post('/api/v1/customer/projects/607f1f77bcf86cd799439002/submit-feasibility')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({});
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('Complete the required project brief fields');
        expect(res.body.fields.totalBudget).toContain('positive');
        expect(res.body.fields.currency).toContain('supported currency');
    });
    it('4. Item 027: Rejects submission when completion date is not later than start date', async () => {
        const mockProject = {
            _id: '607f1f77bcf86cd799439003',
            ownerId: clientId,
            name: 'Villa Date Test',
            propertyType: 'Residential Villa',
            intendedUse: 'Residential',
            ownershipType: 'Sole Ownership',
            totalBudget: 1000000,
            currency: 'INR',
            expectedStartDate: '2025-10-15',
            expectedCompletionDate: '2025-10-10', // Invalid: completion before start
            projectDescription: 'A modern villa construction.',
            projectObjectives: 'Build a 3-bedroom luxury villa.',
            status: 'draft',
            submissionStatus: 'draft',
            toObject: function () { return this; },
            markModified: vi.fn(),
            save: vi.fn().mockResolvedValue(true),
        };
        vi.spyOn(CustomerProject, 'findOne').mockResolvedValue(mockProject);
        const res = await request(app)
            .post('/api/v1/customer/projects/607f1f77bcf86cd799439003/submit-feasibility')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({});
        expect(res.status).toBe(400);
        expect(res.body.fields.expectedCompletionDate).toContain('Completion date must be later than the start date');
    });
    it('5. Item 027 & 028: Validates start/completion dates and calculates duration in calendar days', async () => {
        const mockProject = {
            _id: '607f1f77bcf86cd799439004',
            ownerId: clientId,
            name: 'Valid Villa Project',
            propertyType: 'Residential Villa',
            intendedUse: 'Residential',
            ownershipType: 'Sole Ownership',
            location: '123 Palm Grove, Bengaluru, Karnataka, 560001, India',
            address: {
                addressLine1: '123 Palm Grove',
                country: 'IN',
                stateProvince: 'Karnataka',
                city: 'Bengaluru',
                postalCode: '560001',
            },
            plotShape: 'Rectangular',
            plotLength: 60,
            plotWidth: 40,
            dimensionUnit: 'Feet',
            totalPlotArea: 2400,
            areaUnit: 'Square Feet',
            totalBudget: 5000000,
            currency: 'INR',
            expectedStartDate: '2025-06-01',
            expectedCompletionDate: '2025-12-01',
            estimatedDurationDays: 183,
            projectDescription: 'Constructing a two-story villa with modern layout.',
            projectObjectives: 'Energy efficient family residence.',
            numberOfFloors: 2,
            roomRequirements: ['4 Bedrooms', '1 Living Room', '1 Kitchen'],
            amenities: ['Garden', 'Swimming Pool'],
            status: 'draft',
            submissionStatus: 'draft',
            feasibilityStatus: undefined,
            requirementsVersion: 1,
            ownershipDocuments: [{ id: 'doc-1', documentType: 'Title Deed', verificationStatus: 'Verified' }],
            markModified: vi.fn(),
            save: vi.fn().mockResolvedValue(true),
            toObject: function () { return this; },
        };
        vi.spyOn(CustomerProject, 'findOne').mockResolvedValue(mockProject);
        const res = await request(app)
            .post('/api/v1/customer/projects/607f1f77bcf86cd799439004/submit-feasibility')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({});
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(mockProject.submissionStatus).toBe('submitted');
        expect(mockProject.feasibilityStatus).toBe('pending_review');
        expect(mockProject.estimatedDurationDays).toBe(183);
    });
    it('6. Item 028: Rejects final submission when projectDescription or projectObjectives is missing', async () => {
        const mockProject = {
            _id: '607f1f77bcf86cd799439005',
            ownerId: clientId,
            name: 'Missing Description Villa',
            propertyType: 'Residential Villa',
            intendedUse: 'Residential',
            ownershipType: 'Individual Ownership',
            totalBudget: 2500000,
            currency: 'USD',
            expectedStartDate: '2025-07-01',
            expectedCompletionDate: '2026-01-01',
            // projectDescription and projectObjectives missing
            status: 'draft',
            submissionStatus: 'draft',
            toObject: function () { return this; },
        };
        vi.spyOn(CustomerProject, 'findOne').mockResolvedValue(mockProject);
        const res = await request(app)
            .post('/api/v1/customer/projects/607f1f77bcf86cd799439005/submit-feasibility')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({});
        expect(res.status).toBe(400);
        expect(res.body.fields.projectDescription).toBeDefined();
        expect(res.body.fields.projectObjectives).toBeDefined();
    });
    it('7. Item 028: Validates optional fields (e.g. numberOfFloors range 1-200)', async () => {
        const mockProject = {
            _id: '607f1f77bcf86cd799439006',
            ownerId: clientId,
            scopeApproved: false,
            scopeApprovalStatus: 'pending',
            currentPhase: 'onboarding',
            status: 'draft',
            currency: 'INR',
            toObject: function () { return this; },
            save: vi.fn().mockResolvedValue(true),
        };
        vi.spyOn(CustomerProject, 'findOne').mockResolvedValue(mockProject);
        const res = await request(app)
            .patch('/api/v1/customer/projects/607f1f77bcf86cd799439006/details')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({
            numberOfFloors: 250, // Exceeds max 200
        });
        expect(res.status).toBe(400);
        expect(res.body.fields.numberOfFloors).toContain('between 1 and 200');
    });
    it('8. Item 028: Prevents protected field manipulation in detail updates', async () => {
        const mockProject = {
            _id: '607f1f77bcf86cd799439007',
            ownerId: clientId,
            scopeApproved: false,
            scopeApprovalStatus: 'pending',
            currentPhase: 'onboarding',
            status: 'draft',
            currency: 'INR',
            toObject: function () { return this; },
        };
        vi.spyOn(CustomerProject, 'findOne').mockResolvedValue(mockProject);
        const res = await request(app)
            .patch('/api/v1/customer/projects/607f1f77bcf86cd799439007/details')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({
            scopeApproved: true,
            requirementsVersion: 99,
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('Please correct the project details');
        expect(res.body.fields.scopeApproved).toBeDefined();
        expect(res.body.fields.requirementsVersion).toBeDefined();
    });
    it('9. Item 028: Rejects direct detail updates after scope approval and requires revision request', async () => {
        const mockApprovedProject = {
            _id: '607f1f77bcf86cd799439008',
            ownerId: clientId,
            scopeApproved: true,
            scopeApprovalStatus: 'approved',
            currentPhase: 'design',
            status: 'active',
            scopeVersion: 'v1.0',
            toObject: function () { return this; },
        };
        vi.spyOn(CustomerProject, 'findOne').mockResolvedValue(mockApprovedProject);
        const res = await request(app)
            .patch('/api/v1/customer/projects/607f1f77bcf86cd799439008/details')
            .set('Authorization', `Bearer ${clientToken}`)
            .send({
            name: 'Updated Name Attempt',
        });
        expect(res.status).toBe(409);
        expect(res.body.error).toContain('Project details can only be changed before scope approval');
    });
});

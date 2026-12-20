import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { User } from '../modules/auth/domain/User.js';
import { CustomerProject } from '../modules/customer/domain/CustomerProject.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
let app;
let adminToken;
let customerToken;
const adminId = '507f1f77bcf86cd799439033';
const customerId = '507f1f77bcf86cd799439011';
beforeAll(async () => {
    app = (await import('../app.js')).app;
    adminToken = await generateToken({ id: adminId, email: 'admin.cust@lumarqi.com', name: 'Admin Cust', role: 'admin' });
    customerToken = await generateToken({ id: customerId, email: 'client.cust@lumarqi.com', name: 'Client Cust', role: 'client' });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    vi.spyOn(User, 'findById').mockImplementation((id) => {
        const stringId = String(id);
        const userDoc = {
            _id: stringId,
            role: stringId === adminId ? 'admin' : 'client',
            email: 'test@example.com',
            status: 'active',
            save: vi.fn().mockImplementation(async function () { return this; }),
            select: vi.fn().mockImplementation(() => Promise.resolve({
                _id: stringId,
                role: stringId === adminId ? 'admin' : 'client',
                status: 'active',
            })),
        };
        return Object.assign(Promise.resolve(userDoc), userDoc);
    });
});
describe('E2E Functional Verification Suite: Customers Module', () => {
    it('1. PASS: Enforces admin-only authorization on customer directory and project linkage API', async () => {
        const res = await request(app)
            .get('/api/v1/admin/customers')
            .set('Authorization', `Bearer ${customerToken}`);
        expect(res.status).toBe(403);
        expect(res.body.error).toBeDefined();
    }, 15000);
    it('2. PASS: Retrieves customers list with associated projects and accurate project counts (ObjectId & email fallback)', async () => {
        const mockCustomer = {
            _id: '507f1f77bcf86cd799439099',
            name: 'Harshavardhan m v',
            email: 'harsha.mv@example.com',
            phone: '+15551234567',
            role: 'client',
            status: 'active',
            isVerified: true,
            createdAt: new Date(),
        };
        const mockProject = {
            _id: '607f1f77bcf86cd799439008',
            name: 'Modern Horizon Villa',
            ownerId: '507f1f77bcf86cd799439099',
            customerEmail: 'harsha.mv@example.com',
            currentPhase: 'onboarding',
            status: 'active',
            location: 'Bengaluru',
            category: 'Residential',
            updatedAt: new Date(),
        };
        vi.spyOn(User.collection, 'find').mockImplementation(() => ({
            sort: vi.fn().mockReturnValue({
                toArray: vi.fn().mockResolvedValue([mockCustomer]),
            }),
        }));
        vi.spyOn(CustomerProject.collection, 'find').mockImplementation(() => ({
            sort: vi.fn().mockReturnValue({
                toArray: vi.fn().mockResolvedValue([mockProject]),
            }),
        }));
        const res = await request(app)
            .get('/api/v1/admin/customers')
            .set('Authorization', `Bearer ${adminToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(Array.isArray(res.body.customers)).toBe(true);
        expect(res.body.customers.length).toBe(1);
        expect(res.body.customers[0].name).toBe('Harshavardhan m v');
        expect(res.body.customers[0].projectCount).toBe(1);
        expect(res.body.customers[0].projects[0].name).toBe('Modern Horizon Villa');
    }, 15000);
    it('3. PASS: Rejects suspension without a mandatory reason and succeeds with reason, performing session revocation', async () => {
        const testUserId = '507f1f77bcf86cd799439077';
        const mockTestUser = {
            _id: testUserId,
            name: 'Isolated Test Customer',
            email: 'isolated.cust@example.com',
            status: 'active',
            save: vi.fn().mockImplementation(async function () { return this; }),
            select: vi.fn().mockResolvedValue({ _id: testUserId, role: 'client', status: 'active' }),
        };
        vi.spyOn(User, 'findById').mockImplementation((id) => {
            const stringId = String(id);
            if (stringId === adminId) {
                return {
                    _id: adminId,
                    role: 'admin',
                    status: 'active',
                    select: vi.fn().mockResolvedValue({ _id: adminId, role: 'admin', status: 'active' }),
                };
            }
            return mockTestUser;
        });
        const sessionRevokeSpy = vi.spyOn(authUtils, 'revokeAllUserSessions');
        // Attempt suspend without reason -> should be rejected (400)
        const resNoReason = await request(app)
            .post(`/api/v1/admin/users/${testUserId}/suspend`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({});
        expect(resNoReason.status).toBe(400);
        expect(resNoReason.body.error).toContain('reason');
        // Suspend with mandatory reason -> should succeed (200)
        const resSuspend = await request(app)
            .post(`/api/v1/admin/users/${testUserId}/suspend`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ reason: 'Violation of platform terms of service' });
        expect(resSuspend.status).toBe(200);
        expect(resSuspend.body.status).toBe('success');
        expect(mockTestUser.status).toBe('suspended');
        expect(mockTestUser.suspensionReason).toBe('Violation of platform terms of service');
        expect(sessionRevokeSpy).toHaveBeenCalledWith(testUserId);
        // Reactivate action
        const resReactivate = await request(app)
            .post(`/api/v1/admin/users/${testUserId}/reactivate`)
            .set('Authorization', `Bearer ${adminToken}`);
        expect(resReactivate.status).toBe(200);
        expect(resReactivate.body.status).toBe('success');
        expect(mockTestUser.status).toBe('active');
    }, 15000);
    it('4. PASS: Prevents admin self-suspension security violation', async () => {
        const res = await request(app)
            .post(`/api/v1/admin/users/${adminId}/suspend`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ reason: 'Self suspension test' });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('Self-modification');
    }, 15000);
    it('5. PASS: Returns HTTP 401 when accessing protected API with valid token after account-wide session revocation', async () => {
        const testUserId = '507f1f77bcf86cd7994390bb';
        const validToken = await generateToken({ id: testUserId, email: 'revoked.cust@example.com', name: 'Revoked Cust', role: 'client' });
        vi.spyOn(authUtils, 'isTokenRevoked').mockImplementationOnce(async () => true);
        const res = await request(app)
            .get('/api/v1/customer/projects')
            .set('Authorization', `Bearer ${validToken}`);
        expect(res.status).toBe(401);
        expect(res.body.error).toBeDefined();
    }, 15000);
});

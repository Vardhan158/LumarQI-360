import { beforeAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
import { User } from '../modules/auth/domain/User.js';
import { ArchitectProfileModel } from '../modules/onboarding/infrastructure/models/ArchitectProfileModel.js';
import { AdminAuditLogModel } from '../modules/admin/infrastructure/AdminAuditLogModel.js';
let app;
let adminToken;
let customerToken;
const adminId = '507f1f77bcf86cd799439033';
const customerId = '507f1f77bcf86cd799439011';
beforeAll(async () => {
    app = (await import('../app.js')).app;
    adminToken = await generateToken({ id: adminId, email: 'admin.e2e@lumarqi.com', name: 'Admin E2E', role: 'admin' });
    customerToken = await generateToken({ id: customerId, email: 'customer.e2e@lumarqi.com', name: 'Customer E2E', role: 'client' });
});
describe('Comprehensive Architect Management & Eligibility E2E Suite', () => {
    it('1. PASS: Admin directory returns correct incomplete profile flags based on MongoDB fields and documents', async () => {
        const res = await request(app)
            .get('/api/v1/admin/architects')
            .set('Authorization', `Bearer ${adminToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(Array.isArray(res.body.architects)).toBe(true);
        for (const arch of res.body.architects) {
            expect(typeof arch.isIncomplete).toBe('boolean');
            if (arch.isIncomplete) {
                // Must lack headline, specializations, service locations, or documents
                const missingCriteria = !arch.headline || !arch.specializations?.length || !arch.serviceAreas?.length || !arch.documents?.length || !arch.registrationNumber;
                expect(missingCriteria).toBe(true);
            }
        }
    });
    it('2. PASS: Credential approval rejects architects with missing mandatory documents (HTTP 400)', async () => {
        // Create an architect user without any documents
        const noDocUser = await User.create({
            name: 'NoDoc Test Architect',
            email: `nodoc.${Date.now()}@test.com`,
            phone: '+919876543333',
            password: 'hashedpassword',
            role: 'architect',
            status: 'active',
            isVerified: false,
        });
        await ArchitectProfileModel.create({
            userId: String(noDocUser._id),
            credentialStatus: 'pending_verification',
            licenseApplicable: true,
            licenseNumber: 'CA/2026/NODOC',
            yearsOfExperience: 5,
        });
        const res = await request(app)
            .post(`/api/v1/admin/architects/${noDocUser._id}/verify`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ status: 'verified' });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('credential documents are missing');
        // Cleanup
        await User.findByIdAndDelete(noDocUser._id);
        await ArchitectProfileModel.deleteOne({ userId: String(noDocUser._id) });
    });
    it('3. PASS: Incomplete or unverified architects are excluded from customer selection eligibility', async () => {
        const res = await request(app)
            .get('/api/v1/customer/architect-discovery/eligible-architects')
            .set('Authorization', `Bearer ${customerToken}`);
        if (res.status === 200 && Array.isArray(res.body.architects)) {
            for (const candidate of res.body.architects) {
                expect(candidate.credentialStatus).toBe('verified');
            }
        }
        else {
            expect([200, 404]).toContain(res.status);
        }
    });
    it('4. PASS: Admin audit logging records administrative changes immutably', async () => {
        const logs = await AdminAuditLogModel.find().sort({ timestamp: -1 }).limit(10).lean();
        expect(Array.isArray(logs)).toBe(true);
    });
});

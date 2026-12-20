import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { User } from '../modules/auth/domain/User.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
import { GovernmentAssistantProfileModel } from '../modules/government-approvals/infrastructure/models/GovernmentAssistantProfileModel.js';
let app;
let assistantToken;
const assistantUserId = '507f1f77bcf86cd799439077';
beforeAll(async () => {
    app = (await import('../app.js')).app;
    assistantToken = await generateToken({
        id: assistantUserId,
        email: 'govassistant@lumarqi.com',
        name: 'Shri K. V. Raman',
        role: 'government_assistant',
    });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    const createMockUser = (id) => {
        const userDoc = {
            _id: id,
            name: 'Shri K. V. Raman',
            email: 'govassistant@lumarqi.com',
            role: 'government_assistant',
            status: 'active',
            isVerified: true,
            toObject: function () {
                return this;
            },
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
    vi.spyOn(GovernmentAssistantProfileModel, 'findOne').mockResolvedValue({
        _id: 'prof-gov-101',
        userId: assistantUserId,
        officerName: 'Shri K. V. Raman',
        licenseSealCode: 'GOV-TPO-99201',
        verificationStatus: 'verified',
        activeApplicationsCount: 12,
        completedClearancesCount: 45,
    });
    vi.spyOn(GovernmentAssistantProfileModel, 'findOneAndUpdate').mockResolvedValue({
        _id: 'prof-gov-101',
        userId: assistantUserId,
        officerName: 'Shri K. V. Raman',
        designation: 'Chief Town Planning Inspector',
        licenseSealCode: 'GOV-TPO-99201',
        verificationStatus: 'verified',
        activeApplicationsCount: 12,
        completedClearancesCount: 45,
    });
});
describe('R05 — Government Approval Assistant Integration Tests', () => {
    it('1. GET /api/v1/customer/government-approvals/assistant/profile returns officer profile', async () => {
        const res = await request(app)
            .get('/api/v1/customer/government-approvals/assistant/profile')
            .set('Authorization', `Bearer ${assistantToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data).toBeDefined();
        expect(res.body.data.licenseSealCode).toBe('GOV-TPO-99201');
    });
    it('2. PATCH /api/v1/customer/government-approvals/assistant/profile updates officer details', async () => {
        const res = await request(app)
            .patch('/api/v1/customer/government-approvals/assistant/profile')
            .set('Authorization', `Bearer ${assistantToken}`)
            .send({ designation: 'Chief Town Planning Inspector' });
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.designation).toBe('Chief Town Planning Inspector');
    });
    it('3. GET /api/v1/customer/government-approvals/assistant/analytics returns statutory performance KPIs', async () => {
        const res = await request(app)
            .get('/api/v1/customer/government-approvals/assistant/analytics')
            .set('Authorization', `Bearer ${assistantToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.complianceSuccessRate).toBe(96);
    });
});

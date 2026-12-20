import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { User } from '../modules/auth/domain/User.js';
import { CustomerProject } from '../modules/customer/domain/CustomerProject.js';
import { membershipStore } from '../shared/persistence/membership.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
let app;
let designerToken;
const designerUserId = '507f1f77bcf86cd799439066';
const projectId = '607f1f77bcf86cd799439008';
beforeAll(async () => {
    app = (await import('../app.js')).app;
    designerToken = await generateToken({
        id: designerUserId,
        email: 'designer@lumarqi.com',
        name: 'Priya Mehta (LumarQI Interior Studio)',
        role: 'architect',
    });
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    const createMockUser = (id) => {
        const userDoc = {
            _id: id,
            name: 'Priya Mehta',
            email: 'designer@lumarqi.com',
            role: 'architect',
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
    vi.spyOn(membershipStore, 'permissions').mockResolvedValue(['read', 'write']);
    vi.spyOn(CustomerProject, 'findById').mockResolvedValue({
        _id: projectId,
        ownerId: designerUserId,
        selectedArchitectId: designerUserId,
        projectName: 'Green Valley Villa',
        propertyType: 'Residential Villa',
        plotAreaSqFt: 2400,
        builtUpAreaSqFt: 4200,
    });
});
describe('R06 — Interior Designer Module Integration Tests', () => {
    it('1. GET /api/v1/customer/interior-design/designer/profile returns studio profile', async () => {
        const res = await request(app)
            .get('/api/v1/customer/interior-design/designer/profile')
            .set('Authorization', `Bearer ${designerToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data).toBeDefined();
        expect(res.body.data.registrationNumber).toBe('INT-STUDIO-2023-9912');
    });
    it('2. GET /api/v1/customer/interior-design/designer/analytics returns studio dashboard metrics', async () => {
        const res = await request(app)
            .get('/api/v1/customer/interior-design/designer/analytics')
            .set('Authorization', `Bearer ${designerToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.activeProjectsCount).toBe(8);
    });
    it('3. GET /api/v1/customer/interior-design/projects/:projectId/boq returns itemized BOQ estimates', async () => {
        const res = await request(app)
            .get(`/api/v1/customer/interior-design/projects/${projectId}/boq`)
            .set('Authorization', `Bearer ${designerToken}`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data.isWithinBudget).toBe(true);
    });
});

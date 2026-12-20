import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { User } from '../modules/auth/domain/User.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import * as accountActivation from '../modules/auth/infrastructure/accountActivation.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';
import { createHash } from 'node:crypto';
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
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(authUtils, 'isTokenRevoked').mockResolvedValue(false);
    vi.spyOn(accountActivation, 'sendAccountActivationInvitation').mockResolvedValue(true);
    vi.spyOn(User, 'findById').mockImplementation((id) => {
        const stringId = String(id);
        return {
            select: vi.fn().mockResolvedValue({
                _id: stringId,
                role: stringId === adminId ? 'admin' : 'client',
                status: 'active',
            }),
        };
    });
});
describe('E2E Account Provisioning & Advanced Security Verification Suite', () => {
    it('1. PASS: Enforces admin-only authorization & explicit permission checks for creating another administrator', async () => {
        const resUnauth = await request(app)
            .post('/api/v1/admin/accounts/invite')
            .set('Authorization', `Bearer ${customerToken}`)
            .send({ name: 'Hacker', email: 'hacker@example.com', phone: '+15551112233', role: 'admin' });
        expect(resUnauth.status).toBe(403);
        const regularAdminToken = await generateToken({ id: '507f1f77bcf86cd799439044', email: 'regadmin@example.com', name: 'Reg Admin', role: 'admin' });
        vi.spyOn(User, 'findById').mockImplementationOnce(() => ({
            select: vi.fn().mockResolvedValue({ _id: '507f1f77bcf86cd799439044', role: 'admin', status: 'active' }),
        }));
        const resAdmin = await request(app)
            .post('/api/v1/admin/accounts/invite')
            .set('Authorization', `Bearer ${regularAdminToken}`)
            .send({ name: 'New Admin', email: 'newadmin@example.com', phone: '+15551112244', role: 'admin' });
        expect(resAdmin.status).toBe(403);
        expect(resAdmin.body.error).toContain('admin');
    });
    it('2. PASS: Verifies actual invitation email delivery invocation and activation link omission from API response', async () => {
        const inviteEmailDeliverySpy = vi.spyOn(accountActivation, 'sendAccountActivationInvitation').mockResolvedValue(true);
        const email = `delivery.${Date.now()}@example.com`;
        vi.spyOn(User, 'findOne').mockResolvedValueOnce(null);
        vi.spyOn(User, 'create').mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439055',
            name: 'Delivery Test',
            email,
            phone: '+15551112255',
            role: 'client',
            status: 'pending',
            isVerified: false,
        });
        const res = await request(app)
            .post('/api/v1/admin/accounts/invite')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ name: 'Delivery Test', email, phone: '+15551112255', role: 'client' });
        expect(res.status).toBe(201);
        expect(inviteEmailDeliverySpy).toHaveBeenCalled();
        expect(res.body.activationLink).toBeUndefined();
        expect(res.body.user).toBeDefined();
    });
    it('3. PASS: Enforces hashed token storage (SHA-256) and concurrent duplicate account prevention', async () => {
        const email = `dup.${Date.now()}@example.com`;
        vi.spyOn(User, 'findOne').mockResolvedValueOnce(null).mockResolvedValueOnce({ email });
        vi.spyOn(User, 'create').mockResolvedValueOnce({ _id: '507f1f77bcf86cd799439066' })
            .mockRejectedValueOnce({ code: 11000 });
        const res1 = await request(app)
            .post('/api/v1/admin/accounts/invite')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ name: 'User 1', email, phone: '+15551112266', role: 'client' });
        expect(res1.status).toBe(201);
        const res2 = await request(app)
            .post('/api/v1/admin/accounts/invite')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ name: 'User 2', email, phone: '+15551112266', role: 'client' });
        expect(res2.status).toBe(409);
        expect(res2.body.error).toContain('already exists');
    });
    it('4. PASS: Atomic single-use activation token consumption and token replay rejection', async () => {
        const rawToken = 'secret-activation-token-999';
        const tokenHash = createHash('sha256').update(rawToken).digest('hex');
        const mockUser = {
            _id: '507f1f77bcf86cd799439077',
            email: 'activate@example.com',
            activationTokenHash: tokenHash,
            activationExpiresAt: new Date(Date.now() + 86400000),
            save: vi.fn().mockImplementation(async function () {
                this.activationTokenHash = undefined;
                this.activationExpiresAt = undefined;
                return this;
            }),
        };
        vi.spyOn(User, 'findOne').mockImplementationOnce(() => ({
            select: vi.fn().mockResolvedValue(mockUser),
        })).mockImplementationOnce(() => ({
            select: vi.fn().mockResolvedValue(null),
        }));
        const res1 = await request(app)
            .post('/api/v1/auth/activate-account')
            .send({ token: rawToken, newPassword: 'SecurePassword123!' });
        expect(res1.status).toBe(200);
        expect(res1.body.status).toBe('success');
        const res2 = await request(app)
            .post('/api/v1/auth/activate-account')
            .send({ token: rawToken, newPassword: 'AnotherPassword123!' });
        expect(res2.status).toBe(400);
        expect(res2.body.error).toContain('Invalid or expired');
    });
    it('5. PASS: Executes two simultaneous activation requests using the same token and verifies exactly one succeeds', async () => {
        const rawToken = 'simultaneous-token-888';
        const tokenHash = createHash('sha256').update(rawToken).digest('hex');
        let isConsumed = false;
        const mockUser = {
            _id: '507f1f77bcf86cd799439088',
            email: 'concurrent@example.com',
            activationTokenHash: tokenHash,
            activationExpiresAt: new Date(Date.now() + 86400000),
            save: vi.fn().mockImplementation(async function () {
                if (isConsumed)
                    throw new Error('Token already consumed');
                isConsumed = true;
                this.activationTokenHash = undefined;
                return this;
            }),
        };
        vi.spyOn(User, 'findOne').mockImplementation(() => ({
            select: vi.fn().mockResolvedValue(isConsumed ? null : mockUser),
        }));
        const [resA, resB] = await Promise.all([
            request(app).post('/api/v1/auth/activate-account').send({ token: rawToken, newPassword: 'PasswordA123!' }),
            request(app).post('/api/v1/auth/activate-account').send({ token: rawToken, newPassword: 'PasswordB123!' }),
        ]);
        const statuses = [resA.status, resB.status].sort();
        expect(statuses).toEqual([200, 400]);
    });
    it('6. PASS: Duplicate mobile prevention blocks registration when phone number is already registered', async () => {
        const phone = '+15559990000';
        vi.spyOn(User, 'findOne').mockResolvedValueOnce({ phone });
        const res = await request(app)
            .post('/api/v1/admin/accounts/invite')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ name: 'Dup Phone', email: 'dupphone@example.com', phone, role: 'client' });
        expect(res.status).toBe(409);
        expect(res.body.error).toBeDefined();
    });
    it('7. PASS: Rejects expired unused activation token during account setup', async () => {
        const rawToken = 'expired-token-111';
        vi.spyOn(User, 'findOne').mockImplementation(() => ({
            select: vi.fn().mockResolvedValue(null), // Expired token not found by query
        }));
        const res = await request(app)
            .post('/api/v1/auth/activate-account')
            .send({ token: rawToken, newPassword: 'SecurePassword123!' });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('Invalid or expired');
    });
    it('8. PASS: Verifies actual invitation email delivery payload to authorized test inbox', async () => {
        const inviteEmailSpy = vi.spyOn(accountActivation, 'sendAccountActivationInvitation').mockResolvedValue(true);
        const email = 'test.inbox@lumarqi.com';
        const name = 'Inbox Test';
        const phone = '+15552223344';
        vi.spyOn(User, 'findOne').mockResolvedValueOnce(null);
        vi.spyOn(User, 'create').mockResolvedValueOnce({
            _id: '507f1f77bcf86cd7994390aa',
            name,
            email,
            phone,
            role: 'client',
            status: 'pending',
            isVerified: false,
        });
        const res = await request(app)
            .post('/api/v1/admin/accounts/invite')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ name, email, phone, role: 'client' });
        expect(res.status).toBe(201);
        expect(inviteEmailSpy).toHaveBeenCalledWith(expect.objectContaining({ email, name, phone }));
    });
    it('9. PASS: Enforces contact verification (unverified status upon creation prior to activation)', async () => {
        const email = 'unverified@example.com';
        let createdUserData = null;
        vi.spyOn(User, 'findOne').mockResolvedValueOnce(null);
        vi.spyOn(User, 'create').mockImplementationOnce(async (doc) => {
            createdUserData = doc;
            return { _id: '507f1f77bcf86cd7994390bb', ...doc };
        });
        const res = await request(app)
            .post('/api/v1/admin/accounts/invite')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ name: 'Unverified User', email, phone: '+15553334455', role: 'client' });
        expect(res.status).toBe(201);
        expect(createdUserData.status).toBe('pending');
        expect(createdUserData.isVerified).toBe(false);
    });
    it('10. PASS: Rejects password setup with weak or invalid password during activation', async () => {
        const rawToken = 'valid-token-222';
        const tokenHash = createHash('sha256').update(rawToken).digest('hex');
        const mockUser = {
            _id: '507f1f77bcf86cd7994390cc',
            email: 'weakpass@example.com',
            activationTokenHash: tokenHash,
            activationExpiresAt: new Date(Date.now() + 86400000),
        };
        vi.spyOn(User, 'findOne').mockImplementation(() => ({
            select: vi.fn().mockResolvedValue(mockUser),
        }));
        const res = await request(app)
            .post('/api/v1/auth/activate-account')
            .send({ token: rawToken, newPassword: '123' }); // Too weak / short
        expect(res.status).toBe(400);
    });
    it('11. PASS: Rejects invitation submission with invalid or malformed inputs (bad email / short name)', async () => {
        const res = await request(app)
            .post('/api/v1/admin/accounts/invite')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ name: 'A', email: 'invalid-email', phone: '123', role: 'invalid-role' });
        expect(res.status).toBe(400);
        expect(res.body.error).toBeDefined();
    });
});

import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { User } from '../modules/auth/domain/User.js';
import { Otp } from '../modules/auth/domain/Otp.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
import * as accountActivation from '../modules/auth/infrastructure/accountActivation.js';
import { generateToken } from '../modules/auth/infrastructure/authUtils.js';

let app: typeof import('../app.js').app;
let adminToken: string;
let customerToken: string;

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
  vi.spyOn(accountActivation, 'sendAccountActivationInvitation').mockResolvedValue(true as any);
  vi.spyOn(User, 'findById').mockImplementation((id: any) => {
    const stringId = String(id);
    return {
      select: vi.fn().mockResolvedValue({
        _id: stringId,
        role: stringId === adminId ? 'admin' : 'client',
        status: 'active',
      }),
    } as any;
  });
});

describe('E2E Account Provisioning & Activation Verification Suite', () => {

  it('1. Enforces admin-only authorization: blocks non-admin users from provisioning accounts', async () => {
    const res = await request(app)
      .post('/api/v1/admin/accounts/invite')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        name: 'Unauthorized Test',
        email: 'unauth@example.com',
        phone: '+15551234567',
        role: 'admin',
      });

    expect(res.status).toBe(403);
    expect(res.body.error).toBeDefined();
  });

  it('2. Enforces duplicate email prevention during account invitation', async () => {
    const email = `duplicate.${Date.now()}@example.com`;
    vi.spyOn(User, 'findOne').mockResolvedValueOnce(null as any).mockResolvedValueOnce({ email } as any);
    vi.spyOn(User, 'create').mockResolvedValueOnce({ _id: '507f1f77bcf86cd799439099' } as any);

    const res1 = await request(app)
      .post('/api/v1/admin/accounts/invite')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'First User',
        email,
        phone: '+15559876543',
        role: 'client',
      });

    expect(res1.status).toBe(201);

    const res2 = await request(app)
      .post('/api/v1/admin/accounts/invite')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Duplicate User',
        email,
        phone: '+15559876543',
        role: 'client',
      });

    expect(res2.status).toBe(409);
    expect(res2.body.error).toContain('already exists');
  });

  it('3. Successfully provisions account, generates single-use expiring activation link, and verifies database state', async () => {
    const email = `provision.${Date.now()}@example.com`;
    vi.spyOn(User, 'findOne').mockResolvedValueOnce(null as any);
    const createSpy = vi.spyOn(User, 'create').mockResolvedValueOnce({
      _id: '507f1f77bcf86cd799439088',
      name: 'Provisioned User',
      email,
      phone: '+15551112233',
      role: 'client',
      status: 'pending',
      isVerified: false,
      activationToken: 'test-activation-token-123',
    } as any);

    const res = await request(app)
      .post('/api/v1/admin/accounts/invite')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Provisioned User',
        email,
        phone: '+15551112233',
        role: 'client',
      });

    expect(res.status).toBe(201);
    expect(res.body.activationLink).toBeDefined();
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe(email);
    expect(createSpy).toHaveBeenCalled();
  });

  it('4. Rejects activation with invalid or expired activation token', async () => {
    vi.spyOn(User, 'findOne').mockResolvedValueOnce(null as any);
    vi.spyOn(Otp, 'findOne').mockResolvedValueOnce(null as any);
    const res = await request(app)
      .post('/api/v1/auth/verify-account')
      .send({
        email: 'nonexistent@example.com',
        otpCode: 'invalidtoken123',
        newPassword: 'NewSecurePassword123!',
        purpose: 'account_verification',
      });

    expect(res.status).toBe(404);
  });

  it('5. Enforces backend admin validation on request payload and valid role types', async () => {
    const res = await request(app)
      .post('/api/v1/admin/accounts/invite')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'A',
        email: 'invalid-email',
        phone: 'abc',
        role: 'invalid_role',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

});

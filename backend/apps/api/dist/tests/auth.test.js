import { beforeAll, beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { User } from '../modules/auth/domain/User.js';
import { Otp } from '../modules/auth/domain/Otp.js';
import { OtpResendLog } from '../modules/auth/domain/OtpResendLog.js';
import { hashOtp, hashPassword } from '../modules/auth/infrastructure/authUtils.js';
import * as authUtils from '../modules/auth/infrastructure/authUtils.js';
let app;
beforeAll(async () => {
    Object.assign(process.env, {
        MONGO_URI: 'mongodb://localhost/test',
        WEB_ORIGIN: 'http://localhost:5173',
        JWT_SECRET: 'test-secret-key-1234567890',
    });
    app = (await import('../app.js')).app;
});
beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(OtpResendLog, 'create').mockResolvedValue({});
    vi.spyOn(OtpResendLog, 'countDocuments').mockResolvedValue(0);
});
describe('Item 001 & Item 002 Complete Auth Regression Suite', () => {
    const testUser = {
        name: 'OTP Audit User',
        email: 'otp.audit@example.com',
        phone: '+1 (555) 888-9999',
        password: 'SecurePassword123!',
        role: 'client',
    };
    const generatedOtp = '882910';
    const hashedOtp = hashOtp(generatedOtp);
    const hashedPassword = hashPassword(testUser.password);
    // --- ITEM 001 REGRESSION TESTS ---
    it('1. Rejects public registration with invalid payload', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
            email: 'invalid-email',
            password: '123',
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toBeDefined();
    });
    it('2. Rejects unauthorized admin role assignment during public registration', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
            name: 'Hacker User',
            email: 'hacker@example.com',
            phone: '+12345678900',
            password: 'Password123!',
            role: 'admin',
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('Invalid option');
    });
    it('Item 010: customer registration ignores submitted elevated role and assigns client', async () => {
        vi.spyOn(authUtils, 'deliverOtpNotification').mockResolvedValue(true);
        vi.spyOn(authUtils, 'hashPassword').mockReturnValue('hashed-password');
        vi.spyOn(User, 'findOne').mockResolvedValueOnce(null);
        const createSpy = vi.spyOn(User, 'create').mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439099', name: 'Customer User', email: 'customer010@example.com',
            phone: '+15558889999', role: 'client', isVerified: false, createdAt: new Date(),
        });
        vi.spyOn(Otp, 'updateMany').mockResolvedValueOnce({ acknowledged: true, modifiedCount: 0 });
        vi.spyOn(Otp, 'create').mockResolvedValueOnce({ _id: '607f1f77bcf86cd799439001' });
        const res = await request(app).post('/api/v1/auth/register/customer').send({
            name: 'Customer User', email: 'customer010@example.com', phone: '+15558889999',
            password: 'SecurePassword123!', role: 'admin',
        });
        expect(res.status).toBe(201);
        expect(createSpy.mock.calls[0][0].role).toBe('client');
    }, 15000);
    it.each(['architect', 'contractor'])('Item 010: preserves %s registration role', async (role) => {
        vi.spyOn(authUtils, 'deliverOtpNotification').mockResolvedValue(true);
        vi.spyOn(authUtils, 'hashPassword').mockReturnValue('hashed-password');
        vi.spyOn(User, 'findOne').mockResolvedValueOnce(null);
        const createSpy = vi.spyOn(User, 'create').mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439099', name: 'Provider User', email: `${role}010@example.com`,
            phone: '+15558889999', role, isVerified: false, createdAt: new Date(),
        });
        vi.spyOn(Otp, 'updateMany').mockResolvedValueOnce({ acknowledged: true, modifiedCount: 0 });
        vi.spyOn(Otp, 'create').mockResolvedValueOnce({ _id: '607f1f77bcf86cd799439001' });
        const res = await request(app).post('/api/v1/auth/register').send({
            name: 'Provider User', email: `${role}010@example.com`, phone: '+15558889999',
            password: 'SecurePassword123!', role,
        });
        expect(res.status).toBe(201);
        expect(createSpy.mock.calls[0][0].role).toBe(role);
    }, 15000);
    it('Item 010: rejects modified local JWT signature before database role lookup', async () => {
        const { generateToken } = await import('../modules/auth/infrastructure/authUtils.js');
        const validToken = await generateToken({ id: '507f1f77bcf86cd799439011', email: 'jwt010@example.com', name: 'JWT User', role: 'client' });
        const [header, payload, signature] = validToken.split('.');
        const modifiedToken = `${header}.${payload}.${signature === 'x' ? 'y' : `${signature.slice(0, -1)}${signature.endsWith('a') ? 'b' : 'a'}`}`;
        const findByIdSpy = vi.spyOn(User, 'findById');
        const res = await request(app).get('/api/v1/customer/projects').set('Authorization', `Bearer ${modifiedToken}`);
        expect(res.status).toBe(401);
        expect(res.body.error).toBe('Unauthorized');
        expect(findByIdSpy).not.toHaveBeenCalled();
    }, 15000);
    it('3. Rejects registration when mobile number is missing', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
            name: 'No Phone User',
            email: 'nophone@example.com',
            password: 'Password123!',
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toBeDefined();
    });
    it('4a. Rejects mobile number containing only spaces or symbols', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
            name: 'Symbols Phone User',
            email: 'symbolsphone@example.com',
            phone: '(  ) --- .',
            password: 'Password123!',
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('Mobile number cannot contain only spaces or symbols');
    });
    it('4b. Rejects mobile number containing invalid characters', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
            name: 'Letters Phone User',
            email: 'lettersphone@example.com',
            phone: '+12345abc67890',
            password: 'Password123!',
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('Mobile number contains invalid characters');
    });
    it('4c. Rejects mobile number with insufficient digits (<10 digits)', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
            name: 'Short Phone User',
            email: 'shortphone@example.com',
            phone: '12345',
            password: 'Password123!',
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('minimum 10 digits');
    });
    it('4d. Rejects mobile number with excessive digits (>15 digits)', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
            name: 'Long Phone User',
            email: 'longphone@example.com',
            phone: '123456789012345678',
            password: 'Password123!',
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('maximum 15 digits');
    });
    it('4e. Rejects mobile number with invalid leading zero country format', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
            name: 'Zero Phone User',
            email: 'zerophone@example.com',
            phone: '0000000000',
            password: 'Password123!',
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('Invalid phone number format');
    });
    it('5. Rejects registration with weak password', async () => {
        const res = await request(app).post('/api/v1/auth/register').send({
            name: 'Weak Pass User',
            email: 'weakpass@example.com',
            phone: '+12345678900',
            password: 'password123', // missing uppercase & special symbol
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('Password must be at least 8 characters');
    });
    it('6. Rejects duplicate email registration', async () => {
        vi.spyOn(User, 'findOne').mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439011',
            email: testUser.email,
        });
        const res = await request(app).post('/api/v1/auth/register').send(testUser);
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('already exists');
    });
    // --- ITEM 002 OTP & VERIFICATION TESTS ---
    it('7. Registration creates unverified user, hashes OTP via HMAC, and returns unverified status without JWT token', async () => {
        vi.spyOn(authUtils, 'deliverOtpNotification').mockResolvedValue(true);
        vi.spyOn(User, 'findOne').mockResolvedValueOnce(null);
        vi.spyOn(User, 'create').mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439099',
            name: testUser.name,
            email: testUser.email,
            phone: '+15558889999',
            role: 'client',
            isVerified: false,
            createdAt: new Date(),
        });
        vi.spyOn(Otp, 'updateMany').mockResolvedValueOnce({ acknowledged: true, modifiedCount: 0 });
        vi.spyOn(Otp, 'create').mockResolvedValueOnce({
            _id: '607f1f77bcf86cd799439001',
            email: testUser.email,
            otpHash: hashedOtp,
            purpose: 'account_verification',
            attempts: 0,
            consumed: false,
            expiresAt: new Date(Date.now() + 600000),
            lastResentAt: new Date(),
        });
        const res = await request(app).post('/api/v1/auth/register').send(testUser);
        expect(res.status).toBe(201);
        expect(res.body.token).toBeUndefined(); // Token NOT issued on registration
        expect(res.body.requireVerification).toBe(true);
        expect(res.body.user.isVerified).toBe(false);
        expect(res.body.user.phone).toBe('+15558889999');
    });
    it('8. Rejects incorrect OTP attempt and atomically increments attempt counter', async () => {
        const mockOtpDoc = {
            _id: '607f1f77bcf86cd799439001',
            email: testUser.email,
            otpHash: hashedOtp,
            purpose: 'account_verification',
            attempts: 0,
            consumed: false,
            expiresAt: new Date(Date.now() + 600000),
        };
        vi.spyOn(User, 'findOne').mockResolvedValueOnce({
            email: testUser.email,
            isVerified: false,
        });
        const sortMock = { sort: vi.fn().mockResolvedValueOnce(mockOtpDoc) };
        vi.spyOn(Otp, 'findOne').mockReturnValueOnce(sortMock);
        vi.spyOn(Otp, 'findOneAndUpdate').mockResolvedValueOnce({
            ...mockOtpDoc,
            attempts: 1,
        });
        const res = await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: '000000', // Incorrect OTP
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('Incorrect verification code');
    });
    it('9. Rejects expired OTP code', async () => {
        const mockExpiredOtp = {
            _id: '607f1f77bcf86cd799439001',
            email: testUser.email,
            otpHash: hashedOtp,
            purpose: 'account_verification',
            attempts: 0,
            consumed: false,
            expiresAt: new Date(Date.now() - 10000), // Expired 10s ago
        };
        vi.spyOn(User, 'findOne').mockResolvedValueOnce({
            email: testUser.email,
            isVerified: false,
        });
        const sortMock = { sort: vi.fn().mockResolvedValueOnce(mockExpiredOtp) };
        vi.spyOn(Otp, 'findOne').mockReturnValueOnce(sortMock);
        const res = await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: generatedOtp,
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('OTP has expired');
    });
    it('10. Rejects excessive incorrect OTP attempts (rate limited / locked at 5 attempts)', async () => {
        const mockLockedOtp = {
            _id: '607f1f77bcf86cd799439001',
            email: testUser.email,
            otpHash: hashedOtp,
            purpose: 'account_verification',
            attempts: 5, // 5 failed attempts
            consumed: false,
            expiresAt: new Date(Date.now() + 600000),
        };
        vi.spyOn(User, 'findOne').mockResolvedValueOnce({
            email: testUser.email,
            isVerified: false,
        });
        const sortMock = { sort: vi.fn().mockResolvedValueOnce(mockLockedOtp) };
        vi.spyOn(Otp, 'findOne').mockReturnValueOnce(sortMock);
        const res = await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: generatedOtp,
        });
        expect(res.status).toBe(429);
        expect(res.body.error).toContain('Excessive incorrect attempts');
    });
    it('11. Enforces resend OTP cooldown period (60s rate limit)', async () => {
        const mockRecentOtp = {
            email: testUser.email,
            purpose: 'account_verification',
            lastResentAt: new Date(Date.now() - 20000), // Resent 20s ago
        };
        vi.spyOn(User, 'findOne').mockResolvedValueOnce({
            email: testUser.email,
            isVerified: false,
        });
        const sortMock = { sort: vi.fn().mockResolvedValueOnce(mockRecentOtp) };
        vi.spyOn(Otp, 'findOne').mockReturnValueOnce(sortMock);
        const res = await request(app).post('/api/v1/auth/resend-otp').send({
            email: testUser.email,
        });
        expect(res.status).toBe(429);
        expect(res.body.error).toContain('Please wait');
    });
    it('12. Enforces cumulative hourly resend limit (max 5 per hour)', async () => {
        const mockOldOtp = {
            email: testUser.email,
            purpose: 'account_verification',
            lastResentAt: new Date(Date.now() - 70000), // 70s ago (cooldown clear)
        };
        vi.spyOn(User, 'findOne').mockResolvedValueOnce({
            email: testUser.email,
            isVerified: false,
        });
        const sortMock = { sort: vi.fn().mockResolvedValueOnce(mockOldOtp) };
        vi.spyOn(Otp, 'findOne').mockReturnValueOnce(sortMock);
        vi.spyOn(OtpResendLog, 'countDocuments').mockResolvedValueOnce(5); // 5 resends in last hour
        const res = await request(app).post('/api/v1/auth/resend-otp').send({
            email: testUser.email,
        });
        expect(res.status).toBe(429);
        expect(res.body.error).toContain('Cumulative hourly OTP resend limit exceeded');
    });
    it('13. Resending OTP invalidates previous OTP and issues fresh OTP after cooldown', async () => {
        vi.spyOn(authUtils, 'deliverOtpNotification').mockResolvedValue(true);
        const mockOldOtp = {
            email: testUser.email,
            purpose: 'account_verification',
            lastResentAt: new Date(Date.now() - 70000),
        };
        vi.spyOn(User, 'findOne').mockResolvedValueOnce({
            email: testUser.email,
            phone: '+15558889999',
            isVerified: false,
        });
        const sortMock = { sort: vi.fn().mockResolvedValueOnce(mockOldOtp) };
        vi.spyOn(Otp, 'findOne').mockReturnValueOnce(sortMock);
        vi.spyOn(OtpResendLog, 'countDocuments').mockResolvedValueOnce(2);
        const updateManySpy = vi.spyOn(Otp, 'updateMany').mockResolvedValueOnce({ acknowledged: true, modifiedCount: 1 });
        vi.spyOn(Otp, 'create').mockResolvedValueOnce({});
        const resendLogSpy = vi.spyOn(OtpResendLog, 'create').mockResolvedValueOnce({});
        const res = await request(app).post('/api/v1/auth/resend-otp').send({
            email: testUser.email,
        });
        expect(res.status).toBe(200);
        expect(updateManySpy).toHaveBeenCalled(); // Previous OTPs invalidated
        expect(resendLogSpy).toHaveBeenCalledWith(expect.objectContaining({ email: testUser.email, purpose: 'account_verification' }));
        expect(res.body.message).toContain('New verification OTP sent');
    });
    it('14. Rejects cross-account OTP verification attempt', async () => {
        vi.spyOn(User, 'findOne').mockResolvedValueOnce({
            email: 'userb@example.com',
            isVerified: false,
        });
        const sortMock1 = { sort: vi.fn().mockResolvedValueOnce(null) };
        const sortMock2 = { sort: vi.fn().mockResolvedValueOnce(null) };
        vi.spyOn(Otp, 'findOne')
            .mockReturnValueOnce(sortMock1)
            .mockReturnValueOnce(sortMock2);
        const res = await request(app).post('/api/v1/auth/verify-account').send({
            email: 'userb@example.com',
            otpCode: generatedOtp,
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('No active OTP found');
    });
    it('15. Rejects cross-purpose OTP verification attempt (password_reset vs account_verification)', async () => {
        vi.spyOn(User, 'findOne').mockResolvedValueOnce({
            email: testUser.email,
            isVerified: false,
        });
        const sortMock1 = { sort: vi.fn().mockResolvedValueOnce(null) };
        const sortMock2 = { sort: vi.fn().mockResolvedValueOnce(null) };
        vi.spyOn(Otp, 'findOne')
            .mockReturnValueOnce(sortMock1)
            .mockReturnValueOnce(sortMock2);
        const res = await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: generatedOtp,
            purpose: 'password_reset',
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('No active OTP found');
    });
    it('16. Handles provider delivery failure gracefully and rolls back registration', async () => {
        vi.spyOn(User, 'findOne').mockResolvedValueOnce(null);
        vi.spyOn(User, 'create').mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439099',
            email: 'faildelivery@example.com',
        });
        vi.spyOn(Otp, 'updateMany').mockResolvedValueOnce({ acknowledged: true, modifiedCount: 0 });
        vi.spyOn(Otp, 'create').mockResolvedValueOnce({
            _id: '607f1f77bcf86cd799439001',
        });
        process.env.SIMULATE_DELIVERY_FAILURE = 'true';
        const deleteUserSpy = vi.spyOn(User, 'deleteOne').mockResolvedValueOnce({ acknowledged: true, deletedCount: 1 });
        const deleteOtpSpy = vi.spyOn(Otp, 'deleteOne').mockResolvedValueOnce({ acknowledged: true, deletedCount: 1 });
        const res = await request(app).post('/api/v1/auth/register').send({
            name: 'Fail User',
            email: 'faildelivery@example.com',
            phone: '+12345678900',
            password: 'Password123!',
        });
        process.env.SIMULATE_DELIVERY_FAILURE = 'false';
        expect(res.status).toBe(502);
        expect(res.body.error).toContain('Failed to deliver verification code');
        expect(deleteUserSpy).toHaveBeenCalled();
        expect(deleteOtpSpy).toHaveBeenCalled();
    });
    it('17. Enforces atomic concurrency safety on verification: only one parallel request succeeds', async () => {
        const mockUserDoc = {
            _id: '507f1f77bcf86cd799439099',
            email: testUser.email,
            isVerified: false,
            save: vi.fn().mockResolvedValue(true),
        };
        const mockOtpDoc = {
            _id: '607f1f77bcf86cd799439001',
            email: testUser.email,
            otpHash: hashedOtp,
            purpose: 'account_verification',
            attempts: 0,
            consumed: false,
            expiresAt: new Date(Date.now() + 600000),
        };
        vi.spyOn(User, 'findOne').mockResolvedValue(mockUserDoc);
        const sortMock = { sort: vi.fn().mockResolvedValue(mockOtpDoc) };
        vi.spyOn(Otp, 'findOne').mockReturnValue(sortMock);
        vi.spyOn(Otp, 'findOneAndUpdate')
            .mockResolvedValueOnce({ ...mockOtpDoc, consumed: true })
            .mockResolvedValueOnce(null);
        const [res1, res2] = await Promise.all([
            request(app).post('/api/v1/auth/verify-account').send({ email: testUser.email, otpCode: generatedOtp }),
            request(app).post('/api/v1/auth/verify-account').send({ email: testUser.email, otpCode: generatedOtp }),
        ]);
        const statuses = [res1.status, res2.status];
        expect(statuses).toContain(200);
        expect(statuses).toContain(400);
    });
    it('18. Explicitly rejects consumed OTP reuse attempt', async () => {
        vi.spyOn(User, 'findOne').mockResolvedValueOnce({
            email: testUser.email,
            isVerified: false,
        });
        const sortMock1 = { sort: vi.fn().mockResolvedValueOnce(null) };
        const sortMock2 = { sort: vi.fn().mockResolvedValueOnce(null) };
        vi.spyOn(Otp, 'findOne')
            .mockReturnValueOnce(sortMock1)
            .mockReturnValueOnce(sortMock2);
        const res = await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: generatedOtp,
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toContain('No active OTP found');
    });
    it('19. Valid OTP verifies account, marks OTP consumed atomically, and updates DB status', async () => {
        const mockUserDoc = {
            _id: '507f1f77bcf86cd799439099',
            email: testUser.email,
            isVerified: false,
            save: vi.fn().mockResolvedValue(true),
        };
        const mockOtpDoc = {
            _id: '607f1f77bcf86cd799439001',
            email: testUser.email,
            otpHash: hashedOtp,
            purpose: 'account_verification',
            attempts: 0,
            consumed: false,
            expiresAt: new Date(Date.now() + 600000),
        };
        vi.spyOn(User, 'findOne').mockResolvedValueOnce(mockUserDoc);
        const sortMock = { sort: vi.fn().mockResolvedValueOnce(mockOtpDoc) };
        vi.spyOn(Otp, 'findOne').mockReturnValueOnce(sortMock);
        vi.spyOn(Otp, 'findOneAndUpdate').mockResolvedValue({
            ...mockOtpDoc,
            consumed: true,
        });
        const res = await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: generatedOtp,
        });
        expect(res.status).toBe(200);
        expect(mockUserDoc.isVerified).toBe(true); // Account verified in DB
        expect(res.body.message).toContain('Account verified successfully');
    });
    it('20. Rejects login for unverified account', async () => {
        const mockQuery = {
            select: vi.fn().mockResolvedValueOnce({
                _id: '507f1f77bcf86cd799439099',
                email: testUser.email,
                password: hashedPassword,
                isVerified: false,
            }),
        };
        vi.spyOn(User, 'findOne').mockReturnValueOnce(mockQuery);
        const res = await request(app).post('/api/v1/auth/login').send({
            email: testUser.email,
            password: 'SecurePassword123!',
        });
        expect(res.status).toBe(403);
        expect(res.body.requireVerification).toBe(true);
    });
    it('21. Allows login for verified customer and issues signed JWT access token', async () => {
        const mockQuery = {
            select: vi.fn().mockResolvedValueOnce({
                _id: '507f1f77bcf86cd799439099',
                email: testUser.email,
                name: testUser.name,
                role: testUser.role,
                password: hashedPassword,
                isVerified: true,
            }),
        };
        vi.spyOn(User, 'findOne').mockReturnValueOnce(mockQuery);
        const res = await request(app).post('/api/v1/auth/login').send({
            email: testUser.email,
            password: 'SecurePassword123!',
        });
        expect(res.status).toBe(200);
        expect(res.body.token).toBeDefined();
        expect(res.body.user.isVerified).toBe(true);
    });
    it('22. Recovers safely from DB failure between OTP consumption and account verification without permanent lockout', async () => {
        const mockUserDoc = {
            _id: '507f1f77bcf86cd799439099',
            email: testUser.email,
            isVerified: false,
            save: vi.fn().mockResolvedValue(true),
        };
        const mockConsumedOtpDoc = {
            _id: '607f1f77bcf86cd799439001',
            email: testUser.email,
            otpHash: hashedOtp,
            purpose: 'account_verification',
            attempts: 0,
            consumed: true, // Consumed in previous attempt before DB failure
            expiresAt: new Date(Date.now() + 600000),
            updatedAt: new Date(), // Consumed within 5 mins
        };
        vi.spyOn(User, 'findOne').mockResolvedValueOnce(mockUserDoc);
        const sortMockUnconsumed = { sort: vi.fn().mockResolvedValueOnce(null) };
        const sortMockConsumed = { sort: vi.fn().mockResolvedValueOnce(mockConsumedOtpDoc) };
        vi.spyOn(Otp, 'findOne')
            .mockReturnValueOnce(sortMockUnconsumed)
            .mockReturnValueOnce(sortMockConsumed);
        const res = await request(app).post('/api/v1/auth/verify-account').send({
            email: testUser.email,
            otpCode: generatedOtp,
        });
        expect(res.status).toBe(200);
        expect(mockUserDoc.isVerified).toBe(true); // Account verified via recovery check
        expect(res.body.message).toContain('Account verified successfully');
    });
});

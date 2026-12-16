import { expect, it, vi } from 'vitest';
import { generateToken, isTokenRevoked, revokeToken } from '../modules/auth/infrastructure/authUtils.js';
import { RevokedToken } from '../modules/auth/domain/RevokedToken.js';
vi.mock('../modules/auth/domain/RevokedToken.js', () => ({
    RevokedToken: {
        create: vi.fn().mockResolvedValue({}),
        findOne: vi.fn().mockResolvedValue(null),
    },
}));
it('allows immediate architect sign-in after logout and checks only the requested token in storage', async () => {
    const user = { id: 'architect-1', name: 'Test', email: 'test@example.com', role: 'architect' };
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
        const previous = await generateToken(user);
        await revokeToken(previous, user.id);
        const current = await generateToken(user);
        expect(current).not.toBe(previous);
        expect(await isTokenRevoked(previous, user.id)).toBe(true);
        expect(await isTokenRevoked(current, user.id)).toBe(false);
        expect(RevokedToken.findOne).toHaveBeenCalledWith({ tokenHash: expect.any(String) });
    }
    finally {
        vi.useRealTimers();
    }
});

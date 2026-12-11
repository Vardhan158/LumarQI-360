import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { config } from '../../../config.js';

const getSecretKey = () =>
  new TextEncoder().encode(config.JWT_SECRET || 'super-secret-jwt-key-construction-mern-2025');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64);
  return `${salt}:${derivedKey.toString('hex')}`;
}

export function comparePassword(password: string, storedHash: string): boolean {
  try {
    const [salt, keyHex] = storedHash.split(':');
    if (!salt || !keyHex) return false;
    const key = Buffer.from(keyHex, 'hex');
    const derivedKey = crypto.scryptSync(password, salt, 64);
    return crypto.timingSafeEqual(key, derivedKey);
  } catch {
    return false;
  }
}

export async function generateToken(user: { id: string; email: string; name: string; role: string }): Promise<string> {
  return new SignJWT({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(getSecretKey());
}

export async function verifyJwtToken(
  token: string
): Promise<{ sub: string; email: string; name: string; role: string }> {
  const { payload } = await jwtVerify(token, getSecretKey());
  return {
    sub: payload.sub as string,
    email: payload.email as string,
    name: payload.name as string,
    role: payload.role as string,
  };
}

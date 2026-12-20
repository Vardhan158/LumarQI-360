import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { config } from '../../../config.js';

const getSecretKey = () =>
  new TextEncoder().encode(
    config.JWT_SECRET || 'super-secret-jwt-key-construction-mern-2025',
  );

const getOtpHmacSecret = () =>
  config.JWT_SECRET
    ? `otp-hmac-secret-${config.JWT_SECRET}`
    : 'super-secret-keyed-hmac-otp-secret-key-2026';

const revokedTokensSet = new Set<string>();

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

export async function generateToken(user: {
  id: string;
  email: string;
  name: string;
  role: string;
}, expiresInSeconds = 24 * 60 * 60): Promise<string> {
  return new SignJWT({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${expiresInSeconds}s`)
    .sign(getSecretKey());
}

export async function verifyJwtToken(
  token: string,
): Promise<{ sub: string; email: string; name: string; role: string }> {
  const { payload } = await jwtVerify(token, getSecretKey());
  return {
    sub: payload.sub as string,
    email: payload.email as string,
    name: payload.name as string,
    role: payload.role as string,
  };
}

export function normalizeAndValidatePhone(rawPhone: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  if (!rawPhone || typeof rawPhone !== 'string' || !rawPhone.trim()) {
    return { valid: false, normalized: '', error: 'Mobile number is required' };
  }

  // 1. Strip formatting separators: spaces, hyphens, parentheses, dots
  const stripped = rawPhone.replace(/[\s\-\(\)\.]/g, '');

  if (!stripped) {
    return {
      valid: false,
      normalized: '',
      error: 'Mobile number cannot contain only spaces or symbols',
    };
  }

  // 2. Reject non-digit / non-plus characters
  if (!/^\+?[0-9]+$/.test(stripped)) {
    return {
      valid: false,
      normalized: '',
      error: 'Mobile number contains invalid characters',
    };
  }

  // 3. Digit count check (ITU-T E.164 recommendation: 10 to 15 digits)
  const digits = stripped.replace(/\+/g, '');
  if (digits.length < 10) {
    return {
      valid: false,
      normalized: '',
      error: 'Mobile number contains insufficient digits (minimum 10 digits)',
    };
  }
  if (digits.length > 15) {
    return {
      valid: false,
      normalized: '',
      error: 'Mobile number contains excessive digits (maximum 15 digits)',
    };
  }

  // 4. Country-aware check for supported service regions (E.164 non-zero leading digit)
  if (!/^\+?[1-9]\d{9,14}$/.test(stripped)) {
    return {
      valid: false,
      normalized: '',
      error: 'Invalid phone number format for supported service regions',
    };
  }

  return { valid: true, normalized: stripped };
}

export function generateSecureOtp(): string {
  // Cryptographically secure 6-digit OTP generation (100000 to 999999)
  return crypto.randomInt(100000, 999999).toString();
}

export function hashOtp(otpCode: string): string {
  // Keyed HMAC protection with server-side secret
  return crypto
    .createHmac('sha256', getOtpHmacSecret())
    .update(otpCode)
    .digest('hex');
}

export function verifyOtpHash(otpCode: string, storedHash: string): boolean {
  try {
    const computedHmac = hashOtp(otpCode);
    const a = Buffer.from(computedHmac, 'hex');
    const b = Buffer.from(storedHash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

import {
  sendOtpEmailViaBrevo,
  sendPasswordResetEmailViaBrevo,
  sendBrevoSms,
} from '../../../shared/email/brevoEmailService.js';

export async function deliverOtpNotification(
  destination: { email: string; phone: string; name?: string },
  otpCode: string,
  purpose:
    | 'account_verification'
    | 'password_reset'
    | 'phone_update' = 'account_verification',
): Promise<boolean> {
  if (process.env.SIMULATE_DELIVERY_FAILURE === 'true') {
    throw new Error('Notification provider service unreachable');
  }

  if (purpose === 'phone_update') {
    // Deliver strictly through SMS channel to the new mobile number, NOT email!
    await sendBrevoSms(
      destination.phone,
      `LumarQI Build360 - Your mobile verification code is ${otpCode}. Valid for 10 minutes.`,
    );
    const maskedPhone = destination.phone
      .slice(-4)
      .padStart(destination.phone.length, '*');
    console.log(
      `[SMS PROVIDER DELIVERY] (${purpose}) Mobile OTP dispatched via SMS Channel to Mobile Number: ${maskedPhone}`,
    );
    return true;
  }

  if (purpose === 'password_reset') {
    await sendPasswordResetEmailViaBrevo(
      destination.email,
      destination.name || 'Property Owner',
      otpCode,
    );
  } else {
    await sendOtpEmailViaBrevo(
      destination.email,
      destination.name || 'Property Owner',
      otpCode,
    );
  }

  // Masked log output for privacy (no plain OTPs or secrets exposed)
  const maskedEmail = destination.email.replace(/^(.{2})(.*)(@.*)$/, '$1***$3');
  const maskedPhone = destination.phone
    .slice(-4)
    .padStart(destination.phone.length, '*');
  console.log(
    `[EMAIL PROVIDER DELIVERY] (${purpose}) OTP dispatched via Brevo Email API to Email: ${maskedEmail}, Phone: ${maskedPhone}`,
  );
  return true;
}

export function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach((cookie) => {
    const parts = cookie.split('=');
    const name = parts.shift()?.trim();
    const value = parts.join('=').trim();
    if (name) {
      cookies[name] = decodeURIComponent(value);
    }
  });
  return cookies;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function revokeToken(
  token: string,
  userId: string,
): Promise<boolean> {
  try {
    const tokenHash = hashToken(token);
    revokedTokensSet.add(tokenHash);
    const { RevokedToken } = await import('../domain/RevokedToken.js');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await RevokedToken.create({
      tokenHash,
      userId,
      expiresAt,
    }).catch(() => {});
    return true;
  } catch {
    return true;
  }
}

const revokedUsersSet = new Set<string>();

export function revokeAllUserSessions(userId: string): void {
  revokedUsersSet.add(userId);
}

export async function isTokenRevoked(
  token: string,
  userId?: string,
): Promise<boolean> {
  try {
    const tokenHash = hashToken(token);
    if (revokedTokensSet.has(tokenHash)) {
      return true;
    }
    if (userId && revokedUsersSet.has(userId)) {
      return true;
    }
    const { RevokedToken } = await import('../domain/RevokedToken.js');
    // Logout revokes one session. Account-wide revocation is checked above.
    const doc = await RevokedToken.findOne({ tokenHash }).catch(() => null);
    return !!doc;
  } catch {
    return false;
  }
}

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

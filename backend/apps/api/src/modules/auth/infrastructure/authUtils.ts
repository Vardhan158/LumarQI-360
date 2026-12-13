import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { createRemoteJWKSet, jwtVerify, SignJWT } from 'jose';
import { config } from '../../../config.js';
import {
  sendBrevoSms,
  sendOtpEmailViaBrevo,
  sendPasswordResetEmailViaBrevo,
} from '../../../shared/email/brevoEmailService.js';
import { AuthDomainError } from '../domain/errors.js';
import type {
  IdpVerifier,
  OtpCrypto,
  OtpDeliveryService,
  PasswordHasher,
  TokenService,
  VerifiedIdpIdentity,
} from '../domain/ports.js';
import type {
  AuthProvider,
  OtpChannel,
  OtpPurpose,
  SessionTokenClaims,
  UserRole,
} from '../domain/types.js';

const getJwtSecretKey = () =>
  new TextEncoder().encode(config.JWT_SECRET || 'super-secret-jwt-key-construction-mern-2025');

const getOtpSecretKey = () =>
  config.OTP_SECRET || 'super-secret-otp-key-construction-mern-2025';

const revokedTokensSet = new Set<string>();
const revokedUsersSet = new Set<string>();

export function parseCookies(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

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
    if (key.length !== derivedKey.length) return false;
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
  jti?: string;
  tokenVersion?: number;
}): Promise<string> {
  const builder = new SignJWT({
    sub: user.id,
    jti: user.jti,
    email: user.email,
    name: user.name,
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${config.SESSION_TTL_HOURS}h`);

  if (user.jti) {
    builder.setJti(user.jti);
  }

  return builder.sign(getJwtSecretKey());
}

export async function verifyJwtToken(token: string): Promise<SessionTokenClaims> {
  const { payload } = await jwtVerify(token, getJwtSecretKey());
  return {
    sub: payload.sub as string,
    jti: (payload.jti as string) || '',
    email: payload.email as string,
    name: payload.name as string,
    role: payload.role as UserRole,
    tokenVersion: typeof payload.tokenVersion === 'number' ? payload.tokenVersion : 0,
  };
}

export function hashOtp(otpCode: string): string {
  return crypto.createHmac('sha256', getOtpSecretKey()).update(otpCode).digest('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function revokeToken(token: string, userId: string): Promise<boolean> {
  try {
    const tokenHash = hashToken(token);
    revokedTokensSet.add(tokenHash);
    if (mongoose.connection.readyState === 1) {
      const { RevokedToken } = await import('./models/RevokedTokenModel.js');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await RevokedToken.create({ tokenHash, userId, expiresAt }).catch(() => {});
    }
    return true;
  } catch {
    return true;
  }
}

export function revokeAllUserSessions(userId: string): void {
  revokedUsersSet.add(userId);
}

export async function isTokenRevoked(token: string, userId?: string): Promise<boolean> {
  try {
    const tokenHash = hashToken(token);
    if (revokedTokensSet.has(tokenHash)) {
      return true;
    }
    if (userId && revokedUsersSet.has(userId)) {
      return true;
    }
    if (mongoose.connection.readyState === 1) {
      const { RevokedToken } = await import('./models/RevokedTokenModel.js');
      const doc = await RevokedToken.findOne({
        $or: [{ tokenHash }, ...(userId ? [{ userId }] : [])],
      }).catch(() => null);
      return Boolean(doc);
    }
    return false;
  } catch {
    return false;
  }
}

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export class ScryptPasswordHasher implements PasswordHasher {
  hash(password: string): string {
    return hashPassword(password);
  }

  verify(password: string, storedHash: string): boolean {
    return comparePassword(password, storedHash);
  }
}

export class HmacOtpCrypto implements OtpCrypto {
  generateCode(): string {
    return String(crypto.randomInt(100000, 1000000));
  }

  hashCode(code: string, target: string): string {
    return crypto
      .createHmac('sha256', getOtpSecretKey())
      .update(`${target}:${code}`)
      .digest('hex');
  }

  verifyCode(code: string, target: string, expectedHash: string): boolean {
    const candidateHex = this.hashCode(code, target);
    const candidateBuf = Buffer.from(candidateHex, 'hex');
    const expectedBuf = Buffer.from(expectedHash, 'hex');
    if (candidateBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(candidateBuf, expectedBuf);
  }
}

export class JoseTokenService implements TokenService {
  async signSessionToken(claims: SessionTokenClaims): Promise<string> {
    return generateToken({
      id: claims.sub,
      jti: claims.jti,
      email: claims.email,
      name: claims.name,
      role: claims.role,
      tokenVersion: claims.tokenVersion,
    });
  }

  async verifySessionToken(token: string): Promise<SessionTokenClaims> {
    return verifyJwtToken(token);
  }
}

export class OidcIdpVerifier implements IdpVerifier {
  private jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

  constructor(private readonly approvedProviders: readonly string[]) {
    if (config.OIDC_JWKS_URI) {
      try {
        this.jwks = createRemoteJWKSet(new URL(config.OIDC_JWKS_URI));
      } catch {
        this.jwks = null;
      }
    }
  }

  async verifyIdToken(provider: string, idToken: string): Promise<VerifiedIdpIdentity> {
    const normalizedProvider = provider.trim().toLowerCase() as AuthProvider;
    if (
      normalizedProvider === 'local' ||
      !this.approvedProviders.includes(normalizedProvider)
    ) {
      throw new AuthDomainError(
        `Identity provider '${provider}' is not approved`,
        403,
        'UNAPPROVED_IDP'
      );
    }

    if (!this.jwks || !config.OIDC_ISSUER || !config.OIDC_AUDIENCE) {
      throw new AuthDomainError(
        'Identity provider verification is not configured on this server',
        401,
        'INVALID_IDP_TOKEN'
      );
    }

    try {
      const { payload } = await jwtVerify(idToken, this.jwks, {
        issuer: config.OIDC_ISSUER,
        audience: config.OIDC_AUDIENCE,
        algorithms: ['RS256'],
      });

      const email = typeof payload.email === 'string' ? payload.email : undefined;
      if (!payload.sub || !email) {
        throw new AuthDomainError(
          'Identity token is missing required subject or email claims',
          401,
          'INVALID_IDP_TOKEN'
        );
      }

      return {
        provider: normalizedProvider,
        subject: payload.sub,
        email,
        emailVerified: payload.email_verified !== false,
        name: typeof payload.name === 'string' ? payload.name : undefined,
      };
    } catch (err) {
      if (err instanceof AuthDomainError) throw err;
      throw new AuthDomainError(
        'Invalid or expired identity provider token',
        401,
        'INVALID_IDP_TOKEN'
      );
    }
  }
}

export class ConsoleOtpDeliveryService implements OtpDeliveryService {
  async sendOtp(params: {
    channel: OtpChannel;
    target: string;
    code: string;
    purpose: OtpPurpose;
    recipientName: string;
  }): Promise<void> {
    const hasBrevo = Boolean(config.BREVO_API_KEY && !config.BREVO_API_KEY.includes('xxxx'));
    if (hasBrevo && config.NODE_ENV !== 'test') {
      if (params.channel === 'mobile' || params.purpose === 'phone_update') {
        await sendBrevoSms(
          params.target,
          `LumarQI Build360 - Your verification code is ${params.code}. Valid for ${config.OTP_TTL_MINUTES} minutes.`
        );
        return;
      }
      if (params.purpose === 'password_reset') {
        await sendPasswordResetEmailViaBrevo(params.target, params.recipientName, params.code);
      } else {
        await sendOtpEmailViaBrevo(params.target, params.recipientName, params.code);
      }
      return;
    }

    if (config.NODE_ENV !== 'production') {
      console.info(
        `[OTP:${params.purpose}] channel=${params.channel} target=${params.target} code=${params.code}`
      );
    }
  }
}

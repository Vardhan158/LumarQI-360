import type { OtpChannel, PublicUserDto, UserEntity } from './types.js';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeMobileNumber(mobile: string): string {
  const cleaned = mobile.trim().replace(/[\s\-().]/g, '');
  if (cleaned.startsWith('00')) {
    return `+${cleaned.slice(2)}`;
  }
  return cleaned;
}

export function isValidMobileNumber(mobile: string): boolean {
  const normalized = normalizeMobileNumber(mobile);
  return /^\+?[1-9]\d{7,14}$/.test(normalized);
}

export function isStrongPassword(password: string): { valid: boolean; reason?: string } {
  if (password.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters long' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, reason: 'Password must include at least one uppercase letter' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, reason: 'Password must include at least one lowercase letter' };
  }
  if (!/\d/.test(password)) {
    return { valid: false, reason: 'Password must include at least one digit' };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, reason: 'Password must include at least one special character' };
  }
  return { valid: true };
}

export function maskTarget(channel: OtpChannel, target: string): string {
  if (channel === 'email') {
    const [local, domain] = target.split('@');
    if (!local || !domain) return '***';
    const prefix = local.slice(0, Math.min(2, local.length));
    return `${prefix}${'*'.repeat(Math.max(2, local.length - prefix.length))}@${domain}`;
  }
  if (target.length <= 4) return '****';
  return `${'*'.repeat(target.length - 4)}${target.slice(-4)}`;
}

export function toPublicUser(user: UserEntity): PublicUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    mobileNumber: user.mobileNumber,
    ...(user.pendingMobileNumber ? { pendingMobileNumber: user.pendingMobileNumber } : {}),
    role: user.role,
    status: user.status,
    statusReason: user.statusReason,
    emailVerified: user.emailVerified,
    mobileVerified: user.mobileVerified,
    authProvider: user.authProvider,
    architectProfile: user.architectProfile,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

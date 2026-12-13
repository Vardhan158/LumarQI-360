export type UserRole =
  | 'client'
  | 'contractor'
  | 'architect'
  | 'admin'
  | 'quality_inspector'
  | 'government_assistant';

export type AccountStatus = 'pending_verification' | 'active' | 'suspended' | 'deactivated';

export type AuthProvider = 'local' | 'oidc' | 'google' | 'microsoft';

export type OtpChannel = 'email' | 'mobile';

export type OtpPurpose = 'registration_verify' | 'password_reset' | 'phone_update';

export interface ArchitectProfile {
  licenseNumber?: string;
  firmName?: string;
  specialization?: string;
  yearsOfExperience?: number;
}

export interface UserEntity {
  id: string;
  name: string;
  email: string;
  mobileNumber?: string;
  pendingMobileNumber?: string;
  passwordHash?: string;
  role: UserRole;
  status: AccountStatus;
  statusReason?: string;
  suspendedAt?: Date;
  emailVerified: boolean;
  mobileVerified: boolean;
  authProvider: AuthProvider;
  providerSubject?: string;
  tokenVersion: number;
  failedLoginAttempts: number;
  lockUntil?: Date;
  lastLoginAt?: Date;
  architectProfile?: ArchitectProfile;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicUserDto {
  id: string;
  name: string;
  email: string;
  mobileNumber?: string;
  pendingMobileNumber?: string;
  role: UserRole;
  status: AccountStatus;
  statusReason?: string;
  emailVerified: boolean;
  mobileVerified: boolean;
  authProvider: AuthProvider;
  architectProfile?: ArchitectProfile;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface OtpChallengeEntity {
  id: string;
  userId: string;
  channel: OtpChannel;
  target: string;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  consumedAt?: Date;
  createdAt: Date;
}

export interface SessionEntity {
  id: string;
  sessionId: string;
  userId: string;
  tokenVersion: number;
  authProvider: AuthProvider;
  ipAddress?: string;
  userAgent?: string;
  expiresAt: Date;
  revokedAt?: Date;
  revokedReason?: string;
  createdAt: Date;
}

export interface AuthAuditEntry {
  userId?: string;
  actorId?: string;
  action: string;
  outcome: 'success' | 'failure' | 'blocked';
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  occurredAt: Date;
}

export interface RequestContext {
  ipAddress?: string;
  userAgent?: string;
}

export interface SessionTokenClaims {
  sub: string;
  jti: string;
  email: string;
  name: string;
  role: UserRole;
  tokenVersion: number;
}

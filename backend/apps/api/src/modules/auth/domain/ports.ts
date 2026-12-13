import type {
  AccountStatus,
  ArchitectProfile,
  AuthAuditEntry,
  AuthProvider,
  OtpChallengeEntity,
  OtpChannel,
  OtpPurpose,
  SessionEntity,
  SessionTokenClaims,
  UserEntity,
  UserRole,
} from './types.js';

export interface CreateUserRecord {
  name: string;
  email: string;
  mobileNumber?: string;
  passwordHash?: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  mobileVerified: boolean;
  authProvider: AuthProvider;
  providerSubject?: string;
  architectProfile?: ArchitectProfile;
}

export interface UpdateUserPatch {
  name?: string;
  mobileNumber?: string;
  pendingMobileNumber?: string | null;
  passwordHash?: string;
  role?: UserRole;
  status?: AccountStatus;
  statusReason?: string | null;
  suspendedAt?: Date | null;
  emailVerified?: boolean;
  mobileVerified?: boolean;
  authProvider?: AuthProvider;
  providerSubject?: string;
  failedLoginAttempts?: number;
  lockUntil?: Date | null;
  lastLoginAt?: Date;
  architectProfile?: ArchitectProfile;
}

export interface UserRepository {
  findById(id: string): Promise<UserEntity | null>;
  findByEmail(email: string): Promise<UserEntity | null>;
  findByMobile(mobileNumber: string): Promise<UserEntity | null>;
  findByEmailOrMobile(identifier: string): Promise<UserEntity | null>;
  findByProviderSubject(provider: AuthProvider, subject: string): Promise<UserEntity | null>;
  create(data: CreateUserRecord): Promise<UserEntity>;
  updateById(id: string, patch: UpdateUserPatch): Promise<UserEntity | null>;
  incrementTokenVersion(id: string): Promise<UserEntity | null>;
  list(filter?: { role?: UserRole; status?: AccountStatus }): Promise<UserEntity[]>;
}

export interface CreateOtpChallengeRecord {
  userId: string;
  channel: OtpChannel;
  target: string;
  purpose: OtpPurpose;
  codeHash: string;
  maxAttempts: number;
  expiresAt: Date;
}

export interface OtpChallengeRepository {
  create(data: CreateOtpChallengeRecord): Promise<OtpChallengeEntity>;
  findLatestActive(
    userId: string,
    channel: OtpChannel,
    purpose: OtpPurpose
  ): Promise<OtpChallengeEntity | null>;
  incrementAttempts(id: string): Promise<OtpChallengeEntity | null>;
  markConsumed(id: string, consumedAt: Date): Promise<void>;
  invalidatePending(userId: string, channel: OtpChannel, purpose: OtpPurpose): Promise<void>;
}

export interface CreateSessionRecord {
  sessionId: string;
  userId: string;
  tokenVersion: number;
  authProvider: AuthProvider;
  ipAddress?: string;
  userAgent?: string;
  expiresAt: Date;
}

export interface SessionRepository {
  create(data: CreateSessionRecord): Promise<SessionEntity>;
  findBySessionId(sessionId: string): Promise<SessionEntity | null>;
  revokeBySessionId(sessionId: string, reason: string): Promise<boolean>;
  revokeAllForUser(userId: string, reason: string): Promise<number>;
  listActiveForUser(userId: string): Promise<SessionEntity[]>;
}

export interface AuthAuditRepository {
  record(entry: AuthAuditEntry): Promise<void>;
}

export interface PasswordHasher {
  hash(password: string): string;
  verify(password: string, storedHash: string): boolean;
}

export interface OtpCrypto {
  generateCode(): string;
  hashCode(code: string, target: string): string;
  verifyCode(code: string, target: string, expectedHash: string): boolean;
}

export interface TokenService {
  signSessionToken(claims: SessionTokenClaims): Promise<string>;
  verifySessionToken(token: string): Promise<SessionTokenClaims>;
}

export interface VerifiedIdpIdentity {
  provider: AuthProvider;
  subject: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

export interface IdpVerifier {
  verifyIdToken(provider: string, idToken: string): Promise<VerifiedIdpIdentity>;
}

export interface OtpDeliveryService {
  sendOtp(params: {
    channel: OtpChannel;
    target: string;
    code: string;
    purpose: OtpPurpose;
    recipientName: string;
  }): Promise<void>;
}

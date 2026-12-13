import crypto from 'node:crypto';
import { AuthDomainError } from '../domain/errors.js';
import type {
  AuthAuditRepository,
  IdpVerifier,
  OtpChallengeRepository,
  OtpCrypto,
  OtpDeliveryService,
  PasswordHasher,
  SessionRepository,
  TokenService,
  UserRepository,
} from '../domain/ports.js';
import type {
  AccountStatus,
  ArchitectProfile,
  OtpChannel,
  OtpPurpose,
  PublicUserDto,
  RequestContext,
  SessionTokenClaims,
  UserEntity,
  UserRole,
} from '../domain/types.js';
import {
  isStrongPassword,
  isValidMobileNumber,
  maskTarget,
  normalizeEmail,
  normalizeMobileNumber,
  toPublicUser,
} from '../domain/validators.js';

export interface AuthServiceConfig {
  otpTtlMinutes: number;
  otpMaxAttempts: number;
  sessionTtlHours: number;
  exposeDevOtp: boolean;
}

export interface VerificationChallengeResult {
  channel: OtpChannel;
  maskedTarget: string;
  expiresAt: Date;
  devOtp?: string;
}

export interface AuthSessionResult {
  token: string;
  sessionId: string;
  user: PublicUserDto;
}

export interface RegisterArchitectInput {
  name: string;
  email: string;
  mobileNumber: string;
  password?: string;
  confirmPassword?: string;
  verificationChannel?: OtpChannel;
  architectProfile?: ArchitectProfile;
  provider?: string;
  idToken?: string;
  // Privilege escalation trap fields (must be rejected if tampered)
  role?: unknown;
  status?: unknown;
  emailVerified?: unknown;
  mobileVerified?: unknown;
  tokenVersion?: unknown;
}

export interface RegisterStandardUserInput {
  name: string;
  email: string;
  mobileNumber?: string;
  password: string;
  confirmPassword?: string;
  verificationChannel?: OtpChannel;
  // Privilege escalation trap fields
  role?: unknown;
  status?: unknown;
  emailVerified?: unknown;
  mobileVerified?: unknown;
  tokenVersion?: unknown;
}

export interface VerifyOtpInput {
  email?: string;
  mobileNumber?: string;
  channel: OtpChannel;
  otp: string;
}

export interface ResendOtpInput {
  email?: string;
  mobileNumber?: string;
  channel: OtpChannel;
  purpose?: OtpPurpose;
}

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface IdpArchitectInput {
  provider: string;
  idToken: string;
  mobileNumber?: string;
  name?: string;
  architectProfile?: ArchitectProfile;
}

export interface ForgotPasswordInput {
  identifier: string;
  channel: OtpChannel;
}

export interface ResetPasswordInput {
  identifier: string;
  channel: OtpChannel;
  otp: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface UpdateProfileInput {
  name?: string;
  architectProfile?: ArchitectProfile;
  // Privilege escalation trap fields
  role?: unknown;
  status?: unknown;
  emailVerified?: unknown;
  mobileVerified?: unknown;
  tokenVersion?: unknown;
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly otpChallenges: OtpChallengeRepository,
    private readonly sessions: SessionRepository,
    private readonly auditLogs: AuthAuditRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly otpCrypto: OtpCrypto,
    private readonly tokenService: TokenService,
    private readonly idpVerifier: IdpVerifier,
    private readonly otpDelivery: OtpDeliveryService,
    private readonly cfg: AuthServiceConfig
  ) {}

  async registerArchitect(
    input: RegisterArchitectInput,
    ctx: RequestContext = {}
  ): Promise<{ user: PublicUserDto; verification: VerificationChallengeResult }> {
    await this.rejectPrivilegedOverrides(
      {
        role: input.role !== undefined && input.role !== 'architect' ? input.role : undefined,
        status: input.status,
        emailVerified: input.emailVerified,
        mobileVerified: input.mobileVerified,
        tokenVersion: input.tokenVersion,
      },
      undefined,
      ctx,
      'registerArchitect'
    );

    const name = input.name.trim();
    if (name.length < 2) {
      throw new AuthDomainError('Full name must be at least 2 characters', 400, 'VALIDATION_ERROR');
    }

    if (!isValidMobileNumber(input.mobileNumber)) {
      throw new AuthDomainError(
        'Valid mobile number is required (e.g. +919876543210)',
        400,
        'VALIDATION_ERROR'
      );
    }

    const mobileNumber = normalizeMobileNumber(input.mobileNumber);
    let email = normalizeEmail(input.email);
    let passwordHash: string | undefined;
    let authProvider: 'local' | 'oidc' | 'google' | 'microsoft' = 'local';
    let providerSubject: string | undefined;
    let emailVerified = false;

    if (input.idToken && input.provider) {
      const idpIdentity = await this.idpVerifier.verifyIdToken(input.provider, input.idToken);
      if (!idpIdentity.emailVerified) {
        throw new AuthDomainError(
          'Identity provider email is not verified',
          401,
          'INVALID_IDP_TOKEN'
        );
      }
      email = normalizeEmail(idpIdentity.email);
      authProvider = idpIdentity.provider;
      providerSubject = idpIdentity.subject;
      emailVerified = true;
    } else {
      if (!input.password || !input.confirmPassword) {
        throw new AuthDomainError(
          'Password and password confirmation are required',
          400,
          'VALIDATION_ERROR'
        );
      }
      if (input.password !== input.confirmPassword) {
        throw new AuthDomainError(
          'Password and confirmation do not match',
          400,
          'VALIDATION_ERROR'
        );
      }
      const strength = isStrongPassword(input.password);
      if (!strength.valid) {
        throw new AuthDomainError(
          strength.reason || 'Password does not meet security requirements',
          400,
          'VALIDATION_ERROR'
        );
      }
      passwordHash = this.passwordHasher.hash(input.password);
    }

    const existingEmail = await this.users.findByEmail(email);
    if (existingEmail) {
      throw new AuthDomainError(
        'An account with this email already exists',
        409,
        'DUPLICATE_EMAIL'
      );
    }

    const existingMobile = await this.users.findByMobile(mobileNumber);
    if (existingMobile) {
      throw new AuthDomainError(
        'An account with this mobile number already exists',
        409,
        'DUPLICATE_MOBILE'
      );
    }

    // Authorized backend logic assigns the architect role exclusively.
    const createdUser = await this.users.create({
      name,
      email,
      mobileNumber,
      passwordHash,
      role: 'architect',
      status: 'pending_verification',
      emailVerified,
      mobileVerified: false,
      authProvider,
      providerSubject,
      architectProfile: input.architectProfile,
    });

    const channel: OtpChannel =
      input.verificationChannel ?? (authProvider === 'local' ? 'email' : 'mobile');
    const verification = await this.issueOtp(createdUser, channel, 'registration_verify');

    await this.auditLogs.record({
      userId: createdUser.id,
      actorId: createdUser.id,
      action: 'ARCHITECT_REGISTERED',
      outcome: 'success',
      metadata: {
        role: 'architect',
        authProvider,
        verificationChannel: channel,
      },
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });

    return {
      user: toPublicUser(createdUser),
      verification,
    };
  }

  async registerStandardUser(
    input: RegisterStandardUserInput,
    ctx: RequestContext = {}
  ): Promise<{ user: PublicUserDto; verification: VerificationChallengeResult }> {
    await this.rejectPrivilegedOverrides(
      {
        role: input.role !== undefined && input.role !== 'client' ? input.role : undefined,
        status: input.status,
        emailVerified: input.emailVerified,
        mobileVerified: input.mobileVerified,
        tokenVersion: input.tokenVersion,
      },
      undefined,
      ctx,
      'registerStandardUser'
    );

    const name = input.name.trim();
    if (name.length < 2) {
      throw new AuthDomainError('Name must be at least 2 characters', 400, 'VALIDATION_ERROR');
    }

    const email = normalizeEmail(input.email);
    let mobileNumber: string | undefined;
    if (input.mobileNumber) {
      if (!isValidMobileNumber(input.mobileNumber)) {
        throw new AuthDomainError('Invalid mobile number format', 400, 'VALIDATION_ERROR');
      }
      mobileNumber = normalizeMobileNumber(input.mobileNumber);
    }

    if (input.confirmPassword !== undefined && input.password !== input.confirmPassword) {
      throw new AuthDomainError('Password and confirmation do not match', 400, 'VALIDATION_ERROR');
    }
    const strength = isStrongPassword(input.password);
    if (!strength.valid) {
      throw new AuthDomainError(
        strength.reason || 'Password does not meet security requirements',
        400,
        'VALIDATION_ERROR'
      );
    }

    const existingEmail = await this.users.findByEmail(email);
    if (existingEmail) {
      throw new AuthDomainError(
        'An account with this email already exists',
        409,
        'DUPLICATE_EMAIL'
      );
    }

    if (mobileNumber) {
      const existingMobile = await this.users.findByMobile(mobileNumber);
      if (existingMobile) {
        throw new AuthDomainError(
          'An account with this mobile number already exists',
          409,
          'DUPLICATE_MOBILE'
        );
      }
    }

    const createdUser = await this.users.create({
      name,
      email,
      mobileNumber,
      passwordHash: this.passwordHasher.hash(input.password),
      role: 'client',
      status: 'pending_verification',
      emailVerified: false,
      mobileVerified: false,
      authProvider: 'local',
    });

    const channel: OtpChannel =
      input.verificationChannel === 'mobile' && mobileNumber ? 'mobile' : 'email';
    const verification = await this.issueOtp(createdUser, channel, 'registration_verify');

    await this.auditLogs.record({
      userId: createdUser.id,
      actorId: createdUser.id,
      action: 'USER_REGISTERED',
      outcome: 'success',
      metadata: { role: 'client', verificationChannel: channel },
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });

    return {
      user: toPublicUser(createdUser),
      verification,
    };
  }

  async authenticateWithIdpArchitect(
    input: IdpArchitectInput,
    ctx: RequestContext = {}
  ): Promise<
    | { requiresVerification: true; user: PublicUserDto; verification: VerificationChallengeResult }
    | { requiresVerification: false; session: AuthSessionResult }
  > {
    const identity = await this.idpVerifier.verifyIdToken(input.provider, input.idToken);
    if (!identity.emailVerified) {
      throw new AuthDomainError(
        'Identity provider email must be verified',
        401,
        'INVALID_IDP_TOKEN'
      );
    }

    const email = normalizeEmail(identity.email);
    let user =
      (await this.users.findByProviderSubject(identity.provider, identity.subject)) ??
      (await this.users.findByEmail(email));

    if (!user) {
      if (!input.mobileNumber || !isValidMobileNumber(input.mobileNumber)) {
        throw new AuthDomainError(
          'Valid mobile number is required to complete architect registration',
          400,
          'VALIDATION_ERROR'
        );
      }
      const mobileNumber = normalizeMobileNumber(input.mobileNumber);
      const existingMobile = await this.users.findByMobile(mobileNumber);
      if (existingMobile) {
        throw new AuthDomainError(
          'An account with this mobile number already exists',
          409,
          'DUPLICATE_MOBILE'
        );
      }

      const displayName = (input.name || identity.name || email.split('@')[0]).trim();
      user = await this.users.create({
        name: displayName.length >= 2 ? displayName : 'Architect User',
        email,
        mobileNumber,
        role: 'architect',
        status: 'pending_verification',
        emailVerified: true,
        mobileVerified: false,
        authProvider: identity.provider,
        providerSubject: identity.subject,
        architectProfile: input.architectProfile,
      });

      const verification = await this.issueOtp(user, 'mobile', 'registration_verify');
      await this.auditLogs.record({
        userId: user.id,
        actorId: user.id,
        action: 'ARCHITECT_IDP_REGISTERED',
        outcome: 'success',
        metadata: { provider: identity.provider },
        ipAddress: ctx.ipAddress,
        occurredAt: new Date(),
      });

      return {
        requiresVerification: true,
        user: toPublicUser(user),
        verification,
      };
    }

    this.assertAccountCanSignIn(user);

    const updated =
      (await this.users.updateById(user.id, {
        lastLoginAt: new Date(),
        emailVerified: true,
        providerSubject: user.providerSubject ?? identity.subject,
      })) ?? user;

    const session = await this.createSessionForUser(updated, identity.provider, ctx);
    await this.auditLogs.record({
      userId: updated.id,
      actorId: updated.id,
      action: 'IDP_LOGIN_SUCCESS',
      outcome: 'success',
      metadata: { provider: identity.provider },
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });

    return {
      requiresVerification: false,
      session,
    };
  }

  async verifyOtp(input: VerifyOtpInput, ctx: RequestContext = {}): Promise<AuthSessionResult> {
    const user = await this.resolveUserByChannelTarget(input.email, input.mobileNumber);
    if (!user) {
      throw new AuthDomainError('Invalid or expired OTP', 400, 'INVALID_OTP');
    }

    if (user.status === 'suspended') {
      throw new AuthDomainError('Account is suspended', 403, 'ACCOUNT_SUSPENDED');
    }
    if (user.status === 'deactivated') {
      throw new AuthDomainError('Account is deactivated', 403, 'ACCOUNT_DEACTIVATED');
    }

    const target = this.getChannelTarget(user, input.channel);
    await this.consumeAndVerifyOtp(user, input.channel, target, 'registration_verify', input.otp, ctx);

    const patch: Record<string, unknown> = {
      lastLoginAt: new Date(),
      failedLoginAttempts: 0,
      lockUntil: null,
    };
    if (input.channel === 'email') {
      patch.emailVerified = true;
    } else {
      patch.mobileVerified = true;
    }
    if (user.status === 'pending_verification') {
      patch.status = 'active';
    }

    const updatedUser = (await this.users.updateById(user.id, patch)) ?? user;
    const session = await this.createSessionForUser(updatedUser, updatedUser.authProvider, ctx);

    await this.auditLogs.record({
      userId: updatedUser.id,
      actorId: updatedUser.id,
      action: 'OTP_VERIFIED',
      outcome: 'success',
      metadata: { channel: input.channel },
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });

    return session;
  }

  async resendOtp(
    input: ResendOtpInput,
    ctx: RequestContext = {}
  ): Promise<VerificationChallengeResult> {
    const purpose: OtpPurpose = input.purpose ?? 'registration_verify';
    const user = await this.resolveUserByChannelTarget(input.email, input.mobileNumber);

    if (!user) {
      throw new AuthDomainError('Account not found', 404, 'NOT_FOUND');
    }
    if (user.status === 'suspended') {
      throw new AuthDomainError('Account is suspended', 403, 'ACCOUNT_SUSPENDED');
    }
    if (user.status === 'deactivated') {
      throw new AuthDomainError('Account is deactivated', 403, 'ACCOUNT_DEACTIVATED');
    }

    const verification = await this.issueOtp(user, input.channel, purpose);

    await this.auditLogs.record({
      userId: user.id,
      actorId: user.id,
      action: 'OTP_RESENT',
      outcome: 'success',
      metadata: { channel: input.channel, purpose },
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });

    return verification;
  }

  async login(input: LoginInput, ctx: RequestContext = {}): Promise<AuthSessionResult> {
    const rawIdentifier = input.identifier.trim();
    const lookupIdentifier = rawIdentifier.includes('@')
      ? normalizeEmail(rawIdentifier)
      : normalizeMobileNumber(rawIdentifier);

    const user = await this.users.findByEmailOrMobile(lookupIdentifier);
    if (!user) {
      await this.auditLogs.record({
        action: 'LOGIN_FAILED',
        outcome: 'failure',
        metadata: { reason: 'user_not_found' },
        ipAddress: ctx.ipAddress,
        occurredAt: new Date(),
      });
      throw new AuthDomainError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
    }

    if (user.status === 'suspended') {
      await this.auditLogs.record({
        userId: user.id,
        action: 'LOGIN_BLOCKED_SUSPENDED',
        outcome: 'blocked',
        ipAddress: ctx.ipAddress,
        occurredAt: new Date(),
      });
      throw new AuthDomainError(
        'Your account has been suspended. Please contact an administrator.',
        403,
        'ACCOUNT_SUSPENDED'
      );
    }

    if (user.status === 'deactivated') {
      throw new AuthDomainError('Your account is deactivated.', 403, 'ACCOUNT_DEACTIVATED');
    }

    if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
      throw new AuthDomainError(
        'Account temporarily locked due to repeated failed login attempts. Try again later or reset your password.',
        423,
        'ACCOUNT_LOCKED'
      );
    }

    if (!user.passwordHash || !this.passwordHasher.verify(input.password, user.passwordHash)) {
      const nextAttempts = (user.failedLoginAttempts || 0) + 1;
      const lockUntil = nextAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
      await this.users.updateById(user.id, {
        failedLoginAttempts: nextAttempts,
        lockUntil,
      });
      await this.auditLogs.record({
        userId: user.id,
        action: 'LOGIN_FAILED',
        outcome: 'failure',
        metadata: { attempts: nextAttempts },
        ipAddress: ctx.ipAddress,
        occurredAt: new Date(),
      });
      throw new AuthDomainError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
    }

    if (user.status === 'pending_verification') {
      throw new AuthDomainError(
        'Account verification pending. Please verify your email or mobile OTP before signing in.',
        403,
        'ACCOUNT_PENDING_VERIFICATION',
        {
          email: user.email,
          hasMobile: Boolean(user.mobileNumber),
        }
      );
    }

    const updatedUser =
      (await this.users.updateById(user.id, {
        failedLoginAttempts: 0,
        lockUntil: null,
        lastLoginAt: new Date(),
      })) ?? user;

    const session = await this.createSessionForUser(updatedUser, 'local', ctx);

    await this.auditLogs.record({
      userId: updatedUser.id,
      actorId: updatedUser.id,
      action: 'LOGIN_SUCCESS',
      outcome: 'success',
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });

    return session;
  }

  async logout(sessionId: string, userId: string, ctx: RequestContext = {}): Promise<void> {
    if (sessionId) {
      await this.sessions.revokeBySessionId(sessionId, 'user_logout');
    }
    await this.auditLogs.record({
      userId,
      actorId: userId,
      action: 'LOGOUT',
      outcome: 'success',
      metadata: { sessionId },
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });
  }

  async logoutAll(userId: string, ctx: RequestContext = {}): Promise<number> {
    await this.users.incrementTokenVersion(userId);
    const revokedCount = await this.sessions.revokeAllForUser(userId, 'logout_all');
    await this.auditLogs.record({
      userId,
      actorId: userId,
      action: 'LOGOUT_ALL',
      outcome: 'success',
      metadata: { revokedCount },
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });
    return revokedCount;
  }

  async forgotPassword(
    input: ForgotPasswordInput,
    ctx: RequestContext = {}
  ): Promise<{ message: string; verification?: VerificationChallengeResult }> {
    const rawIdentifier = input.identifier.trim();
    const lookup = rawIdentifier.includes('@')
      ? normalizeEmail(rawIdentifier)
      : normalizeMobileNumber(rawIdentifier);

    const genericMessage =
      'If an active account matches those details, a recovery OTP has been sent.';

    const user = await this.users.findByEmailOrMobile(lookup);
    if (!user || user.status === 'suspended' || user.status === 'deactivated') {
      return { message: genericMessage };
    }

    if (input.channel === 'mobile' && !user.mobileNumber) {
      return { message: genericMessage };
    }

    const verification = await this.issueOtp(user, input.channel, 'password_reset');

    await this.auditLogs.record({
      userId: user.id,
      actorId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      outcome: 'success',
      metadata: { channel: input.channel },
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });

    return {
      message: genericMessage,
      verification,
    };
  }

  async resetPassword(input: ResetPasswordInput, ctx: RequestContext = {}): Promise<void> {
    if (input.newPassword !== input.confirmPassword) {
      throw new AuthDomainError('Password and confirmation do not match', 400, 'VALIDATION_ERROR');
    }
    const strength = isStrongPassword(input.newPassword);
    if (!strength.valid) {
      throw new AuthDomainError(
        strength.reason || 'Password does not meet security requirements',
        400,
        'VALIDATION_ERROR'
      );
    }

    const rawIdentifier = input.identifier.trim();
    const lookup = rawIdentifier.includes('@')
      ? normalizeEmail(rawIdentifier)
      : normalizeMobileNumber(rawIdentifier);

    const user = await this.users.findByEmailOrMobile(lookup);
    if (!user) {
      throw new AuthDomainError('Invalid or expired OTP', 400, 'INVALID_OTP');
    }

    if (user.status === 'suspended') {
      throw new AuthDomainError('Account is suspended', 403, 'ACCOUNT_SUSPENDED');
    }
    if (user.status === 'deactivated') {
      throw new AuthDomainError('Account is deactivated', 403, 'ACCOUNT_DEACTIVATED');
    }

    const target = this.getChannelTarget(user, input.channel);
    await this.consumeAndVerifyOtp(user, input.channel, target, 'password_reset', input.otp, ctx);

    const nextHash = this.passwordHasher.hash(input.newPassword);
    const patch: Record<string, unknown> = {
      passwordHash: nextHash,
      failedLoginAttempts: 0,
      lockUntil: null,
    };
    if (input.channel === 'email') patch.emailVerified = true;
    if (input.channel === 'mobile') patch.mobileVerified = true;
    if (user.status === 'pending_verification') patch.status = 'active';

    await this.users.updateById(user.id, patch);
    await this.users.incrementTokenVersion(user.id);
    await this.sessions.revokeAllForUser(user.id, 'password_reset');

    await this.auditLogs.record({
      userId: user.id,
      actorId: user.id,
      action: 'PASSWORD_RESET_COMPLETED',
      outcome: 'success',
      metadata: { channel: input.channel },
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });
  }

  async changePassword(
    userId: string,
    input: ChangePasswordInput,
    ctx: RequestContext = {}
  ): Promise<void> {
    if (input.newPassword !== input.confirmPassword) {
      throw new AuthDomainError('Password and confirmation do not match', 400, 'VALIDATION_ERROR');
    }
    const strength = isStrongPassword(input.newPassword);
    if (!strength.valid) {
      throw new AuthDomainError(
        strength.reason || 'Password does not meet security requirements',
        400,
        'VALIDATION_ERROR'
      );
    }

    const user = await this.users.findById(userId);
    if (!user) {
      throw new AuthDomainError('Account not found', 404, 'NOT_FOUND');
    }
    if (!user.passwordHash || !this.passwordHasher.verify(input.currentPassword, user.passwordHash)) {
      throw new AuthDomainError('Current password is incorrect', 401, 'INVALID_CREDENTIALS');
    }

    await this.users.updateById(user.id, {
      passwordHash: this.passwordHasher.hash(input.newPassword),
    });
    await this.users.incrementTokenVersion(user.id);
    await this.sessions.revokeAllForUser(user.id, 'password_changed');

    await this.auditLogs.record({
      userId: user.id,
      actorId: user.id,
      action: 'PASSWORD_CHANGED',
      outcome: 'success',
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });
  }

  async getProfile(userId: string): Promise<PublicUserDto> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new AuthDomainError('User not found', 404, 'NOT_FOUND');
    }
    return toPublicUser(user);
  }

  async getAccountSummary(userId: string): Promise<PublicUserDto | null> {
    const user = await this.users.findById(userId);
    return user ? toPublicUser(user) : null;
  }

  async updateProfile(
    userId: string,
    input: UpdateProfileInput,
    ctx: RequestContext = {}
  ): Promise<PublicUserDto> {
    await this.rejectPrivilegedOverrides(
      {
        role: input.role,
        status: input.status,
        emailVerified: input.emailVerified,
        mobileVerified: input.mobileVerified,
        tokenVersion: input.tokenVersion,
      },
      userId,
      ctx,
      'updateProfile'
    );

    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (trimmed.length < 2) {
        throw new AuthDomainError('Name must be at least 2 characters', 400, 'VALIDATION_ERROR');
      }
      patch.name = trimmed;
    }
    if (input.architectProfile !== undefined) {
      patch.architectProfile = input.architectProfile;
    }

    const updated = await this.users.updateById(userId, patch);
    if (!updated) {
      throw new AuthDomainError('User not found', 404, 'NOT_FOUND');
    }
    return toPublicUser(updated);
  }

  async updateProfileWithPhoneVerification(
    userId: string,
    input: {
      name?: string;
      phone?: string;
      email?: string;
      role?: unknown;
      status?: unknown;
      emailVerified?: unknown;
      mobileVerified?: unknown;
      tokenVersion?: unknown;
      isVerified?: unknown;
      permissions?: unknown;
      ownerId?: unknown;
    },
    ctx: RequestContext = {}
  ): Promise<{
    user: PublicUserDto;
    requireVerification: boolean;
    pendingPhone?: string;
  }> {
    await this.rejectPrivilegedOverrides(
      {
        role: input.role,
        status: input.status,
        emailVerified: input.emailVerified,
        mobileVerified: input.mobileVerified,
        tokenVersion: input.tokenVersion,
        isVerified: input.isVerified,
        permissions: input.permissions,
        ownerId: input.ownerId,
      },
      userId,
      ctx,
      'updateProfileWithPhoneVerification'
    );

    const existing = await this.users.findById(userId);
    if (!existing) {
      throw new AuthDomainError('User account not found', 404, 'NOT_FOUND');
    }

    if (input.email && normalizeEmail(input.email) !== existing.email) {
      throw new AuthDomainError(
        'Email changes require re-verification flow or support authorization',
        400,
        'VALIDATION_ERROR'
      );
    }

    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (trimmed.length < 2) {
        throw new AuthDomainError('Name must be at least 2 characters', 400, 'VALIDATION_ERROR');
      }
      patch.name = trimmed;
    }

    let requireVerification = false;
    let pendingPhone: string | undefined;

    if (input.phone && input.phone.trim()) {
      if (!isValidMobileNumber(input.phone)) {
        throw new AuthDomainError('Invalid mobile number format', 400, 'VALIDATION_ERROR');
      }
      const normalized = normalizeMobileNumber(input.phone);
      if (normalized !== existing.mobileNumber) {
        const collision = await this.users.findByMobile(normalized);
        if (collision && collision.id !== userId) {
          throw new AuthDomainError(
            'An account with this mobile number already exists',
            409,
            'DUPLICATE_MOBILE'
          );
        }
        patch.pendingMobileNumber = normalized;
        requireVerification = true;
        pendingPhone = normalized;

        await this.otpChallenges.invalidatePending(existing.id, 'mobile', 'phone_update');
        const code = this.otpCrypto.generateCode();
        const codeHash = this.otpCrypto.hashCode(
          code,
          `${existing.id}:mobile:${normalized}:phone_update`
        );
        const expiresAt = new Date(Date.now() + this.cfg.otpTtlMinutes * 60 * 1000);
        await this.otpChallenges.create({
          userId: existing.id,
          channel: 'mobile',
          target: normalized,
          purpose: 'phone_update',
          codeHash,
          maxAttempts: this.cfg.otpMaxAttempts,
          expiresAt,
        });

        try {
          await this.otpDelivery.sendOtp({
            channel: 'mobile',
            target: normalized,
            code,
            purpose: 'phone_update',
            recipientName: existing.name,
          });
        } catch {
          throw new AuthDomainError(
            'Failed to deliver mobile verification code. Direct mobile number changes are blocked until mobile OTP verification is completed.',
            502,
            'OTP_DELIVERY_FAILED'
          );
        }
      }
    }

    const updated =
      Object.keys(patch).length > 0 ? (await this.users.updateById(userId, patch)) ?? existing : existing;
    return {
      user: toPublicUser(updated),
      requireVerification,
      pendingPhone,
    };
  }

  async verifyPhoneUpdate(
    userId: string,
    otp: string,
    ctx: RequestContext = {}
  ): Promise<PublicUserDto> {
    const user = await this.users.findById(userId);
    if (!user || !user.pendingMobileNumber) {
      throw new AuthDomainError(
        'No pending mobile number update found to verify.',
        400,
        'VALIDATION_ERROR'
      );
    }

    await this.consumeAndVerifyOtp(
      user,
      'mobile',
      user.pendingMobileNumber,
      'phone_update',
      otp,
      ctx
    );

    const updated =
      (await this.users.updateById(user.id, {
        mobileNumber: user.pendingMobileNumber,
        pendingMobileNumber: null,
        mobileVerified: true,
      })) ?? user;

    return toPublicUser(updated);
  }

  async listActiveSessions(userId: string) {
    return this.sessions.listActiveForUser(userId);
  }

  async validateActiveSession(claims: SessionTokenClaims): Promise<{
    sub: string;
    jti: string;
    email: string;
    name: string;
    role: UserRole;
    status: AccountStatus;
  } | null> {
    const user = await this.users.findById(claims.sub);
    if (!user) return null;
    if (user.status !== 'active') return null;
    if (user.tokenVersion !== claims.tokenVersion) return null;

    if (claims.jti) {
      const session = await this.sessions.findBySessionId(claims.jti);
      if (!session) return null;
      if (session.revokedAt) return null;
      if (session.expiresAt.getTime() <= Date.now()) return null;
    }

    return {
      sub: user.id,
      jti: claims.jti,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
    };
  }

  async listAccounts(
    actorId: string,
    filter?: { role?: UserRole; status?: AccountStatus },
    ctx: RequestContext = {}
  ): Promise<PublicUserDto[]> {
    await this.assertAdminActor(actorId, ctx, 'listAccounts');
    const all = await this.users.list(filter);
    return all.map(toPublicUser);
  }

  async updateAccountStatus(
    actorId: string,
    targetUserId: string,
    newStatus: AccountStatus,
    reason?: string,
    ctx: RequestContext = {}
  ): Promise<{ user: PublicUserDto; revokedSessions: number }> {
    await this.assertAdminActor(actorId, ctx, 'updateAccountStatus');

    const target = await this.users.findById(targetUserId);
    if (!target) {
      throw new AuthDomainError('Target user not found', 404, 'NOT_FOUND');
    }

    const shouldRevoke = newStatus === 'suspended' || newStatus === 'deactivated';
    const updated =
      (await this.users.updateById(targetUserId, {
        status: newStatus,
        statusReason: reason ?? null,
        suspendedAt: newStatus === 'suspended' ? new Date() : null,
      })) ?? target;

    let revokedSessions = 0;
    if (shouldRevoke) {
      await this.users.incrementTokenVersion(targetUserId);
      revokedSessions = await this.sessions.revokeAllForUser(
        targetUserId,
        newStatus === 'suspended' ? 'account_suspended' : 'account_deactivated'
      );
    }

    await this.auditLogs.record({
      userId: targetUserId,
      actorId,
      action: newStatus === 'suspended' ? 'ACCOUNT_SUSPENDED' : 'ACCOUNT_STATUS_CHANGED',
      outcome: 'success',
      metadata: {
        previousStatus: target.status,
        newStatus,
        reason,
        revokedSessions,
      },
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });

    return {
      user: toPublicUser(updated),
      revokedSessions,
    };
  }

  async assignRole(
    actorId: string,
    targetUserId: string,
    newRole: UserRole,
    ctx: RequestContext = {}
  ): Promise<PublicUserDto> {
    await this.assertAdminActor(actorId, ctx, 'assignRole');

    const target = await this.users.findById(targetUserId);
    if (!target) {
      throw new AuthDomainError('Target user not found', 404, 'NOT_FOUND');
    }

    const updated =
      (await this.users.updateById(targetUserId, { role: newRole })) ?? target;

    await this.users.incrementTokenVersion(targetUserId);
    await this.sessions.revokeAllForUser(targetUserId, 'role_reassigned');

    await this.auditLogs.record({
      userId: targetUserId,
      actorId,
      action: 'ROLE_ASSIGNED',
      outcome: 'success',
      metadata: {
        previousRole: target.role,
        newRole,
      },
      ipAddress: ctx.ipAddress,
      occurredAt: new Date(),
    });

    return toPublicUser(updated);
  }

  private async assertAdminActor(
    actorId: string,
    ctx: RequestContext,
    operation: string
  ): Promise<UserEntity> {
    const actor = await this.users.findById(actorId);
    if (!actor || actor.status !== 'active' || actor.role !== 'admin') {
      await this.auditLogs.record({
        userId: actorId,
        actorId,
        action: 'ROLE_ESCALATION_BLOCKED',
        outcome: 'blocked',
        metadata: { operation, actorRole: actor?.role ?? 'unknown' },
        ipAddress: ctx.ipAddress,
        occurredAt: new Date(),
      });
      throw new AuthDomainError(
        'Forbidden: administrator authorization required',
        403,
        'UNAUTHORIZED_ROLE_ESCALATION'
      );
    }
    return actor;
  }

  private async rejectPrivilegedOverrides(
    fields: Record<string, unknown>,
    actorId: string | undefined,
    ctx: RequestContext,
    operation: string
  ): Promise<void> {
    const attempted = Object.entries(fields)
      .filter(([, value]) => value !== undefined)
      .map(([key]) => key);

    if (attempted.length > 0) {
      await this.auditLogs.record({
        userId: actorId,
        actorId,
        action: 'ROLE_ESCALATION_BLOCKED',
        outcome: 'blocked',
        metadata: { operation, attemptedFields: attempted },
        ipAddress: ctx.ipAddress,
        occurredAt: new Date(),
      });
      throw new AuthDomainError(
        'Unauthorized role or privilege assignment is prohibited',
        403,
        'UNAUTHORIZED_ROLE_ESCALATION'
      );
    }
  }

  private assertAccountCanSignIn(user: UserEntity): void {
    if (user.status === 'suspended') {
      throw new AuthDomainError(
        'Your account has been suspended. Please contact an administrator.',
        403,
        'ACCOUNT_SUSPENDED'
      );
    }
    if (user.status === 'deactivated') {
      throw new AuthDomainError('Your account is deactivated.', 403, 'ACCOUNT_DEACTIVATED');
    }
    if (user.status === 'pending_verification') {
      throw new AuthDomainError(
        'Account verification pending. Please verify your email or mobile OTP.',
        403,
        'ACCOUNT_PENDING_VERIFICATION',
        { email: user.email, hasMobile: Boolean(user.mobileNumber) }
      );
    }
  }

  private async resolveUserByChannelTarget(
    email?: string,
    mobileNumber?: string
  ): Promise<UserEntity | null> {
    if (email) {
      return this.users.findByEmail(normalizeEmail(email));
    }
    if (mobileNumber) {
      return this.users.findByMobile(normalizeMobileNumber(mobileNumber));
    }
    throw new AuthDomainError(
      'Email or mobile number is required',
      400,
      'VALIDATION_ERROR'
    );
  }

  private getChannelTarget(user: UserEntity, channel: OtpChannel): string {
    if (channel === 'email') {
      return user.email;
    }
    if (!user.mobileNumber) {
      throw new AuthDomainError(
        'No mobile number is registered for this account',
        400,
        'VALIDATION_ERROR'
      );
    }
    return user.mobileNumber;
  }

  private async issueOtp(
    user: UserEntity,
    channel: OtpChannel,
    purpose: OtpPurpose
  ): Promise<VerificationChallengeResult> {
    const target = this.getChannelTarget(user, channel);
    await this.otpChallenges.invalidatePending(user.id, channel, purpose);

    const code = this.otpCrypto.generateCode();
    const codeHash = this.otpCrypto.hashCode(code, `${user.id}:${channel}:${target}:${purpose}`);
    const expiresAt = new Date(Date.now() + this.cfg.otpTtlMinutes * 60 * 1000);

    await this.otpChallenges.create({
      userId: user.id,
      channel,
      target,
      purpose,
      codeHash,
      maxAttempts: this.cfg.otpMaxAttempts,
      expiresAt,
    });

    await this.otpDelivery.sendOtp({
      channel,
      target,
      code,
      purpose,
      recipientName: user.name,
    });

    return {
      channel,
      maskedTarget: maskTarget(channel, target),
      expiresAt,
      ...(this.cfg.exposeDevOtp ? { devOtp: code } : {}),
    };
  }

  private async consumeAndVerifyOtp(
    user: UserEntity,
    channel: OtpChannel,
    target: string,
    purpose: OtpPurpose,
    otp: string,
    ctx: RequestContext
  ): Promise<void> {
    const challenge = await this.otpChallenges.findLatestActive(user.id, channel, purpose);
    if (!challenge || challenge.consumedAt) {
      throw new AuthDomainError('Invalid or expired OTP', 400, 'INVALID_OTP');
    }

    if (challenge.expiresAt.getTime() <= Date.now()) {
      await this.auditLogs.record({
        userId: user.id,
        actorId: user.id,
        action: 'OTP_EXPIRED',
        outcome: 'failure',
        metadata: { channel, purpose },
        ipAddress: ctx.ipAddress,
        occurredAt: new Date(),
      });
      throw new AuthDomainError(
        'OTP has expired. Please request a new OTP.',
        410,
        'OTP_EXPIRED'
      );
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      throw new AuthDomainError(
        'Maximum OTP verification attempts exceeded. Please request a new OTP.',
        429,
        'OTP_MAX_ATTEMPTS'
      );
    }

    const isValid = this.otpCrypto.verifyCode(
      otp.trim(),
      `${user.id}:${channel}:${target}:${purpose}`,
      challenge.codeHash
    );

    if (!isValid) {
      const updated = await this.otpChallenges.incrementAttempts(challenge.id);
      const attempts = updated?.attempts ?? challenge.attempts + 1;
      const remainingAttempts = Math.max(0, challenge.maxAttempts - attempts);

      await this.auditLogs.record({
        userId: user.id,
        actorId: user.id,
        action: 'OTP_FAILED',
        outcome: 'failure',
        metadata: { channel, purpose, attempts },
        ipAddress: ctx.ipAddress,
        occurredAt: new Date(),
      });

      if (remainingAttempts === 0) {
        throw new AuthDomainError(
          'Maximum OTP verification attempts exceeded. Please request a new OTP.',
          429,
          'OTP_MAX_ATTEMPTS'
        );
      }

      throw new AuthDomainError(
        `Invalid OTP code. ${remainingAttempts} attempt(s) remaining.`,
        400,
        'INVALID_OTP',
        { remainingAttempts }
      );
    }

    await this.otpChallenges.markConsumed(challenge.id, new Date());
  }

  private async createSessionForUser(
    user: UserEntity,
    authProvider: 'local' | 'oidc' | 'google' | 'microsoft',
    ctx: RequestContext
  ): Promise<AuthSessionResult> {
    const sessionId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + this.cfg.sessionTtlHours * 60 * 60 * 1000);

    await this.sessions.create({
      sessionId,
      userId: user.id,
      tokenVersion: user.tokenVersion,
      authProvider,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
      expiresAt,
    });

    const token = await this.tokenService.signSessionToken({
      sub: user.id,
      jti: sessionId,
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    return {
      token,
      sessionId,
      user: toPublicUser(user),
    };
  }
}

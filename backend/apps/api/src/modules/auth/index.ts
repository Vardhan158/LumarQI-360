export { AuthService } from './application/AuthService.js';
export type {
  AuthServiceConfig,
  AuthSessionResult,
  VerificationChallengeResult,
} from './application/AuthService.js';
export { AuthDomainError } from './domain/errors.js';
export type {
  AccountStatus,
  ArchitectProfile,
  AuthProvider,
  OtpChannel,
  OtpPurpose,
  PublicUserDto,
  SessionTokenClaims,
  UserEntity,
  UserRole,
} from './domain/types.js';
export { AuthAuditLogModel } from './infrastructure/models/AuthAuditLogModel.js';
export { OtpChallengeModel } from './infrastructure/models/OtpChallengeModel.js';
export { RevokedToken } from './infrastructure/models/RevokedTokenModel.js';
export { SessionModel } from './infrastructure/models/SessionModel.js';
export { User, UserModel } from './infrastructure/models/UserModel.js';
export { revokeAllUserSessions } from './infrastructure/authUtils.js';
export {
  authRouter,
  createAuthRouter,
  createDefaultAuthService,
  defaultAuthService,
} from './presentation/authRoutes.js';

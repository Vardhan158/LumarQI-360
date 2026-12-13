export type AuthErrorCode =
  | 'VALIDATION_ERROR'
  | 'DUPLICATE_EMAIL'
  | 'DUPLICATE_MOBILE'
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_PENDING_VERIFICATION'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_DEACTIVATED'
  | 'ACCOUNT_LOCKED'
  | 'INVALID_OTP'
  | 'OTP_EXPIRED'
  | 'OTP_MAX_ATTEMPTS'
  | 'OTP_DELIVERY_FAILED'
  | 'UNAUTHORIZED_ROLE_ESCALATION'
  | 'UNAPPROVED_IDP'
  | 'INVALID_IDP_TOKEN'
  | 'SESSION_REVOKED'
  | 'FORBIDDEN'
  | 'NOT_FOUND';

export class AuthDomainError extends Error {
  public readonly statusCode: number;
  public readonly code: AuthErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    statusCode: number,
    code: AuthErrorCode,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AuthDomainError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class OnboardingDomainError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    statusCode = 400,
    code = 'ONBOARDING_ERROR',
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'OnboardingDomainError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

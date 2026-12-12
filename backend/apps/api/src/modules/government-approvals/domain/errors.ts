export class GovernmentApprovalsDomainError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(message: string, statusCode = 400, code = 'GOVERNMENT_APPROVALS_ERROR', details?: Record<string, unknown>) {
    super(message);
    this.name = 'GovernmentApprovalsDomainError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, GovernmentApprovalsDomainError.prototype);
  }
}

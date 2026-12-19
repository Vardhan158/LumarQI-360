export class ConstructionExecutionDomainError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    statusCode = 400,
    code = 'CONSTRUCTION_EXECUTION_ERROR',
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ConstructionExecutionDomainError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, ConstructionExecutionDomainError.prototype);
  }
}

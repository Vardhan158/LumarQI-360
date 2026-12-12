export class InteriorDesignDomainError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(message: string, statusCode = 400, code = 'INTERIOR_DESIGN_ERROR', details?: Record<string, unknown>) {
    super(message);
    this.name = 'InteriorDesignDomainError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, InteriorDesignDomainError.prototype);
  }
}

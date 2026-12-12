export class QualityInspectionDomainError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(message: string, statusCode = 400, code = 'QUALITY_INSPECTION_ERROR', details?: Record<string, unknown>) {
    super(message);
    this.name = 'QualityInspectionDomainError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, QualityInspectionDomainError.prototype);
  }
}

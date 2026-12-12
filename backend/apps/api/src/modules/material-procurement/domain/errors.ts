export class MaterialProcurementDomainError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(message: string, statusCode = 400, code = 'MATERIAL_PROCUREMENT_ERROR', details?: Record<string, unknown>) {
    super(message);
    this.name = 'MaterialProcurementDomainError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, MaterialProcurementDomainError.prototype);
  }
}

export class QuotationContractsDomainError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(message: string, statusCode = 400, code = 'QUOTATION_CONTRACTS_ERROR', details?: Record<string, unknown>) {
    super(message);
    this.name = 'QuotationContractsDomainError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, QuotationContractsDomainError.prototype);
  }
}

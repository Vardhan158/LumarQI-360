export class ContractorSelectionDomainError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(message: string, statusCode = 400, code = 'CONTRACTOR_SELECTION_ERROR', details?: Record<string, unknown>) {
    super(message);
    this.name = 'ContractorSelectionDomainError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

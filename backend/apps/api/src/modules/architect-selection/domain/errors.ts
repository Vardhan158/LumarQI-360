export class SelectionDomainError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    statusCode = 400,
    code = 'SELECTION_ERROR',
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'SelectionDomainError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

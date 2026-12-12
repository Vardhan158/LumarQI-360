export class ConsultationPlanningDomainError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(message: string, statusCode = 400, code = 'CONSULTATION_PLANNING_ERROR', details?: Record<string, unknown>) {
    super(message);
    this.name = 'ConsultationPlanningDomainError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, ConsultationPlanningDomainError.prototype);
  }
}

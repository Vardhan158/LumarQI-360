export class ConsultationPlanningDomainError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400,
    public readonly code: string = 'CONSULTATION_DOMAIN_ERROR',
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ConsultationPlanningDomainError';
  }
}

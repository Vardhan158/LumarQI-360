export class ConsultationPlanningDomainError extends Error {
    statusCode;
    code;
    details;
    constructor(message, statusCode = 400, code = 'CONSULTATION_DOMAIN_ERROR', details) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        this.name = 'ConsultationPlanningDomainError';
    }
}

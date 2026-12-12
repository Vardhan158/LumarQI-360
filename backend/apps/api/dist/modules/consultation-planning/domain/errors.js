export class ConsultationPlanningDomainError extends Error {
    statusCode;
    code;
    details;
    constructor(message, statusCode = 400, code = 'CONSULTATION_PLANNING_ERROR', details) {
        super(message);
        this.name = 'ConsultationPlanningDomainError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        Object.setPrototypeOf(this, ConsultationPlanningDomainError.prototype);
    }
}

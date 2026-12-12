export class GovernmentApprovalsDomainError extends Error {
    statusCode;
    code;
    details;
    constructor(message, statusCode = 400, code = 'GOVERNMENT_APPROVALS_ERROR', details) {
        super(message);
        this.name = 'GovernmentApprovalsDomainError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        Object.setPrototypeOf(this, GovernmentApprovalsDomainError.prototype);
    }
}

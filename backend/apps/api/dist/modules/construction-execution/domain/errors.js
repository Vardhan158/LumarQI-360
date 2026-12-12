export class ConstructionExecutionDomainError extends Error {
    statusCode;
    code;
    details;
    constructor(message, statusCode = 400, code = 'CONSTRUCTION_EXECUTION_ERROR', details) {
        super(message);
        this.name = 'ConstructionExecutionDomainError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        Object.setPrototypeOf(this, ConstructionExecutionDomainError.prototype);
    }
}

export class SelectionDomainError extends Error {
    statusCode;
    code;
    details;
    constructor(message, statusCode = 400, code = 'SELECTION_ERROR', details) {
        super(message);
        this.name = 'SelectionDomainError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
    }
}

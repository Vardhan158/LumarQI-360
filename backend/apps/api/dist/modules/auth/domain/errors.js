export class AuthDomainError extends Error {
    statusCode;
    code;
    details;
    constructor(message, statusCode, code, details) {
        super(message);
        this.name = 'AuthDomainError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
    }
}

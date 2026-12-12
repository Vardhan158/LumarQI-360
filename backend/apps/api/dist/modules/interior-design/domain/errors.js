export class InteriorDesignDomainError extends Error {
    statusCode;
    code;
    details;
    constructor(message, statusCode = 400, code = 'INTERIOR_DESIGN_ERROR', details) {
        super(message);
        this.name = 'InteriorDesignDomainError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        Object.setPrototypeOf(this, InteriorDesignDomainError.prototype);
    }
}

export class QuotationContractsDomainError extends Error {
    statusCode;
    code;
    details;
    constructor(message, statusCode = 400, code = 'QUOTATION_CONTRACTS_ERROR', details) {
        super(message);
        this.name = 'QuotationContractsDomainError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        Object.setPrototypeOf(this, QuotationContractsDomainError.prototype);
    }
}

export class ContractorSelectionDomainError extends Error {
    statusCode;
    code;
    details;
    constructor(message, statusCode = 400, code = 'CONTRACTOR_SELECTION_ERROR', details) {
        super(message);
        this.name = 'ContractorSelectionDomainError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
    }
}

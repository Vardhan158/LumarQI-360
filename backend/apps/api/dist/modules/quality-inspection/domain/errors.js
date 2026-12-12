export class QualityInspectionDomainError extends Error {
    statusCode;
    code;
    details;
    constructor(message, statusCode = 400, code = 'QUALITY_INSPECTION_ERROR', details) {
        super(message);
        this.name = 'QualityInspectionDomainError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        Object.setPrototypeOf(this, QualityInspectionDomainError.prototype);
    }
}

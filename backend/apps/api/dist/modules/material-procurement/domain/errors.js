export class MaterialProcurementDomainError extends Error {
    statusCode;
    code;
    details;
    constructor(message, statusCode = 400, code = 'MATERIAL_PROCUREMENT_ERROR', details) {
        super(message);
        this.name = 'MaterialProcurementDomainError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        Object.setPrototypeOf(this, MaterialProcurementDomainError.prototype);
    }
}

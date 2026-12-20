export class MaterialSupplierDomainError extends Error {
    code;
    constructor(message, code = 'MATERIAL_SUPPLIER_DOMAIN_ERROR') {
        super(message);
        this.code = code;
        this.name = 'MaterialSupplierDomainError';
    }
}

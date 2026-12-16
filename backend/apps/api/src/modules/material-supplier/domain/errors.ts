export class MaterialSupplierDomainError extends Error {
  constructor(message: string, public readonly code: string = 'MATERIAL_SUPPLIER_DOMAIN_ERROR') {
    super(message);
    this.name = 'MaterialSupplierDomainError';
  }
}

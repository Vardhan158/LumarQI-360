export const PROJECT_CATEGORIES = [
    'New Construction',
    'Renovation & Remodeling',
    'Commercial Fit-Out',
    'Turnkey Civil Execution',
];
export const PROPERTY_TYPES = [
    'Residential Villa',
    'Commercial Office',
    'Apartment Renovation',
    'Industrial Warehouse',
];
export const INTENDED_USES = [
    'Residential',
    'Commercial',
    'Apartment Renovation',
    'Industrial',
];
export const OWNERSHIP_TYPES = [
    'Sole Ownership',
    'Individual Owner',
    'Joint Ownership',
    'Company or Organization',
    'Trust',
    'Authorized Representative',
];
// Approved business rule: only Joint Ownership requires additional co-owner authorization.
export const OWNERSHIP_TYPES_REQUIRING_COOWNERS = ['Joint Ownership'];
export const CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE = 'Co-owner Consent/Authorization';

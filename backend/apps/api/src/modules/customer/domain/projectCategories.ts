export const PROJECT_CATEGORIES = [
  'New Construction',
  'Renovation & Remodeling',
  'Commercial Fit-Out',
  'Turnkey Civil Execution',
] as const;

export const PROPERTY_TYPES = [
  'Residential Villa',
  'Commercial Office',
  'Apartment Renovation',
  'Industrial Warehouse',
] as const;

export const INTENDED_USES = [
  'Residential',
  'Commercial',
  'Apartment Renovation',
  'Industrial',
] as const;

export const OWNERSHIP_TYPES = [
  'Sole Ownership',
  'Individual Owner',
  'Joint Ownership',
  'Company or Organization',
  'Trust',
  'Authorized Representative',
] as const;

// Approved business rule: only Joint Ownership requires additional co-owner authorization.
export const OWNERSHIP_TYPES_REQUIRING_COOWNERS = ['Joint Ownership'] as const;
export const CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE = 'Co-owner Consent/Authorization';

export type PropertyType = typeof PROPERTY_TYPES[number];
export type IntendedUse = typeof INTENDED_USES[number];

import 'dotenv/config';
import { z } from 'zod';
import { INTENDED_USES, PROPERTY_TYPES } from './modules/customer/domain/projectCategories.js';

export const config = z
  .object({
    PORT: z.coerce.number().int().positive().default(4000),
    MONGO_URI: z
      .string()
      .min(1)
      .default(
        'mongodb+srv://harshavardhandevang_db_user:WidTX3FijxB03ePR@cluster0.rtgs8it.mongodb.net/construction'
      ),
    WEB_ORIGIN: z.string().default('http://localhost:5173,https://lumarqi-360-1.onrender.com'),
    JWT_SECRET: z.string().min(1).default('super-secret-jwt-key-construction-mern-2025'),
    OIDC_ISSUER: z.string().url().optional(),
    OIDC_AUDIENCE: z.string().min(1).optional(),
    OIDC_JWKS_URI: z.string().url().optional(),
    // Brevo (Sendinblue) Email Provider Configuration
    BREVO_API_KEY: z.string().optional(),
    BREVO_SENDER_EMAIL: z.string().email().default('harshavardhandevang@gmail.com'),
    BREVO_SENDER_NAME: z.string().default('Construction'),
    OWNERSHIP_MAX_FILE_SIZE_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
    OWNERSHIP_DOCUMENT_TYPES: z.string().default('Title Deed,Sale Deed,Property Tax Receipt,Allotment Letter,Other'),
    UPLOAD_DIR: z.string().default('./uploads'),
    MAX_DOCUMENT_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
    SUPPORTED_PROJECT_CURRENCIES: z.string().default('INR,USD'),
    PRIMARY_PROJECT_CURRENCY: z.string().default('INR'),
    PROJECT_CURRENCY_APPROVAL_REFERENCE: z.string().default('R01-CP03-BD-001'),
    PROJECT_TIMELINE_APPROVAL_REFERENCE: z.string().default('R01-CP03-BD-001'),
    REQUIRED_FEASIBILITY_REQUIREMENT_FIELDS: z.string().default('projectDescription,projectObjectives'),
    CONDITIONAL_PROJECT_REQUIREMENTS: z.string().default(''),
    CONDITIONAL_PROJECT_REQUIREMENT_VISIBILITY: z.string().default(''),
    PROJECT_REQUIREMENTS_APPROVAL_REFERENCE: z.string().default('R01-CP03-BD-001'),
    APPROVED_TAX_RATE_PERCENT: z.coerce.number().min(0).default(18),
    TAX_POLICY_APPROVAL_REFERENCE: z.string().default('R01-CP07-BD-001'),
    STATUTORY_POLICY_APPROVAL_REFERENCE: z.string().default('R01-CP08-BD-001'),
    STATUTORY_POLICY_RULES_JSON: z.string().default(
      JSON.stringify([
        { permitType: 'Building Plan Sanction', authorityName: 'Municipal Corporation', requirementLevel: 'mandatory', minFloors: 1 },
        { permitType: 'Land-Use & Zonal Clearance', authorityName: 'Urban Development Authority', requirementLevel: 'mandatory', minFloors: 1 },
        { permitType: 'Construction Commencement Permit', authorityName: 'Municipal Planning Board', requirementLevel: 'mandatory', minFloors: 1 },
        { permitType: 'NOC Fire & Safety', authorityName: 'State Fire & Emergency Services', requirementLevel: 'mandatory', minFloors: 3, commercialOnly: true },
        { permitType: 'Electrical & Water Utility Connection Clearance', authorityName: 'State Electricity & Water Supply Board', requirementLevel: 'mandatory', minFloors: 1 },
        { permitType: 'Environmental Clearance', authorityName: 'State Pollution Control Board', requirementLevel: 'conditional', minPlotAreaSqFt: 10000 },
        { permitType: 'Building Completion Certificate', authorityName: 'Town Planning Authority', requirementLevel: 'mandatory', minFloors: 1 },
        { permitType: 'Occupancy Certificate', authorityName: 'Municipal Corporation', requirementLevel: 'mandatory', minFloors: 1 },
      ])
    ),
    STATUTORY_POLICY_VERSION: z.string().default('v1.0'),
    STATUTORY_POLICY_EFFECTIVE_DATE: z.string().default('2025-01-01'),
    STATUTORY_POLICY_SOURCE_REFERENCE: z.string().default('STAT-REG-2025-001'),
  })
  .parse(process.env);

export const webOrigins = [...new Set([
  ...config.WEB_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean),
  'https://lumarqi-360-1.onrender.com',
])];
if (webOrigins.some((origin) => {
  try {
    new URL(origin);
    return false;
  } catch {
    return true;
  }
})) {
  throw new Error('WEB_ORIGIN must be a comma-separated list of valid origin URLs');
}

export const ownershipDocumentTypes = config.OWNERSHIP_DOCUMENT_TYPES.split(',').map((type) => type.trim()).filter(Boolean);
const hasCurrencyApproval = Boolean(config.PROJECT_CURRENCY_APPROVAL_REFERENCE.trim());
const configuredCurrencies = config.SUPPORTED_PROJECT_CURRENCIES.split(',').map((currency) => currency.trim().toUpperCase()).filter(Boolean);
if (hasCurrencyApproval && (configuredCurrencies.some((currency) => !/^[A-Z]{3}$/.test(currency)) || !configuredCurrencies.length)) {
  throw new Error('Approved project currency configuration must contain one or more ISO 4217 currency codes');
}
export const supportedProjectCurrencies = hasCurrencyApproval ? [...new Set(configuredCurrencies)] : [];
export const projectPrimaryCurrency = hasCurrencyApproval
  ? config.PRIMARY_PROJECT_CURRENCY.trim().toUpperCase()
  : '';
if (hasCurrencyApproval && !supportedProjectCurrencies.includes(projectPrimaryCurrency)) {
  throw new Error('PRIMARY_PROJECT_CURRENCY must be included in the approved supported currency list');
}
export const requireExpectedProjectDates = Boolean(config.PROJECT_TIMELINE_APPROVAL_REFERENCE.trim());
export const projectRequirementFields = [
  'projectDescription', 'projectObjectives', 'numberOfFloors', 'roomRequirements', 'architectureTheme',
  'architecturalPreferences', 'structuralRequirements', 'materialPreferences', 'amenities',
  'interiorDesignRequirements', 'accessibilityRequirements', 'additionalRequirementsNotes', 'projectRequirementDocuments',
] as const;

function parseRequirementFields(raw: string, setting: string): string[] {
  const fields = raw.split(',').map((field) => field.trim()).filter(Boolean);
  const unsupported = fields.filter((field) => !projectRequirementFields.includes(field as typeof projectRequirementFields[number]));
  if (unsupported.length) throw new Error(`${setting} contains unsupported project requirement fields: ${unsupported.join(', ')}`);
  return [...new Set(fields)];
}

const hasRequirementsApproval = Boolean(config.PROJECT_REQUIREMENTS_APPROVAL_REFERENCE.trim());
export const requiredFeasibilityRequirementFields = hasRequirementsApproval
  ? parseRequirementFields(config.REQUIRED_FEASIBILITY_REQUIREMENT_FIELDS, 'REQUIRED_FEASIBILITY_REQUIREMENT_FIELDS')
  : [];

function parseConditionalProjectFields(raw: string, setting: string): Record<string, string[]> {
  return raw.split(';').map((entry) => entry.trim()).filter(Boolean).reduce<Record<string, string[]>>((result, entry) => {
  const separator = entry.indexOf('=');
  const selector = separator < 0 ? '' : entry.slice(0, separator).trim();
  const rawFields = separator < 0 ? '' : entry.slice(separator + 1).trim();
  const [kind, category] = selector.split(':', 2);
  const validCategory = kind === 'propertyType'
    ? PROPERTY_TYPES.includes(category as typeof PROPERTY_TYPES[number])
    : kind === 'intendedUse' && INTENDED_USES.includes(category as typeof INTENDED_USES[number]);
  if (!validCategory || !rawFields) throw new Error(`${setting} has an invalid selector or empty field list: ${entry}`);
  const key = `${kind}:${category}`;
  if (result[key]) throw new Error(`${setting} repeats selector ${key}`);
  result[key] = parseRequirementFields(rawFields, setting);
  return result;
  }, {});
}

export const conditionalProjectRequirements = hasRequirementsApproval
  ? parseConditionalProjectFields(config.CONDITIONAL_PROJECT_REQUIREMENTS, 'CONDITIONAL_PROJECT_REQUIREMENTS')
  : {};
export const conditionalProjectRequirementVisibility = hasRequirementsApproval
  ? parseConditionalProjectFields(config.CONDITIONAL_PROJECT_REQUIREMENT_VISIBILITY, 'CONDITIONAL_PROJECT_REQUIREMENT_VISIBILITY')
  : {};
export const projectRequirementsApprovalReference = config.PROJECT_REQUIREMENTS_APPROVAL_REFERENCE.trim();

const hasTaxApproval = Boolean(config.TAX_POLICY_APPROVAL_REFERENCE.trim());
export const approvedTaxRatePercent = hasTaxApproval ? config.APPROVED_TAX_RATE_PERCENT : null;

const hasStatutoryPolicyApproval = Boolean(config.STATUTORY_POLICY_APPROVAL_REFERENCE.trim());
export const statutoryPolicyMetadata = hasStatutoryPolicyApproval
  ? {
      version: config.STATUTORY_POLICY_VERSION,
      effectiveDate: config.STATUTORY_POLICY_EFFECTIVE_DATE,
      sourceReference: config.STATUTORY_POLICY_SOURCE_REFERENCE,
      approvalReference: config.STATUTORY_POLICY_APPROVAL_REFERENCE,
    }
  : null;

export const statutoryPolicyRules: Array<{
  permitType: string;
  authorityName: string;
  requirementLevel: 'mandatory' | 'conditional' | 'not_applicable';
  minFloors?: number;
  minPlotAreaSqFt?: number;
  commercialOnly?: boolean;
}> = hasStatutoryPolicyApproval ? JSON.parse(config.STATUTORY_POLICY_RULES_JSON) : [];

export const isStatutoryPolicyAvailable = Boolean(hasStatutoryPolicyApproval && statutoryPolicyRules.length > 0);


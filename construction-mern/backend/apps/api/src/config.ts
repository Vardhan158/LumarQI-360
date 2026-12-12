import 'dotenv/config';
import path from 'node:path';
import { z } from 'zod';
import { INTENDED_USES, PROPERTY_TYPES } from './modules/customer/domain/projectCategories.js';

export const config = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    MONGO_URI: z
      .string()
      .min(1)
      .default(
        'mongodb+srv://harshavardhandevang_db_user:WidTX3FijxB03ePR@cluster0.rtgs8it.mongodb.net/exam-portal'
      ),
    WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
    JWT_SECRET: z.string().min(1).default('super-secret-jwt-key-construction-mern-2025'),
    OTP_SECRET: z.string().min(1).default('super-secret-otp-key-construction-mern-2025'),
    OTP_TTL_MINUTES: z.coerce.number().int().positive().default(10),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
    SESSION_TTL_HOURS: z.coerce.number().int().positive().default(24),
    APPROVED_IDP_PROVIDERS: z.string().default('oidc,google,microsoft'),
    DEV_OTP_PREVIEW: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => v === 'true'),
    OIDC_ISSUER: z.string().url().optional(),
    OIDC_AUDIENCE: z.string().min(1).optional(),
    OIDC_JWKS_URI: z.string().url().optional(),
    UPLOAD_DIR: z
      .string()
      .min(1)
      .default(path.resolve(process.cwd(), 'uploads/architect-credentials')),
    MAX_DOCUMENT_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
    // R01 Customer Project Requirements & Ownership Evidence configuration
    OWNERSHIP_MAX_FILE_SIZE_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
    OWNERSHIP_DOCUMENT_TYPES: z
      .string()
      .default('Title Deed,Sale Deed,Property Tax Receipt,Allotment Letter,Other'),
    SUPPORTED_PROJECT_CURRENCIES: z.string().default('INR,USD'),
    PRIMARY_PROJECT_CURRENCY: z.string().default('INR'),
    PROJECT_CURRENCY_APPROVAL_REFERENCE: z.string().default('R01-CP03-BD-001'),
    PROJECT_TIMELINE_APPROVAL_REFERENCE: z.string().default('R01-CP03-BD-001'),
    REQUIRED_FEASIBILITY_REQUIREMENT_FIELDS: z
      .string()
      .default('projectDescription,projectObjectives'),
    CONDITIONAL_PROJECT_REQUIREMENTS: z.string().default(''),
    CONDITIONAL_PROJECT_REQUIREMENT_VISIBILITY: z.string().default(''),
    PROJECT_REQUIREMENTS_APPROVAL_REFERENCE: z.string().default('R01-CP03-BD-001'),
    // M05 Site Assessment & Survey configurable policies (CP7)
    SITE_ASSESSMENT_DISCREPANCY_DETECTION_PCT: z.coerce.number().min(0).max(100).default(0.1),
    SITE_ASSESSMENT_DISCREPANCY_SIGNIFICANT_PCT: z.coerce.number().min(0).max(100).default(5),
    SITE_ASSESSMENT_DISCREPANCY_STANDARDS_APPROVAL_REF: z.string().default(''),
    SITE_ASSESSMENT_DEFAULT_TIMEZONE: z.string().min(1).default('Asia/Kolkata'),
    // M05 Architectural Design configurable policies (CP8)
    ARCHITECTURAL_DESIGN_STAGES: z
      .string()
      .default('concept_design,preliminary_design,detailed_design'),
    ARCHITECTURAL_DESIGN_STAGES_APPROVAL_REF: z.string().default('R02-CP08-BD-001'),
    ARCHITECTURAL_DESIGN_REQUIRED_DELIVERABLES: z
      .string()
      .default(
        'concept_design:concept_drawing;preliminary_design:floor_plan,elevation_drawing,site_layout_plan;detailed_design:floor_plan,elevation_drawing,sectional_drawing,site_layout_plan'
      ),
    ARCHITECTURAL_DESIGN_DELIVERABLES_APPROVAL_REF: z.string().default(''),
    ARCHITECTURAL_DRAWING_ALLOWED_FORMATS: z
      .string()
      .default('pdf,png,jpg,webp,dwg,dxf'),
    ARCHITECTURAL_DRAWING_MAX_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .default(15 * 1024 * 1024),
  })
  .parse(process.env);

export const ownershipDocumentTypes = config.OWNERSHIP_DOCUMENT_TYPES.split(',')
  .map((type) => type.trim())
  .filter(Boolean);

const hasCurrencyApproval = Boolean(config.PROJECT_CURRENCY_APPROVAL_REFERENCE.trim());
const configuredCurrencies = config.SUPPORTED_PROJECT_CURRENCIES.split(',')
  .map((currency) => currency.trim().toUpperCase())
  .filter(Boolean);
if (
  hasCurrencyApproval &&
  (configuredCurrencies.some((currency) => !/^[A-Z]{3}$/.test(currency)) ||
    !configuredCurrencies.length)
) {
  throw new Error(
    'Approved project currency configuration must contain one or more ISO 4217 currency codes'
  );
}
export const supportedProjectCurrencies = hasCurrencyApproval
  ? [...new Set(configuredCurrencies)]
  : [];
export const projectPrimaryCurrency = hasCurrencyApproval
  ? config.PRIMARY_PROJECT_CURRENCY.trim().toUpperCase()
  : '';
if (hasCurrencyApproval && !supportedProjectCurrencies.includes(projectPrimaryCurrency)) {
  throw new Error(
    'PRIMARY_PROJECT_CURRENCY must be included in the approved supported currency list'
  );
}

export const requireExpectedProjectDates = Boolean(
  config.PROJECT_TIMELINE_APPROVAL_REFERENCE.trim()
);

export const projectRequirementFields = [
  'projectDescription',
  'projectObjectives',
  'numberOfFloors',
  'roomRequirements',
  'architectureTheme',
  'architecturalPreferences',
  'structuralRequirements',
  'materialPreferences',
  'amenities',
  'interiorDesignRequirements',
  'accessibilityRequirements',
  'additionalRequirementsNotes',
  'projectRequirementDocuments',
] as const;

function parseRequirementFields(raw: string, setting: string): string[] {
  const fields = raw
    .split(',')
    .map((field) => field.trim())
    .filter(Boolean);
  const unsupported = fields.filter(
    (field) => !projectRequirementFields.includes(field as (typeof projectRequirementFields)[number])
  );
  if (unsupported.length) {
    throw new Error(
      `${setting} contains unsupported project requirement fields: ${unsupported.join(', ')}`
    );
  }
  return [...new Set(fields)];
}

const hasRequirementsApproval = Boolean(config.PROJECT_REQUIREMENTS_APPROVAL_REFERENCE.trim());
export const requiredFeasibilityRequirementFields = hasRequirementsApproval
  ? parseRequirementFields(
      config.REQUIRED_FEASIBILITY_REQUIREMENT_FIELDS,
      'REQUIRED_FEASIBILITY_REQUIREMENT_FIELDS'
    )
  : [];

function parseConditionalProjectFields(
  raw: string,
  setting: string
): Record<string, string[]> {
  return raw
    .split(';')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .reduce<Record<string, string[]>>((result, entry) => {
      const separator = entry.indexOf('=');
      const selector = separator < 0 ? '' : entry.slice(0, separator).trim();
      const rawFields = separator < 0 ? '' : entry.slice(separator + 1).trim();
      const [kind, category] = selector.split(':', 2);
      const validCategory =
        kind === 'propertyType'
          ? PROPERTY_TYPES.includes(category as (typeof PROPERTY_TYPES)[number])
          : kind === 'intendedUse' &&
            INTENDED_USES.includes(category as (typeof INTENDED_USES)[number]);
      if (!validCategory || !rawFields) {
        throw new Error(`${setting} has an invalid selector or empty field list: ${entry}`);
      }
      const key = `${kind}:${category}`;
      if (result[key]) throw new Error(`${setting} repeats selector ${key}`);
      result[key] = parseRequirementFields(rawFields, setting);
      return result;
    }, {});
}

export const conditionalProjectRequirements = hasRequirementsApproval
  ? parseConditionalProjectFields(
      config.CONDITIONAL_PROJECT_REQUIREMENTS,
      'CONDITIONAL_PROJECT_REQUIREMENTS'
    )
  : {};
export const conditionalProjectRequirementVisibility = hasRequirementsApproval
  ? parseConditionalProjectFields(
      config.CONDITIONAL_PROJECT_REQUIREMENT_VISIBILITY,
      'CONDITIONAL_PROJECT_REQUIREMENT_VISIBILITY'
    )
  : {};
export const projectRequirementsApprovalReference =
  config.PROJECT_REQUIREMENTS_APPROVAL_REFERENCE.trim();

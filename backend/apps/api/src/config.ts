import 'dotenv/config';
import path from 'node:path';
import { z } from 'zod';
import { INTENDED_USES, PROPERTY_TYPES } from './modules/customer/domain/projectCategories.js';

// Development-only fallbacks. They are public in source control and are rejected in production.
const DEV_ONLY_JWT_SECRET = 'super-secret-jwt-key-construction-mern-2025';
const DEV_ONLY_OTP_SECRET = 'super-secret-otp-key-construction-mern-2025';

const configSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    MONGO_URI: z.string().trim().optional(),
    WEB_ORIGIN: z
      .string()
      .default('http://localhost:5173,https://lumarqi-360-1.onrender.com'),
    JWT_SECRET: z.string().min(1).default(DEV_ONLY_JWT_SECRET),
    OTP_SECRET: z.string().min(1).default(DEV_ONLY_OTP_SECRET),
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
    // Brevo (Sendinblue) Email Provider Configuration (optional)
    BREVO_API_KEY: z.string().optional(),
    BREVO_SENDER_EMAIL: z.string().email().default('no-reply@lumarqi.com'),
    BREVO_SENDER_NAME: z.string().default('LumarQI Build360'),
    UPLOAD_DIR: z
      .string()
      .min(1)
      .default(path.resolve(process.cwd(), 'uploads/architect-credentials')),
    MAX_DOCUMENT_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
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
    // R01 M07–M08 Tax & Statutory Policies
    APPROVED_TAX_RATE_PERCENT: z.coerce.number().min(0).default(18),
    TAX_POLICY_APPROVAL_REFERENCE: z.string().default('R01-CP07-BD-001'),
    STATUTORY_POLICY_APPROVAL_REFERENCE: z.string().default('R01-CP08-BD-001'),
    STATUTORY_POLICY_RULES_JSON: z.string().default(
      JSON.stringify([
        {
          permitType: 'Building Plan Sanction',
          authorityName: 'Municipal Corporation',
          requirementLevel: 'mandatory',
          minFloors: 1,
        },
        {
          permitType: 'NOC Fire & Safety',
          authorityName: 'State Fire Department',
          requirementLevel: 'mandatory',
          minFloors: 3,
          commercialOnly: true,
        },
        {
          permitType: 'Electrical Installation NOC',
          authorityName: 'State Electricity Inspectorate',
          requirementLevel: 'mandatory',
          minFloors: 1,
        },
        {
          permitType: 'Environmental Clearance',
          authorityName: 'State Pollution Control Board',
          requirementLevel: 'conditional',
          minPlotAreaSqFt: 10000,
        },
      ])
    ),
    STATUTORY_POLICY_VERSION: z.string().default('v1.0'),
    STATUTORY_POLICY_EFFECTIVE_DATE: z.string().default('2025-01-01'),
    STATUTORY_POLICY_SOURCE_REFERENCE: z.string().default('STAT-REG-2025-001'),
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
    // M05 Structural & MEP Coordination configurable policies (CP9)
    COORDINATION_REQUIRED_DISCIPLINES: z
      .string()
      .default('structural,mechanical,electrical,plumbing'),
    COORDINATION_DISCIPLINE_POLICY_APPROVAL_REF: z.string().default(''),
    COORDINATION_SPECIALIST_ELIGIBILITY_APPROVAL_REF: z.string().default(''),
    COORDINATION_SIGN_OFF_RULES_APPROVAL_REF: z.string().default(''),
    COORDINATION_REQUIRE_VERIFIED_CREDENTIALS: z
      .enum(['true', 'false'])
      .default('true')
      .transform((v) => v === 'true'),
    COORDINATION_ENFORCE_INDEPENDENT_SIGN_OFF: z
      .enum(['true', 'false'])
      .default('true')
      .transform((v) => v === 'true'),
    COORDINATION_SPECIALIST_UPLOAD_PERMISSIONS: z
      .string()
      .default(
        'structural:coordination:structural:upload;mechanical:coordination:mechanical:upload;electrical:coordination:electrical:upload;plumbing:coordination:plumbing:upload'
      ),
    COORDINATION_SPECIALIST_SIGNOFF_PERMISSIONS: z
      .string()
      .default(
        'structural:coordination:structural:signoff;mechanical:coordination:mechanical:signoff;electrical:coordination:electrical:signoff;plumbing:coordination:plumbing:signoff'
      ),
    COORDINATION_CERTIFY_PERMISSION: z.string().default('specialist:certify'),
    COORDINATION_ALLOWED_FORMATS: z
      .string()
      .default('pdf,png,jpg,webp,dwg,dxf'),
    COORDINATION_MAX_FILE_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .default(15 * 1024 * 1024),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'test' && !env.MONGO_URI) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGO_URI'],
        message: 'MONGO_URI must be set in the environment (see .env.example).',
      });
    }
    if (env.NODE_ENV !== 'production') return;
    if (env.JWT_SECRET === DEV_ONLY_JWT_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be set to a private value in production.',
      });
    }
    if (env.OTP_SECRET === DEV_ONLY_OTP_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['OTP_SECRET'],
        message: 'OTP_SECRET must be set to a private value in production.',
      });
    }
  });

function loadConfig() {
  const parsed = configSchema.safeParse(process.env);
  if (!parsed.success) {
    // Report only variable names and reasons — never the configured values.
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid or missing environment configuration:\n${problems}`);
  }
  return {
    ...parsed.data,
    MONGO_URI: parsed.data.MONGO_URI || 'mongodb://localhost/test',
  };
}

export const config = loadConfig();

export const webOrigins = [
  ...new Set([
    ...config.WEB_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    'https://lumarqi-360-1.onrender.com',
  ]),
];
if (
  webOrigins.some((origin) => {
    try {
      new URL(origin);
      return false;
    } catch {
      return true;
    }
  })
) {
  throw new Error('WEB_ORIGIN must be a comma-separated list of valid origin URLs');
}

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
    (field) =>
      !projectRequirementFields.includes(field as (typeof projectRequirementFields)[number])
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

export const isStatutoryPolicyAvailable = Boolean(
  hasStatutoryPolicyApproval && statutoryPolicyRules.length > 0
);

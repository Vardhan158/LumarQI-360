import type {
  AccountSummary,
  ArchitectProfileEntity,
  CredentialDocumentEntity,
  CredentialExpiryMeta,
  EligibilityEvaluationResult,
  EligibilityPolicyEntity,
  ProfileCompletionBreakdown,
  ProfileCompletionSectionMissing,
} from './types.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseIsoDateUtcStart(dateStr?: string): number | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    const parsed = Date.parse(dateStr);
    return Number.isNaN(parsed) ? null : parsed;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return Date.UTC(year, month, day, 23, 59, 59, 999);
}

export function evaluateCredentialExpiry(
  profile: Pick<
    ArchitectProfileEntity,
    'licenseApplicable' | 'licenseExpiryDate'
  >,
  documents: Array<Pick<CredentialDocumentEntity, 'category' | 'title' | 'expiryDate'>>,
  reminderDaysBeforeExpiry: number,
  now: Date = new Date()
): CredentialExpiryMeta {
  const nowMs = now.getTime();
  const candidates: Array<{ label: string; dateStr: string; ts: number }> = [];

  if (profile.licenseApplicable && profile.licenseExpiryDate) {
    const ts = parseIsoDateUtcStart(profile.licenseExpiryDate);
    if (ts !== null) {
      candidates.push({
        label: 'Professional license',
        dateStr: profile.licenseExpiryDate,
        ts,
      });
    }
  }

  for (const doc of documents) {
    if (doc.expiryDate) {
      const ts = parseIsoDateUtcStart(doc.expiryDate);
      if (ts !== null) {
        candidates.push({
          label: doc.title || doc.category,
          dateStr: doc.expiryDate,
          ts,
        });
      }
    }
  }

  if (candidates.length === 0) {
    return {
      hasExpiry: false,
      licenseExpiryDate: profile.licenseExpiryDate,
      daysUntilExpiry: null,
      isExpired: false,
      renewalReminderActive: false,
    };
  }

  candidates.sort((a, b) => a.ts - b.ts);
  const earliest = candidates[0];
  const diffMs = earliest.ts - nowMs;
  const daysUntilExpiry = Math.ceil(diffMs / MS_PER_DAY);
  const isExpired = diffMs < 0;
  const renewalReminderActive =
    !isExpired && daysUntilExpiry <= Math.max(0, reminderDaysBeforeExpiry);

  let reminderMessage: string | undefined;
  if (isExpired) {
    reminderMessage = `${earliest.label} expired on ${earliest.dateStr}. Please renew and resubmit your credentials.`;
  } else if (renewalReminderActive) {
    reminderMessage = `${earliest.label} expires in ${daysUntilExpiry} day(s) on ${earliest.dateStr}. Please upload renewed documentation soon.`;
  }

  return {
    hasExpiry: true,
    licenseExpiryDate: profile.licenseExpiryDate ?? earliest.dateStr,
    daysUntilExpiry,
    isExpired,
    renewalReminderActive,
    reminderMessage,
  };
}

export function calculateProfileCompletion(
  profile: ArchitectProfileEntity,
  documents: CredentialDocumentEntity[],
  policy: EligibilityPolicyEntity
): ProfileCompletionBreakdown {
  const completedSections: string[] = [];
  const missingSections: ProfileCompletionSectionMissing[] = [];

  // 1. Registration / license info (15%)
  const hasLicenseSection = profile.licenseApplicable
    ? Boolean(
        profile.licenseNumber?.trim() &&
          profile.licensingAuthority?.trim() &&
          profile.licenseExpiryDate?.trim()
      )
    : true;
  if (hasLicenseSection) {
    completedSections.push('licensing');
  } else {
    missingSections.push({
      key: 'licensing',
      label: 'Professional license number, authority, and expiry date',
      weight: 15,
    });
  }

  // 2. Educational qualifications (15%)
  const hasEducation =
    Array.isArray(profile.education) &&
    profile.education.some(
      (ed) => Boolean(ed.degree?.trim()) && Boolean(ed.institution?.trim()) && ed.graduationYear > 1950
    );
  if (hasEducation) {
    completedSections.push('education');
  } else {
    missingSections.push({
      key: 'education',
      label: 'At least one educational qualification',
      weight: 15,
    });
  }

  // 3. Specializations & experience (15%)
  const hasSpecializationAndExp =
    Array.isArray(profile.specializations) &&
    profile.specializations.some((s) => s.trim().length > 0) &&
    typeof profile.yearsOfExperience === 'number' &&
    profile.yearsOfExperience >= 0 &&
    Boolean(profile.bio?.trim() || profile.headline?.trim());
  if (hasSpecializationAndExp) {
    completedSections.push('specializations_experience');
  } else {
    missingSections.push({
      key: 'specializations_experience',
      label: 'Architectural specializations, years of experience, and professional summary',
      weight: 15,
    });
  }

  // 4. Firm / company details (10%)
  const hasFirmDetails = Boolean(
    profile.firmDetails?.firmName?.trim() && profile.firmDetails?.roleInFirm?.trim()
  );
  if (hasFirmDetails) {
    completedSections.push('firm_details');
  } else {
    missingSections.push({
      key: 'firm_details',
      label: 'Firm or practice name and role',
      weight: 10,
    });
  }

  // 5. Service locations & regions (15%)
  const hasLocations =
    Array.isArray(profile.serviceLocations) &&
    profile.serviceLocations.some(
      (loc) => Boolean(loc.city?.trim()) && Boolean(loc.country?.trim())
    );
  if (hasLocations) {
    completedSections.push('service_locations');
  } else {
    missingSections.push({
      key: 'service_locations',
      label: 'At least one service location / region',
      weight: 15,
    });
  }

  // 6. Portfolio & previous projects (15%)
  const hasPortfolio =
    Array.isArray(profile.portfolioProjects) &&
    profile.portfolioProjects.some(
      (proj) =>
        Boolean(proj.title?.trim()) &&
        Boolean(proj.category?.trim()) &&
        Boolean(proj.summary?.trim())
    );
  if (hasPortfolio) {
    completedSections.push('portfolio');
  } else {
    missingSections.push({
      key: 'portfolio',
      label: 'At least one portfolio / previous project entry',
      weight: 15,
    });
  }

  // 7. Availability (5%)
  const hasAvailability =
    Boolean(profile.availability?.status) &&
    Array.isArray(profile.availability?.consultationModes) &&
    profile.availability.consultationModes.length > 0;
  if (hasAvailability) {
    completedSections.push('availability');
  } else {
    missingSections.push({
      key: 'availability',
      label: 'Availability status and consultation modes',
      weight: 5,
    });
  }

  // 8. Supporting credential documents (10%)
  const uploadedCategories = new Set(documents.map((d) => d.category));
  const missingRequiredCategories = policy.requiredDocumentCategories.filter(
    (cat) => !uploadedCategories.has(cat)
  );
  const licenseDocSatisfied =
    !profile.licenseApplicable ||
    uploadedCategories.has('license_certificate') ||
    documents.length > 0;
  const hasDocuments =
    documents.length > 0 && missingRequiredCategories.length === 0 && licenseDocSatisfied;

  if (hasDocuments) {
    completedSections.push('documents');
  } else {
    const missingDesc =
      missingRequiredCategories.length > 0
        ? `Required credential document(s): ${missingRequiredCategories.join(', ')}`
        : 'At least one supporting credential document';
    missingSections.push({
      key: 'documents',
      label: missingDesc,
      weight: 10,
    });
  }

  const earned = 100 - missingSections.reduce((sum, item) => sum + item.weight, 0);
  const percentage = Math.max(0, Math.min(100, earned));

  return {
    percentage,
    isReadyForSubmission: percentage >= policy.minimumCompletionPercentage,
    completedSections,
    missingSections,
  };
}

export function evaluateEngagementEligibility(
  account: AccountSummary,
  profile: ArchitectProfileEntity,
  documents: CredentialDocumentEntity[],
  policy: EligibilityPolicyEntity,
  now: Date = new Date()
): EligibilityEvaluationResult {
  const reasons: string[] = [];
  const completion = calculateProfileCompletion(profile, documents, policy);
  const expiry = evaluateCredentialExpiry(
    profile,
    documents,
    policy.renewalReminderDaysBeforeExpiry,
    now
  );

  if (account.role !== 'architect') {
    reasons.push('Account must hold the architect role.');
  }

  if (policy.requireActiveAccount && account.status !== 'active') {
    reasons.push(`Account status is "${account.status}" and must be active.`);
  }

  if (policy.requireVerifiedCredentials && profile.credentialStatus !== 'verified') {
    reasons.push(
      `Credential verification status is "${profile.credentialStatus}" and must be verified before accepting project engagements.`
    );
  }

  if (!policy.allowEngagementWithExpiredCredentials && expiry.isExpired) {
    reasons.push(
      expiry.reminderMessage ||
        'Credential or professional license has expired and must be renewed.'
    );
  }

  if (policy.requireValidLicenseWhenApplicable && profile.licenseApplicable) {
    if (!profile.licenseNumber?.trim()) {
      reasons.push('Applicable professional license number is missing.');
    }
    if (!profile.licenseExpiryDate?.trim()) {
      reasons.push('Applicable professional license expiry date is missing.');
    }
  }

  if (completion.percentage < policy.minimumCompletionPercentage) {
    reasons.push(
      `Profile completion is ${completion.percentage}%, below policy minimum of ${policy.minimumCompletionPercentage}%.`
    );
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    credentialStatus: profile.credentialStatus,
    accountStatus: account.status,
    policyVersion: policy.version,
    statutoryDisclaimer: policy.statutoryDisclaimer,
    expiry,
  };
}

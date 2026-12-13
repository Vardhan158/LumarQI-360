export type ProjectApprovalStatus = 'draft' | 'submitted' | 'revision_requested' | 'approved';

export interface CanonicalBriefAddress {
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  district?: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface CanonicalBriefPlot {
  shape: string;
  dimensions: {
    length?: number;
    width?: number;
    frontage?: number;
    depth?: number;
    sidesDescription?: string;
    unit: string;
  };
  area: {
    value: number;
    unit: string;
  };
  roadFacing?: string;
  setbacks?: string;
}

export interface CanonicalOwnershipReadiness {
  ownershipType: string;
  verificationStatus: 'not_required' | 'pending' | 'partially_verified' | 'verified' | 'rejected';
  coOwnersApplicable: boolean;
  coOwnerCount?: number;
  coOwnerVerificationStatus?: 'not_applicable' | 'pending' | 'verified' | 'rejected';
  readinessSummary: string;
}

export interface CanonicalConstructionRequirements {
  summary: string;
  constructionType?: string;
  floorsPlanned?: number;
  builtUpAreaTarget?: {
    value: number;
    unit: string;
  };
  structuralPreferences?: string[];
  sustainabilityGoals?: string[];
  specialSiteConstraints?: string;
}

export interface CanonicalArchitecturalPreferences {
  stylePreferences: string[];
  amenities: string[];
  functionalRequirements: string[];
  vastuOrOrientationNotes?: string;
  accessibilityRequirements?: string[];
  additionalNotes?: string;
}

export interface CanonicalBriefSupportingDocument {
  documentId: string;
  title: string;
  category: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  requiredPermission: string;
  accessibleToArchitect: boolean;
  downloadPath?: string;
}

export interface CanonicalBriefCustomerResponse {
  responseId: string;
  observationId?: string;
  briefVersionAtResponse: number;
  resultingBriefVersion?: number;
  respondedByUserId: string;
  respondedAt: string;
  message: string;
  revisedFields?: string[];
}

export interface CanonicalBriefVersionEntry {
  version: number;
  updatedAt: string;
  updatedByUserId: string;
  changeSummary: string;
  customerApprovalStatus: ProjectApprovalStatus;
}

export interface CanonicalProjectBriefDTO {
  tenantId: string;
  projectId: string;
  briefId: string;
  currentVersion: number;
  customerApprovalStatus: ProjectApprovalStatus;
  approvedAt?: string;
  projectName: string;
  propertyAddress: CanonicalBriefAddress;
  plot: CanonicalBriefPlot;
  propertyType: string;
  intendedUse: string;
  ownershipReadiness: CanonicalOwnershipReadiness;
  constructionRequirements: CanonicalConstructionRequirements;
  architecturalPreferences: CanonicalArchitecturalPreferences;
  estimatedBudget: {
    minAmount?: number;
    maxAmount?: number;
    currency: string;
    notes?: string;
  };
  expectedTimeline: {
    targetStartWindow?: string;
    expectedDuration: string;
    targetCompletionDate?: string;
    notes?: string;
  };
  supportingDocuments: CanonicalBriefSupportingDocument[];
  customerResponses: CanonicalBriefCustomerResponse[];
  versionHistory: CanonicalBriefVersionEntry[];
  lastUpdatedAt: string;
}

export type CanonicalProjectBriefReadResult =
  | {
      available: true;
      brief: CanonicalProjectBriefDTO;
    }
  | {
      available: false;
      blockerCode: 'R01_PROJECT_REQUIREMENTS_UNAVAILABLE' | 'PROJECT_BRIEF_NOT_FOUND';
      reason: string;
      moduleStatus: 'not-implemented' | 'missing-brief';
    };

export interface CanonicalProjectScopeBinding {
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  ownerId: string;
  organizationId?: string;
  projectName: string;
  location: string;
  propertyType: string;
  requirementsSummary: string;
  scopeSummary: string;
  budget: {
    minAmount?: number;
    maxAmount?: number;
    currency: string;
    notes?: string;
  };
  expectedTimeline: string;
  requirementsVersion: number;
  scopeApproved: boolean;
}

export interface CustomerClarificationRevisionResult {
  briefId: string;
  responseId: string;
  briefVersionAtResponse: number;
  resultingBriefVersion: number;
  revisedFields: string[];
  projectName: string;
}

export interface CanonicalFeasibilityConditionSummary {
  id: string;
  text: string;
  status: string;
  response?: string;
  remarks?: string;
}

export interface CanonicalFeasibilityDecisionSummary {
  status: string;
  submissionStatus: string;
  reviewerId?: string;
  remarks?: string;
  reviewedRequirementsVersion?: number;
  isCurrentVersionReviewed: boolean;
  conditions: CanonicalFeasibilityConditionSummary[];
  history: Array<Record<string, unknown>>;
}

export interface CanonicalProgressionBlockerSummary {
  id: string;
  message: string;
}

export interface CanonicalSiteAssessmentContext {
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  ownerId: string;
  projectName: string;
  formattedAddress: string;
  propertyType: string;
  intendedUse: string;
  requirementsVersion: number;
  scopeVersion: string;
  scopeApproved: boolean;
  scopeApprovalStatus: string;
  customerPlot: {
    plotShape?: string;
    plotLength?: number;
    plotWidth?: number;
    dimensionUnit?: string;
    totalPlotArea?: number;
    areaUnit?: string;
    plotSizeSqFt?: number;
  };
  feasibility: CanonicalFeasibilityDecisionSummary;
  progressionHolds: Array<Record<string, unknown>>;
  unresolvedBlockers: CanonicalProgressionBlockerSummary[];
  revisionRequests: Array<Record<string, unknown>>;
  brief: CanonicalProjectBriefDTO;
}

export interface SiteAssessmentRevisionRouteResult {
  requestId: string;
  customerProjectId: string;
  status: string;
  currentRequirementsVersion: number;
  scopeVersion: string;
  scopeApproved: boolean;
}

export interface ProjectScopeMappingRecord {
  tenantId: string;
  projectId: string;
  customerProjectId: string;
  ownerId: string;
  organizationId?: string;
}

export interface ProjectScopeMappingPort {
  findOne(filter: Record<string, unknown>): PromiseLike<ProjectScopeMappingRecord | null>;
  create(doc: ProjectScopeMappingRecord): PromiseLike<ProjectScopeMappingRecord>;
}

export class ProjectRequirementsFacadeError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ProjectRequirementsFacadeError';
  }
}

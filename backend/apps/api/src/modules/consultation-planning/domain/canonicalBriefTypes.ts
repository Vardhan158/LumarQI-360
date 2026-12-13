export type CanonicalProjectApprovalStatus = 'draft' | 'submitted' | 'revision_requested' | 'approved';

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
  customerApprovalStatus: CanonicalProjectApprovalStatus;
}

export interface CanonicalProjectBriefDTO {
  tenantId: string;
  projectId: string;
  briefId: string;
  currentVersion: number;
  customerApprovalStatus: CanonicalProjectApprovalStatus;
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

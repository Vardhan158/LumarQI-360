import { ProjectRequirementsFacade } from './application/ProjectRequirementsFacade.js';
import { ProjectScopeMappingModel } from './infrastructure/models/ProjectScopeMappingModel.js';

export const defaultProjectRequirementsFacade = new ProjectRequirementsFacade(
  ProjectScopeMappingModel
);
export { ProjectRequirementsFacade };
export { ProjectRequirementsFacadeError } from './domain/types.js';
export type {
  CanonicalArchitecturalPreferences,
  CanonicalBriefAddress,
  CanonicalBriefCustomerResponse,
  CanonicalBriefPlot,
  CanonicalBriefSupportingDocument,
  CanonicalBriefVersionEntry,
  CanonicalConstructionRequirements,
  CanonicalFeasibilityConditionSummary,
  CanonicalFeasibilityDecisionSummary,
  CanonicalOwnershipReadiness,
  CanonicalProgressionBlockerSummary,
  CanonicalProjectBriefDTO,
  CanonicalProjectBriefReadResult,
  CanonicalProjectScopeBinding,
  CanonicalSiteAssessmentContext,
  CustomerClarificationRevisionResult,
  ProjectApprovalStatus,
  ProjectScopeMappingPort,
  ProjectScopeMappingRecord,
  SiteAssessmentRevisionRouteResult,
} from './domain/types.js';
export { ProjectScopeMappingModel };

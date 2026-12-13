import { defaultProjectRequirementsFacade } from '../../../project-requirements/index.js';
import { ConsultationPlanningDomainError } from '../../domain/errors.js';
import type {
  CanonicalSiteAssessmentProjectContext,
  SiteAssessmentCanonicalAdapterPort,
} from '../../domain/ports.js';

export class CanonicalSiteAssessmentAdapter implements SiteAssessmentCanonicalAdapterPort {
  async getCanonicalSiteAssessmentContext(input: {
    tenantId: string;
    projectId: string;
    architectPermissions: readonly string[];
  }): Promise<CanonicalSiteAssessmentProjectContext | null> {
    return defaultProjectRequirementsFacade.getProjectSiteAssessmentContext(input);
  }

  validatePlotMeasurements(
    input: Record<string, unknown>,
    allowIncomplete = true
  ): { value?: Record<string, unknown>; fields: Record<string, string> } {
    return defaultProjectRequirementsFacade.validatePlotMeasurements(input, allowIncomplete);
  }

  async syncProgressionBlockers(input: {
    tenantId: string;
    projectId: string;
    actorUserId: string;
    investigations: Array<{
      id: string;
      assessmentId: string;
      reportReference: string;
      discipline: string;
      title: string;
      status: 'open' | 'in_progress' | 'completed' | 'waived';
      requiredBeforeProgression: boolean;
    }>;
  }) {
    return defaultProjectRequirementsFacade.syncSiteAssessmentProgressionBlockers(input);
  }

  async routeRequirementsRevision(input: {
    tenantId: string;
    projectId: string;
    architectUserId: string;
    assessmentId: string;
    reportReference: string;
    summary: string;
    reason: string;
    impact: string;
    proposedChanges?: Record<string, unknown>;
  }) {
    try {
      return await defaultProjectRequirementsFacade.routeSiteAssessmentRequirementsRevision(input);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to route requirements revision.';
      const statusCode =
        typeof err === 'object' &&
        err !== null &&
        'statusCode' in err &&
        typeof (err as { statusCode?: unknown }).statusCode === 'number'
          ? ((err as { statusCode: number }).statusCode as number)
          : 400;
      const code =
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        typeof (err as { code?: unknown }).code === 'string'
          ? ((err as { code: string }).code as string)
          : 'REVISION_ROUTING_ERROR';
      const details =
        typeof err === 'object' &&
        err !== null &&
        'details' in err &&
        typeof (err as { details?: unknown }).details === 'object'
          ? ((err as { details: Record<string, unknown> }).details as Record<string, unknown>)
          : undefined;
      throw new ConsultationPlanningDomainError(msg, statusCode, code, details);
    }
  }
}

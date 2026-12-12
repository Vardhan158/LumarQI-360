import { defaultProjectRequirementsFacade } from '../../../project-requirements/index.js';
import { ConsultationPlanningDomainError } from '../../domain/errors.js';
import type {
  ArchitecturalDesignCanonicalAdapterPort,
  CanonicalArchitecturalDesignProjectContext,
} from '../../domain/ports.js';

export class CanonicalArchitecturalDesignAdapter
  implements ArchitecturalDesignCanonicalAdapterPort
{
  async getCanonicalDesignContext(input: {
    tenantId: string;
    projectId: string;
    architectPermissions: readonly string[];
  }): Promise<CanonicalArchitecturalDesignProjectContext | null> {
    return defaultProjectRequirementsFacade.getProjectSiteAssessmentContext(input);
  }

  async routeRequirementsRevision(input: {
    tenantId: string;
    projectId: string;
    architectUserId: string;
    designPackageId: string;
    packageReference: string;
    summary: string;
    reason: string;
    impact: string;
    proposedChanges?: Record<string, unknown>;
  }) {
    try {
      return await defaultProjectRequirementsFacade.routeDesignRequirementsRevision(input);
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

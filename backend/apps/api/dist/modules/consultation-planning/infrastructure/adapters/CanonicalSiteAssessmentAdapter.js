import { defaultProjectRequirementsFacade } from '../../../project-requirements/index.js';
import { ConsultationPlanningDomainError } from '../../domain/errors.js';
export class CanonicalSiteAssessmentAdapter {
    async getCanonicalSiteAssessmentContext(input) {
        return defaultProjectRequirementsFacade.getProjectSiteAssessmentContext(input);
    }
    validatePlotMeasurements(input, allowIncomplete = true) {
        return defaultProjectRequirementsFacade.validatePlotMeasurements(input, allowIncomplete);
    }
    async syncProgressionBlockers(input) {
        return defaultProjectRequirementsFacade.syncSiteAssessmentProgressionBlockers(input);
    }
    async routeRequirementsRevision(input) {
        try {
            return await defaultProjectRequirementsFacade.routeSiteAssessmentRequirementsRevision(input);
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : 'Failed to route requirements revision.';
            const statusCode = typeof err === 'object' &&
                err !== null &&
                'statusCode' in err &&
                typeof err.statusCode === 'number'
                ? err.statusCode
                : 400;
            const code = typeof err === 'object' &&
                err !== null &&
                'code' in err &&
                typeof err.code === 'string'
                ? err.code
                : 'REVISION_ROUTING_ERROR';
            const details = typeof err === 'object' &&
                err !== null &&
                'details' in err &&
                typeof err.details === 'object'
                ? err.details
                : undefined;
            throw new ConsultationPlanningDomainError(msg, statusCode, code, details);
        }
    }
}

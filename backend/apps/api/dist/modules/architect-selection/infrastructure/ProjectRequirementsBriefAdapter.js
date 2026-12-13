import { defaultProjectRequirementsFacade, ProjectRequirementsFacadeError, } from '../../project-requirements/index.js';
import { SelectionDomainError } from '../domain/errors.js';
function translateFacadeError(err) {
    if (err instanceof ProjectRequirementsFacadeError) {
        throw new SelectionDomainError(err.message, err.statusCode, err.code, err.details);
    }
    throw err;
}
export class ProjectRequirementsBriefAdapter {
    facade;
    constructor(facade = defaultProjectRequirementsFacade) {
        this.facade = facade;
    }
    async getProjectBriefByScope(input) {
        try {
            return await this.facade.getCanonicalProjectBrief(input);
        }
        catch (err) {
            translateFacadeError(err);
        }
    }
    async getSupportingDocumentContent(input) {
        try {
            return await this.facade.getSupportingDocumentContent(input);
        }
        catch (err) {
            translateFacadeError(err);
        }
    }
    async bindOrResolveProjectScope(input) {
        try {
            return await this.facade.bindOrResolveProjectScope(input);
        }
        catch (err) {
            translateFacadeError(err);
        }
    }
    async recordCustomerClarificationAndRevision(input) {
        try {
            return await this.facade.recordCustomerClarificationAndRevision(input);
        }
        catch (err) {
            translateFacadeError(err);
        }
    }
    async syncSelectedArchitect(input) {
        try {
            return await this.facade.syncSelectedArchitect(input);
        }
        catch (err) {
            translateFacadeError(err);
        }
    }
}

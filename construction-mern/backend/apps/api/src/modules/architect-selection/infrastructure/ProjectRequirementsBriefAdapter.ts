import {
  defaultProjectRequirementsFacade,
  ProjectRequirementsFacade,
  ProjectRequirementsFacadeError,
} from '../../project-requirements/index.js';
import { SelectionDomainError } from '../domain/errors.js';
import type { CanonicalProjectIntegrationPort, ProjectBriefReadPort } from '../domain/ports.js';
import type { ProjectBriefReadResult, ProjectBudgetInfo } from '../domain/types.js';

function translateFacadeError(err: unknown): never {
  if (err instanceof ProjectRequirementsFacadeError) {
    throw new SelectionDomainError(err.message, err.statusCode, err.code, err.details);
  }
  throw err;
}

export class ProjectRequirementsBriefAdapter
  implements ProjectBriefReadPort, CanonicalProjectIntegrationPort
{
  constructor(
    private readonly facade: ProjectRequirementsFacade = defaultProjectRequirementsFacade
  ) {}

  async getProjectBriefByScope(input: {
    tenantId: string;
    projectId: string;
    architectPermissions: readonly string[];
  }): Promise<ProjectBriefReadResult> {
    try {
      return await this.facade.getCanonicalProjectBrief(input);
    } catch (err) {
      translateFacadeError(err);
    }
  }

  async getSupportingDocumentContent(input: {
    tenantId: string;
    projectId: string;
    documentId: string;
    architectPermissions: readonly string[];
  }): Promise<{ fileName: string; mimeType: string; buffer: Buffer } | null> {
    try {
      return await this.facade.getSupportingDocumentContent(input);
    } catch (err) {
      translateFacadeError(err);
    }
  }

  async bindOrResolveProjectScope(input: {
    customerUserId: string;
    customerProjectId: string;
    preferredTenantId?: string;
    preferredProjectId?: string;
  }): Promise<{
    tenantId: string;
    projectId: string;
    customerProjectId: string;
    projectName: string;
    location: string;
    propertyType: string;
    requirementsSummary: string;
    scopeSummary: string;
    budget: ProjectBudgetInfo;
    expectedTimeline: string;
  }> {
    try {
      return await this.facade.bindOrResolveProjectScope(input);
    } catch (err) {
      translateFacadeError(err);
    }
  }

  async recordCustomerClarificationAndRevision(input: {
    tenantId: string;
    projectId: string;
    customerUserId: string;
    observationId?: string;
    message: string;
    revisions?: Record<string, unknown>;
  }): Promise<{
    briefId: string;
    responseId: string;
    briefVersionAtResponse: number;
    resultingBriefVersion: number;
    revisedFields: string[];
    projectName: string;
  }> {
    try {
      return await this.facade.recordCustomerClarificationAndRevision(input);
    } catch (err) {
      translateFacadeError(err);
    }
  }

  async syncSelectedArchitect(input: {
    tenantId: string;
    projectId: string;
    architectUserId: string;
  }): Promise<boolean> {
    try {
      return await this.facade.syncSelectedArchitect(input);
    } catch (err) {
      translateFacadeError(err);
    }
  }
}

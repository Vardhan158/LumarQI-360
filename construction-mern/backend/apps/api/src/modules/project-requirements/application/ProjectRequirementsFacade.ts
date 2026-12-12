import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import {
  CustomerProject,
  OWNERSHIP_TYPES_REQUIRING_COOWNERS,
  appendProjectActivity,
  appendRequirementsVersion,
  formatProjectAddress,
  progressionBlockers,
  readOwnershipFileBuffer,
  snapshotProjectBrief,
  synchronizeProgressionHolds,
  validateNoProtectedFields,
  validatePlotInformation,
  validateProjectBrief,
  type ICustomerProject,
  type ISiteAssessmentRequiredInvestigation,
} from '../../customer/index.js';
import {
  ProjectRequirementsFacadeError,
  type CanonicalBriefCustomerResponse,
  type CanonicalBriefSupportingDocument,
  type CanonicalBriefVersionEntry,
  type CanonicalOwnershipReadiness,
  type CanonicalProjectBriefDTO,
  type CanonicalProjectBriefReadResult,
  type CanonicalProjectScopeBinding,
  type CanonicalSiteAssessmentContext,
  type CustomerClarificationRevisionResult,
  type ProjectApprovalStatus,
  type SiteAssessmentRevisionRouteResult,
} from '../domain/types.js';
import { ProjectScopeMappingModel } from '../infrastructure/models/ProjectScopeMappingModel.js';

function mapApprovalStatus(project: ICustomerProject): ProjectApprovalStatus {
  if (project.scopeApproved || project.scopeApprovalStatus === 'approved') {
    return 'approved';
  }
  if (project.submissionStatus === 'changes_requested') {
    return 'revision_requested';
  }
  if (project.submissionStatus === 'submitted' || project.submissionStatus === 'under_review') {
    return 'submitted';
  }
  return 'draft';
}

function mapOwnershipReadiness(project: ICustomerProject): CanonicalOwnershipReadiness {
  const ownershipType = project.ownershipType || 'Sole Ownership';
  const rawStatus =
    project.ownershipVerificationStatus ||
    (project.titleEvidenceVerified ? 'Verified' : 'Not Submitted');

  const activeOwnerDocs = (project.ownershipDocuments || []).filter(
    (doc: Record<string, unknown>) => !doc.coOwnerId && doc.verificationStatus !== 'Superseded'
  );

  let verificationStatus: CanonicalOwnershipReadiness['verificationStatus'] = 'pending';
  if (rawStatus === 'Verified') {
    verificationStatus = 'verified';
  } else if (rawStatus === 'Rejected') {
    verificationStatus = 'rejected';
  } else if (rawStatus === 'Pending Verification') {
    verificationStatus = 'pending';
  } else {
    verificationStatus = activeOwnerDocs.length === 0 ? 'pending' : 'partially_verified';
  }

  const coOwners = Array.isArray(project.coOwners) ? project.coOwners : [];
  const coOwnersApplicable =
    OWNERSHIP_TYPES_REQUIRING_COOWNERS.includes(
      ownershipType as (typeof OWNERSHIP_TYPES_REQUIRING_COOWNERS)[number]
    ) || coOwners.length > 0;

  let coOwnerVerificationStatus: CanonicalOwnershipReadiness['coOwnerVerificationStatus'] =
    'not_applicable';
  if (coOwnersApplicable) {
    if (coOwners.length === 0) {
      coOwnerVerificationStatus = 'pending';
    } else if (
      coOwners.some((owner: Record<string, unknown>) => owner.authorizationStatus === 'Rejected')
    ) {
      coOwnerVerificationStatus = 'rejected';
    } else if (
      coOwners.every((owner: Record<string, unknown>) => owner.authorizationStatus === 'Verified')
    ) {
      coOwnerVerificationStatus = 'verified';
    } else {
      coOwnerVerificationStatus = 'pending';
    }
  }

  const readinessParts = [`Ownership (${ownershipType}) status: ${rawStatus}.`];
  if (coOwnersApplicable) {
    const verifiedCount = coOwners.filter(
      (owner: Record<string, unknown>) => owner.authorizationStatus === 'Verified'
    ).length;
    readinessParts.push(
      `Co-owners applicable (${coOwners.length}): ${verifiedCount}/${coOwners.length} verified (${coOwnerVerificationStatus}).`
    );
  } else {
    readinessParts.push('No co-owner authorization required.');
  }

  return {
    ownershipType,
    verificationStatus,
    coOwnersApplicable,
    coOwnerCount: coOwnersApplicable ? coOwners.length : 0,
    coOwnerVerificationStatus,
    readinessSummary: readinessParts.join(' '),
  };
}

function formatExpectedDuration(project: ICustomerProject): string {
  if (typeof project.estimatedDurationDays === 'number' && project.estimatedDurationDays > 0) {
    const months = Math.round((project.estimatedDurationDays / 30) * 10) / 10;
    return `${project.estimatedDurationDays} days (~${months} months)`;
  }
  if (project.targetTimeline?.trim()) {
    return project.targetTimeline.trim();
  }
  if (project.expectedStartDate && project.expectedCompletionDate) {
    return `${project.expectedStartDate} to ${project.expectedCompletionDate}`;
  }
  return 'To be confirmed';
}

function buildConstructionSummary(project: ICustomerProject): string {
  const parts = [
    project.projectDescription?.trim(),
    project.projectObjectives?.trim() ? `Objectives: ${project.projectObjectives.trim()}` : '',
    project.structuralRequirements?.trim()
      ? `Structural: ${project.structuralRequirements.trim()}`
      : '',
  ].filter(Boolean);
  return parts.join(' | ') || `${project.name} (${project.propertyType || 'Project'}) requirements brief`;
}

function buildScopeSummary(project: ICustomerProject): string {
  const parts = [
    project.propertyType ? `${project.propertyType} (${project.intendedUse || 'General'})` : '',
    project.numberOfFloors ? `${project.numberOfFloors} floor(s)` : '',
    project.totalPlotArea && project.areaUnit
      ? `Plot area ${project.totalPlotArea} ${project.areaUnit}`
      : '',
    project.roomRequirements?.length
      ? `Rooms: ${project.roomRequirements.join(', ')}`
      : '',
  ].filter(Boolean);
  return parts.join(' · ') || project.projectDescription?.trim() || project.name;
}

function splitNonEmpty(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw
      .split(/[,\n;|]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function findApprovedTimestamp(project: ICustomerProject): string | undefined {
  const scopeVersions = Array.isArray(project.scopeVersions) ? project.scopeVersions : [];
  const approvedEntries = scopeVersions.filter(
    (entry: Record<string, unknown>) => entry.status === 'approved' && entry.approvedAt
  );
  const latest = approvedEntries[approvedEntries.length - 1] as
    | Record<string, unknown>
    | undefined;
  if (!latest?.approvedAt) return undefined;
  const date = new Date(String(latest.approvedAt));
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function mapSupportingDocuments(
  project: ICustomerProject,
  architectPermissions: readonly string[]
): CanonicalBriefSupportingDocument[] {
  const hasReadPerm = architectPermissions.includes('project:read');
  const reqDocs = (project.projectRequirementDocuments || [])
    .filter((doc: Record<string, unknown>) => doc.status !== 'superseded')
    .map((doc: Record<string, unknown>) => {
      const uploadedAtDate = doc.uploadedAt ? new Date(String(doc.uploadedAt)) : new Date();
      return {
        documentId: String(doc.id),
        title: String(doc.filename || 'Supporting Document'),
        category: String(doc.category || 'Other'),
        mimeType: String(doc.mimeType || 'application/octet-stream'),
        sizeBytes: Number(doc.sizeBytes) || 0,
        uploadedAt: Number.isNaN(uploadedAtDate.getTime())
          ? new Date().toISOString()
          : uploadedAtDate.toISOString(),
        requiredPermission: 'project:read',
        accessibleToArchitect: hasReadPerm,
      };
    });

  // Never expose sensitive ownership document metadata or download paths unless caller holds explicit sensitive permission.
  if (architectPermissions.includes('project:ownership:sensitive')) {
    const ownerDocs = (project.ownershipDocuments || [])
      .filter((doc: Record<string, unknown>) => doc.verificationStatus !== 'Superseded')
      .map((doc: Record<string, unknown>) => {
        const uploadedAtDate = doc.uploadedAt ? new Date(String(doc.uploadedAt)) : new Date();
        return {
          documentId: String(doc.id),
          title: `${String(doc.documentType || 'Ownership Evidence')} — ${String(doc.filename || 'Document')}`,
          category: 'ownership_sensitive',
          mimeType: String(doc.mimeType || 'application/octet-stream'),
          sizeBytes: Number(doc.sizeBytes) || 0,
          uploadedAt: Number.isNaN(uploadedAtDate.getTime())
            ? new Date().toISOString()
            : uploadedAtDate.toISOString(),
          requiredPermission: 'project:ownership:sensitive',
          accessibleToArchitect: true,
        };
      });
    return [...reqDocs, ...ownerDocs];
  }

  return reqDocs;
}

function mapVersionHistory(
  project: ICustomerProject,
  currentApprovalStatus: ProjectApprovalStatus
): CanonicalBriefVersionEntry[] {
  const history = Array.isArray(project.requirementsHistory) ? project.requirementsHistory : [];
  if (history.length === 0) {
    const updatedDate = project.updatedAt || project.createdAt || new Date();
    return [
      {
        version: Math.max(1, Number(project.requirementsVersion) || 1),
        updatedAt: updatedDate.toISOString(),
        updatedByUserId: project.ownerId,
        changeSummary: 'Initial project brief created',
        customerApprovalStatus: currentApprovalStatus,
      },
    ];
  }

  return history.map((entry: Record<string, unknown>, idx: number) => {
    const ts = entry.timestamp ? new Date(String(entry.timestamp)) : new Date();
    const isLatest = idx === history.length - 1;
    const action = String(entry.action || 'brief_updated').replaceAll('_', ' ');
    return {
      version: Number(entry.version) || idx + 1,
      updatedAt: Number.isNaN(ts.getTime()) ? new Date().toISOString() : ts.toISOString(),
      updatedByUserId: String(entry.actorId || project.ownerId),
      changeSummary:
        typeof entry.changeSummary === 'string' && entry.changeSummary.trim()
          ? entry.changeSummary.trim()
          : action.charAt(0).toUpperCase() + action.slice(1),
      customerApprovalStatus: isLatest ? currentApprovalStatus : 'submitted',
    };
  });
}

function mapCustomerResponses(project: ICustomerProject): CanonicalBriefCustomerResponse[] {
  const responses = Array.isArray(project.customerResponses) ? project.customerResponses : [];
  return responses.map((entry: Record<string, unknown>) => {
    const respondedAt = entry.respondedAt ? new Date(String(entry.respondedAt)) : new Date();
    return {
      responseId: String(entry.responseId || randomUUID()),
      observationId: entry.observationId ? String(entry.observationId) : undefined,
      briefVersionAtResponse: Number(entry.briefVersionAtResponse) || 1,
      resultingBriefVersion:
        entry.resultingBriefVersion !== undefined
          ? Number(entry.resultingBriefVersion)
          : undefined,
      respondedByUserId: String(entry.respondedByUserId || project.ownerId),
      respondedAt: Number.isNaN(respondedAt.getTime())
        ? new Date().toISOString()
        : respondedAt.toISOString(),
      message: String(entry.message || ''),
      revisedFields: Array.isArray(entry.revisedFields)
        ? entry.revisedFields.map((f) => String(f))
        : undefined,
    };
  });
}

function toCanonicalBriefDTO(
  project: ICustomerProject,
  tenantId: string,
  projectId: string,
  architectPermissions: readonly string[]
): CanonicalProjectBriefDTO {
  const customerApprovalStatus = mapApprovalStatus(project);
  const addressLine1 =
    project.address?.addressLine1?.trim() ||
    project.location?.trim() ||
    'Address pending';

  return {
    tenantId,
    projectId,
    briefId: project._id.toString(),
    currentVersion: Math.max(1, Number(project.requirementsVersion) || 1),
    customerApprovalStatus,
    approvedAt: findApprovedTimestamp(project),
    projectName: project.name || 'Untitled Project',
    propertyAddress: {
      addressLine1,
      addressLine2: project.address?.addressLine2 || undefined,
      city: project.address?.city || '',
      state: project.address?.stateProvince || '',
      postalCode: project.address?.postalCode || '',
      country: project.address?.country || '',
    },
    plot: {
      shape: project.plotShape || 'Not specified',
      dimensions: {
        length: project.plotLength,
        width: project.plotWidth,
        unit: project.dimensionUnit || 'Feet',
      },
      area: {
        value: Number(project.totalPlotArea ?? project.plotSizeSqFt ?? 0),
        unit: project.areaUnit || 'Square Feet',
      },
    },
    propertyType: project.propertyType || 'Not specified',
    intendedUse: project.intendedUse || 'Not specified',
    ownershipReadiness: mapOwnershipReadiness(project),
    constructionRequirements: {
      summary: buildConstructionSummary(project),
      floorsPlanned: project.numberOfFloors,
      structuralPreferences: splitNonEmpty(project.structuralRequirements),
      specialSiteConstraints: project.additionalRequirementsNotes || undefined,
    },
    architecturalPreferences: {
      stylePreferences: [
        ...splitNonEmpty(project.architectureTheme),
        ...splitNonEmpty(project.architecturalPreferences),
      ],
      amenities: Array.isArray(project.amenities) ? [...project.amenities] : [],
      functionalRequirements: [
        ...(Array.isArray(project.roomRequirements) ? project.roomRequirements : []),
        ...(Array.isArray(project.materialPreferences)
          ? project.materialPreferences.map((m) => `Material: ${m}`)
          : []),
        ...(project.interiorDesignRequirements?.trim()
          ? [`Interior: ${project.interiorDesignRequirements.trim()}`]
          : []),
      ],
      accessibilityRequirements: splitNonEmpty(project.accessibilityRequirements),
      additionalNotes: project.additionalRequirementsNotes || undefined,
    },
    estimatedBudget: {
      minAmount: project.totalBudget,
      maxAmount: project.totalBudget,
      currency: project.currency || 'INR',
      notes:
        typeof project.approvedBaseCost === 'number'
          ? `Approved base cost: ${project.approvedBaseCost}`
          : undefined,
    },
    expectedTimeline: {
      targetStartWindow: project.expectedStartDate || undefined,
      expectedDuration: formatExpectedDuration(project),
      targetCompletionDate: project.expectedCompletionDate || undefined,
      notes: project.targetTimeline || undefined,
    },
    supportingDocuments: mapSupportingDocuments(project, architectPermissions),
    customerResponses: mapCustomerResponses(project),
    versionHistory: mapVersionHistory(project, customerApprovalStatus),
    lastUpdatedAt: (project.updatedAt || project.createdAt || new Date()).toISOString(),
  };
}

function toScopeBinding(
  project: ICustomerProject,
  tenantId: string,
  projectId: string,
  organizationId?: string
): CanonicalProjectScopeBinding {
  const location =
    project.location?.trim() ||
    (project.address ? formatProjectAddress(project.address as Record<string, string>) : '') ||
    'Location pending';

  return {
    tenantId,
    projectId,
    customerProjectId: project._id.toString(),
    ownerId: project.ownerId,
    organizationId: organizationId || project.organizationId,
    projectName: project.name || 'Untitled Project',
    location,
    propertyType: project.propertyType || 'Residential',
    requirementsSummary: buildConstructionSummary(project),
    scopeSummary: buildScopeSummary(project),
    budget: {
      minAmount: project.totalBudget,
      maxAmount: project.totalBudget,
      currency: project.currency || 'INR',
    },
    expectedTimeline: formatExpectedDuration(project),
    requirementsVersion: Math.max(1, Number(project.requirementsVersion) || 1),
    scopeApproved: Boolean(project.scopeApproved || project.scopeApprovalStatus === 'approved'),
  };
}

export class ProjectRequirementsFacade {
  async getCanonicalProjectBrief(input: {
    tenantId: string;
    projectId: string;
    architectPermissions: readonly string[];
  }): Promise<CanonicalProjectBriefReadResult> {
    const mapping = await ProjectScopeMappingModel.findOne({
      tenantId: input.tenantId,
      projectId: input.projectId,
    });

    if (!mapping) {
      return {
        available: false,
        blockerCode: 'PROJECT_BRIEF_NOT_FOUND',
        moduleStatus: 'missing-brief',
        reason: `No canonical R01 CustomerProject is bound to scope (${input.tenantId}, ${input.projectId}).`,
      };
    }

    if (!mongoose.isValidObjectId(mapping.customerProjectId)) {
      return {
        available: false,
        blockerCode: 'PROJECT_BRIEF_NOT_FOUND',
        moduleStatus: 'missing-brief',
        reason: 'Bound canonical CustomerProject identifier is invalid.',
      };
    }

    const project = await CustomerProject.findById(mapping.customerProjectId);
    if (!project || project.ownerId !== mapping.ownerId) {
      return {
        available: false,
        blockerCode: 'PROJECT_BRIEF_NOT_FOUND',
        moduleStatus: 'missing-brief',
        reason: 'Bound canonical R01 CustomerProject was not found or ownership verification failed.',
      };
    }

    return {
      available: true,
      brief: toCanonicalBriefDTO(
        project,
        mapping.tenantId,
        mapping.projectId,
        input.architectPermissions
      ),
    };
  }

  async getSupportingDocumentContent(input: {
    tenantId: string;
    projectId: string;
    documentId: string;
    architectPermissions: readonly string[];
  }): Promise<{ fileName: string; mimeType: string; buffer: Buffer } | null> {
    const mapping = await ProjectScopeMappingModel.findOne({
      tenantId: input.tenantId,
      projectId: input.projectId,
    });
    if (!mapping || !mongoose.isValidObjectId(mapping.customerProjectId)) {
      return null;
    }

    const project = await CustomerProject.findById(mapping.customerProjectId);
    if (!project || project.ownerId !== mapping.ownerId) {
      return null;
    }

    const reqDoc = (project.projectRequirementDocuments || []).find(
      (doc: Record<string, unknown>) =>
        doc.id === input.documentId && doc.status !== 'superseded'
    ) as Record<string, unknown> | undefined;

    if (reqDoc) {
      if (!input.architectPermissions.includes('project:read')) {
        return null;
      }
      if (typeof reqDoc.storageRef !== 'string' || !reqDoc.storageRef) {
        return null;
      }
      const buffer = await readOwnershipFileBuffer(reqDoc.storageRef);
      return {
        fileName: String(reqDoc.filename || 'supporting-document'),
        mimeType: String(reqDoc.mimeType || 'application/octet-stream'),
        buffer,
      };
    }

    const ownerDoc = (project.ownershipDocuments || []).find(
      (doc: Record<string, unknown>) =>
        doc.id === input.documentId && doc.verificationStatus !== 'Superseded'
    ) as Record<string, unknown> | undefined;

    if (ownerDoc) {
      if (!input.architectPermissions.includes('project:ownership:sensitive')) {
        throw new ProjectRequirementsFacadeError(
          'Forbidden: missing RBAC permission "project:ownership:sensitive" for ownership document.',
          403,
          'FORBIDDEN_DOCUMENT_ACCESS'
        );
      }
      if (typeof ownerDoc.storageRef !== 'string' || !ownerDoc.storageRef) {
        return null;
      }
      const buffer = await readOwnershipFileBuffer(ownerDoc.storageRef);
      return {
        fileName: String(ownerDoc.filename || 'ownership-document'),
        mimeType: String(ownerDoc.mimeType || 'application/octet-stream'),
        buffer,
      };
    }

    return null;
  }

  async bindOrResolveProjectScope(input: {
    customerUserId: string;
    customerProjectId: string;
    preferredTenantId?: string;
    preferredProjectId?: string;
  }): Promise<CanonicalProjectScopeBinding> {
    if (!mongoose.isValidObjectId(input.customerProjectId)) {
      throw new ProjectRequirementsFacadeError(
        'Invalid canonical customerProjectId.',
        400,
        'INVALID_CANONICAL_PROJECT_ID'
      );
    }

    const project = await CustomerProject.findById(input.customerProjectId);
    if (!project) {
      throw new ProjectRequirementsFacadeError(
        'Canonical R01 CustomerProject not found.',
        404,
        'CANONICAL_PROJECT_NOT_FOUND'
      );
    }
    if (project.ownerId !== input.customerUserId) {
      throw new ProjectRequirementsFacadeError(
        'Forbidden: you do not own this canonical project.',
        403,
        'FORBIDDEN_PROJECT_ACCESS'
      );
    }

    const existingByCustomerProject = await ProjectScopeMappingModel.findOne({
      customerProjectId: project._id.toString(),
    });

    if (existingByCustomerProject) {
      if (
        (input.preferredTenantId &&
          input.preferredTenantId !== existingByCustomerProject.tenantId) ||
        (input.preferredProjectId &&
          input.preferredProjectId !== existingByCustomerProject.projectId)
      ) {
        throw new ProjectRequirementsFacadeError(
          'This canonical CustomerProject is already bound to a different tenant/project scope.',
          409,
          'CANONICAL_PROJECT_ALREADY_BOUND'
        );
      }
      return toScopeBinding(
        project,
        existingByCustomerProject.tenantId,
        existingByCustomerProject.projectId,
        existingByCustomerProject.organizationId
      );
    }

    const tenantId = input.preferredTenantId?.trim() || randomUUID();
    const projectId = input.preferredProjectId?.trim() || randomUUID();

    const existingByScope = await ProjectScopeMappingModel.findOne({ tenantId, projectId });
    if (existingByScope) {
      throw new ProjectRequirementsFacadeError(
        'Target tenant/project scope is already bound to another canonical CustomerProject.',
        409,
        'SCOPE_ALREADY_BOUND'
      );
    }

    const mapping = await ProjectScopeMappingModel.create({
      tenantId,
      projectId,
      customerProjectId: project._id.toString(),
      ownerId: project.ownerId,
      organizationId: project.organizationId,
    });

    return toScopeBinding(project, mapping.tenantId, mapping.projectId, mapping.organizationId);
  }

  async getBoundScopeForCustomerProject(input: {
    customerUserId: string;
    customerProjectId: string;
  }): Promise<CanonicalProjectScopeBinding | null> {
    if (!mongoose.isValidObjectId(input.customerProjectId)) {
      throw new ProjectRequirementsFacadeError(
        'Invalid canonical customerProjectId.',
        400,
        'INVALID_CANONICAL_PROJECT_ID'
      );
    }
    const project = await CustomerProject.findById(input.customerProjectId);
    if (!project) {
      throw new ProjectRequirementsFacadeError(
        'Canonical R01 CustomerProject not found.',
        404,
        'CANONICAL_PROJECT_NOT_FOUND'
      );
    }
    if (project.ownerId !== input.customerUserId) {
      throw new ProjectRequirementsFacadeError(
        'Forbidden: you do not own this canonical project.',
        403,
        'FORBIDDEN_PROJECT_ACCESS'
      );
    }

    const mapping = await ProjectScopeMappingModel.findOne({
      customerProjectId: project._id.toString(),
    });
    if (!mapping) return null;
    return toScopeBinding(project, mapping.tenantId, mapping.projectId, mapping.organizationId);
  }

  async recordCustomerClarificationAndRevision(input: {
    tenantId: string;
    projectId: string;
    customerUserId: string;
    observationId?: string;
    message: string;
    revisions?: Record<string, unknown>;
  }): Promise<CustomerClarificationRevisionResult> {
    const trimmedMessage = input.message?.trim();
    if (!trimmedMessage || trimmedMessage.length < 3) {
      throw new ProjectRequirementsFacadeError(
        'Clarification response message must be at least 3 characters.',
        400,
        'CLARIFICATION_MESSAGE_REQUIRED'
      );
    }

    const mapping = await ProjectScopeMappingModel.findOne({
      tenantId: input.tenantId,
      projectId: input.projectId,
    });
    if (!mapping || !mongoose.isValidObjectId(mapping.customerProjectId)) {
      throw new ProjectRequirementsFacadeError(
        'This engagement is not yet linked to a canonical R01 CustomerProject. Reconcile the project brief first.',
        404,
        'PROJECT_BRIEF_NOT_FOUND'
      );
    }

    const project = await CustomerProject.findById(mapping.customerProjectId);
    if (!project) {
      throw new ProjectRequirementsFacadeError(
        'Bound canonical CustomerProject not found.',
        404,
        'CANONICAL_PROJECT_NOT_FOUND'
      );
    }
    if (project.ownerId !== input.customerUserId) {
      throw new ProjectRequirementsFacadeError(
        'Forbidden: only the owning customer can respond to clarifications on this project.',
        403,
        'FORBIDDEN_PROJECT_ACCESS'
      );
    }

    const briefVersionAtResponse = Math.max(1, Number(project.requirementsVersion) || 1);
    const revisedFields: string[] = [];

    if (input.revisions && Object.keys(input.revisions).length > 0) {
      const normalizedRevisions: Record<string, unknown> = {
        ...(input.revisions.totalBudget !== undefined &&
        input.revisions.currency === undefined &&
        project.currency
          ? { currency: project.currency }
          : {}),
        ...input.revisions,
      };
      const protectedErrors = validateNoProtectedFields(normalizedRevisions);
      const { value, fields } = validateProjectBrief(normalizedRevisions, true, project.currency);

      if (
        project.ownershipType === 'Joint Ownership' &&
        value.ownershipType !== undefined &&
        value.ownershipType !== 'Joint Ownership'
      ) {
        fields.ownershipType =
          'Joint Ownership authorization cannot be bypassed by changing the ownership type.';
      }

      if (Object.keys(protectedErrors).length > 0 || Object.keys(fields).length > 0) {
        throw new ProjectRequirementsFacadeError(
          'Invalid brief revision fields.',
          400,
          'VALIDATION_ERROR',
          { fields: { ...fields, ...protectedErrors } }
        );
      }

      const previousValue = snapshotProjectBrief(project);
      for (const [k, v] of Object.entries(value)) {
        if (JSON.stringify(previousValue[k]) !== JSON.stringify(v)) {
          revisedFields.push(k);
        }
      }

      if (revisedFields.length > 0) {
        Object.assign(project, value);
        appendRequirementsVersion(
          project,
          input.customerUserId,
          'customer_clarification_revision',
          previousValue
        );
      }
    }

    const responseId = randomUUID();
    const resultingBriefVersion = Math.max(1, Number(project.requirementsVersion) || 1);

    project.customerResponses ||= [];
    project.customerResponses.push({
      responseId,
      observationId: input.observationId,
      briefVersionAtResponse,
      resultingBriefVersion,
      respondedByUserId: input.customerUserId,
      respondedAt: new Date(),
      message: trimmedMessage,
      revisedFields,
    });
    project.markModified('customerResponses');

    appendProjectActivity(
      project,
      input.customerUserId,
      'Customer responded to architect clarification',
      revisedFields.length > 0
        ? `Clarification response submitted (${revisedFields.join(', ')} updated to brief v${resultingBriefVersion}).`
        : `Clarification response submitted on brief v${briefVersionAtResponse}.`
    );

    await project.save();

    return {
      briefId: project._id.toString(),
      responseId,
      briefVersionAtResponse,
      resultingBriefVersion,
      revisedFields,
      projectName: project.name || 'Untitled Project',
    };
  }

  async syncSelectedArchitect(input: {
    tenantId: string;
    projectId: string;
    architectUserId: string;
  }): Promise<boolean> {
    const mapping = await ProjectScopeMappingModel.findOne({
      tenantId: input.tenantId,
      projectId: input.projectId,
    });
    if (!mapping || !mongoose.isValidObjectId(mapping.customerProjectId)) {
      return false;
    }

    const project = await CustomerProject.findById(mapping.customerProjectId);
    if (!project) {
      return false;
    }

    project.selectedArchitectId = input.architectUserId;
    appendProjectActivity(
      project,
      input.architectUserId,
      'Selected architect synced from engagement',
      `Canonical project selectedArchitectId synced to confirmed architect ${input.architectUserId}.`
    );
    await project.save();
    return true;
  }

  validatePlotMeasurements(
    input: Record<string, unknown>,
    allowIncomplete = true
  ): { value?: Record<string, unknown>; fields: Record<string, string> } {
    return validatePlotInformation(input, allowIncomplete);
  }

  async getProjectSiteAssessmentContext(input: {
    tenantId: string;
    projectId: string;
    architectPermissions: readonly string[];
  }): Promise<CanonicalSiteAssessmentContext | null> {
    const mapping = await ProjectScopeMappingModel.findOne({
      tenantId: input.tenantId,
      projectId: input.projectId,
    });
    if (!mapping || !mongoose.isValidObjectId(mapping.customerProjectId)) {
      return null;
    }

    const project = await CustomerProject.findById(mapping.customerProjectId);
    if (!project || project.ownerId !== mapping.ownerId) {
      return null;
    }

    const brief = toCanonicalBriefDTO(
      project,
      mapping.tenantId,
      mapping.projectId,
      input.architectPermissions
    );
    const formattedAddress =
      project.location?.trim() ||
      (project.address ? formatProjectAddress(project.address as Record<string, string>) : '') ||
      brief.propertyAddress.addressLine1;

    const currentReqVersion = Math.max(1, Number(project.requirementsVersion) || 1);
    const isCurrentVersionReviewed =
      project.feasibilityReviewedRequirementsVersion === currentReqVersion &&
      project.submittedRequirementsVersion === currentReqVersion &&
      project.submissionStatus === 'reviewed';

    const unresolvedBlockers = progressionBlockers(project);

    return {
      tenantId: mapping.tenantId,
      projectId: mapping.projectId,
      customerProjectId: project._id.toString(),
      ownerId: project.ownerId,
      projectName: project.name || 'Untitled Project',
      formattedAddress,
      propertyType: project.propertyType || 'Not specified',
      intendedUse: project.intendedUse || 'Not specified',
      requirementsVersion: currentReqVersion,
      scopeVersion: project.scopeVersion || 'v1.0',
      scopeApproved: Boolean(project.scopeApproved || project.scopeApprovalStatus === 'approved'),
      scopeApprovalStatus: project.scopeApprovalStatus || 'pending',
      customerPlot: {
        plotShape: project.plotShape,
        plotLength: project.plotLength,
        plotWidth: project.plotWidth,
        dimensionUnit: project.dimensionUnit,
        totalPlotArea: project.totalPlotArea,
        areaUnit: project.areaUnit,
        plotSizeSqFt: project.plotSizeSqFt,
      },
      feasibility: {
        status: project.feasibilityStatus || 'not_reviewed',
        submissionStatus: project.submissionStatus || 'draft',
        reviewerId: project.feasibilityReviewerId,
        remarks: project.feasibilityRemarks,
        reviewedRequirementsVersion: project.feasibilityReviewedRequirementsVersion,
        isCurrentVersionReviewed,
        conditions: (project.feasibilityConditions || []).map((c: Record<string, unknown>) => ({
          id: String(c.id || ''),
          text: String(c.text || ''),
          status: String(c.status || 'open'),
          response: typeof c.response === 'string' ? c.response : undefined,
          remarks: typeof c.remarks === 'string' ? c.remarks : undefined,
        })),
        history: Array.isArray(project.feasibilityHistory) ? [...project.feasibilityHistory] : [],
      },
      progressionHolds: Array.isArray(project.progressionHolds)
        ? [...project.progressionHolds]
        : [],
      unresolvedBlockers,
      revisionRequests: Array.isArray(project.projectDetailRevisionRequests)
        ? [...project.projectDetailRevisionRequests]
        : [],
      brief,
    };
  }

  async syncSiteAssessmentProgressionBlockers(input: {
    tenantId: string;
    projectId: string;
    actorUserId: string;
    investigations: ISiteAssessmentRequiredInvestigation[];
  }): Promise<{
    unresolvedBlockers: Array<{ id: string; message: string }>;
    progressionHolds: Array<Record<string, unknown>>;
  } | null> {
    const mapping = await ProjectScopeMappingModel.findOne({
      tenantId: input.tenantId,
      projectId: input.projectId,
    });
    if (!mapping || !mongoose.isValidObjectId(mapping.customerProjectId)) {
      return null;
    }

    const project = await CustomerProject.findById(mapping.customerProjectId);
    if (!project || project.ownerId !== mapping.ownerId) {
      return null;
    }

    project.siteAssessmentRequiredInvestigations = input.investigations.map((item) => ({
      id: item.id,
      assessmentId: item.assessmentId,
      reportReference: item.reportReference,
      discipline: item.discipline,
      title: item.title,
      status: item.status,
      requiredBeforeProgression: Boolean(item.requiredBeforeProgression),
    }));
    project.markModified('siteAssessmentRequiredInvestigations');

    const unresolvedBlockers = await synchronizeProgressionHolds(project, input.actorUserId);
    await project.save();

    return {
      unresolvedBlockers,
      progressionHolds: Array.isArray(project.progressionHolds)
        ? [...project.progressionHolds]
        : [],
    };
  }

  async routeSiteAssessmentRequirementsRevision(input: {
    tenantId: string;
    projectId: string;
    architectUserId: string;
    assessmentId: string;
    reportReference: string;
    summary: string;
    reason: string;
    impact: string;
    proposedChanges?: Record<string, unknown>;
  }): Promise<SiteAssessmentRevisionRouteResult> {
    const mapping = await ProjectScopeMappingModel.findOne({
      tenantId: input.tenantId,
      projectId: input.projectId,
    });
    if (!mapping || !mongoose.isValidObjectId(mapping.customerProjectId)) {
      throw new ProjectRequirementsFacadeError(
        'Canonical R01 CustomerProject is not bound to this project scope.',
        404,
        'PROJECT_BRIEF_NOT_FOUND'
      );
    }

    const project = await CustomerProject.findById(mapping.customerProjectId);
    if (!project || project.ownerId !== mapping.ownerId) {
      throw new ProjectRequirementsFacadeError(
        'Bound canonical CustomerProject not found.',
        404,
        'CANONICAL_PROJECT_NOT_FOUND'
      );
    }

    const reason = input.reason?.trim() || '';
    const impact = input.impact?.trim() || '';
    const summary = input.summary?.trim() || '';
    if (reason.length < 10) {
      throw new ProjectRequirementsFacadeError(
        'Revision referral reason must be at least 10 characters.',
        400,
        'REVISION_REASON_REQUIRED'
      );
    }
    if (impact.length < 10) {
      throw new ProjectRequirementsFacadeError(
        'Revision impact description must be at least 10 characters.',
        400,
        'REVISION_IMPACT_REQUIRED'
      );
    }

    let validatedChanges: Record<string, unknown> = {};
    if (input.proposedChanges && Object.keys(input.proposedChanges).length > 0) {
      const protectedErrors = validateNoProtectedFields(input.proposedChanges);
      const { value, fields } = validateProjectBrief(
        input.proposedChanges,
        true,
        project.currency
      );
      if (Object.keys(protectedErrors).length > 0 || Object.keys(fields).length > 0) {
        throw new ProjectRequirementsFacadeError(
          'Invalid proposed requirement revision fields.',
          400,
          'VALIDATION_ERROR',
          { fields: { ...fields, ...protectedErrors } }
        );
      }
      validatedChanges = value;
    }

    const now = new Date();
    const requestId = randomUUID();
    const isScopeApproved = Boolean(
      project.scopeApproved || project.scopeApprovalStatus === 'approved'
    );
    const currentRequirementsVersion = Math.max(1, Number(project.requirementsVersion) || 1);

    project.projectDetailRevisionRequests ||= [];
    project.projectDetailRevisionRequests.push({
      id: requestId,
      status: 'pending',
      source: 'site_assessment',
      stage: isScopeApproved ? 'post_scope_approval' : 'pre_scope_approval',
      assessmentId: input.assessmentId,
      reportReference: input.reportReference,
      summary: summary || reason,
      changes: validatedChanges,
      previousValue: snapshotProjectBrief(project),
      reason,
      impact,
      baseScopeVersion: project.scopeVersion || 'v1.0',
      proposedRequirementsVersion: currentRequirementsVersion + 1,
      requestedBy: input.architectUserId,
      requestedByRole: 'architect',
      requestedAt: now,
    });
    project.markModified('projectDetailRevisionRequests');

    if (isScopeApproved) {
      project.scopeVersions ||= [];
      project.scopeVersions.push({
        id: randomUUID(),
        revisionRequestId: requestId,
        scopeVersion: project.scopeVersion || 'v1.0',
        requirementsVersion: currentRequirementsVersion + 1,
        changes: validatedChanges,
        status: 'revision_pending',
        source: 'site_assessment',
        reportReference: input.reportReference,
        reason,
        impact,
        requestedBy: input.architectUserId,
        requestedAt: now,
      });
      project.markModified('scopeVersions');
    }

    project.notifications ||= [];
    project.notifications.push({
      id: randomUUID(),
      type: 'project_revision_requested',
      message: `Site assessment ${input.reportReference} identified a requirement/measurement revision request: ${summary || reason}`,
      recipientId: project.ownerId,
      createdAt: now,
      readAt: null,
    });
    if (project.feasibilityReviewerId) {
      project.notifications.push({
        id: randomUUID(),
        type: 'project_revision_requested',
        message: `Site assessment ${input.reportReference} routed a requirement revision referral (${requestId}) for review.`,
        recipientId: project.feasibilityReviewerId,
        createdAt: now,
        readAt: null,
      });
    } else {
      project.notifications.push({
        id: randomUUID(),
        type: 'project_revision_requested',
        message: `Site assessment ${input.reportReference} routed a requirement revision referral (${requestId}) for review.`,
        recipientRole: 'admin',
        createdAt: now,
        readAt: null,
      });
    }

    appendProjectActivity(
      project,
      input.architectUserId,
      'Site assessment revision referral created',
      `Site assessment ${input.reportReference} routed a scope/measurement revision (${requestId}) without overwriting approved requirements v${currentRequirementsVersion}. Reason: ${reason}`
    );

    await project.save();

    return {
      requestId,
      customerProjectId: project._id.toString(),
      status: 'pending',
      currentRequirementsVersion,
      scopeVersion: project.scopeVersion || 'v1.0',
      scopeApproved: isScopeApproved,
    };
  }

  async routeDesignRequirementsRevision(input: {
    tenantId: string;
    projectId: string;
    architectUserId: string;
    designPackageId: string;
    packageReference: string;
    summary: string;
    reason: string;
    impact: string;
    proposedChanges?: Record<string, unknown>;
  }): Promise<SiteAssessmentRevisionRouteResult> {
    const mapping = await ProjectScopeMappingModel.findOne({
      tenantId: input.tenantId,
      projectId: input.projectId,
    });
    if (!mapping || !mongoose.isValidObjectId(mapping.customerProjectId)) {
      throw new ProjectRequirementsFacadeError(
        'Canonical R01 CustomerProject is not bound to this project scope.',
        404,
        'PROJECT_BRIEF_NOT_FOUND'
      );
    }

    const project = await CustomerProject.findById(mapping.customerProjectId);
    if (!project || project.ownerId !== mapping.ownerId) {
      throw new ProjectRequirementsFacadeError(
        'Bound canonical CustomerProject not found.',
        404,
        'CANONICAL_PROJECT_NOT_FOUND'
      );
    }

    const reason = input.reason?.trim() || '';
    const impact = input.impact?.trim() || '';
    const summary = input.summary?.trim() || '';
    if (reason.length < 10) {
      throw new ProjectRequirementsFacadeError(
        'Revision referral reason must be at least 10 characters.',
        400,
        'REVISION_REASON_REQUIRED'
      );
    }
    if (impact.length < 10) {
      throw new ProjectRequirementsFacadeError(
        'Revision impact description must be at least 10 characters.',
        400,
        'REVISION_IMPACT_REQUIRED'
      );
    }

    let validatedChanges: Record<string, unknown> = {};
    if (input.proposedChanges && Object.keys(input.proposedChanges).length > 0) {
      const protectedErrors = validateNoProtectedFields(input.proposedChanges);
      const { value, fields } = validateProjectBrief(
        input.proposedChanges,
        true,
        project.currency
      );
      if (Object.keys(protectedErrors).length > 0 || Object.keys(fields).length > 0) {
        throw new ProjectRequirementsFacadeError(
          'Invalid proposed requirement revision fields.',
          400,
          'VALIDATION_ERROR',
          { fields: { ...fields, ...protectedErrors } }
        );
      }
      validatedChanges = value;
    }

    const now = new Date();
    const requestId = randomUUID();
    const isScopeApproved = Boolean(
      project.scopeApproved || project.scopeApprovalStatus === 'approved'
    );
    const currentRequirementsVersion = Math.max(1, Number(project.requirementsVersion) || 1);

    project.projectDetailRevisionRequests ||= [];
    project.projectDetailRevisionRequests.push({
      id: requestId,
      status: 'pending',
      source: 'architectural_design',
      stage: isScopeApproved ? 'post_scope_approval' : 'pre_scope_approval',
      designPackageId: input.designPackageId,
      packageReference: input.packageReference,
      summary: summary || reason,
      changes: validatedChanges,
      previousValue: snapshotProjectBrief(project),
      reason,
      impact,
      baseScopeVersion: project.scopeVersion || 'v1.0',
      proposedRequirementsVersion: currentRequirementsVersion + 1,
      requestedBy: input.architectUserId,
      requestedByRole: 'architect',
      requestedAt: now,
    });
    project.markModified('projectDetailRevisionRequests');

    if (isScopeApproved) {
      project.scopeVersions ||= [];
      project.scopeVersions.push({
        id: randomUUID(),
        revisionRequestId: requestId,
        scopeVersion: project.scopeVersion || 'v1.0',
        requirementsVersion: currentRequirementsVersion + 1,
        changes: validatedChanges,
        status: 'revision_pending',
        source: 'architectural_design',
        packageReference: input.packageReference,
        reason,
        impact,
        requestedBy: input.architectUserId,
        requestedAt: now,
      });
      project.markModified('scopeVersions');
    }

    project.notifications ||= [];
    project.notifications.push({
      id: randomUUID(),
      type: 'project_revision_requested',
      message: `Architectural design package ${input.packageReference} proposed a scope/requirements revision: ${summary || reason}`,
      recipientId: project.ownerId,
      createdAt: now,
      readAt: null,
    });

    appendProjectActivity(
      project,
      input.architectUserId,
      'Architectural design revision referral created',
      `Design package ${input.packageReference} routed a scope/requirements revision (${requestId}) without overwriting approved requirements v${currentRequirementsVersion}. Reason: ${reason}`
    );

    await project.save();

    return {
      requestId,
      customerProjectId: project._id.toString(),
      status: 'pending',
      currentRequirementsVersion,
      scopeVersion: project.scopeVersion || 'v1.0',
      scopeApproved: isScopeApproved,
    };
  }

  async routeCoordinationRequirementsRevision(input: {
    tenantId: string;
    projectId: string;
    actorUserId: string;
    actorRole: string;
    coordinationId: string;
    coordinationReference: string;
    issueId: string;
    issueReference: string;
    summary: string;
    reason: string;
    impact: string;
    proposedChanges?: Record<string, unknown>;
  }): Promise<SiteAssessmentRevisionRouteResult> {
    const mapping = await ProjectScopeMappingModel.findOne({
      tenantId: input.tenantId,
      projectId: input.projectId,
    });
    if (!mapping || !mongoose.isValidObjectId(mapping.customerProjectId)) {
      throw new ProjectRequirementsFacadeError(
        'Canonical R01 CustomerProject is not bound to this project scope.',
        404,
        'PROJECT_BRIEF_NOT_FOUND'
      );
    }

    const project = await CustomerProject.findById(mapping.customerProjectId);
    if (!project || project.ownerId !== mapping.ownerId) {
      throw new ProjectRequirementsFacadeError(
        'Bound canonical CustomerProject not found.',
        404,
        'CANONICAL_PROJECT_NOT_FOUND'
      );
    }

    const reason = input.reason?.trim() || '';
    const impact = input.impact?.trim() || '';
    const summary = input.summary?.trim() || '';
    if (reason.length < 10) {
      throw new ProjectRequirementsFacadeError(
        'Revision referral reason must be at least 10 characters.',
        400,
        'REVISION_REASON_REQUIRED'
      );
    }
    if (impact.length < 10) {
      throw new ProjectRequirementsFacadeError(
        'Revision impact description must be at least 10 characters.',
        400,
        'REVISION_IMPACT_REQUIRED'
      );
    }

    let validatedChanges: Record<string, unknown> = {};
    if (input.proposedChanges && Object.keys(input.proposedChanges).length > 0) {
      const protectedErrors = validateNoProtectedFields(input.proposedChanges);
      const { value, fields } = validateProjectBrief(
        input.proposedChanges,
        true,
        project.currency
      );
      if (Object.keys(protectedErrors).length > 0 || Object.keys(fields).length > 0) {
        throw new ProjectRequirementsFacadeError(
          'Invalid proposed requirement revision fields.',
          400,
          'VALIDATION_ERROR',
          { fields: { ...fields, ...protectedErrors } }
        );
      }
      validatedChanges = value;
    }

    const now = new Date();
    const requestId = randomUUID();
    const isScopeApproved = Boolean(
      project.scopeApproved || project.scopeApprovalStatus === 'approved'
    );
    const currentRequirementsVersion = Math.max(1, Number(project.requirementsVersion) || 1);

    project.projectDetailRevisionRequests ||= [];
    project.projectDetailRevisionRequests.push({
      id: requestId,
      status: 'pending',
      source: 'structural_mep_coordination',
      stage: isScopeApproved ? 'post_scope_approval' : 'pre_scope_approval',
      coordinationId: input.coordinationId,
      coordinationReference: input.coordinationReference,
      issueId: input.issueId,
      issueReference: input.issueReference,
      summary: summary || reason,
      changes: validatedChanges,
      previousValue: snapshotProjectBrief(project),
      reason,
      impact,
      baseScopeVersion: project.scopeVersion || 'v1.0',
      proposedRequirementsVersion: currentRequirementsVersion + 1,
      requestedBy: input.actorUserId,
      requestedByRole: input.actorRole || 'architect',
      requestedAt: now,
    });
    project.markModified('projectDetailRevisionRequests');

    if (isScopeApproved) {
      project.scopeVersions ||= [];
      project.scopeVersions.push({
        id: randomUUID(),
        revisionRequestId: requestId,
        scopeVersion: project.scopeVersion || 'v1.0',
        requirementsVersion: currentRequirementsVersion + 1,
        changes: validatedChanges,
        status: 'revision_pending',
        source: 'structural_mep_coordination',
        coordinationReference: input.coordinationReference,
        issueReference: input.issueReference,
        reason,
        impact,
        requestedBy: input.actorUserId,
        requestedAt: now,
      });
      project.markModified('scopeVersions');
    }

    project.notifications ||= [];
    project.notifications.push({
      id: randomUUID(),
      type: 'project_revision_requested',
      message: `Structural & MEP coordination issue ${input.issueReference} (${input.coordinationReference}) routed a requirements/scope revision request: ${summary || reason}`,
      recipientId: project.ownerId,
      createdAt: now,
      readAt: null,
    });

    appendProjectActivity(
      project,
      input.actorUserId,
      'Coordination requirements revision referral created',
      `Coordination issue ${input.issueReference} routed a scope/requirements revision (${requestId}) without overwriting approved requirements v${currentRequirementsVersion}. Reason: ${reason}`
    );

    await project.save();

    return {
      requestId,
      customerProjectId: project._id.toString(),
      status: 'pending',
      currentRequirementsVersion,
      scopeVersion: project.scopeVersion || 'v1.0',
      scopeApproved: isScopeApproved,
    };
  }
}

export const defaultProjectRequirementsFacade = new ProjectRequirementsFacade();

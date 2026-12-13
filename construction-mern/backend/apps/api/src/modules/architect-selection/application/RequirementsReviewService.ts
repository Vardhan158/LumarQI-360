import { SelectionDomainError } from '../domain/errors.js';
import type {
  ProjectBriefReadPort,
  ProjectEngagementRepository,
  ProjectMembershipControlPort,
  RequirementsReviewObservationRepository,
  SelectionAccountPort,
  SelectionAuditRepository,
  SelectionNotificationRepository,
} from '../domain/ports.js';
import type {
  CanonicalProjectBriefSnapshot,
  ProjectEngagementEntity,
  RequirementsObservationType,
  RequirementsReviewObservationEntity,
  RequirementsReviewSection,
  RequirementsReviewWorkspaceView,
  SelectionAuditAction,
} from '../domain/types.js';

export interface RecordRequirementsObservationInput {
  reviewedBriefVersion: number;
  observationType: RequirementsObservationType;
  targetSection: RequirementsReviewSection;
  missingFields?: string[];
  summary: string;
  details: string;
  requestedCorrection?: string;
}

export class RequirementsReviewService {
  constructor(
    private readonly accounts: SelectionAccountPort,
    private readonly engagements: ProjectEngagementRepository,
    private readonly membershipControl: ProjectMembershipControlPort,
    private readonly projectBriefReadPort: ProjectBriefReadPort,
    private readonly observations: RequirementsReviewObservationRepository,
    private readonly audits: SelectionAuditRepository,
    private readonly notifications: SelectionNotificationRepository
  ) {}

  async getRequirementsReviewWorkspace(
    architectUserId: string,
    tenantId: string,
    projectId: string,
    now: Date = new Date()
  ): Promise<RequirementsReviewWorkspaceView> {
    const { engagement, architectPermissions } =
      await this.assertActiveAssignedProjectAccess(architectUserId, tenantId, projectId, now);

    const briefResult = await this.projectBriefReadPort.getProjectBriefByScope({
      tenantId,
      projectId,
      architectPermissions,
    });

    if (!briefResult.available) {
      await this.audits.record({
        tenantId,
        projectId,
        engagementId: engagement.id,
        action: 'requirements_review_viewed',
        actorUserId: architectUserId,
        actorRole: 'architect',
        notes: briefResult.reason,
        metadata: {
          canonicalAvailable: false,
          blockerCode: briefResult.blockerCode,
          moduleStatus: briefResult.moduleStatus,
        },
        occurredAt: now,
      });

      const statusCode =
        briefResult.blockerCode === 'R01_PROJECT_REQUIREMENTS_UNAVAILABLE' ? 503 : 404;
      throw new SelectionDomainError(briefResult.reason, statusCode, briefResult.blockerCode, {
        integrationBlocker: {
          module: 'project-requirements',
          status: briefResult.moduleStatus,
          blockerCode: briefResult.blockerCode,
          tenantId,
          projectId,
          engagementId: engagement.id,
          engagementCode: engagement.engagementCode,
        },
      });
    }

    const sanitizedBrief = this.sanitizeBriefForArchitect(
      briefResult.brief,
      tenantId,
      projectId,
      architectPermissions
    );

    const [projectObservations, activityLogs] = await Promise.all([
      this.observations.listByProject(tenantId, projectId),
      this.audits.listByProject(tenantId, projectId),
    ]);

    const viewAudit = await this.audits.record({
      tenantId,
      projectId,
      engagementId: engagement.id,
      action: 'requirements_review_viewed',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Reviewed canonical project requirements v${sanitizedBrief.currentVersion}`,
      metadata: {
        briefId: sanitizedBrief.briefId,
        reviewedBriefVersion: sanitizedBrief.currentVersion,
        customerApprovalStatus: sanitizedBrief.customerApprovalStatus,
      },
      occurredAt: now,
    });

    return {
      engagement,
      architectPermissions,
      brief: sanitizedBrief,
      observations: projectObservations,
      activityLogs: [viewAudit, ...activityLogs],
      readOnlyProtections: {
        canModifyRequirements: false,
        canModifyOwnershipVerification: false,
        canModifyCustomerApprovalStatus: false,
      },
    };
  }

  async recordReviewObservation(
    architectUserId: string,
    tenantId: string,
    projectId: string,
    input: RecordRequirementsObservationInput,
    now: Date = new Date()
  ): Promise<{
    observation: RequirementsReviewObservationEntity;
    observations: RequirementsReviewObservationEntity[];
  }> {
    const { engagement, architectPermissions } =
      await this.assertActiveAssignedProjectAccess(architectUserId, tenantId, projectId, now);

    const briefResult = await this.projectBriefReadPort.getProjectBriefByScope({
      tenantId,
      projectId,
      architectPermissions,
    });

    if (!briefResult.available) {
      const statusCode =
        briefResult.blockerCode === 'R01_PROJECT_REQUIREMENTS_UNAVAILABLE' ? 503 : 404;
      throw new SelectionDomainError(
        `Cannot record requirements observation: ${briefResult.reason}`,
        statusCode,
        briefResult.blockerCode,
        {
          integrationBlocker: {
            module: 'project-requirements',
            status: briefResult.moduleStatus,
            blockerCode: briefResult.blockerCode,
          },
        }
      );
    }

    const brief = briefResult.brief;
    if (input.reviewedBriefVersion !== brief.currentVersion) {
      throw new SelectionDomainError(
        `Observation reviewedBriefVersion (v${input.reviewedBriefVersion}) does not match the current canonical requirements version (v${brief.currentVersion}). Refresh the brief before submitting.`,
        409,
        'BRIEF_VERSION_MISMATCH',
        {
          submittedVersion: input.reviewedBriefVersion,
          currentVersion: brief.currentVersion,
        }
      );
    }

    const normalizedMissingFields = (input.missingFields || [])
      .map((f) => f.trim())
      .filter(Boolean);

    if (
      (input.observationType === 'missing_requirement' ||
        input.observationType === 'incomplete_requirement') &&
      normalizedMissingFields.length === 0
    ) {
      throw new SelectionDomainError(
        'Please specify at least one missing or incomplete field when flagging missing/incomplete requirements.',
        400,
        'MISSING_FIELDS_REQUIRED'
      );
    }

    if (
      input.observationType === 'correction_request' &&
      (!input.requestedCorrection || input.requestedCorrection.trim().length < 5)
    ) {
      throw new SelectionDomainError(
        'Please specify the requested customer correction (minimum 5 characters).',
        400,
        'REQUESTED_CORRECTION_REQUIRED'
      );
    }

    const observation = await this.observations.create({
      tenantId,
      projectId,
      engagementId: engagement.id,
      briefId: brief.briefId,
      reviewedBriefVersion: brief.currentVersion,
      architectUserId,
      observationType: input.observationType,
      targetSection: input.targetSection,
      missingFields: normalizedMissingFields,
      summary: input.summary.trim(),
      details: input.details.trim(),
      requestedCorrection: input.requestedCorrection?.trim() || undefined,
      status: 'open',
    });

    const auditAction: SelectionAuditAction =
      input.observationType === 'clarification_request'
        ? 'requirements_clarification_requested'
        : input.observationType === 'correction_request'
          ? 'requirements_correction_requested'
          : 'requirements_observation_recorded';

    await this.audits.record({
      tenantId,
      projectId,
      engagementId: engagement.id,
      action: auditAction,
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `${input.observationType} on section "${input.targetSection}" (brief v${brief.currentVersion}): ${observation.summary}`,
      metadata: {
        observationId: observation.id,
        briefId: brief.briefId,
        reviewedBriefVersion: brief.currentVersion,
        observationType: observation.observationType,
        targetSection: observation.targetSection,
        missingFields: observation.missingFields,
      },
      occurredAt: now,
    });

    if (
      input.observationType === 'clarification_request' ||
      input.observationType === 'correction_request' ||
      input.observationType === 'missing_requirement' ||
      input.observationType === 'incomplete_requirement'
    ) {
      const notifType =
        input.observationType === 'correction_request'
          ? 'REQUIREMENTS_CORRECTION_REQUESTED'
          : 'REQUIREMENTS_CLARIFICATION_REQUESTED';

      const titlePrefix =
        input.observationType === 'correction_request'
          ? 'Customer correction requested'
          : input.observationType === 'missing_requirement' ||
              input.observationType === 'incomplete_requirement'
            ? 'Missing/incomplete requirements flagged'
            : 'Architect clarification requested';

      await this.notifications.create({
        recipientUserId: engagement.customerUserId,
        recipientRole: 'client',
        type: notifType,
        title: `${titlePrefix}: ${brief.projectName}`,
        message: `Architect recorded a ${input.observationType.replaceAll('_', ' ')} on requirements v${brief.currentVersion} (${input.targetSection}): ${observation.summary}`,
        metadata: {
          tenantId,
          projectId,
          engagementId: engagement.id,
          briefId: brief.briefId,
          reviewedBriefVersion: brief.currentVersion,
          observationId: observation.id,
        },
      });
    }

    const observations = await this.observations.listByProject(tenantId, projectId);
    return { observation, observations };
  }

  async downloadSupportingDocument(
    architectUserId: string,
    tenantId: string,
    projectId: string,
    documentId: string,
    now: Date = new Date()
  ): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const { engagement, architectPermissions } =
      await this.assertActiveAssignedProjectAccess(architectUserId, tenantId, projectId, now);

    const briefResult = await this.projectBriefReadPort.getProjectBriefByScope({
      tenantId,
      projectId,
      architectPermissions,
    });

    if (!briefResult.available) {
      const statusCode =
        briefResult.blockerCode === 'R01_PROJECT_REQUIREMENTS_UNAVAILABLE' ? 503 : 404;
      throw new SelectionDomainError(briefResult.reason, statusCode, briefResult.blockerCode);
    }

    const doc = briefResult.brief.supportingDocuments.find((d) => d.documentId === documentId);
    if (!doc) {
      throw new SelectionDomainError(
        'Supporting document not found on project brief.',
        404,
        'DOCUMENT_NOT_FOUND'
      );
    }

    const requiredPerm = doc.requiredPermission || 'project:read';
    if (!doc.accessibleToArchitect || !architectPermissions.includes(requiredPerm)) {
      await this.audits.record({
        tenantId,
        projectId,
        engagementId: engagement.id,
        action: 'requirements_access_denied',
        actorUserId: architectUserId,
        actorRole: 'architect',
        reason: `Missing RBAC permission "${requiredPerm}" for document ${documentId}`,
        occurredAt: now,
      });
      throw new SelectionDomainError(
        `Forbidden: missing RBAC permission "${requiredPerm}" to review this document.`,
        403,
        'FORBIDDEN_DOCUMENT_ACCESS'
      );
    }

    if (!this.projectBriefReadPort.getSupportingDocumentContent) {
      throw new SelectionDomainError(
        'Canonical R01 document retrieval is not available.',
        503,
        'R01_PROJECT_REQUIREMENTS_UNAVAILABLE'
      );
    }

    const file = await this.projectBriefReadPort.getSupportingDocumentContent({
      tenantId,
      projectId,
      documentId,
      architectPermissions,
    });
    if (!file) {
      throw new SelectionDomainError(
        'Supporting document content not found.',
        404,
        'DOCUMENT_NOT_FOUND'
      );
    }

    await this.audits.record({
      tenantId,
      projectId,
      engagementId: engagement.id,
      action: 'requirements_document_reviewed',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Reviewed supporting document "${doc.title}" (${doc.category}) on brief v${briefResult.brief.currentVersion}`,
      metadata: {
        documentId: doc.documentId,
        category: doc.category,
        reviewedBriefVersion: briefResult.brief.currentVersion,
      },
      occurredAt: now,
    });

    return file;
  }

  async rejectCanonicalMutationAttempt(
    architectUserId: string,
    tenantId: string,
    projectId: string,
    attemptedTarget: string,
    now: Date = new Date()
  ): Promise<never> {
    await this.assertActiveAssignedProjectAccess(architectUserId, tenantId, projectId, now);

    await this.audits.record({
      tenantId,
      projectId,
      action: 'requirements_mutation_blocked',
      actorUserId: architectUserId,
      actorRole: 'architect',
      reason: `Blocked unauthorized architect attempt to mutate read-only canonical field/resource: ${attemptedTarget}`,
      occurredAt: now,
    });

    throw new SelectionDomainError(
      'Forbidden: architects cannot directly modify customer-approved requirements, ownership verification statuses, or customer approval statuses. Submit a clarification or correction request instead.',
      403,
      'READ_ONLY_CANONICAL_FIELD'
    );
  }

  private async assertActiveAssignedProjectAccess(
    architectUserId: string,
    tenantId: string,
    projectId: string,
    now: Date
  ): Promise<{ engagement: ProjectEngagementEntity; architectPermissions: string[] }> {
    const account = await this.accounts.getAccountById(architectUserId);
    if (!account || account.role !== 'architect' || account.status !== 'active') {
      throw new SelectionDomainError(
        'Active architect account required to review project requirements.',
        403,
        'ARCHITECT_ACCESS_REQUIRED'
      );
    }

    const architectPermissions = await this.membershipControl.getActivePermissions({
      tenantId,
      projectId,
      subject: architectUserId,
    });
    if (!architectPermissions.includes('project:read')) {
      await this.audits.record({
        tenantId,
        projectId,
        action: 'requirements_access_denied',
        actorUserId: architectUserId,
        actorRole: 'architect',
        reason: 'Missing active project membership with project:read permission.',
        occurredAt: now,
      });
      throw new SelectionDomainError(
        'Forbidden: valid active project membership is required.',
        403,
        'MEMBERSHIP_REQUIRED'
      );
    }

    const engagement = await this.engagements.findActiveByProject(tenantId, projectId);
    if (!engagement || engagement.status !== 'active') {
      await this.audits.record({
        tenantId,
        projectId,
        engagementId: engagement?.id,
        action: 'requirements_access_denied',
        actorUserId: architectUserId,
        actorRole: 'architect',
        reason: engagement
          ? `Engagement ${engagement.engagementCode} status is "${engagement.status}" (active engagement required).`
          : 'No active engagement found for this tenant/project scope.',
        occurredAt: now,
      });
      throw new SelectionDomainError(
        'Forbidden: project requirements review requires an active engagement.',
        403,
        'ENGAGEMENT_NOT_ACTIVE'
      );
    }

    if (engagement.architectUserId !== architectUserId) {
      await this.audits.record({
        tenantId,
        projectId,
        engagementId: engagement.id,
        action: 'requirements_access_denied',
        actorUserId: architectUserId,
        actorRole: 'architect',
        reason: 'Architect is not assigned to this project engagement.',
        occurredAt: now,
      });
      throw new SelectionDomainError(
        'Forbidden: you are not the assigned architect for this project.',
        403,
        'FORBIDDEN_PROJECT_ACCESS'
      );
    }

    return { engagement, architectPermissions };
  }

  private sanitizeBriefForArchitect(
    brief: CanonicalProjectBriefSnapshot,
    tenantId: string,
    projectId: string,
    architectPermissions: readonly string[]
  ): CanonicalProjectBriefSnapshot {
    return {
      ...brief,
      tenantId,
      projectId,
      ownershipReadiness: {
        ownershipType: brief.ownershipReadiness.ownershipType,
        verificationStatus: brief.ownershipReadiness.verificationStatus,
        coOwnersApplicable: Boolean(brief.ownershipReadiness.coOwnersApplicable),
        coOwnerCount: brief.ownershipReadiness.coOwnerCount,
        coOwnerVerificationStatus: brief.ownershipReadiness.coOwnerVerificationStatus,
        readinessSummary: brief.ownershipReadiness.readinessSummary,
      },
      supportingDocuments: (brief.supportingDocuments || []).map((doc) => {
        const requiredPerm = doc.requiredPermission || 'project:read';
        const permitted =
          Boolean(doc.accessibleToArchitect) && architectPermissions.includes(requiredPerm);
        return {
          documentId: doc.documentId,
          title: doc.title,
          category: doc.category,
          mimeType: doc.mimeType,
          sizeBytes: doc.sizeBytes,
          uploadedAt: doc.uploadedAt,
          requiredPermission: requiredPerm,
          accessibleToArchitect: permitted,
          downloadPath: permitted
            ? `/api/v1/architect/tenants/${tenantId}/projects/${projectId}/requirements-review/documents/${doc.documentId}/download`
            : undefined,
        };
      }),
    };
  }
}

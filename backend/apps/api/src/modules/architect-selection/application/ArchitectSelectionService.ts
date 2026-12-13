import crypto from 'node:crypto';
import { SelectionDomainError } from '../domain/errors.js';
import type {
  ArchitectEligibilityPort,
  CanonicalProjectIntegrationPort,
  EngagementOfferRepository,
  ProjectEngagementRepository,
  ProjectMembershipControlPort,
  ProjectRequestRepository,
  ReplacementRequestRepository,
  RequestDocumentStorage,
  RequirementsReviewObservationRepository,
  SelectionAccountPort,
  SelectionAuditRepository,
  SelectionNotificationRepository,
} from '../domain/ports.js';
import type {
  ArchitectEligibilityCheckSnapshot,
  CustomerDisclosure,
  EligibleArchitectCandidate,
  EngagementOfferEntity,
  ProfessionalFeeProposal,
  ProjectBudgetInfo,
  ProjectEngagementDetailView,
  ProjectEngagementEntity,
  ProjectEngagementStatus,
  ProjectRequestDetailView,
  ProjectRequestEntity,
  ProjectRequestStatus,
  ReplacementAssignmentView,
  ReplacementRequestEntity,
  ReplacementRequestStatus,
  ReplacementRequestType,
  RequirementsReviewObservationEntity,
  SelectionNotificationEntity,
} from '../domain/types.js';

export interface CreateProjectRequestInput {
  architectUserId: string;
  customerProjectId?: string;
  tenantId?: string;
  projectId?: string;
  projectName?: string;
  location?: string;
  propertyType?: string;
  requirements?: string;
  scope?: string;
  budget?: ProjectBudgetInfo;
  expectedTimeline?: string;
  expiresAt?: string;
  customerDisclosure?: Partial<CustomerDisclosure>;
}

export interface RespondClarificationInput {
  observationId?: string;
  message: string;
  revisions?: Record<string, unknown>;
}

export interface SubmitEngagementOfferInput {
  projectReference: string;
  proposedServiceScope: string;
  professionalFee: ProfessionalFeeProposal;
  estimatedDuration: string;
  deliverables: string[];
  engagementTerms: string;
  validUntil: string;
  additionalRemarks?: string;
}

export interface CreateReplacementRequestInput {
  requestType: ReplacementRequestType;
  reason: string;
  proposedReplacementArchitectUserId?: string;
}

export interface DecideReplacementRequestInput {
  decision: 'approved' | 'rejected';
  notes?: string;
}

export interface AcceptReplacementAssignmentInput {
  acceptedTermsConfirmed: boolean;
  notes?: string;
}

const ARCHITECT_PROJECT_PERMISSIONS = [
  'project:read',
  'project:engagement:read',
  'project:deliverables:read',
];

const CUSTOMER_PROJECT_PERMISSIONS = [
  'project:read',
  'project:customer:manage',
];

function buildReferenceCode(prefix: string): string {
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  const year = new Date().getUTCFullYear();
  return `${prefix}-${year}-${random}`;
}

export class ArchitectSelectionService {
  private readonly architectCapacityLocks = new Map<string, Promise<void>>();

  constructor(
    private readonly accounts: SelectionAccountPort,
    private readonly eligibilityPort: ArchitectEligibilityPort,
    private readonly membershipControl: ProjectMembershipControlPort,
    private readonly requests: ProjectRequestRepository,
    private readonly offers: EngagementOfferRepository,
    private readonly engagements: ProjectEngagementRepository,
    private readonly replacements: ReplacementRequestRepository,
    private readonly audits: SelectionAuditRepository,
    private readonly notifications: SelectionNotificationRepository,
    private readonly storage: RequestDocumentStorage,
    private readonly canonicalIntegration?: CanonicalProjectIntegrationPort,
    private readonly observationsRepo?: RequirementsReviewObservationRepository
  ) {}

  // ---- Discovery & Dashboard Integration ----

  async listEligibleArchitects(now: Date = new Date()): Promise<EligibleArchitectCandidate[]> {
    return this.eligibilityPort.listEligibleArchitects(now);
  }

  async getDashboardSummaryForArchitect(
    architectUserId: string,
    now: Date = new Date()
  ): Promise<{
    pendingProjectRequestsCount: number;
    assignedActiveProjectsCount: number;
  }> {
    const architectRequests = await this.requests.listByArchitect(architectUserId);
    for (const req of architectRequests) {
      await this.syncRequestExpiry(req, now);
    }
    const [pendingProjectRequestsCount, assignedActiveProjectsCount] = await Promise.all([
      this.requests.countByArchitectAndStatus(architectUserId, 'pending'),
      this.engagements.countActiveByArchitect(architectUserId),
    ]);
    return {
      pendingProjectRequestsCount,
      assignedActiveProjectsCount,
    };
  }

  // ---- Customer: Send & Manage Project Requests ----

  async createProjectRequest(
    customerUserId: string,
    input: CreateProjectRequestInput,
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView> {
    const customer = await this.requireActiveCustomer(customerUserId);
    if (input.architectUserId === customerUserId) {
      throw new SelectionDomainError(
        'Cannot send a project request to your own account.',
        400,
        'INVALID_ARCHITECT_TARGET'
      );
    }

    const archCheck = await this.validateArchitectReadyForEngagement(
      input.architectUserId,
      undefined,
      undefined,
      now
    );

    let tenantId = input.tenantId?.trim() || crypto.randomUUID();
    let projectId = input.projectId?.trim() || crypto.randomUUID();
    let customerProjectId: string | undefined;
    let projectName = input.projectName?.trim() || '';
    let location = input.location?.trim() || '';
    let propertyType = input.propertyType?.trim() || '';
    let requirements = input.requirements?.trim() || '';
    let scope = input.scope?.trim() || '';
    let budget: ProjectBudgetInfo = input.budget ?? { currency: 'INR' };
    let expectedTimeline = input.expectedTimeline?.trim() || '';

    if (input.customerProjectId?.trim()) {
      if (!this.canonicalIntegration) {
        throw new SelectionDomainError(
          'Canonical project integration is unavailable.',
          503,
          'R01_PROJECT_REQUIREMENTS_UNAVAILABLE'
        );
      }
      const binding = await this.canonicalIntegration.bindOrResolveProjectScope({
        customerUserId,
        customerProjectId: input.customerProjectId.trim(),
        preferredTenantId: input.tenantId?.trim() || undefined,
        preferredProjectId: input.projectId?.trim() || undefined,
      });
      tenantId = binding.tenantId;
      projectId = binding.projectId;
      customerProjectId = binding.customerProjectId;
      projectName = projectName || binding.projectName;
      location = location || binding.location;
      propertyType = propertyType || binding.propertyType;
      requirements = requirements || binding.requirementsSummary;
      scope = scope || binding.scopeSummary;
      budget = input.budget ?? binding.budget;
      expectedTimeline = expectedTimeline || binding.expectedTimeline;
    }

    if (
      !projectName ||
      !location ||
      !propertyType ||
      !requirements ||
      !scope ||
      !expectedTimeline
    ) {
      throw new SelectionDomainError(
        'Project name, location, propertyType, requirements, scope, and expectedTimeline are required.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const existingActiveEngagement = await this.engagements.findActiveByProject(
      tenantId,
      projectId
    );
    if (existingActiveEngagement) {
      throw new SelectionDomainError(
        'This project already has an active confirmed architect engagement.',
        409,
        'DUPLICATE_ACTIVE_ENGAGEMENT'
      );
    }

    const existingOpen = await this.requests.findOpenRequestForProjectAndArchitect(
      tenantId,
      projectId,
      input.architectUserId
    );
    if (existingOpen) {
      throw new SelectionDomainError(
        'An open project request for this project and architect already exists.',
        409,
        'DUPLICATE_OPEN_REQUEST'
      );
    }

    let expiresAt: Date | undefined;
    if (input.expiresAt?.trim()) {
      const parsed = new Date(input.expiresAt.trim());
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= now.getTime()) {
        throw new SelectionDomainError(
          'Request expiration date must be a valid future date.',
          400,
          'INVALID_EXPIRY_DATE'
        );
      }
      expiresAt = parsed;
    }

    const discloseContact = Boolean(input.customerDisclosure?.discloseContactDetails);
    const created = await this.requests.create({
      referenceCode: buildReferenceCode('PRJ-REQ'),
      tenantId,
      projectId,
      customerProjectId,
      customerUserId,
      architectUserId: input.architectUserId,
      projectName,
      location,
      propertyType,
      requirements,
      scope,
      budget: {
        minAmount: budget.minAmount,
        maxAmount: budget.maxAmount,
        currency: (budget.currency || 'INR').trim().toUpperCase(),
        notes: budget.notes?.trim() || undefined,
      },
      expectedTimeline,
      customerDisclosure: {
        displayName: input.customerDisclosure?.displayName?.trim() || customer.name,
        companyOrHousehold: input.customerDisclosure?.companyOrHousehold?.trim() || undefined,
        contactEmail: discloseContact
          ? input.customerDisclosure?.contactEmail?.trim() || customer.email
          : undefined,
        contactPhone: discloseContact
          ? input.customerDisclosure?.contactPhone?.trim() || customer.mobileNumber
          : undefined,
        discloseContactDetails: discloseContact,
      },
      attachments: [],
      status: 'pending',
      expiresAt,
      latestOfferVersion: 0,
    });

    await this.audits.record({
      tenantId,
      projectId,
      requestId: created.id,
      action: 'request_created',
      actorUserId: customerUserId,
      actorRole: customer.role,
      notes: `Sent project request ${created.referenceCode} to ${archCheck.account.name}`,
      metadata: customerProjectId ? { customerProjectId } : undefined,
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: input.architectUserId,
      recipientRole: 'architect',
      type: 'PROJECT_REQUEST_RECEIVED',
      title: `New project request: ${created.projectName}`,
      message: `${created.customerDisclosure.displayName} sent a project request (${created.referenceCode}) for ${created.location}.`,
      metadata: {
        requestId: created.id,
        referenceCode: created.referenceCode,
        projectId: created.projectId,
      },
    });

    return this.buildRequestDetailView(created, customerUserId, 'client');
  }

  async uploadRequestAttachment(
    customerUserId: string,
    requestId: string,
    input: {
      title: string;
      originalFileName: string;
      declaredMimeType: string;
      buffer: Buffer;
    },
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the owning customer can attach documents to this project request.',
        403,
        'FORBIDDEN_REQUEST_ACCESS'
      );
    }
    const synced = await this.syncRequestExpiry(req, now);
    if (synced.status === 'declined' || synced.status === 'withdrawn' || synced.status === 'expired') {
      throw new SelectionDomainError(
        `Cannot upload documents to a ${synced.status} project request.`,
        409,
        'INVALID_REQUEST_STATE'
      );
    }

    const stored = await this.storage.saveFile({
      ownerUserId: customerUserId,
      originalFileName: input.originalFileName,
      declaredMimeType: input.declaredMimeType,
      buffer: input.buffer,
    });

    const attachment = {
      id: crypto.randomUUID(),
      title: input.title.trim(),
      originalFileName: input.originalFileName,
      storageKey: stored.storageKey,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      sha256: stored.sha256,
      uploadedBy: customerUserId,
      uploadedAt: now,
    };

    const updated = (await this.requests.appendAttachment(requestId, attachment)) ?? synced;

    await this.audits.record({
      tenantId: updated.tenantId,
      projectId: updated.projectId,
      requestId: updated.id,
      action: 'request_attachment_uploaded',
      actorUserId: customerUserId,
      actorRole: customer.role,
      metadata: {
        attachmentId: attachment.id,
        title: attachment.title,
        mimeType: attachment.mimeType,
      },
      occurredAt: now,
    });

    return this.buildRequestDetailView(updated, customerUserId, 'client');
  }

  async downloadRequestAttachment(
    requesterId: string,
    requesterRole: string,
    requestId: string,
    attachmentId: string
  ): Promise<{
    attachment: ProjectRequestEntity['attachments'][number];
    buffer: Buffer;
  }> {
    const req = await this.requireRequest(requestId);
    const isAuthorized =
      requesterRole === 'admin' ||
      req.customerUserId === requesterId ||
      req.architectUserId === requesterId;
    if (!isAuthorized) {
      throw new SelectionDomainError(
        'Forbidden: you do not have access to this project request document.',
        403,
        'FORBIDDEN_REQUEST_ACCESS'
      );
    }

    const attachment = req.attachments.find((a) => a.id === attachmentId);
    if (!attachment) {
      throw new SelectionDomainError('Attachment not found.', 404, 'ATTACHMENT_NOT_FOUND');
    }

    const buffer = await this.storage.readFile(attachment.storageKey);
    return { attachment, buffer };
  }

  async listCustomerProjectRequests(
    customerUserId: string,
    filter?: { status?: ProjectRequestStatus; search?: string },
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView[]> {
    await this.requireActiveCustomer(customerUserId);
    const rawList = await this.requests.listByCustomer(customerUserId, {
      search: filter?.search,
    });
    const views: ProjectRequestDetailView[] = [];
    for (const req of rawList) {
      const synced = await this.syncRequestExpiry(req, now);
      if (filter?.status && synced.status !== filter.status) continue;
      views.push(await this.buildRequestDetailView(synced, customerUserId, 'client'));
    }
    return views;
  }

  async getCustomerProjectRequestDetail(
    customerUserId: string,
    requestId: string,
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView> {
    await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: cannot access another customer\'s project request.',
        403,
        'FORBIDDEN_REQUEST_ACCESS'
      );
    }
    const synced = await this.syncRequestExpiry(req, now);
    return this.buildRequestDetailView(synced, customerUserId, 'client');
  }

  async withdrawProjectRequest(
    customerUserId: string,
    requestId: string,
    reason?: string,
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the owning customer can withdraw this project request.',
        403,
        'FORBIDDEN_REQUEST_ACCESS'
      );
    }
    const synced = await this.syncRequestExpiry(req, now);
    if (synced.engagementId) {
      throw new SelectionDomainError(
        'Cannot withdraw a project request after an engagement has been confirmed.',
        409,
        'ENGAGEMENT_ALREADY_CONFIRMED'
      );
    }
    const transitioned = await this.requests.atomicTransitionStatus(
      requestId,
      ['pending', 'accepted'],
      {
        status: 'withdrawn',
        withdrawnReason: reason?.trim() || 'Withdrawn by customer',
        withdrawnAt: now,
      }
    );
    if (!transitioned) {
      throw new SelectionDomainError(
        `Project request cannot be withdrawn from status "${synced.status}".`,
        409,
        'INVALID_REQUEST_STATE'
      );
    }

    await this.offers.supersedeOpenOffersForRequest(requestId, now);

    await this.audits.record({
      tenantId: transitioned.tenantId,
      projectId: transitioned.projectId,
      requestId: transitioned.id,
      action: 'request_withdrawn',
      actorUserId: customerUserId,
      actorRole: customer.role,
      reason: transitioned.withdrawnReason,
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: transitioned.architectUserId,
      recipientRole: 'architect',
      type: 'PROJECT_REQUEST_WITHDRAWN',
      title: `Project request withdrawn: ${transitioned.projectName}`,
      message: `Customer withdrew request ${transitioned.referenceCode}. Reason: ${transitioned.withdrawnReason}`,
      metadata: { requestId: transitioned.id, referenceCode: transitioned.referenceCode },
    });

    return this.buildRequestDetailView(transitioned, customerUserId, 'client');
  }

  // ---- Architect: List, View, Accept, Decline, & Submit Offers ----

  async listArchitectProjectRequests(
    architectUserId: string,
    filter?: { status?: ProjectRequestStatus; search?: string },
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView[]> {
    await this.requireArchitectAccount(architectUserId);
    const rawList = await this.requests.listByArchitect(architectUserId, {
      search: filter?.search,
    });
    const views: ProjectRequestDetailView[] = [];
    for (const req of rawList) {
      const synced = await this.syncRequestExpiry(req, now);
      if (filter?.status && synced.status !== filter.status) continue;
      views.push(await this.buildRequestDetailView(synced, architectUserId, 'architect'));
    }
    return views;
  }

  async getArchitectProjectRequestDetail(
    architectUserId: string,
    requestId: string,
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView> {
    await this.requireArchitectAccount(architectUserId);
    const req = await this.requireRequest(requestId);
    if (req.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        'Forbidden: you cannot access project requests assigned to another architect.',
        403,
        'FORBIDDEN_REQUEST_ACCESS'
      );
    }
    const synced = await this.syncRequestExpiry(req, now);
    return this.buildRequestDetailView(synced, architectUserId, 'architect');
  }

  async acceptProjectRequest(
    architectUserId: string,
    requestId: string,
    note?: string,
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView> {
    const req = await this.requireRequest(requestId);
    if (req.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        'Forbidden: you cannot accept another architect\'s project request.',
        403,
        'FORBIDDEN_REQUEST_ACCESS'
      );
    }
    const synced = await this.syncRequestExpiry(req, now);
    if (synced.status !== 'pending') {
      throw new SelectionDomainError(
        `Project request cannot be accepted from status "${synced.status}".`,
        409,
        'INVALID_REQUEST_STATE'
      );
    }

    await this.validateArchitectReadyForEngagement(
      architectUserId,
      synced.tenantId,
      synced.projectId,
      now
    );

    const transitioned = await this.requests.atomicTransitionStatus(requestId, ['pending'], {
      status: 'accepted',
      architectResponseNote: note?.trim() || undefined,
      respondedAt: now,
    });
    if (!transitioned) {
      throw new SelectionDomainError(
        'Project request status changed concurrently; please refresh.',
        409,
        'CONCURRENT_REQUEST_CONFLICT'
      );
    }

    await this.audits.record({
      tenantId: transitioned.tenantId,
      projectId: transitioned.projectId,
      requestId: transitioned.id,
      action: 'request_accepted',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: note?.trim() || 'Architect accepted project request and may now submit an engagement offer.',
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: transitioned.customerUserId,
      recipientRole: 'client',
      type: 'PROJECT_REQUEST_ACCEPTED',
      title: `Architect accepted request: ${transitioned.projectName}`,
      message: `Your project request ${transitioned.referenceCode} was accepted. The architect can now submit an engagement offer for your review.`,
      metadata: {
        requestId: transitioned.id,
        referenceCode: transitioned.referenceCode,
      },
    });

    return this.buildRequestDetailView(transitioned, architectUserId, 'architect');
  }

  async declineProjectRequest(
    architectUserId: string,
    requestId: string,
    reason: string,
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView> {
    await this.requireArchitectAccount(architectUserId);
    const req = await this.requireRequest(requestId);
    if (req.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        'Forbidden: you cannot decline another architect\'s project request.',
        403,
        'FORBIDDEN_REQUEST_ACCESS'
      );
    }
    const trimmedReason = reason?.trim();
    if (!trimmedReason || trimmedReason.length < 5) {
      throw new SelectionDomainError(
        'A mandatory reason of at least 5 characters is required when declining a project request.',
        400,
        'DECLINE_REASON_REQUIRED'
      );
    }

    const synced = await this.syncRequestExpiry(req, now);
    const transitioned = await this.requests.atomicTransitionStatus(requestId, ['pending'], {
      status: 'declined',
      declineReason: trimmedReason,
      respondedAt: now,
    });
    if (!transitioned) {
      throw new SelectionDomainError(
        `Project request cannot be declined from status "${synced.status}".`,
        409,
        'INVALID_REQUEST_STATE'
      );
    }

    await this.audits.record({
      tenantId: transitioned.tenantId,
      projectId: transitioned.projectId,
      requestId: transitioned.id,
      action: 'request_declined',
      actorUserId: architectUserId,
      actorRole: 'architect',
      reason: trimmedReason,
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: transitioned.customerUserId,
      recipientRole: 'client',
      type: 'PROJECT_REQUEST_DECLINED',
      title: `Project request declined: ${transitioned.projectName}`,
      message: `Architect declined request ${transitioned.referenceCode}. Reason: ${trimmedReason}`,
      metadata: {
        requestId: transitioned.id,
        referenceCode: transitioned.referenceCode,
        reason: trimmedReason,
      },
    });

    return this.buildRequestDetailView(transitioned, architectUserId, 'architect');
  }

  async submitEngagementOffer(
    architectUserId: string,
    requestId: string,
    input: SubmitEngagementOfferInput,
    now: Date = new Date()
  ): Promise<{ offer: EngagementOfferEntity; detail: ProjectRequestDetailView }> {
    const req = await this.requireRequest(requestId);
    if (req.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        'Forbidden: you cannot submit an engagement offer for another architect\'s request.',
        403,
        'FORBIDDEN_REQUEST_ACCESS'
      );
    }
    const synced = await this.syncRequestExpiry(req, now);
    if (synced.engagementId) {
      throw new SelectionDomainError(
        'An engagement is already confirmed for this project request.',
        409,
        'ENGAGEMENT_ALREADY_CONFIRMED'
      );
    }
    if (synced.status !== 'accepted') {
      throw new SelectionDomainError(
        `Architect must accept the project request before submitting an engagement offer (current status: "${synced.status}").`,
        409,
        'INVALID_REQUEST_STATE'
      );
    }

    await this.validateArchitectReadyForEngagement(
      architectUserId,
      synced.tenantId,
      synced.projectId,
      now
    );

    const validUntil = new Date(input.validUntil);
    if (Number.isNaN(validUntil.getTime()) || validUntil.getTime() <= now.getTime()) {
      throw new SelectionDomainError(
        'Offer validity date must be a valid future date.',
        400,
        'INVALID_OFFER_VALIDITY'
      );
    }

    const deliverables = input.deliverables.map((d) => d.trim()).filter(Boolean);
    if (deliverables.length === 0) {
      throw new SelectionDomainError(
        'At least one deliverable must be specified in the engagement offer.',
        400,
        'VALIDATION_ERROR'
      );
    }

    await this.offers.supersedeOpenOffersForRequest(synced.id, now);
    const nextVersion = synced.latestOfferVersion + 1;
    const isRevision = synced.latestOfferVersion > 0;

    const offer = await this.offers.create({
      requestId: synced.id,
      tenantId: synced.tenantId,
      projectId: synced.projectId,
      architectUserId,
      customerUserId: synced.customerUserId,
      versionNumber: nextVersion,
      projectReference: input.projectReference.trim(),
      proposedServiceScope: input.proposedServiceScope.trim(),
      professionalFee: {
        applicable: Boolean(input.professionalFee.applicable),
        amount: input.professionalFee.applicable ? input.professionalFee.amount : undefined,
        currency: input.professionalFee.applicable
          ? (input.professionalFee.currency || 'INR').trim().toUpperCase()
          : undefined,
        feeStructure: input.professionalFee.applicable
          ? input.professionalFee.feeStructure
          : undefined,
        feeNotes: input.professionalFee.feeNotes?.trim() || undefined,
      },
      estimatedDuration: input.estimatedDuration.trim(),
      deliverables,
      engagementTerms: input.engagementTerms.trim(),
      validUntil,
      additionalRemarks: input.additionalRemarks?.trim() || undefined,
      status: 'pending_customer_review',
      submittedAt: now,
    });

    const updatedReq =
      (await this.requests.updateById(synced.id, {
        latestOfferVersion: nextVersion,
        activeOfferId: offer.id,
      })) ?? synced;

    await this.audits.record({
      tenantId: synced.tenantId,
      projectId: synced.projectId,
      requestId: synced.id,
      offerId: offer.id,
      action: isRevision ? 'offer_revised' : 'offer_submitted',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Submitted engagement offer version #${nextVersion} (${offer.projectReference})`,
      metadata: { versionNumber: nextVersion },
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: synced.customerUserId,
      recipientRole: 'client',
      type: 'ENGAGEMENT_OFFER_SUBMITTED',
      title: isRevision
        ? `Revised engagement offer v${nextVersion}: ${synced.projectName}`
        : `Engagement offer received: ${synced.projectName}`,
      message: `Architect submitted engagement offer v${nextVersion} for ${synced.referenceCode}. Please review and accept or request revisions before ${validUntil.toISOString().slice(0, 10)}.`,
      metadata: {
        requestId: synced.id,
        offerId: offer.id,
        versionNumber: nextVersion,
      },
    });

    const detail = await this.buildRequestDetailView(updatedReq, architectUserId, 'architect');
    return { offer, detail };
  }

  async withdrawEngagementOffer(
    architectUserId: string,
    requestId: string,
    offerId: string,
    reason?: string,
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView> {
    await this.requireArchitectAccount(architectUserId);
    const req = await this.requireRequest(requestId);
    if (req.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        'Forbidden: you cannot withdraw another architect\'s offer.',
        403,
        'FORBIDDEN_REQUEST_ACCESS'
      );
    }
    const offer = await this.requireOffer(offerId, requestId);
    const transitioned = await this.offers.atomicTransitionStatus(
      offer.id,
      ['pending_customer_review', 'revision_requested'],
      {
        status: 'withdrawn',
        withdrawnAt: now,
      }
    );
    if (!transitioned) {
      throw new SelectionDomainError(
        `Offer v${offer.versionNumber} cannot be withdrawn from status "${offer.status}".`,
        409,
        'INVALID_OFFER_STATE'
      );
    }

    await this.audits.record({
      tenantId: req.tenantId,
      projectId: req.projectId,
      requestId: req.id,
      offerId: offer.id,
      action: 'offer_withdrawn',
      actorUserId: architectUserId,
      actorRole: 'architect',
      reason: reason?.trim() || 'Withdrawn by architect',
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: req.customerUserId,
      recipientRole: 'client',
      type: 'ENGAGEMENT_OFFER_WITHDRAWN',
      title: `Engagement offer v${offer.versionNumber} withdrawn`,
      message: `Architect withdrew offer v${offer.versionNumber} for ${req.referenceCode}.`,
      metadata: { requestId: req.id, offerId: offer.id, versionNumber: offer.versionNumber },
    });

    return this.buildRequestDetailView(req, architectUserId, 'architect');
  }

  // ---- Customer: Review, Reject, Request Revision, & Mutual Acceptance ----

  async rejectEngagementOffer(
    customerUserId: string,
    requestId: string,
    offerId: string,
    feedback: string,
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the owning customer can respond to this engagement offer.',
        403,
        'FORBIDDEN_CUSTOMER_ACTION'
      );
    }
    const trimmed = feedback?.trim();
    if (!trimmed || trimmed.length < 5) {
      throw new SelectionDomainError(
        'Please provide a reason or feedback of at least 5 characters.',
        400,
        'FEEDBACK_REQUIRED'
      );
    }
    const offer = await this.requireOffer(offerId, requestId);
    const transitioned = await this.offers.atomicTransitionStatus(
      offer.id,
      ['pending_customer_review'],
      {
        status: 'rejected',
        customerFeedback: trimmed,
        respondedAt: now,
      }
    );
    if (!transitioned) {
      throw new SelectionDomainError(
        `Offer v${offer.versionNumber} cannot be rejected from status "${offer.status}".`,
        409,
        'INVALID_OFFER_STATE'
      );
    }

    await this.audits.record({
      tenantId: req.tenantId,
      projectId: req.projectId,
      requestId: req.id,
      offerId: offer.id,
      action: 'offer_rejected',
      actorUserId: customerUserId,
      actorRole: customer.role,
      reason: trimmed,
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: req.architectUserId,
      recipientRole: 'architect',
      type: 'ENGAGEMENT_OFFER_REJECTED',
      title: `Engagement offer v${offer.versionNumber} rejected`,
      message: `Customer rejected offer v${offer.versionNumber} for ${req.referenceCode}. Feedback: ${trimmed}`,
      metadata: { requestId: req.id, offerId: offer.id, feedback: trimmed },
    });

    return this.buildRequestDetailView(req, customerUserId, 'client');
  }

  async requestOfferRevision(
    customerUserId: string,
    requestId: string,
    offerId: string,
    feedback: string,
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the owning customer can request offer revisions.',
        403,
        'FORBIDDEN_CUSTOMER_ACTION'
      );
    }
    const trimmed = feedback?.trim();
    if (!trimmed || trimmed.length < 5) {
      throw new SelectionDomainError(
        'Please provide revision feedback of at least 5 characters.',
        400,
        'FEEDBACK_REQUIRED'
      );
    }
    const offer = await this.requireOffer(offerId, requestId);
    const transitioned = await this.offers.atomicTransitionStatus(
      offer.id,
      ['pending_customer_review'],
      {
        status: 'revision_requested',
        customerFeedback: trimmed,
        respondedAt: now,
      }
    );
    if (!transitioned) {
      throw new SelectionDomainError(
        `Offer v${offer.versionNumber} cannot receive a revision request from status "${offer.status}".`,
        409,
        'INVALID_OFFER_STATE'
      );
    }

    await this.audits.record({
      tenantId: req.tenantId,
      projectId: req.projectId,
      requestId: req.id,
      offerId: offer.id,
      action: 'offer_revision_requested',
      actorUserId: customerUserId,
      actorRole: customer.role,
      notes: trimmed,
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: req.architectUserId,
      recipientRole: 'architect',
      type: 'ENGAGEMENT_OFFER_REVISION_REQUESTED',
      title: `Offer revision requested: ${req.projectName}`,
      message: `Customer requested revisions to offer v${offer.versionNumber} (${req.referenceCode}): ${trimmed}`,
      metadata: { requestId: req.id, offerId: offer.id, feedback: trimmed },
    });

    return this.buildRequestDetailView(req, customerUserId, 'client');
  }

  async acceptEngagementOffer(
    customerUserId: string,
    requestId: string,
    offerId: string,
    now: Date = new Date()
  ): Promise<{ engagement: ProjectEngagementEntity; detail: ProjectRequestDetailView }> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);

    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the owning customer can accept an engagement offer.',
        403,
        'FORBIDDEN_CUSTOMER_ACTION'
      );
    }

    const syncedReq = await this.syncRequestExpiry(req, now);
    if (syncedReq.status !== 'accepted') {
      throw new SelectionDomainError(
        `Cannot confirm engagement when project request status is "${syncedReq.status}".`,
        409,
        'INVALID_REQUEST_STATE'
      );
    }
    if (syncedReq.engagementId) {
      throw new SelectionDomainError(
        'An active engagement has already been confirmed for this project request.',
        409,
        'DUPLICATE_ACTIVE_ENGAGEMENT'
      );
    }

    const offer = await this.requireOffer(offerId, requestId);

    // Reject superseded / non-current versions explicitly
    if (offer.status === 'superseded' || offer.versionNumber !== syncedReq.latestOfferVersion) {
      throw new SelectionDomainError(
        `Offer v${offer.versionNumber} has been superseded and cannot be accepted.`,
        409,
        'OFFER_SUPERSEDED'
      );
    }

    // Check offer expiry before transitioning
    if (offer.status === 'expired' || offer.validUntil.getTime() < now.getTime()) {
      if (offer.status === 'pending_customer_review') {
        await this.offers.atomicTransitionStatus(offer.id, ['pending_customer_review'], {
          status: 'expired',
        });
        await this.audits.record({
          tenantId: syncedReq.tenantId,
          projectId: syncedReq.projectId,
          requestId: syncedReq.id,
          offerId: offer.id,
          action: 'offer_expired',
          actorUserId: 'system',
          actorRole: 'system',
          notes: `Offer v${offer.versionNumber} expired on ${offer.validUntil.toISOString()}`,
          occurredAt: now,
        });
      }
      throw new SelectionDomainError(
        `Offer v${offer.versionNumber} has expired and cannot be accepted.`,
        409,
        'OFFER_EXPIRED'
      );
    }

    // Re-validate architect eligibility, expiry, policy, availability & project conflicts at confirmation time
    const archCheck = await this.validateArchitectReadyForEngagement(
      syncedReq.architectUserId,
      syncedReq.tenantId,
      syncedReq.projectId,
      now
    );

    // Atomic conditional transition on offer to prevent concurrent duplicate acceptance
    const acceptedOffer = await this.offers.atomicTransitionStatus(
      offer.id,
      ['pending_customer_review'],
      {
        status: 'accepted',
        respondedAt: now,
      }
    );
    if (!acceptedOffer) {
      throw new SelectionDomainError(
        'This engagement offer is no longer pending review or was already processed concurrently.',
        409,
        'CONCURRENT_ACCEPTANCE_CONFLICT'
      );
    }

    return this.withArchitectCapacityLock(syncedReq.architectUserId, async () => {
      let createdEngagement: ProjectEngagementEntity | null = null;
      let architectMembershipGranted = false;
      let customerMembershipGranted = false;
      let requestLinked = false;
      let customerHadPriorAccess = false;

      try {
        const existingProjectEngagement = await this.engagements.findActiveByProject(
          syncedReq.tenantId,
          syncedReq.projectId
        );
        if (existingProjectEngagement) {
          throw new SelectionDomainError(
            'Project already has an active architect engagement.',
            409,
            'DUPLICATE_ACTIVE_ENGAGEMENT'
          );
        }

        // Re-verify active capacity inside lock prior to creating engagement
        await this.assertArchitectCapacityAvailable(
          syncedReq.architectUserId,
          archCheck.availability.maxConcurrentProjects
        );

        createdEngagement = await this.engagements.create({
          engagementCode: buildReferenceCode('ENG'),
          requestId: syncedReq.id,
          offerId: acceptedOffer.id,
          offerVersion: acceptedOffer.versionNumber,
          tenantId: syncedReq.tenantId,
          projectId: syncedReq.projectId,
          customerUserId: syncedReq.customerUserId,
          architectUserId: syncedReq.architectUserId,
          projectName: syncedReq.projectName,
          location: syncedReq.location,
          propertyType: syncedReq.propertyType,
          agreedScope: acceptedOffer.proposedServiceScope,
          agreedFee: acceptedOffer.professionalFee,
          agreedDeliverables: acceptedOffer.deliverables,
          agreedTerms: acceptedOffer.engagementTerms,
          estimatedDuration: acceptedOffer.estimatedDuration,
          status: 'active',
          confirmedAt: now,
        });

        // Post-insert deterministic slot guard protects across concurrent / multi-instance races
        await this.enforcePostCreateCapacitySlot(
          syncedReq.architectUserId,
          createdEngagement.id,
          archCheck.availability.maxConcurrentProjects
        );

        customerHadPriorAccess = await this.membershipControl.hasActivePermission({
          tenantId: syncedReq.tenantId,
          projectId: syncedReq.projectId,
          subject: syncedReq.customerUserId,
          permission: 'project:read',
        });

        await this.membershipControl.grantMembership({
          tenantId: syncedReq.tenantId,
          projectId: syncedReq.projectId,
          subject: syncedReq.architectUserId,
          permissions: ARCHITECT_PROJECT_PERMISSIONS,
        });
        architectMembershipGranted = true;

        await this.membershipControl.grantMembership({
          tenantId: syncedReq.tenantId,
          projectId: syncedReq.projectId,
          subject: syncedReq.customerUserId,
          permissions: CUSTOMER_PROJECT_PERMISSIONS,
        });
        customerMembershipGranted = true;

        const updatedReq = await this.requests.updateById(syncedReq.id, {
          engagementId: createdEngagement.id,
        });
        requestLinked = Boolean(updatedReq);

        await this.audits.record({
          tenantId: syncedReq.tenantId,
          projectId: syncedReq.projectId,
          requestId: syncedReq.id,
          offerId: acceptedOffer.id,
          engagementId: createdEngagement.id,
          action: 'offer_accepted',
          actorUserId: customerUserId,
          actorRole: customer.role,
          notes: `Customer accepted engagement offer v${acceptedOffer.versionNumber}`,
          occurredAt: now,
        });

        await this.audits.record({
          tenantId: syncedReq.tenantId,
          projectId: syncedReq.projectId,
          requestId: syncedReq.id,
          offerId: acceptedOffer.id,
          engagementId: createdEngagement.id,
          action: 'engagement_confirmed',
          actorUserId: customerUserId,
          actorRole: customer.role,
          notes: `Mutual engagement ${createdEngagement.engagementCode} confirmed.`,
          occurredAt: now,
        });

        await this.audits.record({
          tenantId: syncedReq.tenantId,
          projectId: syncedReq.projectId,
          engagementId: createdEngagement.id,
          action: 'membership_granted',
          actorUserId: 'system',
          actorRole: 'system',
          metadata: {
            architectUserId: syncedReq.architectUserId,
            customerUserId: syncedReq.customerUserId,
            permissions: ARCHITECT_PROJECT_PERMISSIONS,
          },
          occurredAt: now,
        });

        await Promise.all([
          this.notifications.create({
            recipientUserId: syncedReq.architectUserId,
            recipientRole: 'architect',
            type: 'ENGAGEMENT_CONFIRMED',
            title: `Engagement confirmed: ${syncedReq.projectName}`,
            message: `Customer accepted offer v${acceptedOffer.versionNumber}. Engagement ${createdEngagement.engagementCode} is now active and project access has been granted.`,
            metadata: {
              engagementId: createdEngagement.id,
              engagementCode: createdEngagement.engagementCode,
              projectId: syncedReq.projectId,
            },
          }),
          this.notifications.create({
            recipientUserId: syncedReq.customerUserId,
            recipientRole: 'client',
            type: 'ENGAGEMENT_CONFIRMED',
            title: `Architect assigned: ${syncedReq.projectName}`,
            message: `Your engagement ${createdEngagement.engagementCode} is confirmed.`,
            metadata: {
              engagementId: createdEngagement.id,
              engagementCode: createdEngagement.engagementCode,
              projectId: syncedReq.projectId,
            },
          }),
        ]);

        if (this.canonicalIntegration) {
          await this.canonicalIntegration
            .syncSelectedArchitect({
              tenantId: syncedReq.tenantId,
              projectId: syncedReq.projectId,
              architectUserId: syncedReq.architectUserId,
            })
            .catch(() => false);
        }

        const detail = await this.buildRequestDetailView(
          updatedReq ?? syncedReq,
          customerUserId,
          'client'
        );
        return { engagement: createdEngagement, detail };
      } catch (err) {
        // Airtight compensating rollback if engagement creation, capacity check, or membership grant failed
        if (requestLinked) {
          await this.requests
            .updateById(syncedReq.id, { engagementId: undefined })
            .catch(() => undefined);
        }
        if (customerMembershipGranted && !customerHadPriorAccess) {
          await this.membershipControl
            .removeMembership({
              tenantId: syncedReq.tenantId,
              projectId: syncedReq.projectId,
              subject: syncedReq.customerUserId,
            })
            .catch(() => undefined);
        }
        if (architectMembershipGranted || createdEngagement) {
          await this.membershipControl
            .removeMembership({
              tenantId: syncedReq.tenantId,
              projectId: syncedReq.projectId,
              subject: syncedReq.architectUserId,
            })
            .catch(() => undefined);
        }
        if (createdEngagement) {
          await this.engagements.deleteById(createdEngagement.id).catch(() => undefined);
        }
        await this.offers
          .updateById(acceptedOffer.id, {
            status: 'pending_customer_review',
            respondedAt: undefined,
          })
          .catch(() => undefined);
        await this.audits
          .record({
            tenantId: syncedReq.tenantId,
            projectId: syncedReq.projectId,
            requestId: syncedReq.id,
            offerId: acceptedOffer.id,
            action: 'engagement_confirmation_rolled_back',
            actorUserId: 'system',
            actorRole: 'system',
            reason: err instanceof Error ? err.message : 'Engagement confirmation rolled back',
            notes:
              'Compensating rollback restored offer to pending_customer_review and ensured no engagement or unauthorized membership remained.',
            occurredAt: now,
          })
          .catch(() => undefined);
        throw err;
      }
    });
  }

  // ---- Engagements ("My Projects" & Customer Engagements) ----

  async listArchitectEngagements(
    architectUserId: string,
    status?: ProjectEngagementStatus
  ): Promise<ProjectEngagementEntity[]> {
    await this.requireArchitectAccount(architectUserId);
    return this.engagements.listByArchitect(architectUserId, status ? { status } : undefined);
  }

  async getArchitectEngagementDetail(
    architectUserId: string,
    engagementId: string
  ): Promise<ProjectEngagementDetailView> {
    await this.requireArchitectAccount(architectUserId);
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError('Engagement not found.', 404, 'ENGAGEMENT_NOT_FOUND');
    }
    if (engagement.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        'Forbidden: you are not assigned to this project engagement.',
        403,
        'FORBIDDEN_PROJECT_ACCESS'
      );
    }

    if (engagement.status === 'active' || engagement.status === 'replacement_pending') {
      const hasAccess = await this.membershipControl.hasActivePermission({
        tenantId: engagement.tenantId,
        projectId: engagement.projectId,
        subject: architectUserId,
        permission: 'project:read',
      });
      if (!hasAccess) {
        throw new SelectionDomainError(
          'Project access has been revoked or is no longer active for this engagement.',
          403,
          'PROJECT_ACCESS_REVOKED'
        );
      }
    }

    return this.buildEngagementDetailView(engagement);
  }

  async listCustomerEngagements(
    customerUserId: string,
    status?: ProjectEngagementStatus
  ): Promise<ProjectEngagementEntity[]> {
    await this.requireActiveCustomer(customerUserId);
    return this.engagements.listByCustomer(customerUserId, status ? { status } : undefined);
  }

  async getCustomerEngagementDetail(
    customerUserId: string,
    engagementId: string
  ): Promise<ProjectEngagementDetailView> {
    await this.requireActiveCustomer(customerUserId);
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError('Engagement not found.', 404, 'ENGAGEMENT_NOT_FOUND');
    }
    if (engagement.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: cannot access another customer\'s engagement.',
        403,
        'FORBIDDEN_PROJECT_ACCESS'
      );
    }
    return this.buildEngagementDetailView(engagement);
  }

  async adminListEngagements(
    adminRole: string,
    status?: ProjectEngagementStatus
  ): Promise<ProjectEngagementEntity[]> {
    this.assertAdmin(adminRole);
    return this.engagements.listAll(status ? { status } : undefined);
  }

  // ---- Architect Replacement / Termination Governance ----

  async requestArchitectReplacementOrTermination(
    actorUserId: string,
    actorRole: string,
    engagementId: string,
    input: CreateReplacementRequestInput,
    now: Date = new Date()
  ): Promise<{
    replacementRequest: ReplacementRequestEntity;
    engagement: ProjectEngagementEntity;
  }> {
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError('Project engagement not found.', 404, 'ENGAGEMENT_NOT_FOUND');
    }

    const isOwningCustomer = actorRole === 'client' && engagement.customerUserId === actorUserId;
    const isAdmin = actorRole === 'admin';
    if (!isOwningCustomer && !isAdmin) {
      throw new SelectionDomainError(
        'Forbidden: only the project customer or an authorized administrator can initiate architect replacement or termination.',
        403,
        'FORBIDDEN_REPLACEMENT_ACTION'
      );
    }

    const trimmedReason = input.reason?.trim();
    if (!trimmedReason || trimmedReason.length < 10) {
      throw new SelectionDomainError(
        'A detailed reason of at least 10 characters is required for replacement or termination.',
        400,
        'REASON_REQUIRED'
      );
    }

    const existingPending = await this.replacements.findPendingByEngagementId(engagement.id);
    if (existingPending) {
      throw new SelectionDomainError(
        'A replacement or termination request is already pending administrator review.',
        409,
        'REPLACEMENT_ALREADY_PENDING'
      );
    }

    if (input.requestType === 'replacement' && input.proposedReplacementArchitectUserId) {
      if (input.proposedReplacementArchitectUserId === engagement.architectUserId) {
        throw new SelectionDomainError(
          'Replacement architect must differ from the currently assigned architect.',
          400,
          'INVALID_REPLACEMENT_ARCHITECT'
        );
      }
      await this.validateArchitectReadyForEngagement(
        input.proposedReplacementArchitectUserId,
        undefined,
        undefined,
        now
      );
    }

    const updatedEngagement = await this.engagements.atomicTransitionStatus(
      engagement.id,
      ['active'],
      { status: 'replacement_pending' }
    );
    if (!updatedEngagement) {
      throw new SelectionDomainError(
        `Cannot initiate replacement when engagement status is "${engagement.status}".`,
        409,
        'INVALID_ENGAGEMENT_STATE'
      );
    }

    const replacementRequest = await this.replacements.create({
      engagementId: engagement.id,
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      requestedByUserId: actorUserId,
      requestedByRole: isAdmin ? 'admin' : 'client',
      currentArchitectUserId: engagement.architectUserId,
      requestType: input.requestType,
      reason: trimmedReason,
      proposedReplacementArchitectUserId:
        input.requestType === 'replacement'
          ? input.proposedReplacementArchitectUserId?.trim() || undefined
          : undefined,
      status: 'pending_admin_review',
    });

    await this.audits.record({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      requestId: engagement.requestId,
      engagementId: engagement.id,
      replacementRequestId: replacementRequest.id,
      action: 'replacement_requested',
      actorUserId,
      actorRole,
      reason: trimmedReason,
      metadata: {
        requestType: input.requestType,
        proposedReplacementArchitectUserId: replacementRequest.proposedReplacementArchitectUserId,
      },
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: engagement.architectUserId,
      recipientRole: 'architect',
      type: 'REPLACEMENT_REQUESTED',
      title: `Engagement ${input.requestType} requested: ${engagement.projectName}`,
      message: `A ${input.requestType} request has been submitted for ${engagement.engagementCode} and is awaiting governance review.`,
      metadata: {
        engagementId: engagement.id,
        replacementRequestId: replacementRequest.id,
      },
    });

    return { replacementRequest, engagement: updatedEngagement };
  }

  async adminListReplacementRequests(
    adminRole: string,
    status?: ReplacementRequestStatus
  ): Promise<ReplacementRequestEntity[]> {
    this.assertAdmin(adminRole);
    return this.replacements.list(status ? { status } : undefined);
  }

  async adminDecideReplacementRequest(
    adminUserId: string,
    adminRole: string,
    replacementRequestId: string,
    input: DecideReplacementRequestInput,
    now: Date = new Date()
  ): Promise<{
    replacementRequest: ReplacementRequestEntity;
    supersededEngagement: ProjectEngagementEntity;
    newEngagement: ProjectEngagementEntity | null;
  }> {
    this.assertAdmin(adminRole);
    const adminAccount = await this.accounts.getAccountById(adminUserId);
    const repReq = await this.replacements.findById(replacementRequestId);
    if (!repReq) {
      throw new SelectionDomainError(
        'Replacement request not found.',
        404,
        'REPLACEMENT_REQUEST_NOT_FOUND'
      );
    }

    const engagement = await this.engagements.findById(repReq.engagementId);
    if (!engagement) {
      throw new SelectionDomainError('Engagement not found.', 404, 'ENGAGEMENT_NOT_FOUND');
    }

    if (input.decision === 'rejected') {
      const rejectedReq = await this.replacements.atomicTransitionDecision(
        repReq.id,
        'pending_admin_review',
        {
          status: 'rejected',
          reviewedByUserId: adminUserId,
          reviewerName: adminAccount?.name ?? 'Administrator',
          reviewNotes: input.notes?.trim() || 'Replacement request declined by administrator.',
          reviewedAt: now,
        }
      );
      if (!rejectedReq) {
        throw new SelectionDomainError(
          'Replacement request was already decided.',
          409,
          'INVALID_REPLACEMENT_STATE'
        );
      }

      const restoredEngagement =
        (await this.engagements.atomicTransitionStatus(
          engagement.id,
          ['replacement_pending'],
          { status: 'active' }
        )) ?? engagement;

      await this.audits.record({
        tenantId: engagement.tenantId,
        projectId: engagement.projectId,
        engagementId: engagement.id,
        replacementRequestId: repReq.id,
        action: 'replacement_rejected',
        actorUserId: adminUserId,
        actorRole: adminRole,
        notes: rejectedReq.reviewNotes,
        occurredAt: now,
      });

      await this.notifications.create({
        recipientUserId: engagement.customerUserId,
        recipientRole: 'client',
        type: 'REPLACEMENT_REJECTED',
        title: `Engagement ${repReq.requestType} request declined`,
        message: `Administrator declined the ${repReq.requestType} request for ${engagement.engagementCode}.`,
        metadata: { engagementId: engagement.id, replacementRequestId: repReq.id },
      });

      return {
        replacementRequest: rejectedReq,
        supersededEngagement: restoredEngagement,
        newEngagement: null,
      };
    }

    // Approval path: validate proposed replacement architect BEFORE mutating state
    const hasProposedReplacement =
      repReq.requestType === 'replacement' && Boolean(repReq.proposedReplacementArchitectUserId);
    if (hasProposedReplacement && repReq.proposedReplacementArchitectUserId) {
      await this.validateArchitectReadyForEngagement(
        repReq.proposedReplacementArchitectUserId,
        undefined,
        undefined,
        now
      );
    }

    // Admin approval NEVER directly activates the replacement architect or grants membership.
    // When a replacement architect is proposed, status transitions to awaiting_architect_acceptance
    // so the replacement architect must explicitly review & accept engagement terms first.
    const nextRepStatus: ReplacementRequestStatus = hasProposedReplacement
      ? 'awaiting_architect_acceptance'
      : 'approved';

    const approvedReq = await this.replacements.atomicTransitionDecision(
      repReq.id,
      'pending_admin_review',
      {
        status: nextRepStatus,
        reviewedByUserId: adminUserId,
        reviewerName: adminAccount?.name ?? 'Administrator',
        reviewNotes: input.notes?.trim() || 'Approved under platform governance policy.',
        reviewedAt: now,
      }
    );
    if (!approvedReq) {
      throw new SelectionDomainError(
        'Replacement request was already decided.',
        409,
        'INVALID_REPLACEMENT_STATE'
      );
    }

    // Revoke superseded architect membership immediately
    await this.membershipControl.revokeMembership({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      subject: engagement.architectUserId,
    });

    const targetStatus: ProjectEngagementStatus =
      repReq.requestType === 'replacement' ? 'replaced' : 'terminated';

    const supersededEngagement =
      (await this.engagements.atomicTransitionStatus(
        engagement.id,
        ['replacement_pending', 'active'],
        {
          status: targetStatus,
          supersededAt: now,
          terminationOrReplacementReason: repReq.reason,
          closedBy: adminUserId,
        }
      )) ?? engagement;

    await this.audits.record({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      engagementId: engagement.id,
      replacementRequestId: repReq.id,
      action: 'membership_revoked',
      actorUserId: adminUserId,
      actorRole: adminRole,
      reason: `Revoked access for architect ${engagement.architectUserId}`,
      occurredAt: now,
    });

    await this.audits.record({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      engagementId: engagement.id,
      replacementRequestId: repReq.id,
      action: hasProposedReplacement
        ? 'replacement_awaiting_architect_acceptance'
        : 'replacement_approved',
      actorUserId: adminUserId,
      actorRole: adminRole,
      reason: repReq.reason,
      notes: approvedReq.reviewNotes,
      metadata: {
        previousArchitectUserId: engagement.architectUserId,
        proposedReplacementArchitectUserId: repReq.proposedReplacementArchitectUserId,
        awaitingArchitectMutualAcceptance: hasProposedReplacement,
      },
      occurredAt: now,
    });

    await Promise.all([
      this.notifications.create({
        recipientUserId: engagement.architectUserId,
        recipientRole: 'architect',
        type: 'REPLACEMENT_APPROVED',
        title: `Engagement ended (${targetStatus}): ${engagement.projectName}`,
        message: `Your assignment on ${engagement.engagementCode} has been marked ${targetStatus} and project access was revoked. Existing records remain preserved.`,
        metadata: { engagementId: engagement.id },
      }),
      this.notifications.create({
        recipientUserId: engagement.customerUserId,
        recipientRole: 'client',
        type: 'REPLACEMENT_APPROVED',
        title: `Architect ${repReq.requestType} approved: ${engagement.projectName}`,
        message: hasProposedReplacement
          ? `Governance transition approved for ${engagement.engagementCode}. Awaiting explicit acceptance of engagement terms by the replacement architect before final assignment.`
          : repReq.requestType === 'replacement'
            ? `Architect replacement approved for ${engagement.engagementCode}. You may now select another eligible verified architect.`
            : `Engagement termination approved for ${engagement.engagementCode}.`,
        metadata: {
          engagementId: engagement.id,
          replacementRequestId: repReq.id,
          status: nextRepStatus,
        },
      }),
    ]);

    if (hasProposedReplacement && repReq.proposedReplacementArchitectUserId) {
      await this.notifications.create({
        recipientUserId: repReq.proposedReplacementArchitectUserId,
        recipientRole: 'architect',
        type: 'REPLACEMENT_ASSIGNMENT_INVITATION',
        title: `Replacement engagement invitation: ${engagement.projectName}`,
        message: `Administrator approved replacement governance for ${engagement.engagementCode}. Review the engagement scope, fee, deliverables, and terms in My Projects and explicitly accept or decline before activation.`,
        metadata: {
          replacementRequestId: repReq.id,
          engagementId: engagement.id,
          projectId: engagement.projectId,
        },
      });
    }

    return {
      replacementRequest: approvedReq,
      supersededEngagement,
      newEngagement: null,
    };
  }

  async listReplacementAssignmentsForArchitect(
    architectUserId: string,
    status?: ReplacementRequestStatus
  ): Promise<ReplacementAssignmentView[]> {
    await this.requireArchitectAccount(architectUserId);
    const items = await this.replacements.listByProposedReplacementArchitect(
      architectUserId,
      status
    );
    const views: ReplacementAssignmentView[] = [];
    for (const rep of items) {
      const [supersededEngagement, projectRequest] = await Promise.all([
        this.engagements.findById(rep.engagementId),
        this.requests.findById(
          (await this.engagements.findById(rep.engagementId))?.requestId ?? ''
        ),
      ]);
      if (!supersededEngagement) continue;
      views.push({
        replacementRequest: rep,
        supersededEngagement,
        projectRequest,
        customerSummary: projectRequest
          ? {
              id: projectRequest.customerUserId,
              displayName: projectRequest.customerDisclosure.displayName,
              companyOrHousehold: projectRequest.customerDisclosure.companyOrHousehold,
            }
          : undefined,
      });
    }
    return views;
  }

  async acceptReplacementAssignment(
    architectUserId: string,
    replacementRequestId: string,
    input: AcceptReplacementAssignmentInput,
    now: Date = new Date()
  ): Promise<{
    replacementRequest: ReplacementRequestEntity;
    engagement: ProjectEngagementEntity;
    detail: ProjectEngagementDetailView;
  }> {
    await this.requireArchitectAccount(architectUserId);
    const repReq = await this.replacements.findById(replacementRequestId);
    if (!repReq) {
      throw new SelectionDomainError(
        'Replacement assignment invitation not found.',
        404,
        'REPLACEMENT_REQUEST_NOT_FOUND'
      );
    }
    if (repReq.proposedReplacementArchitectUserId !== architectUserId) {
      throw new SelectionDomainError(
        'Forbidden: you are not the designated replacement architect for this engagement.',
        403,
        'FORBIDDEN_REPLACEMENT_ACTION'
      );
    }
    if (repReq.status !== 'awaiting_architect_acceptance') {
      throw new SelectionDomainError(
        `Replacement assignment cannot be accepted from status "${repReq.status}".`,
        409,
        'INVALID_REPLACEMENT_STATE'
      );
    }
    if (input.acceptedTermsConfirmed !== true) {
      throw new SelectionDomainError(
        'Replacement architect must explicitly confirm acceptance of the engagement terms before activation.',
        400,
        'TERMS_ACCEPTANCE_REQUIRED'
      );
    }

    const supersededEngagement = await this.engagements.findById(repReq.engagementId);
    if (!supersededEngagement) {
      throw new SelectionDomainError(
        'Superseded engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND'
      );
    }

    // Re-validate eligibility, non-expired credentials, availability & capacity before acceptance
    const archCheck = await this.validateArchitectReadyForEngagement(
      architectUserId,
      supersededEngagement.tenantId,
      supersededEngagement.projectId,
      now
    );

    const transitionedRep = await this.replacements.atomicTransitionDecision(
      repReq.id,
      'awaiting_architect_acceptance',
      {
        status: 'approved',
        replacementAcceptedAt: now,
        replacementAcceptanceNotes:
          input.notes?.trim() || 'Replacement architect explicitly accepted engagement terms.',
      }
    );
    if (!transitionedRep) {
      throw new SelectionDomainError(
        'Replacement assignment was already processed concurrently.',
        409,
        'CONCURRENT_ACCEPTANCE_CONFLICT'
      );
    }

    return this.withArchitectCapacityLock(architectUserId, async () => {
      let newEngagement: ProjectEngagementEntity | null = null;
      let architectMembershipGranted = false;
      let supersededLinked = false;
      let requestUpdated = false;

      try {
        const existingProjectEngagement = await this.engagements.findActiveByProject(
          supersededEngagement.tenantId,
          supersededEngagement.projectId
        );
        if (existingProjectEngagement) {
          throw new SelectionDomainError(
            'Project already has an active architect engagement.',
            409,
            'DUPLICATE_ACTIVE_ENGAGEMENT'
          );
        }

        await this.assertArchitectCapacityAvailable(
          architectUserId,
          archCheck.availability.maxConcurrentProjects
        );

        newEngagement = await this.engagements.create({
          engagementCode: buildReferenceCode('ENG'),
          requestId: supersededEngagement.requestId,
          offerId: supersededEngagement.offerId,
          offerVersion: supersededEngagement.offerVersion,
          tenantId: supersededEngagement.tenantId,
          projectId: supersededEngagement.projectId,
          customerUserId: supersededEngagement.customerUserId,
          architectUserId,
          projectName: supersededEngagement.projectName,
          location: supersededEngagement.location,
          propertyType: supersededEngagement.propertyType,
          agreedScope: supersededEngagement.agreedScope,
          agreedFee: supersededEngagement.agreedFee,
          agreedDeliverables: supersededEngagement.agreedDeliverables,
          agreedTerms: supersededEngagement.agreedTerms,
          estimatedDuration: supersededEngagement.estimatedDuration,
          status: 'active',
          confirmedAt: now,
        });

        await this.enforcePostCreateCapacitySlot(
          architectUserId,
          newEngagement.id,
          archCheck.availability.maxConcurrentProjects
        );

        await this.membershipControl.grantMembership({
          tenantId: supersededEngagement.tenantId,
          projectId: supersededEngagement.projectId,
          subject: architectUserId,
          permissions: ARCHITECT_PROJECT_PERMISSIONS,
        });
        architectMembershipGranted = true;

        await this.membershipControl.grantMembership({
          tenantId: supersededEngagement.tenantId,
          projectId: supersededEngagement.projectId,
          subject: supersededEngagement.customerUserId,
          permissions: CUSTOMER_PROJECT_PERMISSIONS,
        });

        const updatedRep =
          (await this.replacements.updateById(repReq.id, {
            resultingEngagementId: newEngagement.id,
          })) ?? transitionedRep;

        const linkedSuperseded = await this.engagements.atomicTransitionStatus(
          supersededEngagement.id,
          ['replaced'],
          { replacedByEngagementId: newEngagement.id }
        );
        supersededLinked = Boolean(linkedSuperseded);

        const updatedReq = await this.requests.updateById(supersededEngagement.requestId, {
          engagementId: newEngagement.id,
        });
        requestUpdated = Boolean(updatedReq);

        await this.audits.record({
          tenantId: supersededEngagement.tenantId,
          projectId: supersededEngagement.projectId,
          requestId: supersededEngagement.requestId,
          engagementId: newEngagement.id,
          replacementRequestId: repReq.id,
          action: 'replacement_architect_accepted',
          actorUserId: architectUserId,
          actorRole: 'architect',
          notes: updatedRep.replacementAcceptanceNotes,
          occurredAt: now,
        });

        await this.audits.record({
          tenantId: supersededEngagement.tenantId,
          projectId: supersededEngagement.projectId,
          engagementId: newEngagement.id,
          replacementRequestId: repReq.id,
          action: 'membership_granted',
          actorUserId: 'system',
          actorRole: 'system',
          metadata: {
            architectUserId,
            permissions: ARCHITECT_PROJECT_PERMISSIONS,
            viaReplacementRequestId: repReq.id,
          },
          occurredAt: now,
        });

        await Promise.all([
          this.notifications.create({
            recipientUserId: supersededEngagement.customerUserId,
            recipientRole: 'client',
            type: 'REPLACEMENT_ARCHITECT_ACCEPTED',
            title: `Replacement architect accepted terms: ${newEngagement.projectName}`,
            message: `Replacement architect explicitly accepted the engagement terms. New engagement ${newEngagement.engagementCode} is now active.`,
            metadata: {
              engagementId: newEngagement.id,
              engagementCode: newEngagement.engagementCode,
              replacementRequestId: repReq.id,
            },
          }),
          this.notifications.create({
            recipientUserId: architectUserId,
            recipientRole: 'architect',
            type: 'ENGAGEMENT_CONFIRMED',
            title: `Replacement engagement active: ${newEngagement.projectName}`,
            message: `You accepted terms for ${newEngagement.engagementCode}. Project RBAC access has been granted.`,
            metadata: {
              engagementId: newEngagement.id,
              engagementCode: newEngagement.engagementCode,
              projectId: newEngagement.projectId,
            },
          }),
        ]);

        if (this.canonicalIntegration) {
          await this.canonicalIntegration
            .syncSelectedArchitect({
              tenantId: supersededEngagement.tenantId,
              projectId: supersededEngagement.projectId,
              architectUserId,
            })
            .catch(() => false);
        }

        const detail = await this.buildEngagementDetailView(newEngagement);
        return {
          replacementRequest: updatedRep,
          engagement: newEngagement,
          detail,
        };
      } catch (err) {
        if (requestUpdated) {
          await this.requests
            .updateById(supersededEngagement.requestId, {
              engagementId: supersededEngagement.id,
            })
            .catch(() => undefined);
        }
        if (supersededLinked) {
          await this.engagements
            .atomicTransitionStatus(supersededEngagement.id, ['replaced'], {
              replacedByEngagementId: undefined,
            })
            .catch(() => undefined);
        }
        if (architectMembershipGranted || newEngagement) {
          await this.membershipControl
            .removeMembership({
              tenantId: supersededEngagement.tenantId,
              projectId: supersededEngagement.projectId,
              subject: architectUserId,
            })
            .catch(() => undefined);
        }
        if (newEngagement) {
          await this.engagements.deleteById(newEngagement.id).catch(() => undefined);
        }
        await this.replacements
          .updateById(repReq.id, {
            status: 'awaiting_architect_acceptance',
            resultingEngagementId: undefined,
            replacementAcceptedAt: undefined,
            replacementAcceptanceNotes: undefined,
          })
          .catch(() => undefined);
        await this.audits
          .record({
            tenantId: supersededEngagement.tenantId,
            projectId: supersededEngagement.projectId,
            engagementId: supersededEngagement.id,
            replacementRequestId: repReq.id,
            action: 'engagement_confirmation_rolled_back',
            actorUserId: 'system',
            actorRole: 'system',
            reason: err instanceof Error ? err.message : 'Replacement acceptance rolled back',
            occurredAt: now,
          })
          .catch(() => undefined);
        throw err;
      }
    });
  }

  async declineReplacementAssignment(
    architectUserId: string,
    replacementRequestId: string,
    reason: string,
    now: Date = new Date()
  ): Promise<ReplacementRequestEntity> {
    await this.requireArchitectAccount(architectUserId);
    const trimmedReason = reason?.trim();
    if (!trimmedReason || trimmedReason.length < 5) {
      throw new SelectionDomainError(
        'A mandatory reason of at least 5 characters is required when declining a replacement assignment.',
        400,
        'DECLINE_REASON_REQUIRED'
      );
    }

    const repReq = await this.replacements.findById(replacementRequestId);
    if (!repReq) {
      throw new SelectionDomainError(
        'Replacement assignment invitation not found.',
        404,
        'REPLACEMENT_REQUEST_NOT_FOUND'
      );
    }
    if (repReq.proposedReplacementArchitectUserId !== architectUserId) {
      throw new SelectionDomainError(
        'Forbidden: you are not the designated replacement architect for this engagement.',
        403,
        'FORBIDDEN_REPLACEMENT_ACTION'
      );
    }

    const declinedRep = await this.replacements.atomicTransitionDecision(
      repReq.id,
      'awaiting_architect_acceptance',
      {
        status: 'architect_declined',
        replacementDeclinedAt: now,
        replacementDeclineReason: trimmedReason,
      }
    );
    if (!declinedRep) {
      throw new SelectionDomainError(
        `Replacement assignment cannot be declined from status "${repReq.status}".`,
        409,
        'INVALID_REPLACEMENT_STATE'
      );
    }

    const engagement = await this.engagements.findById(repReq.engagementId);

    await this.audits.record({
      tenantId: repReq.tenantId,
      projectId: repReq.projectId,
      engagementId: repReq.engagementId,
      replacementRequestId: repReq.id,
      action: 'replacement_architect_declined',
      actorUserId: architectUserId,
      actorRole: 'architect',
      reason: trimmedReason,
      occurredAt: now,
    });

    if (engagement) {
      await this.notifications.create({
        recipientUserId: engagement.customerUserId,
        recipientRole: 'client',
        type: 'REPLACEMENT_ARCHITECT_DECLINED',
        title: `Replacement architect declined: ${engagement.projectName}`,
        message: `The proposed replacement architect declined the assignment for ${engagement.engagementCode}. Reason: ${trimmedReason}. You may submit a new project request to another verified architect.`,
        metadata: {
          engagementId: engagement.id,
          replacementRequestId: repReq.id,
          reason: trimmedReason,
        },
      });
    }

    return declinedRep;
  }

  // ---- Customer Clarification Loop & Temporary Brief Reconciliation ----

  async reconcileTemporaryBriefToCanonical(
    customerUserId: string,
    requestId: string,
    customerProjectId: string,
    now: Date = new Date()
  ): Promise<ProjectRequestDetailView> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the owning customer can reconcile this project brief.',
        403,
        'FORBIDDEN_REQUEST_ACCESS'
      );
    }
    if (!this.canonicalIntegration) {
      throw new SelectionDomainError(
        'Canonical project integration is unavailable.',
        503,
        'R01_PROJECT_REQUIREMENTS_UNAVAILABLE'
      );
    }

    const binding = await this.canonicalIntegration.bindOrResolveProjectScope({
      customerUserId,
      customerProjectId: customerProjectId.trim(),
      preferredTenantId: req.tenantId,
      preferredProjectId: req.projectId,
    });

    const updated =
      (await this.requests.updateById(req.id, {
        customerProjectId: binding.customerProjectId,
      })) ?? req;

    const activeEngagement = await this.engagements.findActiveByProject(
      req.tenantId,
      req.projectId
    );
    if (activeEngagement) {
      await this.canonicalIntegration
        .syncSelectedArchitect({
          tenantId: req.tenantId,
          projectId: req.projectId,
          architectUserId: activeEngagement.architectUserId,
        })
        .catch(() => false);
    }

    await this.audits.record({
      tenantId: req.tenantId,
      projectId: req.projectId,
      requestId: req.id,
      engagementId: activeEngagement?.id,
      action: 'brief_scope_reconciled',
      actorUserId: customerUserId,
      actorRole: customer.role,
      notes: `Reconciled CP4 request ${req.referenceCode} to canonical R01 CustomerProject ${binding.customerProjectId} while preserving scope (${req.tenantId}, ${req.projectId}).`,
      metadata: {
        customerProjectId: binding.customerProjectId,
      },
      occurredAt: now,
    });

    return this.buildRequestDetailView(updated, customerUserId, 'client');
  }

  async listCustomerEngagementObservations(
    customerUserId: string,
    engagementId: string
  ): Promise<{
    engagement: ProjectEngagementEntity;
    observations: RequirementsReviewObservationEntity[];
  }> {
    await this.requireActiveCustomer(customerUserId);
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError('Engagement not found.', 404, 'ENGAGEMENT_NOT_FOUND');
    }
    if (engagement.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: you do not own this engagement.',
        403,
        'FORBIDDEN_CUSTOMER_ACTION'
      );
    }
    if (!this.observationsRepo) {
      return { engagement, observations: [] };
    }
    const observations = await this.observationsRepo.listByProject(
      engagement.tenantId,
      engagement.projectId
    );
    return { engagement, observations };
  }

  async respondToRequirementsClarification(
    customerUserId: string,
    engagementId: string,
    input: RespondClarificationInput,
    now: Date = new Date()
  ): Promise<{
    clarification: {
      briefId: string;
      responseId: string;
      briefVersionAtResponse: number;
      resultingBriefVersion: number;
      revisedFields: string[];
      projectName: string;
    };
    observation: RequirementsReviewObservationEntity | null;
    observations: RequirementsReviewObservationEntity[];
  }> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError('Engagement not found.', 404, 'ENGAGEMENT_NOT_FOUND');
    }
    if (engagement.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: you do not own this engagement.',
        403,
        'FORBIDDEN_CUSTOMER_ACTION'
      );
    }
    if (engagement.status !== 'active') {
      throw new SelectionDomainError(
        `Cannot submit requirements clarifications for engagement in status "${engagement.status}".`,
        409,
        'ENGAGEMENT_NOT_ACTIVE'
      );
    }
    if (!this.canonicalIntegration) {
      throw new SelectionDomainError(
        'Canonical project integration is unavailable.',
        503,
        'R01_PROJECT_REQUIREMENTS_UNAVAILABLE'
      );
    }

    let targetObs: RequirementsReviewObservationEntity | null = null;
    if (input.observationId?.trim()) {
      if (!this.observationsRepo) {
        throw new SelectionDomainError('Observations store is unavailable.', 500, 'INTERNAL_ERROR');
      }
      targetObs = await this.observationsRepo.findById(input.observationId.trim());
      if (
        !targetObs ||
        targetObs.tenantId !== engagement.tenantId ||
        targetObs.projectId !== engagement.projectId
      ) {
        throw new SelectionDomainError(
          'Requirements review observation not found for this engagement.',
          404,
          'OBSERVATION_NOT_FOUND'
        );
      }
    }

    const clarification = await this.canonicalIntegration.recordCustomerClarificationAndRevision({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      customerUserId,
      observationId: targetObs?.id,
      message: input.message,
      revisions: input.revisions,
    });

    let updatedObservation: RequirementsReviewObservationEntity | null = null;
    if (targetObs && this.observationsRepo) {
      updatedObservation = await this.observationsRepo.markCustomerResponded(targetObs.id, now);
    }

    await this.audits.record({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      engagementId: engagement.id,
      action: 'requirements_clarification_responded',
      actorUserId: customerUserId,
      actorRole: customer.role,
      notes:
        clarification.revisedFields.length > 0
          ? `Customer responded to clarification and updated brief v${clarification.briefVersionAtResponse} -> v${clarification.resultingBriefVersion} (${clarification.revisedFields.join(', ')})`
          : `Customer responded to clarification on brief v${clarification.briefVersionAtResponse}`,
      metadata: {
        responseId: clarification.responseId,
        observationId: targetObs?.id,
        briefId: clarification.briefId,
        briefVersionAtResponse: clarification.briefVersionAtResponse,
        resultingBriefVersion: clarification.resultingBriefVersion,
        revisedFields: clarification.revisedFields,
      },
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: engagement.architectUserId,
      recipientRole: 'architect',
      type: 'REQUIREMENTS_CLARIFICATION_RESPONDED',
      title: `Customer responded to clarification: ${clarification.projectName}`,
      message:
        clarification.revisedFields.length > 0
          ? `Customer updated brief to v${clarification.resultingBriefVersion} (${clarification.revisedFields.join(', ')}): ${input.message.trim()}`
          : `Customer responded on requirements v${clarification.briefVersionAtResponse}: ${input.message.trim()}`,
      metadata: {
        tenantId: engagement.tenantId,
        projectId: engagement.projectId,
        engagementId: engagement.id,
        observationId: targetObs?.id,
        responseId: clarification.responseId,
        resultingBriefVersion: clarification.resultingBriefVersion,
      },
    });

    const observations = this.observationsRepo
      ? await this.observationsRepo.listByProject(engagement.tenantId, engagement.projectId)
      : [];

    return {
      clarification,
      observation: updatedObservation,
      observations,
    };
  }

  // ---- Notifications ----

  async listNotifications(userId: string): Promise<SelectionNotificationEntity[]> {
    return this.notifications.listByRecipient(userId);
  }

  async markNotificationRead(
    userId: string,
    notificationId: string
  ): Promise<SelectionNotificationEntity> {
    const updated = await this.notifications.markAsRead(notificationId, userId);
    if (!updated) {
      throw new SelectionDomainError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
    }
    return updated;
  }

  // ---- Private Governance & Validation Helpers ----

  private assertAdmin(role: string): void {
    if (role !== 'admin') {
      throw new SelectionDomainError(
        'Forbidden: administrator privileges required.',
        403,
        'ADMIN_REQUIRED'
      );
    }
  }

  private async requireActiveCustomer(customerUserId: string) {
    const account = await this.accounts.getAccountById(customerUserId);
    if (!account) {
      throw new SelectionDomainError('Customer account not found.', 404, 'ACCOUNT_NOT_FOUND');
    }
    if (account.role !== 'client') {
      throw new SelectionDomainError(
        'Only customer (client) accounts can perform this action.',
        403,
        'CLIENT_ROLE_REQUIRED'
      );
    }
    if (account.status !== 'active') {
      throw new SelectionDomainError(
        `Customer account status is "${account.status}" and must be active.`,
        403,
        'ACCOUNT_NOT_ACTIVE'
      );
    }
    return account;
  }

  private async requireArchitectAccount(architectUserId: string) {
    const account = await this.accounts.getAccountById(architectUserId);
    if (!account || account.role !== 'architect') {
      throw new SelectionDomainError('Architect account not found.', 403, 'ARCHITECT_ROLE_REQUIRED');
    }
    return account;
  }

  private async validateArchitectReadyForEngagement(
    architectUserId: string,
    tenantId?: string,
    projectId?: string,
    now: Date = new Date()
  ): Promise<ArchitectEligibilityCheckSnapshot> {
    let check: ArchitectEligibilityCheckSnapshot;
    try {
      check = await this.eligibilityPort.checkArchitectEligibility(architectUserId, now);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Architect eligibility check failed.';
      throw new SelectionDomainError(msg, 403, 'ARCHITECT_NOT_ELIGIBLE');
    }

    const reasons = [...check.eligibility.reasons];
    if (check.availability.status === 'unavailable') {
      reasons.push('Architect availability is currently marked as unavailable.');
    }

    const activeCount = await this.engagements.countActiveByArchitect(architectUserId);
    if (
      check.availability.maxConcurrentProjects !== undefined &&
      check.availability.maxConcurrentProjects >= 0 &&
      activeCount >= check.availability.maxConcurrentProjects
    ) {
      reasons.push(
        `Architect has reached maximum concurrent project capacity (${check.availability.maxConcurrentProjects}).`
      );
    }

    if (reasons.length > 0 || !check.eligibility.eligible) {
      throw new SelectionDomainError(
        `Architect is not eligible for project engagement: ${reasons.join(' ')}`,
        403,
        'ARCHITECT_NOT_ELIGIBLE',
        { reasons }
      );
    }

    if (tenantId && projectId) {
      const conflict = await this.engagements.findActiveByProject(tenantId, projectId);
      if (conflict) {
        await this.audits.record({
          tenantId,
          projectId,
          engagementId: conflict.id,
          action: 'engagement_conflict_blocked',
          actorUserId: architectUserId,
          actorRole: 'architect',
          reason: 'Conflicting active engagement already exists for this project.',
          occurredAt: now,
        });
        throw new SelectionDomainError(
          'A conflicting active architect engagement already exists for this project.',
          409,
          'DUPLICATE_ACTIVE_ENGAGEMENT'
        );
      }
    }

    return check;
  }

  private async withArchitectCapacityLock<T>(
    architectUserId: string,
    work: () => Promise<T>
  ): Promise<T> {
    const previous = this.architectCapacityLocks.get(architectUserId) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chained = previous.then(() => current);
    this.architectCapacityLocks.set(architectUserId, chained);

    await previous;
    try {
      return await work();
    } finally {
      release();
      if (this.architectCapacityLocks.get(architectUserId) === chained) {
        this.architectCapacityLocks.delete(architectUserId);
      }
    }
  }

  private async assertArchitectCapacityAvailable(
    architectUserId: string,
    maxConcurrentProjects?: number
  ): Promise<void> {
    if (maxConcurrentProjects === undefined || maxConcurrentProjects < 0) return;
    const activeCount = await this.engagements.countActiveByArchitect(architectUserId);
    if (activeCount >= maxConcurrentProjects) {
      throw new SelectionDomainError(
        `Architect has reached maximum concurrent project capacity (${maxConcurrentProjects}).`,
        409,
        'CAPACITY_LIMIT_EXCEEDED'
      );
    }
  }

  private async enforcePostCreateCapacitySlot(
    architectUserId: string,
    engagementId: string,
    maxConcurrentProjects?: number
  ): Promise<void> {
    if (maxConcurrentProjects === undefined || maxConcurrentProjects < 0) return;
    const ordered = await this.engagements.listActiveByArchitectOrdered(architectUserId);
    const slotIndex = ordered.findIndex((e) => e.id === engagementId);
    if (slotIndex === -1 || slotIndex >= maxConcurrentProjects) {
      throw new SelectionDomainError(
        `Architect has reached maximum concurrent project capacity (${maxConcurrentProjects}).`,
        409,
        'CAPACITY_LIMIT_EXCEEDED'
      );
    }
  }

  private async requireRequest(requestId: string): Promise<ProjectRequestEntity> {
    const req = await this.requests.findById(requestId);
    if (!req) {
      throw new SelectionDomainError('Project request not found.', 404, 'REQUEST_NOT_FOUND');
    }
    return req;
  }

  private async requireOffer(offerId: string, requestId: string): Promise<EngagementOfferEntity> {
    const offer = await this.offers.findById(offerId);
    if (!offer || offer.requestId !== requestId) {
      throw new SelectionDomainError('Engagement offer not found.', 404, 'OFFER_NOT_FOUND');
    }
    return offer;
  }

  private async syncRequestExpiry(
    req: ProjectRequestEntity,
    now: Date
  ): Promise<ProjectRequestEntity> {
    if (req.status === 'pending' && req.expiresAt && req.expiresAt.getTime() < now.getTime()) {
      const expired = await this.requests.atomicTransitionStatus(req.id, ['pending'], {
        status: 'expired',
      });
      if (expired) {
        await this.audits.record({
          tenantId: expired.tenantId,
          projectId: expired.projectId,
          requestId: expired.id,
          action: 'request_expired',
          actorUserId: 'system',
          actorRole: 'system',
          notes: `Project request ${expired.referenceCode} expired on ${req.expiresAt.toISOString()}`,
          occurredAt: now,
        });
        await this.notifications.create({
          recipientUserId: expired.customerUserId,
          recipientRole: 'client',
          type: 'PROJECT_REQUEST_EXPIRED',
          title: `Project request expired: ${expired.projectName}`,
          message: `Request ${expired.referenceCode} expired without architect acceptance.`,
          metadata: { requestId: expired.id },
        });
        return expired;
      }
      const reloaded = await this.requests.findById(req.id);
      return reloaded ?? req;
    }
    return req;
  }

  private async buildRequestDetailView(
    req: ProjectRequestEntity,
    viewerId: string,
    viewerRole: 'client' | 'architect' | 'admin'
  ): Promise<ProjectRequestDetailView> {
    const [offers, engagement, auditHistory, archAccount] = await Promise.all([
      this.offers.listByRequestId(req.id),
      req.engagementId ? this.engagements.findById(req.engagementId) : Promise.resolve(null),
      this.audits.listByRequestId(req.id),
      this.accounts.getAccountById(req.architectUserId),
    ]);

    const allowContactDetails =
      viewerRole === 'client' ||
      viewerRole === 'admin' ||
      req.customerDisclosure.discloseContactDetails ||
      req.status === 'accepted' ||
      Boolean(engagement);

    const customerSummary = {
      id: req.customerUserId,
      displayName: req.customerDisclosure.displayName,
      companyOrHousehold: req.customerDisclosure.companyOrHousehold,
      contactEmail: allowContactDetails ? req.customerDisclosure.contactEmail : undefined,
      contactPhone: allowContactDetails ? req.customerDisclosure.contactPhone : undefined,
    };

    const sanitizedReq: ProjectRequestEntity = allowContactDetails
      ? req
      : {
          ...req,
          customerDisclosure: {
            ...req.customerDisclosure,
            contactEmail: undefined,
            contactPhone: undefined,
          },
        };

    void viewerId;

    return {
      request: sanitizedReq,
      offers,
      engagement,
      auditHistory,
      architectSummary: archAccount
        ? {
            id: archAccount.id,
            name: archAccount.name,
            email: viewerRole === 'admin' || engagement ? archAccount.email : undefined,
          }
        : undefined,
      customerSummary,
    };
  }

  private async buildEngagementDetailView(
    engagement: ProjectEngagementEntity
  ): Promise<ProjectEngagementDetailView> {
    const [request, offers, replacementRequests, auditHistory, authorizedMembers] = await Promise.all([
      this.requests.findById(engagement.requestId),
      this.offers.listByRequestId(engagement.requestId),
      this.replacements.listByEngagementId(engagement.id),
      this.audits.listByProject(engagement.tenantId, engagement.projectId),
      this.membershipControl.listProjectMembers({
        tenantId: engagement.tenantId,
        projectId: engagement.projectId,
      }),
    ]);

    return {
      engagement,
      request,
      offers,
      replacementRequests,
      auditHistory,
      authorizedMembers,
    };
  }
}

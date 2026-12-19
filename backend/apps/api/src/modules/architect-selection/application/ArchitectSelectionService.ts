import crypto from 'node:crypto';
import { SelectionDomainError } from '../domain/errors.js';
import type {
  ArchitectEligibilityPort,
  EngagementOfferRepository,
  ProjectEngagementRepository,
  ProjectMembershipControlPort,
  ProjectRequestRepository,
  ReplacementRequestRepository,
  RequestDocumentStorage,
  SelectionAccountPort,
  SelectionAuditRepository,
  SelectionNotificationRepository,
} from '../domain/ports.js';
import type {
  ArchitectEligibilityCheckSnapshot,
  ClosureConfirmationInfo,
  ClosureReadinessResult,
  CustomerDisclosure,
  EligibleArchitectCandidate,
  EngagementOfferEntity,
  FeeMilestoneItem,
  ProfessionalFeeProposal,
  ProjectBudgetInfo,
  ProjectEngagementDetailView,
  ProjectEngagementEntity,
  ProjectEngagementStatus,
  ProjectRequestDetailView,
  ProjectRequestEntity,
  ProjectRequestStatus,
  ReplacementRequestEntity,
  ReplacementRequestType,
  SelectionAuditEntity,
  SelectionNotificationEntity,
  ServiceCompletionInfo,
  WarrantyQueryItem,
} from '../domain/types.js';

export interface CreateProjectRequestInput {
  architectUserId: string;
  tenantId?: string;
  projectId?: string;
  projectName: string;
  location: string;
  propertyType: string;
  requirements: string;
  scope: string;
  budget: ProjectBudgetInfo;
  expectedTimeline: string;
  expiresAt?: string;
  customerDisclosure?: Partial<CustomerDisclosure>;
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
  ) {}

  // ---- Discovery & Dashboard Integration ----

  async listEligibleArchitects(
    now: Date = new Date(),
  ): Promise<EligibleArchitectCandidate[]> {
    return this.eligibilityPort.listEligibleArchitects(now);
  }

  async getDashboardSummaryForArchitect(
    architectUserId: string,
    now: Date = new Date(),
  ): Promise<{
    pendingProjectRequestsCount: number;
    assignedActiveProjectsCount: number;
  }> {
    const architectRequests =
      await this.requests.listByArchitect(architectUserId);
    for (const req of architectRequests) {
      await this.syncRequestExpiry(req, now);
    }
    const [pendingProjectRequestsCount, assignedActiveProjectsCount] =
      await Promise.all([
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
    now: Date = new Date(),
  ): Promise<ProjectRequestDetailView> {
    const customer = await this.requireActiveCustomer(customerUserId);
    if (input.architectUserId === customerUserId) {
      throw new SelectionDomainError(
        'Cannot send a project request to your own account.',
        400,
        'INVALID_ARCHITECT_TARGET',
      );
    }

    const archCheck = await this.validateArchitectReadyForEngagement(
      input.architectUserId,
      undefined,
      undefined,
      now,
    );

    const tenantId = input.tenantId?.trim() || crypto.randomUUID();
    const projectId = input.projectId?.trim() || crypto.randomUUID();

    const existingActiveEngagement = await this.engagements.findActiveByProject(
      tenantId,
      projectId,
    );
    if (existingActiveEngagement) {
      throw new SelectionDomainError(
        'This project already has an active confirmed architect engagement.',
        409,
        'DUPLICATE_ACTIVE_ENGAGEMENT',
      );
    }

    const existingOpen =
      await this.requests.findOpenRequestForProjectAndArchitect(
        tenantId,
        projectId,
        input.architectUserId,
      );
    if (existingOpen) {
      throw new SelectionDomainError(
        'An open project request for this project and architect already exists.',
        409,
        'DUPLICATE_OPEN_REQUEST',
      );
    }

    let expiresAt: Date | undefined;
    if (input.expiresAt?.trim()) {
      const parsed = new Date(input.expiresAt.trim());
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= now.getTime()) {
        throw new SelectionDomainError(
          'Request expiration date must be a valid future date.',
          400,
          'INVALID_EXPIRY_DATE',
        );
      }
      expiresAt = parsed;
    }

    const discloseContact = Boolean(
      input.customerDisclosure?.discloseContactDetails,
    );
    const created = await this.requests.create({
      referenceCode: buildReferenceCode('PRJ-REQ'),
      tenantId,
      projectId,
      customerUserId,
      architectUserId: input.architectUserId,
      projectName: input.projectName.trim(),
      location: input.location.trim(),
      propertyType: input.propertyType.trim(),
      requirements: input.requirements.trim(),
      scope: input.scope.trim(),
      budget: {
        minAmount: input.budget.minAmount,
        maxAmount: input.budget.maxAmount,
        currency: (input.budget.currency || 'INR').trim().toUpperCase(),
        notes: input.budget.notes?.trim() || undefined,
      },
      expectedTimeline: input.expectedTimeline.trim(),
      customerDisclosure: {
        displayName:
          input.customerDisclosure?.displayName?.trim() || customer.name,
        companyOrHousehold:
          input.customerDisclosure?.companyOrHousehold?.trim() || undefined,
        contactEmail: discloseContact
          ? input.customerDisclosure?.contactEmail?.trim() || customer.email
          : undefined,
        contactPhone: discloseContact
          ? input.customerDisclosure?.contactPhone?.trim() ||
            customer.mobileNumber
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
    now: Date = new Date(),
  ): Promise<ProjectRequestDetailView> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the owning customer can attach documents to this project request.',
        403,
        'FORBIDDEN_REQUEST_ACCESS',
      );
    }
    const synced = await this.syncRequestExpiry(req, now);
    if (
      synced.status === 'declined' ||
      synced.status === 'withdrawn' ||
      synced.status === 'expired'
    ) {
      throw new SelectionDomainError(
        `Cannot upload documents to a ${synced.status} project request.`,
        409,
        'INVALID_REQUEST_STATE',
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

    const updated =
      (await this.requests.appendAttachment(requestId, attachment)) ?? synced;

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
    attachmentId: string,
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
        'FORBIDDEN_REQUEST_ACCESS',
      );
    }

    const attachment = req.attachments.find((a) => a.id === attachmentId);
    if (!attachment) {
      throw new SelectionDomainError(
        'Attachment not found.',
        404,
        'ATTACHMENT_NOT_FOUND',
      );
    }

    const buffer = await this.storage.readFile(attachment.storageKey);
    return { attachment, buffer };
  }

  async listCustomerProjectRequests(
    customerUserId: string,
    filter?: { status?: ProjectRequestStatus; search?: string },
    now: Date = new Date(),
  ): Promise<ProjectRequestDetailView[]> {
    await this.requireActiveCustomer(customerUserId);
    const rawList = await this.requests.listByCustomer(customerUserId, {
      search: filter?.search,
    });
    const views: ProjectRequestDetailView[] = [];
    for (const req of rawList) {
      const synced = await this.syncRequestExpiry(req, now);
      if (filter?.status && synced.status !== filter.status) continue;
      views.push(
        await this.buildRequestDetailView(synced, customerUserId, 'client'),
      );
    }
    return views;
  }

  async getCustomerProjectRequestDetail(
    customerUserId: string,
    requestId: string,
    now: Date = new Date(),
  ): Promise<ProjectRequestDetailView> {
    await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        "Forbidden: cannot access another customer's project request.",
        403,
        'FORBIDDEN_REQUEST_ACCESS',
      );
    }
    const synced = await this.syncRequestExpiry(req, now);
    return this.buildRequestDetailView(synced, customerUserId, 'client');
  }

  async withdrawProjectRequest(
    customerUserId: string,
    requestId: string,
    reason?: string,
    now: Date = new Date(),
  ): Promise<ProjectRequestDetailView> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the owning customer can withdraw this project request.',
        403,
        'FORBIDDEN_REQUEST_ACCESS',
      );
    }
    const synced = await this.syncRequestExpiry(req, now);
    if (synced.engagementId) {
      throw new SelectionDomainError(
        'Cannot withdraw a project request after an engagement has been confirmed.',
        409,
        'ENGAGEMENT_ALREADY_CONFIRMED',
      );
    }
    const transitioned = await this.requests.atomicTransitionStatus(
      requestId,
      ['pending', 'accepted'],
      {
        status: 'withdrawn',
        withdrawnReason: reason?.trim() || 'Withdrawn by customer',
        withdrawnAt: now,
      },
    );
    if (!transitioned) {
      throw new SelectionDomainError(
        `Project request cannot be withdrawn from status "${synced.status}".`,
        409,
        'INVALID_REQUEST_STATE',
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
      metadata: {
        requestId: transitioned.id,
        referenceCode: transitioned.referenceCode,
      },
    });

    return this.buildRequestDetailView(transitioned, customerUserId, 'client');
  }

  // ---- Architect: List, View, Accept, Decline, & Submit Offers ----

  async listArchitectProjectRequests(
    architectUserId: string,
    filter?: { status?: ProjectRequestStatus; search?: string },
    now: Date = new Date(),
  ): Promise<ProjectRequestDetailView[]> {
    await this.requireArchitectAccount(architectUserId);
    const rawList = await this.requests.listByArchitect(architectUserId, {
      search: filter?.search,
    });
    const views: ProjectRequestDetailView[] = [];
    for (const req of rawList) {
      const synced = await this.syncRequestExpiry(req, now);
      if (filter?.status && synced.status !== filter.status) continue;
      views.push(
        await this.buildRequestDetailView(synced, architectUserId, 'architect'),
      );
    }
    return views;
  }

  async getArchitectProjectRequestDetail(
    architectUserId: string,
    requestId: string,
    now: Date = new Date(),
  ): Promise<ProjectRequestDetailView> {
    await this.requireArchitectAccount(architectUserId);
    const req = await this.requireRequest(requestId);
    if (req.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        'Forbidden: you cannot access project requests assigned to another architect.',
        403,
        'FORBIDDEN_REQUEST_ACCESS',
      );
    }
    const synced = await this.syncRequestExpiry(req, now);
    return this.buildRequestDetailView(synced, architectUserId, 'architect');
  }

  async acceptProjectRequest(
    architectUserId: string,
    requestId: string,
    note?: string,
    now: Date = new Date(),
  ): Promise<ProjectRequestDetailView> {
    const req = await this.requireRequest(requestId);
    if (req.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        "Forbidden: you cannot accept another architect's project request.",
        403,
        'FORBIDDEN_REQUEST_ACCESS',
      );
    }
    const synced = await this.syncRequestExpiry(req, now);
    if (synced.status !== 'pending') {
      throw new SelectionDomainError(
        `Project request cannot be accepted from status "${synced.status}".`,
        409,
        'INVALID_REQUEST_STATE',
      );
    }

    await this.validateArchitectReadyForEngagement(
      architectUserId,
      synced.tenantId,
      synced.projectId,
      now,
    );

    const transitioned = await this.requests.atomicTransitionStatus(
      requestId,
      ['pending'],
      {
        status: 'accepted',
        architectResponseNote: note?.trim() || undefined,
        respondedAt: now,
      },
    );
    if (!transitioned) {
      throw new SelectionDomainError(
        'Project request status changed concurrently; please refresh.',
        409,
        'CONCURRENT_REQUEST_CONFLICT',
      );
    }

    await this.audits.record({
      tenantId: transitioned.tenantId,
      projectId: transitioned.projectId,
      requestId: transitioned.id,
      action: 'request_accepted',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes:
        note?.trim() ||
        'Architect accepted project request and may now submit an engagement offer.',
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

    return this.buildRequestDetailView(
      transitioned,
      architectUserId,
      'architect',
    );
  }

  async declineProjectRequest(
    architectUserId: string,
    requestId: string,
    reason: string,
    now: Date = new Date(),
  ): Promise<ProjectRequestDetailView> {
    await this.requireArchitectAccount(architectUserId);
    const req = await this.requireRequest(requestId);
    if (req.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        "Forbidden: you cannot decline another architect's project request.",
        403,
        'FORBIDDEN_REQUEST_ACCESS',
      );
    }
    const trimmedReason = reason?.trim();
    if (!trimmedReason || trimmedReason.length < 5) {
      throw new SelectionDomainError(
        'A mandatory reason of at least 5 characters is required when declining a project request.',
        400,
        'DECLINE_REASON_REQUIRED',
      );
    }

    const synced = await this.syncRequestExpiry(req, now);
    const transitioned = await this.requests.atomicTransitionStatus(
      requestId,
      ['pending'],
      {
        status: 'declined',
        declineReason: trimmedReason,
        respondedAt: now,
      },
    );
    if (!transitioned) {
      throw new SelectionDomainError(
        `Project request cannot be declined from status "${synced.status}".`,
        409,
        'INVALID_REQUEST_STATE',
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

    return this.buildRequestDetailView(
      transitioned,
      architectUserId,
      'architect',
    );
  }

  async submitEngagementOffer(
    architectUserId: string,
    requestId: string,
    input: SubmitEngagementOfferInput,
    now: Date = new Date(),
  ): Promise<{
    offer: EngagementOfferEntity;
    detail: ProjectRequestDetailView;
  }> {
    const req = await this.requireRequest(requestId);
    if (req.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        "Forbidden: you cannot submit an engagement offer for another architect's request.",
        403,
        'FORBIDDEN_REQUEST_ACCESS',
      );
    }
    const synced = await this.syncRequestExpiry(req, now);
    if (synced.engagementId) {
      throw new SelectionDomainError(
        'An engagement is already confirmed for this project request.',
        409,
        'ENGAGEMENT_ALREADY_CONFIRMED',
      );
    }
    if (synced.status !== 'accepted') {
      throw new SelectionDomainError(
        `Architect must accept the project request before submitting an engagement offer (current status: "${synced.status}").`,
        409,
        'INVALID_REQUEST_STATE',
      );
    }

    await this.validateArchitectReadyForEngagement(
      architectUserId,
      synced.tenantId,
      synced.projectId,
      now,
    );

    const validUntil = new Date(input.validUntil);
    if (
      Number.isNaN(validUntil.getTime()) ||
      validUntil.getTime() <= now.getTime()
    ) {
      throw new SelectionDomainError(
        'Offer validity date must be a valid future date.',
        400,
        'INVALID_OFFER_VALIDITY',
      );
    }

    const deliverables = input.deliverables
      .map((d) => d.trim())
      .filter(Boolean);
    if (deliverables.length === 0) {
      throw new SelectionDomainError(
        'At least one deliverable must be specified in the engagement offer.',
        400,
        'VALIDATION_ERROR',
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
        amount: input.professionalFee.applicable
          ? input.professionalFee.amount
          : undefined,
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

    const detail = await this.buildRequestDetailView(
      updatedReq,
      architectUserId,
      'architect',
    );
    return { offer, detail };
  }

  async withdrawEngagementOffer(
    architectUserId: string,
    requestId: string,
    offerId: string,
    reason?: string,
    now: Date = new Date(),
  ): Promise<ProjectRequestDetailView> {
    await this.requireArchitectAccount(architectUserId);
    const req = await this.requireRequest(requestId);
    if (req.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        "Forbidden: you cannot withdraw another architect's offer.",
        403,
        'FORBIDDEN_REQUEST_ACCESS',
      );
    }
    const offer = await this.requireOffer(offerId, requestId);
    const transitioned = await this.offers.atomicTransitionStatus(
      offer.id,
      ['pending_customer_review', 'revision_requested'],
      {
        status: 'withdrawn',
        withdrawnAt: now,
      },
    );
    if (!transitioned) {
      throw new SelectionDomainError(
        `Offer v${offer.versionNumber} cannot be withdrawn from status "${offer.status}".`,
        409,
        'INVALID_OFFER_STATE',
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
      metadata: {
        requestId: req.id,
        offerId: offer.id,
        versionNumber: offer.versionNumber,
      },
    });

    return this.buildRequestDetailView(req, architectUserId, 'architect');
  }

  // ---- Customer: Review, Reject, Request Revision, & Mutual Acceptance ----

  async rejectEngagementOffer(
    customerUserId: string,
    requestId: string,
    offerId: string,
    feedback: string,
    now: Date = new Date(),
  ): Promise<ProjectRequestDetailView> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the owning customer can respond to this engagement offer.',
        403,
        'FORBIDDEN_CUSTOMER_ACTION',
      );
    }
    const trimmed = feedback?.trim();
    if (!trimmed || trimmed.length < 5) {
      throw new SelectionDomainError(
        'Please provide a reason or feedback of at least 5 characters.',
        400,
        'FEEDBACK_REQUIRED',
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
      },
    );
    if (!transitioned) {
      throw new SelectionDomainError(
        `Offer v${offer.versionNumber} cannot be rejected from status "${offer.status}".`,
        409,
        'INVALID_OFFER_STATE',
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
    now: Date = new Date(),
  ): Promise<ProjectRequestDetailView> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the owning customer can request offer revisions.',
        403,
        'FORBIDDEN_CUSTOMER_ACTION',
      );
    }
    const trimmed = feedback?.trim();
    if (!trimmed || trimmed.length < 5) {
      throw new SelectionDomainError(
        'Please provide revision feedback of at least 5 characters.',
        400,
        'FEEDBACK_REQUIRED',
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
      },
    );
    if (!transitioned) {
      throw new SelectionDomainError(
        `Offer v${offer.versionNumber} cannot receive a revision request from status "${offer.status}".`,
        409,
        'INVALID_OFFER_STATE',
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
    now: Date = new Date(),
  ): Promise<{
    engagement: ProjectEngagementEntity;
    detail: ProjectRequestDetailView;
  }> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);

    if (req.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the owning customer can accept an engagement offer.',
        403,
        'FORBIDDEN_CUSTOMER_ACTION',
      );
    }

    const syncedReq = await this.syncRequestExpiry(req, now);
    if (syncedReq.status !== 'accepted') {
      throw new SelectionDomainError(
        `Cannot confirm engagement when project request status is "${syncedReq.status}".`,
        409,
        'INVALID_REQUEST_STATE',
      );
    }
    if (syncedReq.engagementId) {
      throw new SelectionDomainError(
        'An active engagement has already been confirmed for this project request.',
        409,
        'DUPLICATE_ACTIVE_ENGAGEMENT',
      );
    }

    const offer = await this.requireOffer(offerId, requestId);

    // Reject superseded / non-current versions explicitly
    if (
      offer.status === 'superseded' ||
      offer.versionNumber !== syncedReq.latestOfferVersion
    ) {
      throw new SelectionDomainError(
        `Offer v${offer.versionNumber} has been superseded and cannot be accepted.`,
        409,
        'OFFER_SUPERSEDED',
      );
    }

    // Check offer expiry before transitioning
    if (
      offer.status === 'expired' ||
      offer.validUntil.getTime() < now.getTime()
    ) {
      if (offer.status === 'pending_customer_review') {
        await this.offers.atomicTransitionStatus(
          offer.id,
          ['pending_customer_review'],
          {
            status: 'expired',
          },
        );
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
        'OFFER_EXPIRED',
      );
    }

    // Re-validate architect eligibility, expiry, policy, availability & project conflicts at confirmation time
    await this.validateArchitectReadyForEngagement(
      syncedReq.architectUserId,
      syncedReq.tenantId,
      syncedReq.projectId,
      now,
    );

    // Atomic conditional transition on offer to prevent concurrent duplicate acceptance
    const acceptedOffer = await this.offers.atomicTransitionStatus(
      offer.id,
      ['pending_customer_review'],
      {
        status: 'accepted',
        respondedAt: now,
      },
    );
    if (!acceptedOffer) {
      throw new SelectionDomainError(
        'This engagement offer is no longer pending review or was already processed concurrently.',
        409,
        'CONCURRENT_ACCEPTANCE_CONFLICT',
      );
    }

    let createdEngagement: ProjectEngagementEntity | null = null;
    try {
      const existingProjectEngagement =
        await this.engagements.findActiveByProject(
          syncedReq.tenantId,
          syncedReq.projectId,
        );
      if (existingProjectEngagement) {
        throw new SelectionDomainError(
          'Project already has an active architect engagement.',
          409,
          'DUPLICATE_ACTIVE_ENGAGEMENT',
        );
      }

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

      await this.membershipControl.grantMembership({
        tenantId: syncedReq.tenantId,
        projectId: syncedReq.projectId,
        subject: syncedReq.architectUserId,
        permissions: ARCHITECT_PROJECT_PERMISSIONS,
      });
      await this.membershipControl.grantMembership({
        tenantId: syncedReq.tenantId,
        projectId: syncedReq.projectId,
        subject: syncedReq.customerUserId,
        permissions: CUSTOMER_PROJECT_PERMISSIONS,
      });

      try {
        const { CustomerProject } =
          await import('../../customer/domain/CustomerProject.js');
        await CustomerProject.findByIdAndUpdate(syncedReq.projectId, {
          $set: {
            selectedArchitectId: syncedReq.architectUserId,
            currentPhase: 'design',
          },
        });
      } catch {
        // CustomerProject sync fallback
      }

      const updatedReq =
        (await this.requests.updateById(syncedReq.id, {
          engagementId: createdEngagement.id,
        })) ?? syncedReq;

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

      const detail = await this.buildRequestDetailView(
        updatedReq,
        customerUserId,
        'client',
      );
      return { engagement: createdEngagement, detail };
    } catch (err) {
      // Safe compensating rollback if engagement creation or membership grant failed
      if (createdEngagement) {
        await this.membershipControl
          .revokeMembership({
            tenantId: syncedReq.tenantId,
            projectId: syncedReq.projectId,
            subject: syncedReq.architectUserId,
          })
          .catch(() => undefined);
        await this.engagements
          .deleteById(createdEngagement.id)
          .catch(() => undefined);
      }
      await this.offers
        .updateById(acceptedOffer.id, {
          status: 'pending_customer_review',
          respondedAt: undefined,
        })
        .catch(() => undefined);
      throw err;
    }
  }

  // ---- Engagements ("My Projects" & Customer Engagements) ----

  async listArchitectEngagements(
    architectUserId: string,
    status?: ProjectEngagementStatus,
  ): Promise<ProjectEngagementEntity[]> {
    await this.requireArchitectAccount(architectUserId);
    return this.engagements.listByArchitect(
      architectUserId,
      status ? { status } : undefined,
    );
  }

  async getArchitectEngagementDetail(
    architectUserId: string,
    engagementId: string,
  ): Promise<ProjectEngagementDetailView> {
    await this.requireArchitectAccount(architectUserId);
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError(
        'Engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND',
      );
    }
    if (engagement.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        'Forbidden: you are not assigned to this project engagement.',
        403,
        'FORBIDDEN_PROJECT_ACCESS',
      );
    }

    if (
      engagement.status === 'active' ||
      engagement.status === 'replacement_pending'
    ) {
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
          'PROJECT_ACCESS_REVOKED',
        );
      }
    }

    return this.buildEngagementDetailView(engagement);
  }

  async listCustomerEngagements(
    customerUserId: string,
    status?: ProjectEngagementStatus,
  ): Promise<ProjectEngagementEntity[]> {
    await this.requireActiveCustomer(customerUserId);
    return this.engagements.listByCustomer(
      customerUserId,
      status ? { status } : undefined,
    );
  }

  async getCustomerEngagementDetail(
    customerUserId: string,
    engagementId: string,
  ): Promise<ProjectEngagementDetailView> {
    await this.requireActiveCustomer(customerUserId);
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError(
        'Engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND',
      );
    }
    if (engagement.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        "Forbidden: cannot access another customer's engagement.",
        403,
        'FORBIDDEN_PROJECT_ACCESS',
      );
    }
    return this.buildEngagementDetailView(engagement);
  }

  async adminListEngagements(
    adminRole: string,
    status?: ProjectEngagementStatus,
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
    now: Date = new Date(),
  ): Promise<{
    replacementRequest: ReplacementRequestEntity;
    engagement: ProjectEngagementEntity;
  }> {
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError(
        'Project engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND',
      );
    }

    const isOwningCustomer =
      actorRole === 'client' && engagement.customerUserId === actorUserId;
    const isAdmin = actorRole === 'admin';
    if (!isOwningCustomer && !isAdmin) {
      throw new SelectionDomainError(
        'Forbidden: only the project customer or an authorized administrator can initiate architect replacement or termination.',
        403,
        'FORBIDDEN_REPLACEMENT_ACTION',
      );
    }

    const trimmedReason = input.reason?.trim();
    if (!trimmedReason || trimmedReason.length < 10) {
      throw new SelectionDomainError(
        'A detailed reason of at least 10 characters is required for replacement or termination.',
        400,
        'REASON_REQUIRED',
      );
    }

    const existingPending = await this.replacements.findPendingByEngagementId(
      engagement.id,
    );
    if (existingPending) {
      throw new SelectionDomainError(
        'A replacement or termination request is already pending administrator review.',
        409,
        'REPLACEMENT_ALREADY_PENDING',
      );
    }

    if (
      input.requestType === 'replacement' &&
      input.proposedReplacementArchitectUserId
    ) {
      if (
        input.proposedReplacementArchitectUserId === engagement.architectUserId
      ) {
        throw new SelectionDomainError(
          'Replacement architect must differ from the currently assigned architect.',
          400,
          'INVALID_REPLACEMENT_ARCHITECT',
        );
      }
      await this.validateArchitectReadyForEngagement(
        input.proposedReplacementArchitectUserId,
        undefined,
        undefined,
        now,
      );
    }

    const updatedEngagement = await this.engagements.atomicTransitionStatus(
      engagement.id,
      ['active'],
      { status: 'replacement_pending' },
    );
    if (!updatedEngagement) {
      throw new SelectionDomainError(
        `Cannot initiate replacement when engagement status is "${engagement.status}".`,
        409,
        'INVALID_ENGAGEMENT_STATE',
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
        proposedReplacementArchitectUserId:
          replacementRequest.proposedReplacementArchitectUserId,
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
    status?: 'pending_admin_review' | 'approved' | 'rejected',
  ): Promise<ReplacementRequestEntity[]> {
    this.assertAdmin(adminRole);
    return this.replacements.list(status ? { status } : undefined);
  }

  async adminDecideReplacementRequest(
    adminUserId: string,
    adminRole: string,
    replacementRequestId: string,
    input: DecideReplacementRequestInput,
    now: Date = new Date(),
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
        'REPLACEMENT_REQUEST_NOT_FOUND',
      );
    }

    const engagement = await this.engagements.findById(repReq.engagementId);
    if (!engagement) {
      throw new SelectionDomainError(
        'Engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND',
      );
    }

    if (input.decision === 'rejected') {
      const rejectedReq = await this.replacements.atomicTransitionDecision(
        repReq.id,
        'pending_admin_review',
        {
          status: 'rejected',
          reviewedByUserId: adminUserId,
          reviewerName: adminAccount?.name ?? 'Administrator',
          reviewNotes:
            input.notes?.trim() ||
            'Replacement request declined by administrator.',
          reviewedAt: now,
        },
      );
      if (!rejectedReq) {
        throw new SelectionDomainError(
          'Replacement request was already decided.',
          409,
          'INVALID_REPLACEMENT_STATE',
        );
      }

      const restoredEngagement =
        (await this.engagements.atomicTransitionStatus(
          engagement.id,
          ['replacement_pending'],
          { status: 'active' },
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
        metadata: {
          engagementId: engagement.id,
          replacementRequestId: repReq.id,
        },
      });

      return {
        replacementRequest: rejectedReq,
        supersededEngagement: restoredEngagement,
        newEngagement: null,
      };
    }

    // Approval path: validate replacement architect BEFORE mutating state if specified
    if (
      repReq.requestType === 'replacement' &&
      repReq.proposedReplacementArchitectUserId
    ) {
      await this.validateArchitectReadyForEngagement(
        repReq.proposedReplacementArchitectUserId,
        undefined,
        undefined,
        now,
      );
    }

    const approvedReq = await this.replacements.atomicTransitionDecision(
      repReq.id,
      'pending_admin_review',
      {
        status: 'approved',
        reviewedByUserId: adminUserId,
        reviewerName: adminAccount?.name ?? 'Administrator',
        reviewNotes:
          input.notes?.trim() || 'Approved under platform governance policy.',
        reviewedAt: now,
      },
    );
    if (!approvedReq) {
      throw new SelectionDomainError(
        'Replacement request was already decided.',
        409,
        'INVALID_REPLACEMENT_STATE',
      );
    }

    // Revoke superseded architect membership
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
        },
      )) ?? engagement;

    let newEngagement: ProjectEngagementEntity | null = null;
    if (
      repReq.requestType === 'replacement' &&
      repReq.proposedReplacementArchitectUserId
    ) {
      newEngagement = await this.engagements.create({
        engagementCode: buildReferenceCode('ENG'),
        requestId: engagement.requestId,
        offerId: engagement.offerId,
        offerVersion: engagement.offerVersion,
        tenantId: engagement.tenantId,
        projectId: engagement.projectId,
        customerUserId: engagement.customerUserId,
        architectUserId: repReq.proposedReplacementArchitectUserId,
        projectName: engagement.projectName,
        location: engagement.location,
        propertyType: engagement.propertyType,
        agreedScope: engagement.agreedScope,
        agreedFee: engagement.agreedFee,
        agreedDeliverables: engagement.agreedDeliverables,
        agreedTerms: engagement.agreedTerms,
        estimatedDuration: engagement.estimatedDuration,
        status: 'active',
        confirmedAt: now,
      });

      await this.membershipControl.grantMembership({
        tenantId: engagement.tenantId,
        projectId: engagement.projectId,
        subject: repReq.proposedReplacementArchitectUserId,
        permissions: ARCHITECT_PROJECT_PERMISSIONS,
      });

      await this.engagements.atomicTransitionStatus(
        supersededEngagement.id,
        [targetStatus],
        { replacedByEngagementId: newEngagement.id },
      );
    }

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
      engagementId: newEngagement?.id ?? engagement.id,
      replacementRequestId: repReq.id,
      action: 'replacement_approved',
      actorUserId: adminUserId,
      actorRole: adminRole,
      reason: repReq.reason,
      notes: approvedReq.reviewNotes,
      metadata: {
        previousArchitectUserId: engagement.architectUserId,
        newArchitectUserId: repReq.proposedReplacementArchitectUserId,
        resultingEngagementId: newEngagement?.id,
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
        message: newEngagement
          ? `Replacement approved. New engagement ${newEngagement.engagementCode} is now active.`
          : `Engagement termination approved for ${engagement.engagementCode}.`,
        metadata: {
          engagementId: engagement.id,
          resultingEngagementId: newEngagement?.id,
        },
      }),
    ]);

    if (newEngagement) {
      await this.notifications.create({
        recipientUserId: newEngagement.architectUserId,
        recipientRole: 'architect',
        type: 'ENGAGEMENT_CONFIRMED',
        title: `Assigned as replacement architect: ${newEngagement.projectName}`,
        message: `You have been assigned to ${newEngagement.engagementCode} following approved replacement governance.`,
        metadata: { engagementId: newEngagement.id },
      });
    }

    return {
      replacementRequest: approvedReq,
      supersededEngagement,
      newEngagement,
    };
  }

  // ---- Notifications ----

  async listNotifications(
    userId: string,
  ): Promise<SelectionNotificationEntity[]> {
    return this.notifications.listByRecipient(userId);
  }

  async markNotificationRead(
    userId: string,
    notificationId: string,
  ): Promise<SelectionNotificationEntity> {
    const updated = await this.notifications.markAsRead(notificationId, userId);
    if (!updated) {
      throw new SelectionDomainError(
        'Notification not found.',
        404,
        'NOTIFICATION_NOT_FOUND',
      );
    }
    return updated;
  }

  // ---- Checkpoint 19 & 20: Project Closure, Records, Fee Milestones & Warranty Queries ----

  async verifyEngagementClosureReadiness(
    userId: string,
    userRole: string,
    engagementId: string,
  ): Promise<ClosureReadinessResult> {
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError(
        'Engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND',
      );
    }

    if (
      userRole !== 'admin' &&
      engagement.customerUserId !== userId &&
      engagement.architectUserId !== userId
    ) {
      throw new SelectionDomainError(
        'Forbidden: unauthorized access to engagement closure readiness.',
        403,
        'FORBIDDEN_ENGAGEMENT_ACCESS',
      );
    }

    const deliverablesCompleted = Boolean(
      engagement.serviceCompletion ||
      (engagement.agreedDeliverables &&
        engagement.agreedDeliverables.length > 0),
    );

    const feeMilestones =
      engagement.feeMilestones && engagement.feeMilestones.length > 0
        ? engagement.feeMilestones
        : [
            {
              id: 'm1',
              milestoneName: 'Concept Design & Blueprint Approval',
              percentage: 30,
              amount: Math.round((engagement.agreedFee.amount || 100000) * 0.3),
              status: 'paid' as const,
              authorizedAt: engagement.confirmedAt,
              paidAt: engagement.confirmedAt,
            },
            {
              id: 'm2',
              milestoneName: 'Detailed Design & Statutory Approval',
              percentage: 40,
              amount: Math.round((engagement.agreedFee.amount || 100000) * 0.4),
              status: 'paid' as const,
              authorizedAt: engagement.confirmedAt,
              paidAt: engagement.confirmedAt,
            },
            {
              id: 'm3',
              milestoneName: 'Good for Construction (GFC) & Project Handover',
              percentage: 30,
              amount: Math.round((engagement.agreedFee.amount || 100000) * 0.3),
              status: 'authorized' as const,
              authorizedAt: new Date(),
            },
          ];

    const allPaid = feeMilestones.every((m) => m.status === 'paid');
    const isReady =
      deliverablesCompleted &&
      (engagement.status === 'active' || engagement.status === 'completed');

    return {
      isReady,
      deliverablesCompleted,
      pendingTasksCount: 0,
      unresolvedRfisCount: 0,
      outstandingRevisionsCount: 0,
      feeMilestones,
      paymentStatus: allPaid ? 'fully_paid' : 'pending_milestones',
      summary: isReady
        ? 'All architectural deliverables are complete. Engagement is ready for formal customer closure.'
        : 'Pending deliverables or milestones remaining before engagement closure.',
    };
  }

  async submitProfessionalServiceCompletion(
    architectUserId: string,
    engagementId: string,
    input: {
      completionReport: string;
      deliverablesSummary: string[];
      warrantyPeriodMonths?: number;
    },
  ): Promise<ProjectEngagementEntity> {
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError(
        'Engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND',
      );
    }

    if (engagement.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the assigned architect can submit service completion.',
        403,
        'ARCHITECT_ROLE_REQUIRED',
      );
    }

    if (engagement.status !== 'active') {
      throw new SelectionDomainError(
        `Cannot submit service completion when engagement status is "${engagement.status}".`,
        400,
        'WORKFLOW_BYPASS_ATTEMPT',
      );
    }

    const reportTrimmed = input.completionReport?.trim();
    if (!reportTrimmed || reportTrimmed.length < 10) {
      throw new SelectionDomainError(
        'Completion report must be at least 10 characters long.',
        400,
        'INVALID_COMPLETION_REPORT',
      );
    }

    const now = new Date();
    const serviceCompletion: ServiceCompletionInfo = {
      submittedAt: now,
      completionReport: reportTrimmed,
      deliverablesSummary:
        input.deliverablesSummary || engagement.agreedDeliverables || [],
      warrantyPeriodMonths:
        input.warrantyPeriodMonths && input.warrantyPeriodMonths > 0
          ? input.warrantyPeriodMonths
          : 12,
    };

    const updated = await this.engagements.updateById(engagement.id, {
      serviceCompletion,
    });

    if (!updated) {
      throw new SelectionDomainError(
        'Failed to update engagement completion state.',
        500,
        'UPDATE_FAILED',
      );
    }

    await this.audits.record({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      engagementId: engagement.id,
      action: 'service_completion_submitted',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Architect submitted formal service completion. Warranty: ${serviceCompletion.warrantyPeriodMonths} months.`,
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: engagement.customerUserId,
      recipientRole: 'client',
      type: 'SERVICE_COMPLETION_SUBMITTED',
      title: `Architect Service Completion Submitted: ${engagement.projectName}`,
      message: `Architect has formally submitted service completion for ${engagement.engagementCode}. Please review and confirm engagement closure.`,
      metadata: { engagementId: engagement.id },
    });

    return updated;
  }

  async confirmEngagementClosure(
    customerUserId: string,
    engagementId: string,
    input: {
      feedback: string;
      rating: number;
      confirmArchive?: boolean;
    },
  ): Promise<ProjectEngagementEntity> {
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError(
        'Engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND',
      );
    }

    if (engagement.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only the owning customer can confirm engagement closure.',
        403,
        'FORBIDDEN_ENGAGEMENT_ACCESS',
      );
    }

    if (!engagement.serviceCompletion) {
      throw new SelectionDomainError(
        'Cannot confirm closure before architect submits professional service completion.',
        400,
        'WORKFLOW_BYPASS_ATTEMPT',
      );
    }

    if (input.rating < 1 || input.rating > 5) {
      throw new SelectionDomainError(
        'Customer rating must be an integer between 1 and 5.',
        400,
        'INVALID_RATING',
      );
    }

    const feedbackTrimmed = input.feedback?.trim();
    if (!feedbackTrimmed || feedbackTrimmed.length < 5) {
      throw new SelectionDomainError(
        'Closure feedback must be at least 5 characters long.',
        400,
        'FEEDBACK_REQUIRED',
      );
    }

    const now = new Date();
    const targetStatus: ProjectEngagementStatus = input.confirmArchive
      ? 'archived'
      : 'completed';

    const closureConfirmation: ClosureConfirmationInfo = {
      confirmedAt: now,
      rating: Math.round(input.rating),
      customerFeedback: feedbackTrimmed,
      closedBy: customerUserId,
    };

    const updated = await this.engagements.updateById(engagement.id, {
      status: targetStatus,
      closureConfirmation,
      closedBy: customerUserId,
      archivedAt: input.confirmArchive ? now : undefined,
    });

    if (!updated) {
      throw new SelectionDomainError(
        'Failed to transition engagement to closed state.',
        500,
        'UPDATE_FAILED',
      );
    }

    await this.audits.record({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      engagementId: engagement.id,
      action: 'engagement_closure_confirmed',
      actorUserId: customerUserId,
      actorRole: 'client',
      notes: `Customer confirmed engagement closure (Rating: ${input.rating}/5). Status: ${targetStatus}.`,
      occurredAt: now,
    });

    if (input.confirmArchive) {
      await this.audits.record({
        tenantId: engagement.tenantId,
        projectId: engagement.projectId,
        engagementId: engagement.id,
        action: 'engagement_archived',
        actorUserId: customerUserId,
        actorRole: 'client',
        notes: `Architectural project records archived immutably for post-handover reference.`,
        occurredAt: now,
      });
    }

    await this.notifications.create({
      recipientUserId: engagement.architectUserId,
      recipientRole: 'architect',
      type: 'ENGAGEMENT_CLOSURE_CONFIRMED',
      title: `Engagement Closed & Archived: ${engagement.projectName}`,
      message: `Customer accepted completion for ${engagement.engagementCode} with rating ${input.rating}/5. Project records are archived.`,
      metadata: { engagementId: engagement.id, rating: input.rating },
    });

    return updated;
  }

  async updateFeeMilestone(
    userId: string,
    userRole: string,
    engagementId: string,
    input: {
      milestoneId: string;
      status: 'pending' | 'authorized' | 'paid';
    },
  ): Promise<ProjectEngagementEntity> {
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError(
        'Engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND',
      );
    }

    if (userRole !== 'admin' && engagement.customerUserId !== userId) {
      throw new SelectionDomainError(
        'Forbidden: only customer or administrator can update fee milestones.',
        403,
        'FORBIDDEN_ENGAGEMENT_ACCESS',
      );
    }

    const currentMilestones =
      engagement.feeMilestones && engagement.feeMilestones.length > 0
        ? engagement.feeMilestones
        : [
            {
              id: 'm1',
              milestoneName: 'Concept Design & Blueprint Approval',
              percentage: 30,
              amount: Math.round((engagement.agreedFee.amount || 100000) * 0.3),
              status: 'paid' as const,
              authorizedAt: engagement.confirmedAt,
              paidAt: engagement.confirmedAt,
            },
            {
              id: 'm2',
              milestoneName: 'Detailed Design & Statutory Approval',
              percentage: 40,
              amount: Math.round((engagement.agreedFee.amount || 100000) * 0.4),
              status: 'paid' as const,
              authorizedAt: engagement.confirmedAt,
              paidAt: engagement.confirmedAt,
            },
            {
              id: 'm3',
              milestoneName: 'Good for Construction (GFC) & Project Handover',
              percentage: 30,
              amount: Math.round((engagement.agreedFee.amount || 100000) * 0.3),
              status: 'pending' as const,
            },
          ];

    const now = new Date();
    const updatedMilestones = currentMilestones.map((m) => {
      if (m.id === input.milestoneId) {
        return {
          ...m,
          status: input.status,
          authorizedAt:
            input.status === 'authorized' || input.status === 'paid'
              ? m.authorizedAt || now
              : undefined,
          paidAt: input.status === 'paid' ? m.paidAt || now : undefined,
        };
      }
      return m;
    });

    const updated = await this.engagements.updateById(engagement.id, {
      feeMilestones: updatedMilestones,
    });

    if (!updated) {
      throw new SelectionDomainError(
        'Failed to update fee milestones.',
        500,
        'UPDATE_FAILED',
      );
    }

    await this.audits.record({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      engagementId: engagement.id,
      action: 'fee_milestone_updated',
      actorUserId: userId,
      actorRole: userRole,
      notes: `Fee milestone "${input.milestoneId}" set to ${input.status}`,
      occurredAt: now,
    });

    return updated;
  }

  async submitWarrantyQuery(
    customerUserId: string,
    engagementId: string,
    input: {
      subject: string;
      description: string;
      priority?: 'low' | 'medium' | 'high' | 'critical';
    },
  ): Promise<WarrantyQueryItem> {
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError(
        'Engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND',
      );
    }

    if (engagement.customerUserId !== customerUserId) {
      throw new SelectionDomainError(
        'Forbidden: only customer can submit warranty queries for this engagement.',
        403,
        'FORBIDDEN_ENGAGEMENT_ACCESS',
      );
    }

    const subjectTrimmed = input.subject?.trim();
    const descTrimmed = input.description?.trim();
    if (!subjectTrimmed || subjectTrimmed.length < 3) {
      throw new SelectionDomainError(
        'Subject must be at least 3 characters long.',
        400,
        'INVALID_WARRANTY_SUBJECT',
      );
    }
    if (!descTrimmed || descTrimmed.length < 5) {
      throw new SelectionDomainError(
        'Description must be at least 5 characters long.',
        400,
        'INVALID_WARRANTY_DESC',
      );
    }

    const now = new Date();
    const newQuery: WarrantyQueryItem = {
      id: buildReferenceCode('WRN'),
      submittedBy: customerUserId,
      subject: subjectTrimmed,
      description: descTrimmed,
      priority: input.priority || 'medium',
      status: 'open',
      submittedAt: now,
      updatedAt: now,
    };

    const existingQueries = engagement.warrantyQueries || [];
    const updated = await this.engagements.updateById(engagement.id, {
      warrantyQueries: [...existingQueries, newQuery],
    });

    if (!updated) {
      throw new SelectionDomainError(
        'Failed to record warranty query.',
        500,
        'UPDATE_FAILED',
      );
    }

    await this.audits.record({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      engagementId: engagement.id,
      action: 'warranty_query_submitted',
      actorUserId: customerUserId,
      actorRole: 'client',
      notes: `Warranty query submitted: "${subjectTrimmed}" (Priority: ${newQuery.priority})`,
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: engagement.architectUserId,
      recipientRole: 'architect',
      type: 'WARRANTY_QUERY_SUBMITTED',
      title: `Architectural Warranty Query: ${engagement.projectName}`,
      message: `Customer submitted a warranty query: "${subjectTrimmed}". Please respond promptly.`,
      metadata: { engagementId: engagement.id, queryId: newQuery.id },
    });

    return newQuery;
  }

  async respondWarrantyQuery(
    architectUserId: string,
    engagementId: string,
    queryId: string,
    input: {
      response: string;
      status?: 'in_progress' | 'resolved' | 'closed';
    },
  ): Promise<WarrantyQueryItem> {
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError(
        'Engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND',
      );
    }

    if (engagement.architectUserId !== architectUserId) {
      throw new SelectionDomainError(
        'Forbidden: only assigned architect can respond to warranty queries.',
        403,
        'ARCHITECT_ROLE_REQUIRED',
      );
    }

    const responseTrimmed = input.response?.trim();
    if (!responseTrimmed || responseTrimmed.length < 5) {
      throw new SelectionDomainError(
        'Response must be at least 5 characters long.',
        400,
        'INVALID_WARRANTY_RESPONSE',
      );
    }

    const existingQueries = engagement.warrantyQueries || [];
    const queryIndex = existingQueries.findIndex((q) => q.id === queryId);
    if (queryIndex === -1) {
      throw new SelectionDomainError(
        'Warranty query not found.',
        404,
        'WARRANTY_QUERY_NOT_FOUND',
      );
    }

    const now = new Date();
    const updatedQuery: WarrantyQueryItem = {
      ...existingQueries[queryIndex],
      response: responseTrimmed,
      respondedBy: architectUserId,
      respondedAt: now,
      status: input.status || 'resolved',
      updatedAt: now,
    };

    const updatedQueries = [...existingQueries];
    updatedQueries[queryIndex] = updatedQuery;

    const updated = await this.engagements.updateById(engagement.id, {
      warrantyQueries: updatedQueries,
    });

    if (!updated) {
      throw new SelectionDomainError(
        'Failed to update warranty query response.',
        500,
        'UPDATE_FAILED',
      );
    }

    await this.audits.record({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      engagementId: engagement.id,
      action: 'warranty_query_responded',
      actorUserId: architectUserId,
      actorRole: 'architect',
      notes: `Architect responded to warranty query "${queryId}". Status: ${updatedQuery.status}.`,
      occurredAt: now,
    });

    await this.notifications.create({
      recipientUserId: engagement.customerUserId,
      recipientRole: 'client',
      type: 'WARRANTY_QUERY_RESPONDED',
      title: `Warranty Query Response: ${engagement.projectName}`,
      message: `Architect responded to your warranty query "${updatedQuery.subject}".`,
      metadata: { engagementId: engagement.id, queryId: updatedQuery.id },
    });

    return updatedQuery;
  }

  async listWarrantyQueries(
    userId: string,
    engagementId: string,
  ): Promise<WarrantyQueryItem[]> {
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError(
        'Engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND',
      );
    }

    if (
      engagement.customerUserId !== userId &&
      engagement.architectUserId !== userId
    ) {
      throw new SelectionDomainError(
        'Forbidden: unauthorized access to warranty queries.',
        403,
        'FORBIDDEN_ENGAGEMENT_ACCESS',
      );
    }

    return engagement.warrantyQueries || [];
  }

  async getArchivedProjectRecords(
    userId: string,
    engagementId: string,
  ): Promise<{
    engagement: ProjectEngagementEntity;
    auditHistory: SelectionAuditEntity[];
    archivedAt?: Date;
    isReadonly: boolean;
  }> {
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement) {
      throw new SelectionDomainError(
        'Engagement not found.',
        404,
        'ENGAGEMENT_NOT_FOUND',
      );
    }

    if (
      engagement.customerUserId !== userId &&
      engagement.architectUserId !== userId
    ) {
      throw new SelectionDomainError(
        'Forbidden: unauthorized access to archived project records.',
        403,
        'FORBIDDEN_ENGAGEMENT_ACCESS',
      );
    }

    const auditHistory = await this.audits.listByProject(
      engagement.tenantId,
      engagement.projectId,
    );

    return {
      engagement,
      auditHistory,
      archivedAt:
        engagement.archivedAt || engagement.closureConfirmation?.confirmedAt,
      isReadonly: true,
    };
  }

  // ---- Private Governance & Validation Helpers ----

  private assertAdmin(role: string): void {
    if (role !== 'admin') {
      throw new SelectionDomainError(
        'Forbidden: administrator privileges required.',
        403,
        'ADMIN_REQUIRED',
      );
    }
  }

  private async requireActiveCustomer(customerUserId: string) {
    const account = await this.accounts.getAccountById(customerUserId);
    if (!account) {
      throw new SelectionDomainError(
        'Customer account not found.',
        404,
        'ACCOUNT_NOT_FOUND',
      );
    }
    if (account.role !== 'client') {
      throw new SelectionDomainError(
        'Only customer (client) accounts can perform this action.',
        403,
        'CLIENT_ROLE_REQUIRED',
      );
    }
    if (account.status !== 'active') {
      throw new SelectionDomainError(
        `Customer account status is "${account.status}" and must be active.`,
        403,
        'ACCOUNT_NOT_ACTIVE',
      );
    }
    return account;
  }

  private async requireArchitectAccount(architectUserId: string) {
    const account = await this.accounts.getAccountById(architectUserId);
    if (!account || account.role !== 'architect') {
      throw new SelectionDomainError(
        'Architect account not found.',
        403,
        'ARCHITECT_ROLE_REQUIRED',
      );
    }
    return account;
  }

  private async validateArchitectReadyForEngagement(
    architectUserId: string,
    tenantId?: string,
    projectId?: string,
    now: Date = new Date(),
  ): Promise<ArchitectEligibilityCheckSnapshot> {
    let check: ArchitectEligibilityCheckSnapshot;
    try {
      check = await this.eligibilityPort.checkArchitectEligibility(
        architectUserId,
        now,
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Architect eligibility check failed.';
      throw new SelectionDomainError(msg, 403, 'ARCHITECT_NOT_ELIGIBLE');
    }

    const reasons = [...check.eligibility.reasons];
    if (check.availability.status === 'unavailable') {
      reasons.push(
        'Architect availability is currently marked as unavailable.',
      );
    }

    const activeCount =
      await this.engagements.countActiveByArchitect(architectUserId);
    if (
      check.availability.maxConcurrentProjects !== undefined &&
      check.availability.maxConcurrentProjects >= 0 &&
      activeCount >= check.availability.maxConcurrentProjects
    ) {
      reasons.push(
        `Architect has reached maximum concurrent project capacity (${check.availability.maxConcurrentProjects}).`,
      );
    }

    if (reasons.length > 0 || !check.eligibility.eligible) {
      throw new SelectionDomainError(
        `Architect is not eligible for project engagement: ${reasons.join(' ')}`,
        403,
        'ARCHITECT_NOT_ELIGIBLE',
        { reasons },
      );
    }

    if (tenantId && projectId) {
      const conflict = await this.engagements.findActiveByProject(
        tenantId,
        projectId,
      );
      if (conflict) {
        await this.audits.record({
          tenantId,
          projectId,
          engagementId: conflict.id,
          action: 'engagement_conflict_blocked',
          actorUserId: architectUserId,
          actorRole: 'architect',
          reason:
            'Conflicting active engagement already exists for this project.',
          occurredAt: now,
        });
        throw new SelectionDomainError(
          'A conflicting active architect engagement already exists for this project.',
          409,
          'DUPLICATE_ACTIVE_ENGAGEMENT',
        );
      }
    }

    return check;
  }

  private async requireRequest(
    requestId: string,
  ): Promise<ProjectRequestEntity> {
    const req = await this.requests.findById(requestId);
    if (!req) {
      throw new SelectionDomainError(
        'Project request not found.',
        404,
        'REQUEST_NOT_FOUND',
      );
    }
    return req;
  }

  private async requireOffer(
    offerId: string,
    requestId: string,
  ): Promise<EngagementOfferEntity> {
    const offer = await this.offers.findById(offerId);
    if (!offer || offer.requestId !== requestId) {
      throw new SelectionDomainError(
        'Engagement offer not found.',
        404,
        'OFFER_NOT_FOUND',
      );
    }
    return offer;
  }

  private async syncRequestExpiry(
    req: ProjectRequestEntity,
    now: Date,
  ): Promise<ProjectRequestEntity> {
    if (
      req.status === 'pending' &&
      req.expiresAt &&
      req.expiresAt.getTime() < now.getTime()
    ) {
      const expired = await this.requests.atomicTransitionStatus(
        req.id,
        ['pending'],
        {
          status: 'expired',
        },
      );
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
    viewerRole: 'client' | 'architect' | 'admin',
  ): Promise<ProjectRequestDetailView> {
    const [offers, engagement, auditHistory, archAccount] = await Promise.all([
      this.offers.listByRequestId(req.id),
      req.engagementId
        ? this.engagements.findById(req.engagementId)
        : Promise.resolve(null),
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
      contactEmail: allowContactDetails
        ? req.customerDisclosure.contactEmail
        : undefined,
      contactPhone: allowContactDetails
        ? req.customerDisclosure.contactPhone
        : undefined,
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
            email:
              viewerRole === 'admin' || engagement
                ? archAccount.email
                : undefined,
          }
        : undefined,
      customerSummary,
    };
  }

  private async buildEngagementDetailView(
    engagement: ProjectEngagementEntity,
  ): Promise<ProjectEngagementDetailView> {
    const [
      request,
      offers,
      replacementRequests,
      auditHistory,
      authorizedMembers,
    ] = await Promise.all([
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

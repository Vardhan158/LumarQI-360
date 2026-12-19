import type {
  ContractorAccountLookupPort,
  ContractorEligibilityAdapterPort,
  ContractorEngagementOfferRepositoryPort,
  ContractorMembershipControlPort,
  ContractorProjectEngagementRepositoryPort,
  ContractorProjectRequestRepositoryPort,
  ContractorReplacementRequestRepositoryPort,
  ContractorSelectionAuditRepositoryPort,
  ContractorSelectionNotificationRepositoryPort,
} from '../domain/ports.js';
import type {
  CommercialFeeProposal,
  ContractorEngagementDetailView,
  ContractorEngagementOfferEntity,
  ContractorProjectEngagementEntity,
  ContractorProjectRequestEntity,
  ContractorReplacementRequestEntity,
  ContractorRequestDetailView,
  EligibleContractorCandidate,
} from '../domain/types.js';
import { ContractorSelectionDomainError } from '../domain/errors.js';

export const CONTRACTOR_PROJECT_PERMISSIONS = [
  'project:read',
  'project:write',
  'contractor:bidding:access',
  'plans:read',
  'boq:read',
];

export const CUSTOMER_PROJECT_PERMISSIONS = [
  'project:read',
  'project:write',
  'customer:approvals:manage',
  'scope:approve',
];

function buildReferenceCode(prefix: string): string {
  const timestampPart = Date.now().toString(36).toUpperCase();
  const randomPart = Math.floor(Math.random() * 36)
    .toString(36)
    .toUpperCase();
  return `${prefix}-${timestampPart}-${randomPart}`;
}

export class ContractorSelectionService {
  constructor(
    private readonly requests: ContractorProjectRequestRepositoryPort,
    private readonly offers: ContractorEngagementOfferRepositoryPort,
    private readonly engagements: ContractorProjectEngagementRepositoryPort,
    private readonly replacements: ContractorReplacementRequestRepositoryPort,
    private readonly audits: ContractorSelectionAuditRepositoryPort,
    private readonly notifications: ContractorSelectionNotificationRepositoryPort,
    private readonly accountLookup: ContractorAccountLookupPort,
    private readonly membershipControl: ContractorMembershipControlPort,
    private readonly eligibilityAdapter: ContractorEligibilityAdapterPort
  ) {}

  private async requireActiveCustomer(userId: string) {
    const acc = await this.accountLookup.findAccountById(userId);
    if (!acc || acc.status === 'suspended') {
      throw new ContractorSelectionDomainError(
        'Account is suspended or invalid.',
        403,
        'SUSPENDED_ACCOUNT'
      );
    }
    if (acc.role !== 'client' && acc.role !== 'admin') {
      throw new ContractorSelectionDomainError(
        'Only project owners or administrators can perform customer contractor selection actions.',
        403,
        'INVALID_ROLE'
      );
    }
    return acc;
  }

  private async requireActiveContractor(userId: string) {
    const acc = await this.accountLookup.findAccountById(userId);
    if (!acc || acc.status === 'suspended') {
      throw new ContractorSelectionDomainError(
        'Contractor account is suspended or invalid.',
        403,
        'SUSPENDED_CONTRACTOR_ACCOUNT'
      );
    }
    if (acc.role !== 'contractor') {
      throw new ContractorSelectionDomainError(
        'Only registered contractor accounts can respond to project requests or submit engagement offers.',
        403,
        'INVALID_CONTRACTOR_ROLE'
      );
    }
    if (acc.status !== 'active') {
      throw new ContractorSelectionDomainError(
        'Contractor account must be activated before engaging with customer projects.',
        403,
        'CONTRACTOR_ACCOUNT_NOT_ACTIVE'
      );
    }
    const { ContractorProfileModel } = await import('../infrastructure/models/ContractorProfileModel.js');
    const profile = await ContractorProfileModel.findOne({ contractorUserId: userId }).select('credentialStatus').lean();
    if (profile?.credentialStatus !== 'verified') {
      throw new ContractorSelectionDomainError(
        'Contractor credentials must be approved before engaging with customer projects.',
        403,
        'CONTRACTOR_CREDENTIALS_NOT_APPROVED'
      );
    }
    return acc;
  }

  private async requireRequest(requestId: string): Promise<ContractorProjectRequestEntity> {
    const req = await this.requests.findById(requestId);
    if (!req) {
      throw new ContractorSelectionDomainError(
        `Contractor project request "${requestId}" was not found.`,
        404,
        'REQUEST_NOT_FOUND'
      );
    }
    return req;
  }

  private async requireOffer(offerId: string, requestId: string): Promise<ContractorEngagementOfferEntity> {
    const offer = await this.offers.findById(offerId);
    if (!offer || offer.requestId !== requestId) {
      throw new ContractorSelectionDomainError(
        `Engagement offer "${offerId}" was not found for request "${requestId}".`,
        404,
        'OFFER_NOT_FOUND'
      );
    }
    return offer;
  }

  private async syncRequestExpiry(
    req: ContractorProjectRequestEntity,
    now: Date = new Date()
  ): Promise<ContractorProjectRequestEntity> {
    if (req.status === 'pending' && req.expiresAt && req.expiresAt.getTime() < now.getTime()) {
      const updated = await this.requests.atomicTransitionStatus(req.id, ['pending'], {
        status: 'expired',
      });
      if (updated) {
        await this.audits.record({
          tenantId: req.tenantId,
          projectId: req.projectId,
          requestId: req.id,
          action: 'request_expired',
          actorUserId: 'system',
          actorRole: 'system',
          notes: `Project request expired automatically on ${req.expiresAt.toISOString()}`,
          occurredAt: now,
        });
        await this.notifications.notify({
          recipientUserId: req.customerUserId,
          recipientRole: 'client',
          type: 'CONTRACTOR_REQUEST_EXPIRED',
          title: 'Contractor Proposal Request Expired',
          message: `Your request (${req.referenceCode}) sent to contractor has expired.`,
          metadata: { requestId: req.id, projectId: req.projectId },
        });
        return updated;
      }
    }
    return req;
  }

  async listEligibleContractors(filter?: { search?: string; specialization?: string }): Promise<EligibleContractorCandidate[]> {
    return this.accountLookup.findContractorCandidates(filter);
  }

  async compareContractors(candidateUserIds: string[]): Promise<EligibleContractorCandidate[]> {
    const allCandidates = await this.accountLookup.findContractorCandidates();
    return allCandidates.filter((c) => candidateUserIds.includes(c.contractorUserId));
  }

  async createProjectRequest(
    customerUserId: string,
    payload: {
      tenantId?: string;
      projectId: string;
      contractorUserId: string;
      projectName: string;
      location: string;
      propertyType: string;
      requirements: string;
      scope: string;
      budget: { minAmount?: number; maxAmount?: number; currency: string; notes?: string };
      expectedTimeline: string;
      customerDisclosure: {
        displayName: string;
        companyOrHousehold?: string;
        contactEmail?: string;
        contactPhone?: string;
        discloseContactDetails: boolean;
      };
      expiresAt?: Date;
    },
    now: Date = new Date()
  ): Promise<ContractorProjectRequestEntity> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const contractor = await this.requireActiveContractor(payload.contractorUserId);

    const tenantId = payload.tenantId || 'default-tenant';

    // Verify scope approval gate on CustomerProject
    const { CustomerProject } = await import('../../customer/domain/CustomerProject.js');
    const project = await CustomerProject.findOne({ _id: payload.projectId, ownerId: customerUserId });
    if (!project) {
      throw new ContractorSelectionDomainError(
        'Project not found or not owned by customer.',
        404,
        'PROJECT_NOT_FOUND'
      );
    }
    if (!project.scopeApproved) {
      throw new ContractorSelectionDomainError(
        'Project scope must be approved before inviting contractors.',
        409,
        'SCOPE_APPROVAL_REQUIRED'
      );
    }

    // Check duplicate active request
    const existing = await this.requests.findActiveByProjectAndContractor(
      tenantId,
      payload.projectId,
      payload.contractorUserId
    );
    if (existing) {
      throw new ContractorSelectionDomainError(
        `An active project request (${existing.referenceCode}) already exists for this contractor.`,
        409,
        'DUPLICATE_ACTIVE_REQUEST'
      );
    }

    // Check contractor capacity & eligibility
    const eligibility = await this.eligibilityAdapter.checkContractorEligibility(payload.contractorUserId, now);
    if (!eligibility.eligible) {
      throw new ContractorSelectionDomainError(
        `Contractor is ineligible: ${eligibility.reasons.join('; ')}`,
        409,
        'CONTRACTOR_INELIGIBLE'
      );
    }

    const defaultExpiry = new Date(now.getTime() + 21 * 24 * 60 * 60 * 1000);
    const expiresAt = payload.expiresAt && payload.expiresAt.getTime() > now.getTime() ? payload.expiresAt : defaultExpiry;

    const reqEntity = await this.requests.create({
      referenceCode: buildReferenceCode('REQ-CON'),
      tenantId,
      projectId: payload.projectId,
      customerUserId,
      contractorUserId: payload.contractorUserId,
      projectName: payload.projectName,
      location: payload.location,
      propertyType: payload.propertyType,
      requirements: payload.requirements,
      scope: payload.scope,
      budget: payload.budget,
      expectedTimeline: payload.expectedTimeline,
      customerDisclosure: payload.customerDisclosure,
      attachments: [],
      status: 'pending',
      expiresAt,
      latestOfferVersion: 0,
    });

    await this.audits.record({
      tenantId,
      projectId: payload.projectId,
      requestId: reqEntity.id,
      action: 'request_created',
      actorUserId: customerUserId,
      actorRole: customer.role,
      notes: `Customer requested proposal from contractor ${contractor.name}`,
      occurredAt: now,
    });

    await this.notifications.notify({
      recipientUserId: payload.contractorUserId,
      recipientRole: 'contractor',
      type: 'CONTRACTOR_REQUEST_RECEIVED',
      title: 'New Construction Project Request Received',
      message: `You have received a new project request (${reqEntity.referenceCode}) for "${payload.projectName}".`,
      metadata: { requestId: reqEntity.id, projectId: payload.projectId },
    });

    return reqEntity;
  }

  async contractorSubmitOffer(
    contractorUserId: string,
    requestId: string,
    payload: {
      projectReference: string;
      proposedConstructionScope: string;
      estimatedFee: CommercialFeeProposal;
      estimatedDuration: string;
      deliverables: string[];
      engagementTerms: string;
      validUntil: Date;
      additionalRemarks?: string;
    },
    now: Date = new Date()
  ): Promise<ContractorEngagementOfferEntity> {
    const contractor = await this.requireActiveContractor(contractorUserId);
    const req = await this.requireRequest(requestId);

    if (req.contractorUserId !== contractorUserId) {
      throw new ContractorSelectionDomainError(
        'Forbidden: this project request was not sent to your account.',
        403,
        'FORBIDDEN_CONTRACTOR_ACTION'
      );
    }

    const syncedReq = await this.syncRequestExpiry(req, now);
    if (syncedReq.status !== 'pending' && syncedReq.status !== 'accepted') {
      throw new ContractorSelectionDomainError(
        `Cannot submit proposal when request status is "${syncedReq.status}".`,
        409,
        'INVALID_REQUEST_STATE'
      );
    }

    if (payload.validUntil.getTime() <= now.getTime()) {
      throw new ContractorSelectionDomainError(
        'Proposal validUntil date must be in the future.',
        400,
        'INVALID_VALIDITY_DATE'
      );
    }

    const newVersionNumber = syncedReq.latestOfferVersion + 1;

    // Supersede previous offers
    const previousOffers = await this.offers.listByRequest(syncedReq.id);
    for (const prev of previousOffers) {
      if (prev.status === 'pending_customer_review' || prev.status === 'revision_requested') {
        await this.offers.atomicTransitionStatus(prev.id, [prev.status], {
          status: 'superseded',
        });
      }
    }

    const offerEntity = await this.offers.create({
      requestId: syncedReq.id,
      tenantId: syncedReq.tenantId,
      projectId: syncedReq.projectId,
      contractorUserId,
      customerUserId: syncedReq.customerUserId,
      versionNumber: newVersionNumber,
      projectReference: payload.projectReference,
      proposedConstructionScope: payload.proposedConstructionScope,
      estimatedFee: payload.estimatedFee,
      estimatedDuration: payload.estimatedDuration,
      deliverables: payload.deliverables,
      engagementTerms: payload.engagementTerms,
      validUntil: payload.validUntil,
      additionalRemarks: payload.additionalRemarks,
      status: 'pending_customer_review',
      submittedAt: now,
    });

    await this.requests.updateById(syncedReq.id, {
      status: 'accepted',
      latestOfferVersion: newVersionNumber,
      activeOfferId: offerEntity.id,
      respondedAt: now,
    });

    await this.audits.record({
      tenantId: syncedReq.tenantId,
      projectId: syncedReq.projectId,
      requestId: syncedReq.id,
      offerId: offerEntity.id,
      action: 'offer_submitted',
      actorUserId: contractorUserId,
      actorRole: contractor.role,
      notes: `Contractor submitted proposal v${newVersionNumber}`,
      occurredAt: now,
    });

    await this.notifications.notify({
      recipientUserId: syncedReq.customerUserId,
      recipientRole: 'client',
      type: 'CONTRACTOR_OFFER_SUBMITTED',
      title: 'Contractor Proposal Received',
      message: `Contractor submitted proposal v${newVersionNumber} for project "${syncedReq.projectName}".`,
      metadata: { requestId: syncedReq.id, offerId: offerEntity.id, projectId: syncedReq.projectId },
    });

    return offerEntity;
  }

  async acceptEngagementOffer(
    customerUserId: string,
    requestId: string,
    offerId: string,
    now: Date = new Date()
  ): Promise<{ engagement: ContractorProjectEngagementEntity; detail: ContractorRequestDetailView }> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);

    if (req.customerUserId !== customerUserId) {
      throw new ContractorSelectionDomainError(
        'Forbidden: only the owning customer can accept a contractor engagement offer.',
        403,
        'FORBIDDEN_CUSTOMER_ACTION'
      );
    }

    const syncedReq = await this.syncRequestExpiry(req, now);
    if (syncedReq.status !== 'accepted') {
      throw new ContractorSelectionDomainError(
        `Cannot confirm engagement when project request status is "${syncedReq.status}".`,
        409,
        'INVALID_REQUEST_STATE'
      );
    }
    if (syncedReq.engagementId) {
      throw new ContractorSelectionDomainError(
        'An active engagement has already been confirmed for this contractor project request.',
        409,
        'DUPLICATE_ACTIVE_ENGAGEMENT'
      );
    }

    const offer = await this.requireOffer(offerId, requestId);

    if (offer.status === 'superseded' || offer.versionNumber !== syncedReq.latestOfferVersion) {
      throw new ContractorSelectionDomainError(
        `Offer v${offer.versionNumber} has been superseded and cannot be accepted.`,
        409,
        'OFFER_SUPERSEDED'
      );
    }

    if (offer.status === 'expired' || offer.validUntil.getTime() < now.getTime()) {
      if (offer.status === 'pending_customer_review') {
        await this.offers.atomicTransitionStatus(offer.id, ['pending_customer_review'], {
          status: 'expired',
        });
      }
      throw new ContractorSelectionDomainError(
        `Offer v${offer.versionNumber} has expired and cannot be accepted.`,
        409,
        'OFFER_EXPIRED'
      );
    }

    // Revalidate contractor eligibility & capacity
    const eligibility = await this.eligibilityAdapter.checkContractorEligibility(syncedReq.contractorUserId, now);
    if (!eligibility.eligible) {
      throw new ContractorSelectionDomainError(
        `Contractor is no longer eligible: ${eligibility.reasons.join('; ')}`,
        409,
        'CONTRACTOR_INELIGIBLE'
      );
    }

    const acceptedOffer = await this.offers.atomicTransitionStatus(
      offer.id,
      ['pending_customer_review'],
      {
        status: 'accepted',
        respondedAt: now,
      }
    );
    if (!acceptedOffer) {
      throw new ContractorSelectionDomainError(
        'This engagement offer is no longer pending review or was already accepted.',
        409,
        'CONCURRENT_ACCEPTANCE_CONFLICT'
      );
    }

    const existingActive = await this.engagements.findActiveByProject(syncedReq.tenantId, syncedReq.projectId);
    if (existingActive) {
      throw new ContractorSelectionDomainError(
        'Project already has an active contractor engagement.',
        409,
        'DUPLICATE_ACTIVE_ENGAGEMENT'
      );
    }

    const createdEngagement = await this.engagements.create({
      engagementCode: buildReferenceCode('ENG-CON'),
      requestId: syncedReq.id,
      offerId: acceptedOffer.id,
      offerVersion: acceptedOffer.versionNumber,
      tenantId: syncedReq.tenantId,
      projectId: syncedReq.projectId,
      customerUserId: syncedReq.customerUserId,
      contractorUserId: syncedReq.contractorUserId,
      projectName: syncedReq.projectName,
      location: syncedReq.location,
      propertyType: syncedReq.propertyType,
      agreedScope: acceptedOffer.proposedConstructionScope,
      agreedFee: acceptedOffer.estimatedFee,
      agreedDeliverables: acceptedOffer.deliverables,
      agreedTerms: acceptedOffer.engagementTerms,
      estimatedDuration: acceptedOffer.estimatedDuration,
      status: 'active',
      confirmedAt: now,
    });

    // Grant project membership to contractor
    await this.membershipControl.grantMembership({
      tenantId: syncedReq.tenantId,
      projectId: syncedReq.projectId,
      subject: syncedReq.contractorUserId,
      permissions: CONTRACTOR_PROJECT_PERMISSIONS,
    });
    await this.membershipControl.grantMembership({
      tenantId: syncedReq.tenantId,
      projectId: syncedReq.projectId,
      subject: syncedReq.customerUserId,
      permissions: CUSTOMER_PROJECT_PERMISSIONS,
    });

    await this.requests.updateById(syncedReq.id, {
      engagementId: createdEngagement.id,
    });

    // Update CustomerProject selectedContractorId
    try {
      const { CustomerProject } = await import('../../customer/domain/CustomerProject.js');
      await CustomerProject.findByIdAndUpdate(syncedReq.projectId, {
        $set: {
          selectedContractorId: syncedReq.contractorUserId,
        },
      });
    } catch {
      // Fallback
    }

    await this.audits.record({
      tenantId: syncedReq.tenantId,
      projectId: syncedReq.projectId,
      requestId: syncedReq.id,
      offerId: acceptedOffer.id,
      engagementId: createdEngagement.id,
      action: 'offer_accepted',
      actorUserId: customerUserId,
      actorRole: customer.role,
      notes: `Customer accepted contractor engagement offer v${acceptedOffer.versionNumber}`,
      occurredAt: now,
    });

    await this.notifications.notify({
      recipientUserId: syncedReq.contractorUserId,
      recipientRole: 'contractor',
      type: 'CONTRACTOR_ENGAGEMENT_CONFIRMED',
      title: 'Contractor Engagement Confirmed',
      message: `Your engagement (${createdEngagement.engagementCode}) for project "${syncedReq.projectName}" is confirmed!`,
      metadata: { engagementId: createdEngagement.id, projectId: syncedReq.projectId },
    });

    const detail = await this.getCustomerRequestDetail(customerUserId, requestId);
    return { engagement: createdEngagement, detail };
  }

  async customerRejectOffer(
    customerUserId: string,
    requestId: string,
    offerId: string,
    feedback?: string,
    now: Date = new Date()
  ): Promise<ContractorRequestDetailView> {
    await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    const offer = await this.requireOffer(offerId, requestId);

    if (offer.status !== 'pending_customer_review') {
      throw new ContractorSelectionDomainError(
        `Cannot reject offer when status is "${offer.status}".`,
        409,
        'INVALID_OFFER_STATE'
      );
    }

    await this.offers.updateById(offer.id, {
      status: 'rejected',
      customerFeedback: feedback,
      respondedAt: now,
    });

    await this.audits.record({
      tenantId: req.tenantId,
      projectId: req.projectId,
      requestId: req.id,
      offerId: offer.id,
      action: 'offer_rejected',
      actorUserId: customerUserId,
      actorRole: 'client',
      notes: feedback || 'Customer rejected contractor proposal',
      occurredAt: now,
    });

    await this.notifications.notify({
      recipientUserId: req.contractorUserId,
      recipientRole: 'contractor',
      type: 'CONTRACTOR_OFFER_REJECTED',
      title: 'Contractor Proposal Declined',
      message: `Customer declined proposal v${offer.versionNumber} for project "${req.projectName}".`,
      metadata: { requestId: req.id, offerId: offer.id, projectId: req.projectId },
    });

    return this.getCustomerRequestDetail(customerUserId, requestId);
  }

  async customerWithdrawRequest(
    customerUserId: string,
    requestId: string,
    reason?: string,
    now: Date = new Date()
  ): Promise<ContractorRequestDetailView> {
    await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);

    if (req.status !== 'pending' && req.status !== 'accepted') {
      throw new ContractorSelectionDomainError(
        `Cannot withdraw request with status "${req.status}".`,
        409,
        'INVALID_REQUEST_STATE'
      );
    }

    await this.requests.updateById(req.id, {
      status: 'withdrawn',
      withdrawnReason: reason,
      withdrawnAt: now,
    });

    await this.audits.record({
      tenantId: req.tenantId,
      projectId: req.projectId,
      requestId: req.id,
      action: 'request_withdrawn',
      actorUserId: customerUserId,
      actorRole: 'client',
      notes: reason || 'Customer withdrew project request',
      occurredAt: now,
    });

    await this.notifications.notify({
      recipientUserId: req.contractorUserId,
      recipientRole: 'contractor',
      type: 'CONTRACTOR_REQUEST_WITHDRAWN',
      title: 'Project Request Withdrawn',
      message: `Customer withdrew request (${req.referenceCode}) for "${req.projectName}".`,
      metadata: { requestId: req.id, projectId: req.projectId },
    });

    return this.getCustomerRequestDetail(customerUserId, requestId);
  }

  async submitReplacementRequest(
    customerUserId: string,
    engagementId: string,
    payload: {
      requestType: 'replacement' | 'termination';
      reason: string;
      proposedReplacementContractorUserId?: string;
    },
    now: Date = new Date()
  ): Promise<ContractorReplacementRequestEntity> {
    const customer = await this.requireActiveCustomer(customerUserId);
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement || engagement.customerUserId !== customerUserId) {
      throw new ContractorSelectionDomainError(
        'Engagement not found or unauthorized.',
        404,
        'ENGAGEMENT_NOT_FOUND'
      );
    }

    if (engagement.status !== 'active') {
      throw new ContractorSelectionDomainError(
        `Cannot submit replacement request for engagement in "${engagement.status}" status.`,
        409,
        'INVALID_ENGAGEMENT_STATE'
      );
    }

    const replacement = await this.replacements.create({
      engagementId: engagement.id,
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      requestedByUserId: customerUserId,
      requestedByRole: 'client',
      currentContractorUserId: engagement.contractorUserId,
      requestType: payload.requestType,
      reason: payload.reason,
      proposedReplacementContractorUserId: payload.proposedReplacementContractorUserId,
      status: 'pending_admin_review',
    });

    await this.engagements.updateById(engagement.id, {
      status: 'replacement_pending',
    });

    await this.audits.record({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
      engagementId: engagement.id,
      replacementRequestId: replacement.id,
      action: 'replacement_requested',
      actorUserId: customerUserId,
      actorRole: customer.role,
      notes: `Customer requested contractor ${payload.requestType}: ${payload.reason}`,
      occurredAt: now,
    });

    return replacement;
  }

  async adminDecideReplacement(
    adminUserId: string,
    replacementRequestId: string,
    payload: { decision: 'approved' | 'rejected'; reviewNotes?: string },
    now: Date = new Date()
  ): Promise<ContractorReplacementRequestEntity> {
    const replacement = await this.replacements.findById(replacementRequestId);
    if (!replacement) {
      throw new ContractorSelectionDomainError('Replacement request not found.', 404, 'NOT_FOUND');
    }

    if (replacement.status !== 'pending_admin_review') {
      throw new ContractorSelectionDomainError(
        `Replacement request is already "${replacement.status}".`,
        409,
        'INVALID_REPLACEMENT_STATE'
      );
    }

    const engagement = await this.engagements.findById(replacement.engagementId);
    if (!engagement) {
      throw new ContractorSelectionDomainError('Associated engagement not found.', 404, 'ENGAGEMENT_NOT_FOUND');
    }

    if (payload.decision === 'approved') {
      await this.replacements.updateById(replacement.id, {
        status: 'approved',
        reviewedByUserId: adminUserId,
        reviewNotes: payload.reviewNotes,
        reviewedAt: now,
      });

      await this.engagements.updateById(engagement.id, {
        status: 'replaced',
        supersededAt: now,
        terminationOrReplacementReason: replacement.reason,
        closedBy: adminUserId,
      });

      // Revoke previous contractor membership
      await this.membershipControl.revokeMembership({
        tenantId: engagement.tenantId,
        projectId: engagement.projectId,
        subject: engagement.contractorUserId,
      });

      // Reset selectedContractorId on CustomerProject
      try {
        const { CustomerProject } = await import('../../customer/domain/CustomerProject.js');
        await CustomerProject.findByIdAndUpdate(engagement.projectId, {
          $unset: { selectedContractorId: 1 },
        });
      } catch {
        // Fallback
      }

      await this.audits.record({
        tenantId: engagement.tenantId,
        projectId: engagement.projectId,
        engagementId: engagement.id,
        replacementRequestId: replacement.id,
        action: 'replacement_approved',
        actorUserId: adminUserId,
        actorRole: 'admin',
        notes: `Admin approved contractor replacement: ${payload.reviewNotes || 'Approved'}`,
        occurredAt: now,
      });

      await this.notifications.notify({
        recipientUserId: engagement.customerUserId,
        recipientRole: 'client',
        type: 'CONTRACTOR_REPLACEMENT_APPROVED',
        title: 'Contractor Replacement Approved',
        message: `Admin approved contractor replacement for project "${engagement.projectName}".`,
        metadata: { engagementId: engagement.id, projectId: engagement.projectId },
      });

      return (await this.replacements.findById(replacement.id))!;
    } else {
      await this.replacements.updateById(replacement.id, {
        status: 'rejected',
        reviewedByUserId: adminUserId,
        reviewNotes: payload.reviewNotes,
        reviewedAt: now,
      });

      await this.engagements.updateById(engagement.id, {
        status: 'active',
      });

      await this.audits.record({
        tenantId: engagement.tenantId,
        projectId: engagement.projectId,
        engagementId: engagement.id,
        replacementRequestId: replacement.id,
        action: 'replacement_rejected',
        actorUserId: adminUserId,
        actorRole: 'admin',
        notes: `Admin rejected contractor replacement: ${payload.reviewNotes || 'Rejected'}`,
        occurredAt: now,
      });

      return (await this.replacements.findById(replacement.id))!;
    }
  }

  async getCustomerRequestDetail(customerUserId: string, requestId: string): Promise<ContractorRequestDetailView> {
    await this.requireActiveCustomer(customerUserId);
    const req = await this.requireRequest(requestId);
    if (req.customerUserId !== customerUserId) {
      throw new ContractorSelectionDomainError('Forbidden', 403, 'FORBIDDEN');
    }

    const offers = await this.offers.listByRequest(req.id);
    const engagement = req.engagementId ? await this.engagements.findById(req.engagementId) : null;
    const auditHistory = await this.audits.listByRequest(req.id);
    const contractorSummary = await this.accountLookup.findAccountById(req.contractorUserId);

    return {
      request: req,
      offers,
      engagement,
      auditHistory,
      contractorSummary: contractorSummary
        ? { id: contractorSummary.id, name: contractorSummary.name, email: contractorSummary.email }
        : undefined,
      customerSummary: {
        id: customerUserId,
        displayName: req.customerDisclosure.displayName,
        companyOrHousehold: req.customerDisclosure.companyOrHousehold,
        contactEmail: req.customerDisclosure.contactEmail,
        contactPhone: req.customerDisclosure.contactPhone,
      },
    };
  }

  async getCustomerEngagementDetail(customerUserId: string, engagementId: string): Promise<ContractorEngagementDetailView> {
    await this.requireActiveCustomer(customerUserId);
    const engagement = await this.engagements.findById(engagementId);
    if (!engagement || engagement.customerUserId !== customerUserId) {
      throw new ContractorSelectionDomainError('Engagement not found or forbidden', 404, 'NOT_FOUND');
    }

    const request = await this.requests.findById(engagement.requestId);
    const offers = await this.offers.listByRequest(engagement.requestId);
    const replacementRequests = await this.replacements.listByEngagement(engagement.id);
    const auditHistory = await this.audits.listByProject(engagement.tenantId, engagement.projectId);
    const members = await this.membershipControl.listProjectMembers({
      tenantId: engagement.tenantId,
      projectId: engagement.projectId,
    });

    return {
      engagement,
      request,
      offers,
      replacementRequests,
      auditHistory,
      authorizedMembers: members,
    };
  }

  async customerListRequests(customerUserId: string, filter?: { status?: string; search?: string }): Promise<ContractorProjectRequestEntity[]> {
    await this.requireActiveCustomer(customerUserId);
    return this.requests.listByCustomer(customerUserId, filter);
  }

  async customerListEngagements(customerUserId: string, status?: string): Promise<ContractorProjectEngagementEntity[]> {
    await this.requireActiveCustomer(customerUserId);
    return this.engagements.listByCustomer(customerUserId, status);
  }

  async customerListNotifications(customerUserId: string): Promise<any[]> {
    await this.requireActiveCustomer(customerUserId);
    return this.notifications.listForUser(customerUserId);
  }

  async customerMarkNotificationRead(customerUserId: string, notificationId: string): Promise<boolean> {
    await this.requireActiveCustomer(customerUserId);
    return this.notifications.markAsRead(notificationId, customerUserId);
  }

  async contractorListRequests(contractorUserId: string, filter?: { status?: string; search?: string }): Promise<ContractorProjectRequestEntity[]> {
    await this.requireActiveContractor(contractorUserId);
    return this.requests.listByContractor(contractorUserId, filter);
  }

  async contractorGetRequestDetail(contractorUserId: string, requestId: string): Promise<ContractorRequestDetailView> {
    await this.requireActiveContractor(contractorUserId);
    const req = await this.requireRequest(requestId);
    if (req.contractorUserId !== contractorUserId) {
      throw new ContractorSelectionDomainError('Forbidden', 403, 'FORBIDDEN');
    }

    const offers = await this.offers.listByRequest(req.id);
    const engagement = req.engagementId ? await this.engagements.findById(req.engagementId) : null;
    const auditHistory = await this.audits.listByRequest(req.id);

    return {
      request: req,
      offers,
      engagement,
      auditHistory,
    };
  }

  async contractorListEngagements(contractorUserId: string, status?: string): Promise<ContractorProjectEngagementEntity[]> {
    await this.requireActiveContractor(contractorUserId);
    return this.engagements.listByContractor(contractorUserId, status);
  }

  async contractorListNotifications(contractorUserId: string): Promise<any[]> {
    await this.requireActiveContractor(contractorUserId);
    return this.notifications.listForUser(contractorUserId);
  }

  async contractorMarkNotificationRead(contractorUserId: string, notificationId: string): Promise<boolean> {
    await this.requireActiveContractor(contractorUserId);
    return this.notifications.markAsRead(notificationId, contractorUserId);
  }

  async adminListEngagements(adminUserId: string, status?: string): Promise<ContractorProjectEngagementEntity[]> {
    await this.requireActiveCustomer(adminUserId);
    return this.engagements.listAll(status);
  }

  async adminListReplacements(adminUserId: string, status?: any): Promise<ContractorReplacementRequestEntity[]> {
    await this.requireActiveCustomer(adminUserId);
    return this.replacements.listAll(status);
  }
}

import type {
  ContractorEngagementOfferEntity,
  ContractorEngagementOfferStatus,
  ContractorProjectEngagementEntity,
  ContractorProjectEngagementStatus,
  ContractorProjectRequestEntity,
  ContractorProjectRequestStatus,
  ContractorReplacementRequestEntity,
  ContractorReplacementRequestStatus,
  ContractorSelectionAuditEntity,
  ContractorSelectionNotificationEntity,
} from '../../domain/types.js';
import type {
  ContractorEngagementOfferRepositoryPort,
  ContractorProjectEngagementRepositoryPort,
  ContractorProjectRequestRepositoryPort,
  ContractorReplacementRequestRepositoryPort,
  ContractorSelectionAuditRepositoryPort,
  ContractorSelectionNotificationRepositoryPort,
} from '../../domain/ports.js';
import { ContractorProjectRequestModel } from '../models/ContractorProjectRequestModel.js';
import { ContractorEngagementOfferModel } from '../models/ContractorEngagementOfferModel.js';
import { ContractorProjectEngagementModel } from '../models/ContractorProjectEngagementModel.js';
import { ContractorReplacementRequestModel } from '../models/ContractorReplacementRequestModel.js';
import { ContractorSelectionAuditModel } from '../models/ContractorSelectionAuditModel.js';
import { ContractorSelectionNotificationModel } from '../models/ContractorSelectionNotificationModel.js';

function unwrapDoc<T>(doc: unknown): T & { _id: { toString(): string } } {
  const candidate = doc as { toObject?: () => unknown } | null;
  return (candidate && typeof candidate.toObject === 'function' ? candidate.toObject() : doc) as T & {
    _id: { toString(): string };
  };
}

function toRequestEntity(doc: unknown): ContractorProjectRequestEntity {
  const obj = unwrapDoc<Omit<ContractorProjectRequestEntity, 'id'>>(doc);
  return {
    id: obj._id.toString(),
    referenceCode: obj.referenceCode,
    tenantId: obj.tenantId,
    projectId: obj.projectId,
    customerUserId: obj.customerUserId,
    contractorUserId: obj.contractorUserId,
    projectName: obj.projectName,
    location: obj.location,
    propertyType: obj.propertyType,
    requirements: obj.requirements,
    scope: obj.scope,
    budget: obj.budget,
    expectedTimeline: obj.expectedTimeline,
    customerDisclosure: obj.customerDisclosure,
    attachments: obj.attachments || [],
    status: obj.status,
    expiresAt: obj.expiresAt ? new Date(obj.expiresAt) : undefined,
    contractorResponseNote: obj.contractorResponseNote,
    declineReason: obj.declineReason,
    respondedAt: obj.respondedAt ? new Date(obj.respondedAt) : undefined,
    withdrawnReason: obj.withdrawnReason,
    withdrawnAt: obj.withdrawnAt ? new Date(obj.withdrawnAt) : undefined,
    latestOfferVersion: obj.latestOfferVersion || 0,
    activeOfferId: obj.activeOfferId,
    engagementId: obj.engagementId,
    createdAt: new Date(obj.createdAt),
    updatedAt: new Date(obj.updatedAt),
  };
}

function toOfferEntity(doc: unknown): ContractorEngagementOfferEntity {
  const obj = unwrapDoc<Omit<ContractorEngagementOfferEntity, 'id'>>(doc);
  return {
    id: obj._id.toString(),
    requestId: obj.requestId,
    tenantId: obj.tenantId,
    projectId: obj.projectId,
    contractorUserId: obj.contractorUserId,
    customerUserId: obj.customerUserId,
    versionNumber: obj.versionNumber,
    projectReference: obj.projectReference,
    proposedConstructionScope: obj.proposedConstructionScope,
    estimatedFee: obj.estimatedFee,
    estimatedDuration: obj.estimatedDuration,
    deliverables: obj.deliverables || [],
    engagementTerms: obj.engagementTerms,
    validUntil: new Date(obj.validUntil),
    additionalRemarks: obj.additionalRemarks,
    status: obj.status,
    customerFeedback: obj.customerFeedback,
    submittedAt: new Date(obj.submittedAt),
    respondedAt: obj.respondedAt ? new Date(obj.respondedAt) : undefined,
    withdrawnAt: obj.withdrawnAt ? new Date(obj.withdrawnAt) : undefined,
    createdAt: new Date(obj.createdAt),
    updatedAt: new Date(obj.updatedAt),
  };
}

function toEngagementEntity(doc: unknown): ContractorProjectEngagementEntity {
  const obj = unwrapDoc<Omit<ContractorProjectEngagementEntity, 'id'>>(doc);
  return {
    id: obj._id.toString(),
    engagementCode: obj.engagementCode,
    requestId: obj.requestId,
    offerId: obj.offerId,
    offerVersion: obj.offerVersion,
    tenantId: obj.tenantId,
    projectId: obj.projectId,
    customerUserId: obj.customerUserId,
    contractorUserId: obj.contractorUserId,
    projectName: obj.projectName,
    location: obj.location,
    propertyType: obj.propertyType,
    agreedScope: obj.agreedScope,
    agreedFee: obj.agreedFee,
    agreedDeliverables: obj.agreedDeliverables || [],
    agreedTerms: obj.agreedTerms,
    estimatedDuration: obj.estimatedDuration,
    status: obj.status,
    confirmedAt: new Date(obj.confirmedAt),
    replacedByEngagementId: obj.replacedByEngagementId,
    supersededAt: obj.supersededAt ? new Date(obj.supersededAt) : undefined,
    terminationOrReplacementReason: obj.terminationOrReplacementReason,
    closedBy: obj.closedBy,
    createdAt: new Date(obj.createdAt),
    updatedAt: new Date(obj.updatedAt),
  };
}

function toReplacementEntity(doc: unknown): ContractorReplacementRequestEntity {
  const obj = unwrapDoc<Omit<ContractorReplacementRequestEntity, 'id'>>(doc);
  return {
    id: obj._id.toString(),
    engagementId: obj.engagementId,
    tenantId: obj.tenantId,
    projectId: obj.projectId,
    requestedByUserId: obj.requestedByUserId,
    requestedByRole: obj.requestedByRole,
    currentContractorUserId: obj.currentContractorUserId,
    requestType: obj.requestType,
    reason: obj.reason,
    proposedReplacementContractorUserId: obj.proposedReplacementContractorUserId,
    status: obj.status,
    reviewedByUserId: obj.reviewedByUserId,
    reviewerName: obj.reviewerName,
    reviewNotes: obj.reviewNotes,
    reviewedAt: obj.reviewedAt ? new Date(obj.reviewedAt) : undefined,
    resultingEngagementId: obj.resultingEngagementId,
    createdAt: new Date(obj.createdAt),
    updatedAt: new Date(obj.updatedAt),
  };
}

function toAuditEntity(doc: unknown): ContractorSelectionAuditEntity {
  const obj = unwrapDoc<Omit<ContractorSelectionAuditEntity, 'id'>>(doc);
  return {
    id: obj._id.toString(),
    tenantId: obj.tenantId,
    projectId: obj.projectId,
    requestId: obj.requestId,
    offerId: obj.offerId,
    engagementId: obj.engagementId,
    replacementRequestId: obj.replacementRequestId,
    action: obj.action,
    actorUserId: obj.actorUserId,
    actorRole: obj.actorRole,
    reason: obj.reason,
    notes: obj.notes,
    metadata: obj.metadata,
    occurredAt: new Date(obj.occurredAt),
  };
}

function toNotificationEntity(doc: unknown): ContractorSelectionNotificationEntity {
  const obj = unwrapDoc<Omit<ContractorSelectionNotificationEntity, 'id'>>(doc);
  return {
    id: obj._id.toString(),
    recipientUserId: obj.recipientUserId,
    recipientRole: obj.recipientRole,
    type: obj.type,
    title: obj.title,
    message: obj.message,
    isRead: obj.isRead,
    readAt: obj.readAt ? new Date(obj.readAt) : undefined,
    metadata: obj.metadata,
    createdAt: new Date(obj.createdAt),
  };
}

export class MongooseContractorProjectRequestRepository implements ContractorProjectRequestRepositoryPort {
  async create(entity: Omit<ContractorProjectRequestEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ContractorProjectRequestEntity> {
    const created = await ContractorProjectRequestModel.create(entity);
    return toRequestEntity(created);
  }

  async findById(id: string): Promise<ContractorProjectRequestEntity | null> {
    const found = await ContractorProjectRequestModel.findById(id);
    return found ? toRequestEntity(found) : null;
  }

  async findByReference(referenceCode: string): Promise<ContractorProjectRequestEntity | null> {
    const found = await ContractorProjectRequestModel.findOne({ referenceCode });
    return found ? toRequestEntity(found) : null;
  }

  async findActiveByProjectAndContractor(tenantId: string, projectId: string, contractorUserId: string): Promise<ContractorProjectRequestEntity | null> {
    const found = await ContractorProjectRequestModel.findOne({
      tenantId,
      projectId,
      contractorUserId,
      status: { $in: ['pending', 'accepted'] },
    });
    return found ? toRequestEntity(found) : null;
  }

  async listByCustomer(customerUserId: string, filter?: { status?: string; search?: string }): Promise<ContractorProjectRequestEntity[]> {
    const query: Record<string, unknown> = { customerUserId };
    if (filter?.status) query.status = filter.status;
    if (filter?.search) {
      query.$or = [
        { referenceCode: { $regex: filter.search, $options: 'i' } },
        { projectName: { $regex: filter.search, $options: 'i' } },
        { location: { $regex: filter.search, $options: 'i' } },
      ];
    }
    const docs = await ContractorProjectRequestModel.find(query).sort({ createdAt: -1 });
    return docs.map(toRequestEntity);
  }

  async listByContractor(contractorUserId: string, filter?: { status?: string; search?: string }): Promise<ContractorProjectRequestEntity[]> {
    const query: Record<string, unknown> = { contractorUserId };
    if (filter?.status) query.status = filter.status;
    if (filter?.search) {
      query.$or = [
        { referenceCode: { $regex: filter.search, $options: 'i' } },
        { projectName: { $regex: filter.search, $options: 'i' } },
        { location: { $regex: filter.search, $options: 'i' } },
      ];
    }
    const docs = await ContractorProjectRequestModel.find(query).sort({ createdAt: -1 });
    return docs.map(toRequestEntity);
  }

  async updateById(id: string, updates: Partial<ContractorProjectRequestEntity>): Promise<ContractorProjectRequestEntity | null> {
    const updated = await ContractorProjectRequestModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toRequestEntity(updated) : null;
  }

  async atomicTransitionStatus(
    requestId: string,
    expectedStatuses: ContractorProjectRequestStatus[],
    updates: Partial<ContractorProjectRequestEntity>
  ): Promise<ContractorProjectRequestEntity | null> {
    const updated = await ContractorProjectRequestModel.findOneAndUpdate(
      { _id: requestId, status: { $in: expectedStatuses } },
      { $set: updates },
      { new: true }
    );
    return updated ? toRequestEntity(updated) : null;
  }
}

export class MongooseContractorEngagementOfferRepository implements ContractorEngagementOfferRepositoryPort {
  async create(entity: Omit<ContractorEngagementOfferEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ContractorEngagementOfferEntity> {
    const created = await ContractorEngagementOfferModel.create(entity);
    return toOfferEntity(created);
  }

  async findById(id: string): Promise<ContractorEngagementOfferEntity | null> {
    const found = await ContractorEngagementOfferModel.findById(id);
    return found ? toOfferEntity(found) : null;
  }

  async listByRequest(requestId: string): Promise<ContractorEngagementOfferEntity[]> {
    const docs = await ContractorEngagementOfferModel.find({ requestId }).sort({ versionNumber: -1 });
    return docs.map(toOfferEntity);
  }

  async findLatestForRequest(requestId: string): Promise<ContractorEngagementOfferEntity | null> {
    const doc = await ContractorEngagementOfferModel.findOne({ requestId }).sort({ versionNumber: -1 });
    return doc ? toOfferEntity(doc) : null;
  }

  async updateById(id: string, updates: Partial<ContractorEngagementOfferEntity>): Promise<ContractorEngagementOfferEntity | null> {
    const updated = await ContractorEngagementOfferModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toOfferEntity(updated) : null;
  }

  async atomicTransitionStatus(
    offerId: string,
    expectedStatuses: ContractorEngagementOfferStatus[],
    updates: Partial<ContractorEngagementOfferEntity>
  ): Promise<ContractorEngagementOfferEntity | null> {
    const updated = await ContractorEngagementOfferModel.findOneAndUpdate(
      { _id: offerId, status: { $in: expectedStatuses } },
      { $set: updates },
      { new: true }
    );
    return updated ? toOfferEntity(updated) : null;
  }
}

export class MongooseContractorProjectEngagementRepository implements ContractorProjectEngagementRepositoryPort {
  async create(entity: Omit<ContractorProjectEngagementEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ContractorProjectEngagementEntity> {
    const created = await ContractorProjectEngagementModel.create(entity);
    return toEngagementEntity(created);
  }

  async findById(id: string): Promise<ContractorProjectEngagementEntity | null> {
    const found = await ContractorProjectEngagementModel.findById(id);
    return found ? toEngagementEntity(found) : null;
  }

  async findByEngagementCode(code: string): Promise<ContractorProjectEngagementEntity | null> {
    const found = await ContractorProjectEngagementModel.findOne({ engagementCode: code });
    return found ? toEngagementEntity(found) : null;
  }

  async findActiveByProject(tenantId: string, projectId: string): Promise<ContractorProjectEngagementEntity | null> {
    const found = await ContractorProjectEngagementModel.findOne({
      tenantId,
      projectId,
      status: { $in: ['active', 'replacement_pending'] },
    });
    return found ? toEngagementEntity(found) : null;
  }

  async listByCustomer(customerUserId: string, status?: string): Promise<ContractorProjectEngagementEntity[]> {
    const query: Record<string, unknown> = { customerUserId };
    if (status) query.status = status;
    const docs = await ContractorProjectEngagementModel.find(query).sort({ createdAt: -1 });
    return docs.map(toEngagementEntity);
  }

  async listByContractor(contractorUserId: string, status?: string): Promise<ContractorProjectEngagementEntity[]> {
    const query: Record<string, unknown> = { contractorUserId };
    if (status) query.status = status;
    const docs = await ContractorProjectEngagementModel.find(query).sort({ createdAt: -1 });
    return docs.map(toEngagementEntity);
  }

  async listAll(status?: string): Promise<ContractorProjectEngagementEntity[]> {
    const query: Record<string, unknown> = {};
    if (status) query.status = status;
    const docs = await ContractorProjectEngagementModel.find(query).sort({ createdAt: -1 });
    return docs.map(toEngagementEntity);
  }

  async updateById(id: string, updates: Partial<ContractorProjectEngagementEntity>): Promise<ContractorProjectEngagementEntity | null> {
    const updated = await ContractorProjectEngagementModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toEngagementEntity(updated) : null;
  }

  async atomicTransitionStatus(
    engagementId: string,
    expectedStatuses: ContractorProjectEngagementStatus[],
    updates: Partial<ContractorProjectEngagementEntity>
  ): Promise<ContractorProjectEngagementEntity | null> {
    const updated = await ContractorProjectEngagementModel.findOneAndUpdate(
      { _id: engagementId, status: { $in: expectedStatuses } },
      { $set: updates },
      { new: true }
    );
    return updated ? toEngagementEntity(updated) : null;
  }
}

export class MongooseContractorReplacementRequestRepository implements ContractorReplacementRequestRepositoryPort {
  async create(entity: Omit<ContractorReplacementRequestEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ContractorReplacementRequestEntity> {
    const created = await ContractorReplacementRequestModel.create(entity);
    return toReplacementEntity(created);
  }

  async findById(id: string): Promise<ContractorReplacementRequestEntity | null> {
    const found = await ContractorReplacementRequestModel.findById(id);
    return found ? toReplacementEntity(found) : null;
  }

  async listByEngagement(engagementId: string): Promise<ContractorReplacementRequestEntity[]> {
    const docs = await ContractorReplacementRequestModel.find({ engagementId }).sort({ createdAt: -1 });
    return docs.map(toReplacementEntity);
  }

  async listAll(status?: ContractorReplacementRequestStatus): Promise<ContractorReplacementRequestEntity[]> {
    const query: Record<string, unknown> = {};
    if (status) query.status = status;
    const docs = await ContractorReplacementRequestModel.find(query).sort({ createdAt: -1 });
    return docs.map(toReplacementEntity);
  }

  async updateById(id: string, updates: Partial<ContractorReplacementRequestEntity>): Promise<ContractorReplacementRequestEntity | null> {
    const updated = await ContractorReplacementRequestModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toReplacementEntity(updated) : null;
  }
}

export class MongooseContractorSelectionAuditRepository implements ContractorSelectionAuditRepositoryPort {
  async record(audit: Omit<ContractorSelectionAuditEntity, 'id'>): Promise<ContractorSelectionAuditEntity> {
    const created = await ContractorSelectionAuditModel.create(audit);
    return toAuditEntity(created);
  }

  async listByProject(tenantId: string, projectId: string): Promise<ContractorSelectionAuditEntity[]> {
    const docs = await ContractorSelectionAuditModel.find({ tenantId, projectId }).sort({ occurredAt: -1 });
    return docs.map(toAuditEntity);
  }

  async listByRequest(requestId: string): Promise<ContractorSelectionAuditEntity[]> {
    const docs = await ContractorSelectionAuditModel.find({ requestId }).sort({ occurredAt: -1 });
    return docs.map(toAuditEntity);
  }
}

export class MongooseContractorSelectionNotificationRepository implements ContractorSelectionNotificationRepositoryPort {
  async notify(notification: Omit<ContractorSelectionNotificationEntity, 'id' | 'isRead' | 'createdAt'>): Promise<ContractorSelectionNotificationEntity> {
    const created = await ContractorSelectionNotificationModel.create(notification);
    return toNotificationEntity(created);
  }

  async listForUser(userId: string, unreadOnly?: boolean): Promise<ContractorSelectionNotificationEntity[]> {
    const query: Record<string, unknown> = { recipientUserId: userId };
    if (unreadOnly) query.isRead = false;
    const docs = await ContractorSelectionNotificationModel.find(query).sort({ createdAt: -1 });
    return docs.map(toNotificationEntity);
  }

  async markAsRead(notificationId: string, userId: string): Promise<boolean> {
    const updated = await ContractorSelectionNotificationModel.findOneAndUpdate(
      { _id: notificationId, recipientUserId: userId },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );
    return !!updated;
  }
}

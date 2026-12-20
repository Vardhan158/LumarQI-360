import { ContractorProjectRequestModel } from '../models/ContractorProjectRequestModel.js';
import { ContractorEngagementOfferModel } from '../models/ContractorEngagementOfferModel.js';
import { ContractorProjectEngagementModel } from '../models/ContractorProjectEngagementModel.js';
import { ContractorReplacementRequestModel } from '../models/ContractorReplacementRequestModel.js';
import { ContractorSelectionAuditModel } from '../models/ContractorSelectionAuditModel.js';
import { ContractorSelectionNotificationModel } from '../models/ContractorSelectionNotificationModel.js';
function toRequestEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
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
function toOfferEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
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
function toEngagementEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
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
function toReplacementEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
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
function toAuditEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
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
function toNotificationEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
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
export class MongooseContractorProjectRequestRepository {
    async create(entity) {
        const created = await ContractorProjectRequestModel.create(entity);
        return toRequestEntity(created);
    }
    async findById(id) {
        const found = await ContractorProjectRequestModel.findById(id);
        return found ? toRequestEntity(found) : null;
    }
    async findByReference(referenceCode) {
        const found = await ContractorProjectRequestModel.findOne({ referenceCode });
        return found ? toRequestEntity(found) : null;
    }
    async findActiveByProjectAndContractor(tenantId, projectId, contractorUserId) {
        const found = await ContractorProjectRequestModel.findOne({
            tenantId,
            projectId,
            contractorUserId,
            status: { $in: ['pending', 'accepted'] },
        });
        return found ? toRequestEntity(found) : null;
    }
    async listByCustomer(customerUserId, filter) {
        const query = { customerUserId };
        if (filter?.status)
            query.status = filter.status;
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
    async listByContractor(contractorUserId, filter) {
        const query = { contractorUserId };
        if (filter?.status)
            query.status = filter.status;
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
    async updateById(id, updates) {
        const updated = await ContractorProjectRequestModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
        return updated ? toRequestEntity(updated) : null;
    }
    async atomicTransitionStatus(requestId, expectedStatuses, updates) {
        const updated = await ContractorProjectRequestModel.findOneAndUpdate({ _id: requestId, status: { $in: expectedStatuses } }, { $set: updates }, { returnDocument: 'after' });
        return updated ? toRequestEntity(updated) : null;
    }
}
export class MongooseContractorEngagementOfferRepository {
    async create(entity) {
        const created = await ContractorEngagementOfferModel.create(entity);
        return toOfferEntity(created);
    }
    async findById(id) {
        const found = await ContractorEngagementOfferModel.findById(id);
        return found ? toOfferEntity(found) : null;
    }
    async listByRequest(requestId) {
        const docs = await ContractorEngagementOfferModel.find({ requestId }).sort({ versionNumber: -1 });
        return docs.map(toOfferEntity);
    }
    async findLatestForRequest(requestId) {
        const doc = await ContractorEngagementOfferModel.findOne({ requestId }).sort({ versionNumber: -1 });
        return doc ? toOfferEntity(doc) : null;
    }
    async updateById(id, updates) {
        const updated = await ContractorEngagementOfferModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
        return updated ? toOfferEntity(updated) : null;
    }
    async atomicTransitionStatus(offerId, expectedStatuses, updates) {
        const updated = await ContractorEngagementOfferModel.findOneAndUpdate({ _id: offerId, status: { $in: expectedStatuses } }, { $set: updates }, { returnDocument: 'after' });
        return updated ? toOfferEntity(updated) : null;
    }
}
export class MongooseContractorProjectEngagementRepository {
    async create(entity) {
        const created = await ContractorProjectEngagementModel.create(entity);
        return toEngagementEntity(created);
    }
    async findById(id) {
        const found = await ContractorProjectEngagementModel.findById(id);
        return found ? toEngagementEntity(found) : null;
    }
    async findByEngagementCode(code) {
        const found = await ContractorProjectEngagementModel.findOne({ engagementCode: code });
        return found ? toEngagementEntity(found) : null;
    }
    async findActiveByProject(tenantId, projectId) {
        const found = await ContractorProjectEngagementModel.findOne({
            tenantId,
            projectId,
            status: { $in: ['active', 'replacement_pending'] },
        });
        return found ? toEngagementEntity(found) : null;
    }
    async listByCustomer(customerUserId, status) {
        const query = { customerUserId };
        if (status)
            query.status = status;
        const docs = await ContractorProjectEngagementModel.find(query).sort({ createdAt: -1 });
        return docs.map(toEngagementEntity);
    }
    async listByContractor(contractorUserId, status) {
        const query = { contractorUserId };
        if (status)
            query.status = status;
        const docs = await ContractorProjectEngagementModel.find(query).sort({ createdAt: -1 });
        return docs.map(toEngagementEntity);
    }
    async listAll(status) {
        const query = {};
        if (status)
            query.status = status;
        const docs = await ContractorProjectEngagementModel.find(query).sort({ createdAt: -1 });
        return docs.map(toEngagementEntity);
    }
    async updateById(id, updates) {
        const updated = await ContractorProjectEngagementModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
        return updated ? toEngagementEntity(updated) : null;
    }
    async atomicTransitionStatus(engagementId, expectedStatuses, updates) {
        const updated = await ContractorProjectEngagementModel.findOneAndUpdate({ _id: engagementId, status: { $in: expectedStatuses } }, { $set: updates }, { returnDocument: 'after' });
        return updated ? toEngagementEntity(updated) : null;
    }
}
export class MongooseContractorReplacementRequestRepository {
    async create(entity) {
        const created = await ContractorReplacementRequestModel.create(entity);
        return toReplacementEntity(created);
    }
    async findById(id) {
        const found = await ContractorReplacementRequestModel.findById(id);
        return found ? toReplacementEntity(found) : null;
    }
    async listByEngagement(engagementId) {
        const docs = await ContractorReplacementRequestModel.find({ engagementId }).sort({ createdAt: -1 });
        return docs.map(toReplacementEntity);
    }
    async listAll(status) {
        const query = {};
        if (status)
            query.status = status;
        const docs = await ContractorReplacementRequestModel.find(query).sort({ createdAt: -1 });
        return docs.map(toReplacementEntity);
    }
    async updateById(id, updates) {
        const updated = await ContractorReplacementRequestModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
        return updated ? toReplacementEntity(updated) : null;
    }
}
export class MongooseContractorSelectionAuditRepository {
    async record(audit) {
        const created = await ContractorSelectionAuditModel.create(audit);
        return toAuditEntity(created);
    }
    async listByProject(tenantId, projectId) {
        const docs = await ContractorSelectionAuditModel.find({ tenantId, projectId }).sort({ occurredAt: -1 });
        return docs.map(toAuditEntity);
    }
    async listByRequest(requestId) {
        const docs = await ContractorSelectionAuditModel.find({ requestId }).sort({ occurredAt: -1 });
        return docs.map(toAuditEntity);
    }
}
export class MongooseContractorSelectionNotificationRepository {
    async notify(notification) {
        const created = await ContractorSelectionNotificationModel.create(notification);
        return toNotificationEntity(created);
    }
    async listForUser(userId, unreadOnly) {
        const query = { recipientUserId: userId };
        if (unreadOnly)
            query.isRead = false;
        const docs = await ContractorSelectionNotificationModel.find(query).sort({ createdAt: -1 });
        return docs.map(toNotificationEntity);
    }
    async markAsRead(notificationId, userId) {
        const updated = await ContractorSelectionNotificationModel.findOneAndUpdate({ _id: notificationId, recipientUserId: userId }, { $set: { isRead: true, readAt: new Date() } }, { returnDocument: 'after' });
        return !!updated;
    }
}

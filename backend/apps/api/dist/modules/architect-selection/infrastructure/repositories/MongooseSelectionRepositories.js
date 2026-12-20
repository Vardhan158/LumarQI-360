import crypto from 'node:crypto';
import { SelectionDomainError } from '../../domain/errors.js';
import { EngagementOfferModel, } from '../models/EngagementOfferModel.js';
import { ProjectEngagementModel, } from '../models/ProjectEngagementModel.js';
import { ProjectRequestModel, } from '../models/ProjectRequestModel.js';
import { ReplacementRequestModel, } from '../models/ReplacementRequestModel.js';
import { SelectionAuditModel, } from '../models/SelectionAuditModel.js';
import { SelectionNotificationModel, } from '../models/SelectionNotificationModel.js';
function mapRequest(doc) {
    return {
        id: String(doc._id),
        referenceCode: doc.referenceCode,
        tenantId: doc.tenantId,
        projectId: doc.projectId,
        customerUserId: doc.customerUserId,
        architectUserId: doc.architectUserId,
        projectName: doc.projectName,
        location: doc.location,
        propertyType: doc.propertyType,
        requirements: doc.requirements,
        scope: doc.scope,
        budget: {
            minAmount: doc.budget?.minAmount,
            maxAmount: doc.budget?.maxAmount,
            currency: doc.budget?.currency || 'INR',
            notes: doc.budget?.notes,
        },
        expectedTimeline: doc.expectedTimeline,
        customerDisclosure: {
            displayName: doc.customerDisclosure.displayName,
            companyOrHousehold: doc.customerDisclosure.companyOrHousehold,
            contactEmail: doc.customerDisclosure.contactEmail,
            contactPhone: doc.customerDisclosure.contactPhone,
            discloseContactDetails: Boolean(doc.customerDisclosure.discloseContactDetails),
        },
        attachments: (doc.attachments || []).map((a) => ({
            id: a.id,
            title: a.title,
            originalFileName: a.originalFileName,
            storageKey: a.storageKey,
            mimeType: a.mimeType,
            sizeBytes: a.sizeBytes,
            sha256: a.sha256,
            uploadedBy: a.uploadedBy,
            uploadedAt: a.uploadedAt,
        })),
        status: doc.status,
        expiresAt: doc.expiresAt,
        architectResponseNote: doc.architectResponseNote,
        declineReason: doc.declineReason,
        respondedAt: doc.respondedAt,
        withdrawnReason: doc.withdrawnReason,
        withdrawnAt: doc.withdrawnAt,
        latestOfferVersion: doc.latestOfferVersion ?? 0,
        activeOfferId: doc.activeOfferId,
        engagementId: doc.engagementId,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
    };
}
function mapOffer(doc) {
    return {
        id: String(doc._id),
        requestId: doc.requestId,
        tenantId: doc.tenantId,
        projectId: doc.projectId,
        architectUserId: doc.architectUserId,
        customerUserId: doc.customerUserId,
        versionNumber: doc.versionNumber,
        projectReference: doc.projectReference,
        proposedServiceScope: doc.proposedServiceScope,
        professionalFee: {
            applicable: Boolean(doc.professionalFee?.applicable),
            amount: doc.professionalFee?.amount,
            currency: doc.professionalFee?.currency,
            feeStructure: doc.professionalFee?.feeStructure,
            feeNotes: doc.professionalFee?.feeNotes,
        },
        estimatedDuration: doc.estimatedDuration,
        deliverables: [...(doc.deliverables || [])],
        engagementTerms: doc.engagementTerms,
        validUntil: doc.validUntil,
        additionalRemarks: doc.additionalRemarks,
        status: doc.status,
        customerFeedback: doc.customerFeedback,
        submittedAt: doc.submittedAt,
        respondedAt: doc.respondedAt,
        withdrawnAt: doc.withdrawnAt,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
    };
}
function mapEngagement(doc) {
    return {
        id: String(doc._id),
        engagementCode: doc.engagementCode,
        requestId: doc.requestId,
        offerId: doc.offerId,
        offerVersion: doc.offerVersion,
        tenantId: doc.tenantId,
        projectId: doc.projectId,
        customerUserId: doc.customerUserId,
        architectUserId: doc.architectUserId,
        projectName: doc.projectName,
        location: doc.location,
        propertyType: doc.propertyType,
        agreedScope: doc.agreedScope,
        agreedFee: {
            applicable: Boolean(doc.agreedFee?.applicable),
            amount: doc.agreedFee?.amount,
            currency: doc.agreedFee?.currency,
            feeStructure: doc.agreedFee?.feeStructure,
            feeNotes: doc.agreedFee?.feeNotes,
        },
        agreedDeliverables: [...(doc.agreedDeliverables || [])],
        agreedTerms: doc.agreedTerms,
        estimatedDuration: doc.estimatedDuration,
        status: doc.status,
        confirmedAt: doc.confirmedAt,
        replacedByEngagementId: doc.replacedByEngagementId,
        supersededAt: doc.supersededAt,
        terminationOrReplacementReason: doc.terminationOrReplacementReason,
        closedBy: doc.closedBy,
        serviceCompletion: doc.serviceCompletion
            ? {
                submittedAt: doc.serviceCompletion.submittedAt,
                completionReport: doc.serviceCompletion.completionReport,
                deliverablesSummary: [
                    ...(doc.serviceCompletion.deliverablesSummary || []),
                ],
                warrantyPeriodMonths: doc.serviceCompletion.warrantyPeriodMonths,
            }
            : undefined,
        closureConfirmation: doc.closureConfirmation
            ? {
                confirmedAt: doc.closureConfirmation.confirmedAt,
                rating: doc.closureConfirmation.rating,
                customerFeedback: doc.closureConfirmation.customerFeedback,
                closedBy: doc.closureConfirmation.closedBy,
            }
            : undefined,
        archivedAt: doc.archivedAt,
        feeMilestones: doc.feeMilestones
            ? doc.feeMilestones.map((m) => ({
                id: m.id,
                milestoneName: m.milestoneName,
                amount: m.amount,
                percentage: m.percentage,
                status: m.status,
                authorizedAt: m.authorizedAt,
                paidAt: m.paidAt,
            }))
            : undefined,
        warrantyQueries: doc.warrantyQueries
            ? doc.warrantyQueries.map((q) => ({
                id: q.id,
                submittedBy: q.submittedBy,
                subject: q.subject,
                description: q.description,
                priority: q.priority,
                status: q.status,
                response: q.response,
                respondedBy: q.respondedBy,
                respondedAt: q.respondedAt,
                submittedAt: q.submittedAt,
                updatedAt: q.updatedAt,
            }))
            : undefined,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
    };
}
function mapReplacement(doc) {
    return {
        id: String(doc._id),
        engagementId: doc.engagementId,
        tenantId: doc.tenantId,
        projectId: doc.projectId,
        requestedByUserId: doc.requestedByUserId,
        requestedByRole: doc.requestedByRole,
        currentArchitectUserId: doc.currentArchitectUserId,
        requestType: doc.requestType,
        reason: doc.reason,
        proposedReplacementArchitectUserId: doc.proposedReplacementArchitectUserId,
        status: doc.status,
        reviewedByUserId: doc.reviewedByUserId,
        reviewerName: doc.reviewerName,
        reviewNotes: doc.reviewNotes,
        reviewedAt: doc.reviewedAt,
        resultingEngagementId: doc.resultingEngagementId,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
    };
}
function mapAudit(doc) {
    return {
        id: String(doc._id),
        tenantId: doc.tenantId,
        projectId: doc.projectId,
        requestId: doc.requestId,
        offerId: doc.offerId,
        engagementId: doc.engagementId,
        replacementRequestId: doc.replacementRequestId,
        action: doc.action,
        actorUserId: doc.actorUserId,
        actorRole: doc.actorRole,
        reason: doc.reason,
        notes: doc.notes,
        auditHash: doc.auditHash,
        metadata: doc.metadata,
        occurredAt: doc.occurredAt,
    };
}
function mapNotification(doc) {
    return {
        id: String(doc._id),
        recipientUserId: doc.recipientUserId,
        recipientRole: doc.recipientRole,
        type: doc.type,
        title: doc.title,
        message: doc.message,
        isRead: doc.isRead,
        readAt: doc.readAt,
        metadata: doc.metadata,
        createdAt: doc.createdAt,
    };
}
export class MongooseProjectRequestRepository {
    async create(data) {
        const doc = await ProjectRequestModel.create(data);
        return mapRequest(doc);
    }
    async findById(requestId) {
        const doc = await ProjectRequestModel.findById(requestId).catch(() => null);
        return doc ? mapRequest(doc) : null;
    }
    async findOpenRequestForProjectAndArchitect(tenantId, projectId, architectUserId) {
        const doc = await ProjectRequestModel.findOne({
            tenantId,
            projectId,
            architectUserId,
            status: { $in: ['pending', 'accepted'] },
        });
        return doc ? mapRequest(doc) : null;
    }
    async listByArchitect(architectUserId, filter) {
        const query = { architectUserId };
        if (filter?.status)
            query.status = filter.status;
        if (filter?.search?.trim()) {
            const q = filter.search.trim();
            const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
            query.$or = [
                { projectName: regex },
                { referenceCode: regex },
                { location: regex },
                { propertyType: regex },
            ];
        }
        const docs = await ProjectRequestModel.find(query).sort({ createdAt: -1 });
        return docs.map(mapRequest);
    }
    async listByCustomer(customerUserId, filter) {
        const query = { customerUserId };
        if (filter?.status)
            query.status = filter.status;
        if (filter?.search?.trim()) {
            const q = filter.search.trim();
            const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
            query.$or = [
                { projectName: regex },
                { referenceCode: regex },
                { location: regex },
                { propertyType: regex },
            ];
        }
        const docs = await ProjectRequestModel.find(query).sort({ createdAt: -1 });
        return docs.map(mapRequest);
    }
    async countByArchitectAndStatus(architectUserId, status) {
        return ProjectRequestModel.countDocuments({ architectUserId, status });
    }
    async updateById(requestId, patch) {
        const doc = await ProjectRequestModel.findByIdAndUpdate(requestId, { $set: patch }, { returnDocument: 'after' }).catch(() => null);
        return doc ? mapRequest(doc) : null;
    }
    async appendAttachment(requestId, attachment) {
        const doc = await ProjectRequestModel.findByIdAndUpdate(requestId, { $push: { attachments: attachment } }, { returnDocument: 'after' }).catch(() => null);
        return doc ? mapRequest(doc) : null;
    }
    async atomicTransitionStatus(requestId, expectedStatuses, patch) {
        const doc = await ProjectRequestModel.findOneAndUpdate({ _id: requestId, status: { $in: expectedStatuses } }, { $set: patch }, { returnDocument: 'after' }).catch(() => null);
        return doc ? mapRequest(doc) : null;
    }
}
export class MongooseEngagementOfferRepository {
    async create(data) {
        const doc = await EngagementOfferModel.create(data);
        return mapOffer(doc);
    }
    async findById(offerId) {
        const doc = await EngagementOfferModel.findById(offerId).catch(() => null);
        return doc ? mapOffer(doc) : null;
    }
    async listByRequestId(requestId) {
        const docs = await EngagementOfferModel.find({ requestId }).sort({
            versionNumber: -1,
        });
        return docs.map(mapOffer);
    }
    async supersedeOpenOffersForRequest(requestId, now) {
        await EngagementOfferModel.updateMany({
            requestId,
            status: { $in: ['pending_customer_review', 'revision_requested'] },
        }, { $set: { status: 'superseded', respondedAt: now } });
    }
    async atomicTransitionStatus(offerId, expectedStatuses, patch) {
        const doc = await EngagementOfferModel.findOneAndUpdate({ _id: offerId, status: { $in: expectedStatuses } }, { $set: patch }, { returnDocument: 'after' }).catch(() => null);
        return doc ? mapOffer(doc) : null;
    }
    async updateById(offerId, patch) {
        const doc = await EngagementOfferModel.findByIdAndUpdate(offerId, { $set: patch }, { returnDocument: 'after' }).catch(() => null);
        return doc ? mapOffer(doc) : null;
    }
}
export class MongooseProjectEngagementRepository {
    async create(data) {
        try {
            const doc = await ProjectEngagementModel.create(data);
            return mapEngagement(doc);
        }
        catch (err) {
            if (typeof err === 'object' &&
                err !== null &&
                'code' in err &&
                err.code === 11000) {
                throw new SelectionDomainError('Project already has an active architect engagement.', 409, 'DUPLICATE_ACTIVE_ENGAGEMENT');
            }
            throw err;
        }
    }
    async findById(engagementId) {
        const doc = await ProjectEngagementModel.findById(engagementId).catch(() => null);
        return doc ? mapEngagement(doc) : null;
    }
    async findActiveByProject(tenantId, projectId) {
        const doc = await ProjectEngagementModel.findOne({
            tenantId,
            projectId,
            status: { $in: ['active', 'replacement_pending'] },
        });
        return doc ? mapEngagement(doc) : null;
    }
    async listByArchitect(architectUserId, filter) {
        const query = { architectUserId };
        if (filter?.status)
            query.status = filter.status;
        const docs = await ProjectEngagementModel.find(query).sort({
            confirmedAt: -1,
        });
        return docs.map(mapEngagement);
    }
    async listByCustomer(customerUserId, filter) {
        const query = { customerUserId };
        if (filter?.status)
            query.status = filter.status;
        const docs = await ProjectEngagementModel.find(query).sort({
            confirmedAt: -1,
        });
        return docs.map(mapEngagement);
    }
    async listAll(filter) {
        const query = {};
        if (filter?.status)
            query.status = filter.status;
        const docs = await ProjectEngagementModel.find(query).sort({
            confirmedAt: -1,
        });
        return docs.map(mapEngagement);
    }
    async countActiveByArchitect(architectUserId) {
        return ProjectEngagementModel.countDocuments({
            architectUserId,
            status: { $in: ['active', 'replacement_pending'] },
        });
    }
    async atomicTransitionStatus(engagementId, expectedStatuses, patch) {
        const doc = await ProjectEngagementModel.findOneAndUpdate({ _id: engagementId, status: { $in: expectedStatuses } }, { $set: patch }, { returnDocument: 'after' }).catch(() => null);
        return doc ? mapEngagement(doc) : null;
    }
    async updateById(engagementId, patch) {
        const doc = await ProjectEngagementModel.findByIdAndUpdate(engagementId, { $set: patch }, { returnDocument: 'after' }).catch(() => null);
        return doc ? mapEngagement(doc) : null;
    }
    async deleteById(engagementId) {
        const res = await ProjectEngagementModel.findByIdAndDelete(engagementId).catch(() => null);
        return Boolean(res);
    }
}
export class MongooseReplacementRequestRepository {
    async create(data) {
        const doc = await ReplacementRequestModel.create(data);
        return mapReplacement(doc);
    }
    async findById(replacementRequestId) {
        const doc = await ReplacementRequestModel.findById(replacementRequestId).catch(() => null);
        return doc ? mapReplacement(doc) : null;
    }
    async findPendingByEngagementId(engagementId) {
        const doc = await ReplacementRequestModel.findOne({
            engagementId,
            status: 'pending_admin_review',
        });
        return doc ? mapReplacement(doc) : null;
    }
    async listByEngagementId(engagementId) {
        const docs = await ReplacementRequestModel.find({ engagementId }).sort({
            createdAt: -1,
        });
        return docs.map(mapReplacement);
    }
    async list(filter) {
        const query = {};
        if (filter?.status)
            query.status = filter.status;
        const docs = await ReplacementRequestModel.find(query).sort({
            createdAt: -1,
        });
        return docs.map(mapReplacement);
    }
    async atomicTransitionDecision(replacementRequestId, expectedStatus, patch) {
        const doc = await ReplacementRequestModel.findOneAndUpdate({ _id: replacementRequestId, status: expectedStatus }, { $set: patch }, { returnDocument: 'after' }).catch(() => null);
        return doc ? mapReplacement(doc) : null;
    }
}
export class MongooseSelectionAuditRepository {
    async record(entry) {
        const occurredAt = entry.occurredAt || new Date();
        const payload = `${entry.tenantId}:${entry.projectId}:${entry.action}:${entry.actorUserId}:${occurredAt.toISOString()}`;
        const auditHash = crypto.createHash('sha256').update(payload).digest('hex');
        const doc = await SelectionAuditModel.create({
            ...entry,
            occurredAt,
            auditHash,
        });
        return mapAudit(doc);
    }
    async listByRequestId(requestId) {
        const docs = await SelectionAuditModel.find({ requestId }).sort({
            occurredAt: -1,
        });
        return docs.map(mapAudit);
    }
    async listByEngagementId(engagementId) {
        const docs = await SelectionAuditModel.find({ engagementId }).sort({
            occurredAt: -1,
        });
        return docs.map(mapAudit);
    }
    async listByProject(tenantId, projectId) {
        const docs = await SelectionAuditModel.find({ tenantId, projectId }).sort({
            occurredAt: -1,
        });
        return docs.map(mapAudit);
    }
}
export class MongooseSelectionNotificationRepository {
    async create(notification) {
        const doc = await SelectionNotificationModel.create(notification);
        return mapNotification(doc);
    }
    async listByRecipient(recipientUserId) {
        const docs = await SelectionNotificationModel.find({
            recipientUserId,
        }).sort({ createdAt: -1 });
        return docs.map(mapNotification);
    }
    async markAsRead(notificationId, recipientUserId) {
        const doc = await SelectionNotificationModel.findOneAndUpdate({ _id: notificationId, recipientUserId }, { $set: { isRead: true, readAt: new Date() } }, { returnDocument: 'after' }).catch(() => null);
        return doc ? mapNotification(doc) : null;
    }
}

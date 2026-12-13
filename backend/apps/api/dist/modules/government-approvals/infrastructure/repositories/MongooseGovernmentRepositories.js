import { GovernmentApplicationModel } from '../models/GovernmentApplicationModel.js';
import { GovernmentChecklistModel } from '../models/GovernmentChecklistModel.js';
function unwrapDoc(doc) {
    const candidate = doc;
    return (candidate && typeof candidate.toObject === 'function' ? candidate.toObject() : doc);
}
function toApplicationEntity(doc) {
    const obj = unwrapDoc(doc);
    const idStr = obj._id ? obj._id.toString() : (obj.id || 'gov-id');
    return {
        id: idStr,
        internalTrackingCode: obj.internalTrackingCode || obj.applicationReferenceCode || `APP-TRACK-${idStr}`,
        officialGovernmentRefCode: obj.officialGovernmentRefCode,
        tenantId: obj.tenantId || 'default-tenant',
        projectId: obj.projectId || 'proj-default',
        designVersionNumber: obj.designVersionNumber,
        permitType: obj.permitType || 'Building Plan Sanction',
        authorityName: obj.authorityName || 'Municipal Corporation',
        requirementLevel: obj.requirementLevel || 'mandatory',
        assignedAssistantUserId: obj.assignedAssistantUserId,
        assignedAssistantName: obj.assignedAssistantName,
        estimatedFeeAmount: obj.estimatedFeeAmount || 0,
        assessedFeeAmount: obj.assessedFeeAmount,
        feePaymentStatus: obj.feePaymentStatus || 'unpaid',
        feePaymentEvidenceStorageKey: obj.feePaymentEvidenceStorageKey,
        feePaymentVerifiedByUserId: obj.feePaymentVerifiedByUserId,
        feePaymentVerifiedAt: obj.feePaymentVerifiedAt ? new Date(obj.feePaymentVerifiedAt) : undefined,
        receiptStorageKey: obj.receiptStorageKey,
        documents: obj.documents || [],
        status: obj.status || 'documents_required',
        correctionRemarks: obj.correctionRemarks,
        rejectionReason: obj.rejectionReason,
        rejectionHistory: obj.rejectionHistory || [],
        permitNumber: obj.permitNumber,
        issuingAuthority: obj.issuingAuthority,
        issueDate: obj.issueDate ? new Date(obj.issueDate) : undefined,
        expiryDate: obj.expiryDate ? new Date(obj.expiryDate) : undefined,
        permitDocumentStorageKey: obj.permitDocumentStorageKey,
        conditionsAndRestrictions: obj.conditionsAndRestrictions || [],
        workHoldBlocked: obj.workHoldBlocked !== undefined ? !!obj.workHoldBlocked : true,
        statutoryPolicyReference: obj.statutoryPolicyReference || 'R01-CP08-BD-001',
        submittedAt: obj.submittedAt ? new Date(obj.submittedAt) : undefined,
        approvedAt: obj.approvedAt ? new Date(obj.approvedAt) : undefined,
        createdAt: obj.createdAt ? new Date(obj.createdAt) : new Date(),
        updatedAt: obj.updatedAt ? new Date(obj.updatedAt) : new Date(),
    };
}
function toChecklistEntity(doc) {
    const obj = unwrapDoc(doc);
    return {
        id: obj._id ? obj._id.toString() : (obj.id || 'chk-id'),
        projectId: obj.projectId,
        permitType: obj.permitType,
        authorityName: obj.authorityName,
        requirementLevel: obj.requirementLevel,
        description: obj.description,
        isSatisfied: !!obj.isSatisfied,
    };
}
export class MongooseGovernmentApplicationRepository {
    async create(entity) {
        const created = await GovernmentApplicationModel.create(entity);
        return toApplicationEntity(created);
    }
    async findById(id) {
        const found = await GovernmentApplicationModel.findById(id);
        return found ? toApplicationEntity(found) : null;
    }
    async findByReferenceCode(code) {
        const found = await GovernmentApplicationModel.findOne({ applicationReferenceCode: code });
        return found ? toApplicationEntity(found) : null;
    }
    async listByProject(projectId) {
        const res = GovernmentApplicationModel.find({ projectId });
        const docs = typeof res?.sort === 'function' ? await res.sort({ requirementLevel: 1, permitType: 1 }) : await res;
        const list = Array.isArray(docs) ? docs : [];
        return list.map(toApplicationEntity);
    }
    async updateById(id, updates) {
        const updated = await GovernmentApplicationModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
        return updated ? toApplicationEntity(updated) : null;
    }
    async atomicTransitionStatus(id, expectedStatuses, updates) {
        const updated = await GovernmentApplicationModel.findOneAndUpdate({ _id: id, status: { $in: expectedStatuses } }, { $set: updates }, { new: true });
        return updated ? toApplicationEntity(updated) : null;
    }
}
export class MongooseGovernmentChecklistRepository {
    async createMany(items) {
        const created = await GovernmentChecklistModel.insertMany(items);
        return created.map(toChecklistEntity);
    }
    async listByProject(projectId) {
        const docs = await GovernmentChecklistModel.find({ projectId });
        return docs.map(toChecklistEntity);
    }
    async deleteByProject(projectId) {
        await GovernmentChecklistModel.deleteMany({ projectId });
    }
}

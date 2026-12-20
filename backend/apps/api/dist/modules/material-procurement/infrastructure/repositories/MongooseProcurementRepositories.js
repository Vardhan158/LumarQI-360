import { PurchaseOrderModel } from '../models/PurchaseOrderModel.js';
import { MaterialDeliveryModel } from '../models/MaterialDeliveryModel.js';
import { MaterialInspectionModel } from '../models/MaterialInspectionModel.js';
import { MaterialReplacementModel } from '../models/MaterialReplacementModel.js';
import { MaterialSubstitutionModel } from '../models/MaterialSubstitutionModel.js';
function toPOEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
    const idStr = obj._id ? obj._id.toString() : (obj.id || 'po-id');
    return {
        id: idStr,
        poReferenceCode: obj.poReferenceCode || `PO-${idStr}`,
        tenantId: obj.tenantId || 'default-tenant',
        projectId: obj.projectId,
        boqItemId: obj.boqItemId,
        supplierName: obj.supplierName || 'Authorized Supplier',
        materialName: obj.materialName || 'Material',
        category: obj.category || 'General',
        specification: obj.specification || 'Standard',
        unit: obj.unit || 'units',
        orderedQuantity: obj.orderedQuantity || 0,
        unitRate: obj.unitRate || 0,
        totalCommittedAmount: obj.totalCommittedAmount || 0,
        status: obj.status || 'issued',
        orderDate: new Date(obj.orderDate || Date.now()),
        expectedDeliveryDate: new Date(obj.expectedDeliveryDate || Date.now()),
        totalDeliveredQuantity: obj.totalDeliveredQuantity || 0,
        remainingQuantity: obj.remainingQuantity || 0,
        createdAt: new Date(obj.createdAt || Date.now()),
        updatedAt: new Date(obj.updatedAt || Date.now()),
    };
}
function toDeliveryEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
    const idStr = obj._id ? obj._id.toString() : (obj.id || 'del-id');
    return {
        id: idStr,
        deliveryReferenceCode: obj.deliveryReferenceCode || `DEL-${idStr}`,
        purchaseOrderId: obj.purchaseOrderId,
        projectId: obj.projectId,
        deliveryDate: new Date(obj.deliveryDate || Date.now()),
        expectedDeliveryDate: new Date(obj.expectedDeliveryDate || Date.now()),
        dispatchedQuantity: obj.dispatchedQuantity || 0,
        deliveredQuantity: obj.deliveredQuantity || 0,
        status: obj.status || 'delivered',
        delayReason: obj.delayReason,
        revisedDeliveryDate: obj.revisedDeliveryDate ? new Date(obj.revisedDeliveryDate) : undefined,
        createdAt: new Date(obj.createdAt || Date.now()),
    };
}
function toInspectionEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
    const idStr = obj._id ? obj._id.toString() : (obj.id || 'insp-id');
    return {
        id: idStr,
        inspectionCode: obj.inspectionCode || `INSP-${idStr}`,
        deliveryId: obj.deliveryId,
        purchaseOrderId: obj.purchaseOrderId,
        projectId: obj.projectId,
        inspectorUserId: obj.inspectorUserId || 'inspector-1',
        inspectorName: obj.inspectorName || 'Authorized Quality Inspector',
        inspectionDate: new Date(obj.inspectionDate || Date.now()),
        acceptedQuantity: obj.acceptedQuantity || 0,
        rejectedQuantity: obj.rejectedQuantity || 0,
        damagedQuantity: obj.damagedQuantity || 0,
        heldQuantity: obj.heldQuantity || 0,
        inspectionStatus: obj.inspectionStatus || 'accepted',
        rejectionReason: obj.rejectionReason,
        inspectionEvidenceKey: obj.inspectionEvidenceKey,
        replacementRequested: !!obj.replacementRequested,
        createdAt: new Date(obj.createdAt || Date.now()),
    };
}
function toReplacementEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
    const idStr = obj._id ? obj._id.toString() : (obj.id || 'rep-id');
    return {
        id: idStr,
        replacementReferenceCode: obj.replacementReferenceCode || `REP-${idStr}`,
        tenantId: obj.tenantId || 'default-tenant',
        projectId: obj.projectId,
        purchaseOrderId: obj.purchaseOrderId,
        originalDeliveryId: obj.originalDeliveryId,
        originalInspectionId: obj.originalInspectionId,
        supplierName: obj.supplierName || 'Authorized Supplier',
        rejectedOrDamagedQuantity: obj.rejectedOrDamagedQuantity || 0,
        requiredReplacementQuantity: obj.requiredReplacementQuantity || 0,
        receivedReplacementQuantity: obj.receivedReplacementQuantity || 0,
        qualityAcceptedReplacementQuantity: obj.qualityAcceptedReplacementQuantity || 0,
        outstandingReplacementQuantity: obj.outstandingReplacementQuantity || 0,
        replacementReason: obj.replacementReason || 'Rejection / Damage replacement',
        requestDate: new Date(obj.requestDate || Date.now()),
        expectedDeliveryDate: new Date(obj.expectedDeliveryDate || Date.now()),
        actualReplacementDeliveryIds: obj.actualReplacementDeliveryIds || [],
        status: obj.status || 'requested',
        createdAt: new Date(obj.createdAt || Date.now()),
        updatedAt: new Date(obj.updatedAt || Date.now()),
    };
}
function toSubstitutionEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
    const idStr = obj._id ? obj._id.toString() : (obj.id || 'sub-id');
    return {
        id: idStr,
        proposalCode: obj.proposalCode || `SUB-${idStr}`,
        tenantId: obj.tenantId || 'default-tenant',
        projectId: obj.projectId,
        purchaseOrderId: obj.purchaseOrderId,
        boqItemId: obj.boqItemId,
        versionNumber: obj.versionNumber || 1,
        isLatest: obj.isLatest !== undefined ? !!obj.isLatest : true,
        originalSpecification: obj.originalSpecification || 'Original Spec',
        proposedSpecification: obj.proposedSpecification || 'Proposed Spec',
        reason: obj.reason || 'Reason',
        costImpactAmount: obj.costImpactAmount || 0,
        scheduleImpactDays: obj.scheduleImpactDays || 0,
        qualityImplications: obj.qualityImplications || 'None',
        changeOrderId: obj.changeOrderId,
        customerApprovalStatus: obj.customerApprovalStatus || 'pending',
        technicalApprovalStatus: obj.technicalApprovalStatus || 'pending',
        status: obj.status || 'pending',
        rejectionReason: obj.rejectionReason,
        approvedByUserId: obj.approvedByUserId,
        approvedAt: obj.approvedAt ? new Date(obj.approvedAt) : undefined,
        createdAt: new Date(obj.createdAt || Date.now()),
        updatedAt: new Date(obj.updatedAt || Date.now()),
    };
}
export class MongoosePurchaseOrderRepository {
    async create(entity) {
        const created = await PurchaseOrderModel.create(entity);
        return toPOEntity(created);
    }
    async findById(id) {
        const found = await PurchaseOrderModel.findById(id);
        return found ? toPOEntity(found) : null;
    }
    async findByCode(code) {
        const found = await PurchaseOrderModel.findOne({ poReferenceCode: code });
        return found ? toPOEntity(found) : null;
    }
    async listByProject(projectId) {
        const docs = await PurchaseOrderModel.find({ projectId }).sort({ createdAt: -1 });
        return docs.map(toPOEntity);
    }
    async updateById(id, updates) {
        const updated = await PurchaseOrderModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
        return updated ? toPOEntity(updated) : null;
    }
}
export class MongooseMaterialDeliveryRepository {
    async create(entity) {
        const created = await MaterialDeliveryModel.create(entity);
        return toDeliveryEntity(created);
    }
    async findById(id) {
        const found = await MaterialDeliveryModel.findById(id);
        return found ? toDeliveryEntity(found) : null;
    }
    async listByPurchaseOrder(purchaseOrderId) {
        const res = MaterialDeliveryModel.find({ purchaseOrderId });
        const docs = typeof res?.sort === 'function' ? await res.sort({ createdAt: 1 }) : await res;
        const list = Array.isArray(docs) ? docs : [];
        return list.map(toDeliveryEntity);
    }
    async listByProject(projectId) {
        const res = MaterialDeliveryModel.find({ projectId });
        const docs = typeof res?.sort === 'function' ? await res.sort({ createdAt: -1 }) : await res;
        const list = Array.isArray(docs) ? docs : [];
        return list.map(toDeliveryEntity);
    }
}
export class MongooseMaterialInspectionRepository {
    async create(entity) {
        const created = await MaterialInspectionModel.create(entity);
        return toInspectionEntity(created);
    }
    async findById(id) {
        const found = await MaterialInspectionModel.findById(id);
        return found ? toInspectionEntity(found) : null;
    }
    async listByDelivery(deliveryId) {
        const docs = await MaterialInspectionModel.find({ deliveryId });
        return docs.map(toInspectionEntity);
    }
    async listByProject(projectId) {
        const docs = await MaterialInspectionModel.find({ projectId }).sort({ createdAt: -1 });
        return docs.map(toInspectionEntity);
    }
}
export class MongooseMaterialReplacementRepository {
    async create(entity) {
        const created = await MaterialReplacementModel.create(entity);
        return toReplacementEntity(created);
    }
    async findById(id) {
        const found = await MaterialReplacementModel.findById(id);
        return found ? toReplacementEntity(found) : null;
    }
    async listByProject(projectId) {
        const docs = await MaterialReplacementModel.find({ projectId }).sort({ createdAt: -1 });
        return docs.map(toReplacementEntity);
    }
    async updateById(id, updates) {
        const updated = await MaterialReplacementModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
        return updated ? toReplacementEntity(updated) : null;
    }
}
export class MongooseMaterialSubstitutionRepository {
    async create(entity) {
        const created = await MaterialSubstitutionModel.create(entity);
        return toSubstitutionEntity(created);
    }
    async findById(id) {
        const found = await MaterialSubstitutionModel.findById(id);
        return found ? toSubstitutionEntity(found) : null;
    }
    async listByProject(projectId) {
        const docs = await MaterialSubstitutionModel.find({ projectId }).sort({ createdAt: -1 });
        return docs.map(toSubstitutionEntity);
    }
    async updateById(id, updates) {
        const updated = await MaterialSubstitutionModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
        return updated ? toSubstitutionEntity(updated) : null;
    }
    async atomicTransitionStatus(id, expectedStatuses, updates) {
        const updated = await MaterialSubstitutionModel.findOneAndUpdate({ _id: id, status: { $in: expectedStatuses } }, { $set: updates }, { returnDocument: 'after' });
        return updated ? toSubstitutionEntity(updated) : null;
    }
}

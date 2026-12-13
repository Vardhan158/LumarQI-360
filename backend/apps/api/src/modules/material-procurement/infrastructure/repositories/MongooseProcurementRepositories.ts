import type {
  MaterialDeliveryEntity,
  MaterialInspectionEntity,
  MaterialReplacementEntity,
  MaterialSubstitutionEntity,
  PurchaseOrderEntity,
  SubstitutionApprovalStatus,
} from '../../domain/types.js';
import type {
  MaterialDeliveryRepositoryPort,
  MaterialInspectionRepositoryPort,
  MaterialReplacementRepositoryPort,
  MaterialSubstitutionRepositoryPort,
  PurchaseOrderRepositoryPort,
} from '../../domain/ports.js';
import { PurchaseOrderModel } from '../models/PurchaseOrderModel.js';
import { MaterialDeliveryModel } from '../models/MaterialDeliveryModel.js';
import { MaterialInspectionModel } from '../models/MaterialInspectionModel.js';
import { MaterialReplacementModel } from '../models/MaterialReplacementModel.js';
import { MaterialSubstitutionModel } from '../models/MaterialSubstitutionModel.js';

function unwrapDoc<T>(doc: unknown): T & { _id?: { toString(): string }; id?: string } {
  const candidate = doc as { toObject?: () => unknown } | null;
  return (candidate && typeof candidate.toObject === 'function' ? candidate.toObject() : doc) as T & {
    _id?: { toString(): string };
    id?: string;
  };
}

function toPOEntity(doc: unknown): PurchaseOrderEntity {
  const obj = unwrapDoc<Omit<PurchaseOrderEntity, 'id'>>(doc);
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

function toDeliveryEntity(doc: unknown): MaterialDeliveryEntity {
  const obj = unwrapDoc<Omit<MaterialDeliveryEntity, 'id'>>(doc);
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

function toInspectionEntity(doc: unknown): MaterialInspectionEntity {
  const obj = unwrapDoc<Omit<MaterialInspectionEntity, 'id'>>(doc);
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

function toReplacementEntity(doc: unknown): MaterialReplacementEntity {
  const obj = unwrapDoc<Omit<MaterialReplacementEntity, 'id'>>(doc);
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

function toSubstitutionEntity(doc: unknown): MaterialSubstitutionEntity {
  const obj = unwrapDoc<Omit<MaterialSubstitutionEntity, 'id'>>(doc);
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

export class MongoosePurchaseOrderRepository implements PurchaseOrderRepositoryPort {
  async create(entity: Omit<PurchaseOrderEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<PurchaseOrderEntity> {
    const created = await PurchaseOrderModel.create(entity);
    return toPOEntity(created);
  }

  async findById(id: string): Promise<PurchaseOrderEntity | null> {
    const found = await PurchaseOrderModel.findById(id);
    return found ? toPOEntity(found) : null;
  }

  async findByCode(code: string): Promise<PurchaseOrderEntity | null> {
    const found = await PurchaseOrderModel.findOne({ poReferenceCode: code });
    return found ? toPOEntity(found) : null;
  }

  async listByProject(projectId: string): Promise<PurchaseOrderEntity[]> {
    const docs = await PurchaseOrderModel.find({ projectId }).sort({ createdAt: -1 });
    return docs.map(toPOEntity);
  }

  async updateById(id: string, updates: Partial<PurchaseOrderEntity>): Promise<PurchaseOrderEntity | null> {
    const updated = await PurchaseOrderModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toPOEntity(updated) : null;
  }
}

export class MongooseMaterialDeliveryRepository implements MaterialDeliveryRepositoryPort {
  async create(entity: Omit<MaterialDeliveryEntity, 'id' | 'createdAt'>): Promise<MaterialDeliveryEntity> {
    const created = await MaterialDeliveryModel.create(entity);
    return toDeliveryEntity(created);
  }

  async findById(id: string): Promise<MaterialDeliveryEntity | null> {
    const found = await MaterialDeliveryModel.findById(id);
    return found ? toDeliveryEntity(found) : null;
  }

  async listByPurchaseOrder(purchaseOrderId: string): Promise<MaterialDeliveryEntity[]> {
    const res = MaterialDeliveryModel.find({ purchaseOrderId }) as unknown as {
      sort?: (s: Record<string, number>) => PromiseLike<unknown[]>;
    } & PromiseLike<unknown[]>;
    const docs = typeof res?.sort === 'function' ? await res.sort({ createdAt: 1 }) : await res;
    const list = Array.isArray(docs) ? docs : [];
    return list.map(toDeliveryEntity);
  }

  async listByProject(projectId: string): Promise<MaterialDeliveryEntity[]> {
    const res = MaterialDeliveryModel.find({ projectId }) as unknown as {
      sort?: (s: Record<string, number>) => PromiseLike<unknown[]>;
    } & PromiseLike<unknown[]>;
    const docs = typeof res?.sort === 'function' ? await res.sort({ createdAt: -1 }) : await res;
    const list = Array.isArray(docs) ? docs : [];
    return list.map(toDeliveryEntity);
  }
}

export class MongooseMaterialInspectionRepository implements MaterialInspectionRepositoryPort {
  async create(entity: Omit<MaterialInspectionEntity, 'id' | 'createdAt'>): Promise<MaterialInspectionEntity> {
    const created = await MaterialInspectionModel.create(entity);
    return toInspectionEntity(created);
  }

  async findById(id: string): Promise<MaterialInspectionEntity | null> {
    const found = await MaterialInspectionModel.findById(id);
    return found ? toInspectionEntity(found) : null;
  }

  async listByDelivery(deliveryId: string): Promise<MaterialInspectionEntity[]> {
    const docs = await MaterialInspectionModel.find({ deliveryId });
    return docs.map(toInspectionEntity);
  }

  async listByProject(projectId: string): Promise<MaterialInspectionEntity[]> {
    const docs = await MaterialInspectionModel.find({ projectId }).sort({ createdAt: -1 });
    return docs.map(toInspectionEntity);
  }
}

export class MongooseMaterialReplacementRepository implements MaterialReplacementRepositoryPort {
  async create(entity: Omit<MaterialReplacementEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<MaterialReplacementEntity> {
    const created = await MaterialReplacementModel.create(entity);
    return toReplacementEntity(created);
  }

  async findById(id: string): Promise<MaterialReplacementEntity | null> {
    const found = await MaterialReplacementModel.findById(id);
    return found ? toReplacementEntity(found) : null;
  }

  async listByProject(projectId: string): Promise<MaterialReplacementEntity[]> {
    const docs = await MaterialReplacementModel.find({ projectId }).sort({ createdAt: -1 });
    return docs.map(toReplacementEntity);
  }

  async updateById(id: string, updates: Partial<MaterialReplacementEntity>): Promise<MaterialReplacementEntity | null> {
    const updated = await MaterialReplacementModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toReplacementEntity(updated) : null;
  }
}

export class MongooseMaterialSubstitutionRepository implements MaterialSubstitutionRepositoryPort {
  async create(entity: Omit<MaterialSubstitutionEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<MaterialSubstitutionEntity> {
    const created = await MaterialSubstitutionModel.create(entity);
    return toSubstitutionEntity(created);
  }

  async findById(id: string): Promise<MaterialSubstitutionEntity | null> {
    const found = await MaterialSubstitutionModel.findById(id);
    return found ? toSubstitutionEntity(found) : null;
  }

  async listByProject(projectId: string): Promise<MaterialSubstitutionEntity[]> {
    const docs = await MaterialSubstitutionModel.find({ projectId }).sort({ createdAt: -1 });
    return docs.map(toSubstitutionEntity);
  }

  async updateById(id: string, updates: Partial<MaterialSubstitutionEntity>): Promise<MaterialSubstitutionEntity | null> {
    const updated = await MaterialSubstitutionModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toSubstitutionEntity(updated) : null;
  }

  async atomicTransitionStatus(
    id: string,
    expectedStatuses: SubstitutionApprovalStatus[],
    updates: Partial<MaterialSubstitutionEntity>
  ): Promise<MaterialSubstitutionEntity | null> {
    const updated = await MaterialSubstitutionModel.findOneAndUpdate(
      { _id: id, status: { $in: expectedStatuses } },
      { $set: updates },
      { new: true }
    );
    return updated ? toSubstitutionEntity(updated) : null;
  }
}

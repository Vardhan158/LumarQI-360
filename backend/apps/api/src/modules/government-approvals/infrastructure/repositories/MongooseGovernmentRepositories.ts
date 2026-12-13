import type {
  GovernmentApplicationEntity,
  GovernmentApprovalStatus,
  GovernmentChecklistItemEntity,
} from '../../domain/types.js';
import type {
  GovernmentApplicationRepositoryPort,
  GovernmentChecklistRepositoryPort,
} from '../../domain/ports.js';
import { GovernmentApplicationModel } from '../models/GovernmentApplicationModel.js';
import { GovernmentChecklistModel } from '../models/GovernmentChecklistModel.js';

function unwrapDoc<T>(doc: unknown): T & { _id?: { toString(): string }; id?: string } {
  const candidate = doc as { toObject?: () => unknown } | null;
  return (candidate && typeof candidate.toObject === 'function' ? candidate.toObject() : doc) as T & {
    _id?: { toString(): string };
    id?: string;
  };
}

function toApplicationEntity(doc: unknown): GovernmentApplicationEntity {
  const obj = unwrapDoc<Omit<GovernmentApplicationEntity, 'id'> & { applicationReferenceCode?: string }>(doc);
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

function toChecklistEntity(doc: unknown): GovernmentChecklistItemEntity {
  const obj = unwrapDoc<Omit<GovernmentChecklistItemEntity, 'id'>>(doc);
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

export class MongooseGovernmentApplicationRepository implements GovernmentApplicationRepositoryPort {
  async create(entity: Omit<GovernmentApplicationEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<GovernmentApplicationEntity> {
    const created = await GovernmentApplicationModel.create(entity);
    return toApplicationEntity(created);
  }

  async findById(id: string): Promise<GovernmentApplicationEntity | null> {
    const found = await GovernmentApplicationModel.findById(id);
    return found ? toApplicationEntity(found) : null;
  }

  async findByReferenceCode(code: string): Promise<GovernmentApplicationEntity | null> {
    const found = await GovernmentApplicationModel.findOne({ applicationReferenceCode: code });
    return found ? toApplicationEntity(found) : null;
  }

  async listByProject(projectId: string): Promise<GovernmentApplicationEntity[]> {
    const res = GovernmentApplicationModel.find({ projectId }) as unknown as {
      sort?: (s: Record<string, number>) => PromiseLike<unknown[]>;
    } & PromiseLike<unknown[]>;
    const docs = typeof res?.sort === 'function' ? await res.sort({ requirementLevel: 1, permitType: 1 }) : await res;
    const list = Array.isArray(docs) ? docs : [];
    return list.map(toApplicationEntity);
  }

  async updateById(id: string, updates: Partial<GovernmentApplicationEntity>): Promise<GovernmentApplicationEntity | null> {
    const updated = await GovernmentApplicationModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toApplicationEntity(updated) : null;
  }

  async atomicTransitionStatus(
    id: string,
    expectedStatuses: GovernmentApprovalStatus[],
    updates: Partial<GovernmentApplicationEntity>
  ): Promise<GovernmentApplicationEntity | null> {
    const updated = await GovernmentApplicationModel.findOneAndUpdate(
      { _id: id, status: { $in: expectedStatuses } },
      { $set: updates },
      { new: true }
    );
    return updated ? toApplicationEntity(updated) : null;
  }
}

export class MongooseGovernmentChecklistRepository implements GovernmentChecklistRepositoryPort {
  async createMany(items: Array<Omit<GovernmentChecklistItemEntity, 'id'>>): Promise<GovernmentChecklistItemEntity[]> {
    const created = await GovernmentChecklistModel.insertMany(items);
    return created.map(toChecklistEntity);
  }

  async listByProject(projectId: string): Promise<GovernmentChecklistItemEntity[]> {
    const docs = await GovernmentChecklistModel.find({ projectId });
    return docs.map(toChecklistEntity);
  }

  async deleteByProject(projectId: string): Promise<void> {
    await GovernmentChecklistModel.deleteMany({ projectId });
  }
}

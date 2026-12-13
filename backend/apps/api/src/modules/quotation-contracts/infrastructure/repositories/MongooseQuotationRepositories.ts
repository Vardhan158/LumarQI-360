import type {
  ChangeOrderEntity,
  ChangeOrderStatus,
  ContractDocumentEntity,
  ContractStatus,
  QuotationPackageEntity,
  QuotationStatus,
} from '../../domain/types.js';
import type {
  ChangeOrderRepositoryPort,
  ContractDocumentRepositoryPort,
  QuotationPackageRepositoryPort,
} from '../../domain/ports.js';
import { QuotationPackageModel } from '../models/QuotationPackageModel.js';
import { ContractDocumentModel } from '../models/ContractDocumentModel.js';
import { ChangeOrderModel } from '../models/ChangeOrderModel.js';

function unwrapDoc<T>(doc: unknown): T & { _id: { toString(): string } } {
  const candidate = doc as { toObject?: () => unknown } | null;
  return (candidate && typeof candidate.toObject === 'function' ? candidate.toObject() : doc) as T & {
    _id: { toString(): string };
  };
}

function toQuotationEntity(doc: unknown): QuotationPackageEntity {
  const obj = unwrapDoc<Omit<QuotationPackageEntity, 'id'>>(doc);
  return {
    id: obj._id.toString(),
    tenantId: obj.tenantId,
    projectId: obj.projectId,
    scopeVersion: obj.scopeVersion,
    providerUserId: obj.providerUserId,
    versionNumber: obj.versionNumber,
    isLatest: obj.isLatest,
    isApprovedBaseline: obj.isApprovedBaseline,
    boqItems: obj.boqItems || [],
    materialSubtotal: obj.materialSubtotal || 0,
    labourSubtotal: obj.labourSubtotal || 0,
    equipmentSubtotal: obj.equipmentSubtotal || 0,
    otherSubtotal: obj.otherSubtotal || 0,
    subtotal: obj.subtotal || 0,
    taxRatePercent: obj.taxRatePercent || 18,
    taxAmount: obj.taxAmount || 0,
    discountAmount: obj.discountAmount || 0,
    finalAmount: obj.finalAmount || 0,
    currency: obj.currency || 'INR',
    validUntil: new Date(obj.validUntil),
    inclusions: obj.inclusions || [],
    exclusions: obj.exclusions || [],
    paymentMilestones: obj.paymentMilestones || [],
    status: obj.status,
    customerFeedback: obj.customerFeedback,
    approvedByUserId: obj.approvedByUserId,
    approvedAt: obj.approvedAt ? new Date(obj.approvedAt) : undefined,
    submittedAt: new Date(obj.submittedAt),
    createdAt: new Date(obj.createdAt),
    updatedAt: new Date(obj.updatedAt),
  };
}

function toContractEntity(doc: unknown): ContractDocumentEntity {
  const obj = unwrapDoc<Omit<ContractDocumentEntity, 'id'>>(doc);
  return {
    id: obj._id.toString(),
    tenantId: obj.tenantId,
    projectId: obj.projectId,
    scopeVersion: obj.scopeVersion,
    quotationId: obj.quotationId,
    quotationVersion: obj.quotationVersion,
    contractVersion: obj.contractVersion,
    title: obj.title,
    scopeOfWork: obj.scopeOfWork,
    commercialTerms: obj.commercialTerms,
    paymentConditions: obj.paymentConditions,
    contractSigned: obj.contractSigned,
    clientSignedAt: obj.clientSignedAt ? new Date(obj.clientSignedAt) : undefined,
    contractorSignedAt: obj.contractorSignedAt ? new Date(obj.contractorSignedAt) : undefined,
    adminSignedAt: obj.adminSignedAt ? new Date(obj.adminSignedAt) : undefined,
    status: obj.status,
    storageKey: obj.storageKey,
    originalFileName: obj.originalFileName,
    mimeType: obj.mimeType,
    createdAt: new Date(obj.createdAt),
    updatedAt: new Date(obj.updatedAt),
  };
}

function toChangeOrderEntity(doc: unknown): ChangeOrderEntity {
  const obj = unwrapDoc<Omit<ChangeOrderEntity, 'id'>>(doc);
  return {
    id: obj._id.toString(),
    changeOrderCode: obj.changeOrderCode,
    tenantId: obj.tenantId,
    projectId: obj.projectId,
    designRevisionRequestId: obj.designRevisionRequestId,
    designVersionNumber: obj.designVersionNumber,
    title: obj.title,
    description: obj.description,
    reason: obj.reason,
    costImpactAmount: obj.costImpactAmount || 0,
    materialCostImpact: obj.materialCostImpact || 0,
    labourCostImpact: obj.labourCostImpact || 0,
    taxImpact: obj.taxImpact || 0,
    scheduleImpactDays: obj.scheduleImpactDays || 0,
    revisedCompletionDate: obj.revisedCompletionDate ? new Date(obj.revisedCompletionDate) : undefined,
    scopeImpact: obj.scopeImpact,
    permitImpact: obj.permitImpact,
    customerApprovalStatus: obj.customerApprovalStatus || 'pending',
    professionalApprovalStatus: obj.professionalApprovalStatus || 'not_required',
    statutoryApprovalStatus: obj.statutoryApprovalStatus || 'not_required',
    status: obj.status,
    changeApprovalBlocked: !!obj.changeApprovalBlocked,
    approvedByUserId: obj.approvedByUserId,
    approvedAt: obj.approvedAt ? new Date(obj.approvedAt) : undefined,
    rejectionReason: obj.rejectionReason,
    createdAt: new Date(obj.createdAt),
    updatedAt: new Date(obj.updatedAt),
  };
}

export class MongooseQuotationPackageRepository implements QuotationPackageRepositoryPort {
  async create(entity: Omit<QuotationPackageEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<QuotationPackageEntity> {
    const created = await QuotationPackageModel.create(entity);
    return toQuotationEntity(created);
  }

  async findById(id: string): Promise<QuotationPackageEntity | null> {
    const found = await QuotationPackageModel.findById(id);
    return found ? toQuotationEntity(found) : null;
  }

  async findLatestByProject(projectId: string): Promise<QuotationPackageEntity | null> {
    const found = await QuotationPackageModel.findOne({ projectId, isLatest: true });
    return found ? toQuotationEntity(found) : null;
  }

  async findApprovedBaseline(projectId: string): Promise<QuotationPackageEntity | null> {
    const found = await QuotationPackageModel.findOne({ projectId, isApprovedBaseline: true });
    return found ? toQuotationEntity(found) : null;
  }

  async listVersionsByProject(projectId: string): Promise<QuotationPackageEntity[]> {
    const docs = await QuotationPackageModel.find({ projectId }).sort({ versionNumber: -1 });
    return docs.map(toQuotationEntity);
  }

  async updateById(id: string, updates: Partial<QuotationPackageEntity>): Promise<QuotationPackageEntity | null> {
    const updated = await QuotationPackageModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toQuotationEntity(updated) : null;
  }

  async atomicTransitionStatus(
    id: string,
    expectedStatuses: QuotationStatus[],
    updates: Partial<QuotationPackageEntity>
  ): Promise<QuotationPackageEntity | null> {
    const updated = await QuotationPackageModel.findOneAndUpdate(
      { _id: id, status: { $in: expectedStatuses } },
      { $set: updates },
      { new: true }
    );
    return updated ? toQuotationEntity(updated) : null;
  }
}

export class MongooseContractDocumentRepository implements ContractDocumentRepositoryPort {
  async create(entity: Omit<ContractDocumentEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ContractDocumentEntity> {
    const created = await ContractDocumentModel.create(entity);
    return toContractEntity(created);
  }

  async findById(id: string): Promise<ContractDocumentEntity | null> {
    const found = await ContractDocumentModel.findById(id);
    return found ? toContractEntity(found) : null;
  }

  async findByProject(projectId: string): Promise<ContractDocumentEntity | null> {
    const found = await ContractDocumentModel.findOne({ projectId, status: { $ne: 'terminated' } }).sort({ contractVersion: -1 });
    return found ? toContractEntity(found) : null;
  }

  async listVersionsByProject(projectId: string): Promise<ContractDocumentEntity[]> {
    const docs = await ContractDocumentModel.find({ projectId }).sort({ contractVersion: -1 });
    return docs.map(toContractEntity);
  }

  async updateById(id: string, updates: Partial<ContractDocumentEntity>): Promise<ContractDocumentEntity | null> {
    const updated = await ContractDocumentModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toContractEntity(updated) : null;
  }

  async atomicTransitionStatus(
    id: string,
    expectedStatuses: ContractStatus[],
    updates: Partial<ContractDocumentEntity>
  ): Promise<ContractDocumentEntity | null> {
    const updated = await ContractDocumentModel.findOneAndUpdate(
      { _id: id, status: { $in: expectedStatuses } },
      { $set: updates },
      { new: true }
    );
    return updated ? toContractEntity(updated) : null;
  }
}

export class MongooseChangeOrderRepository implements ChangeOrderRepositoryPort {
  async create(entity: Omit<ChangeOrderEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ChangeOrderEntity> {
    const created = await ChangeOrderModel.create(entity);
    return toChangeOrderEntity(created);
  }

  async findById(id: string): Promise<ChangeOrderEntity | null> {
    const found = await ChangeOrderModel.findById(id);
    return found ? toChangeOrderEntity(found) : null;
  }

  async findByCode(code: string): Promise<ChangeOrderEntity | null> {
    const found = await ChangeOrderModel.findOne({ changeOrderCode: code });
    return found ? toChangeOrderEntity(found) : null;
  }

  async listByProject(projectId: string, status?: ChangeOrderStatus): Promise<ChangeOrderEntity[]> {
    const query: Record<string, unknown> = { projectId };
    if (status) query.status = status;
    const docs = await ChangeOrderModel.find(query).sort({ createdAt: -1 });
    return docs.map(toChangeOrderEntity);
  }

  async updateById(id: string, updates: Partial<ChangeOrderEntity>): Promise<ChangeOrderEntity | null> {
    const updated = await ChangeOrderModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toChangeOrderEntity(updated) : null;
  }

  async atomicTransitionStatus(
    id: string,
    expectedStatuses: ChangeOrderStatus[],
    updates: Partial<ChangeOrderEntity>
  ): Promise<ChangeOrderEntity | null> {
    const updated = await ChangeOrderModel.findOneAndUpdate(
      { _id: id, status: { $in: expectedStatuses } },
      { $set: updates },
      { new: true }
    );
    return updated ? toChangeOrderEntity(updated) : null;
  }
}

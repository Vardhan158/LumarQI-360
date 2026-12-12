import type {
  ChangeOrderEntity,
  ChangeOrderStatus,
  ContractDocumentEntity,
  ContractStatus,
  QuotationPackageEntity,
  QuotationStatus,
} from './types.js';

export interface QuotationPackageRepositoryPort {
  create(entity: Omit<QuotationPackageEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<QuotationPackageEntity>;
  findById(id: string): Promise<QuotationPackageEntity | null>;
  findLatestByProject(projectId: string): Promise<QuotationPackageEntity | null>;
  findApprovedBaseline(projectId: string): Promise<QuotationPackageEntity | null>;
  listVersionsByProject(projectId: string): Promise<QuotationPackageEntity[]>;
  updateById(id: string, updates: Partial<QuotationPackageEntity>): Promise<QuotationPackageEntity | null>;
  atomicTransitionStatus(
    id: string,
    expectedStatuses: QuotationStatus[],
    updates: Partial<QuotationPackageEntity>
  ): Promise<QuotationPackageEntity | null>;
}

export interface ContractDocumentRepositoryPort {
  create(entity: Omit<ContractDocumentEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ContractDocumentEntity>;
  findById(id: string): Promise<ContractDocumentEntity | null>;
  findByProject(projectId: string): Promise<ContractDocumentEntity | null>;
  listVersionsByProject(projectId: string): Promise<ContractDocumentEntity[]>;
  updateById(id: string, updates: Partial<ContractDocumentEntity>): Promise<ContractDocumentEntity | null>;
  atomicTransitionStatus(
    id: string,
    expectedStatuses: ContractStatus[],
    updates: Partial<ContractDocumentEntity>
  ): Promise<ContractDocumentEntity | null>;
}

export interface ChangeOrderRepositoryPort {
  create(entity: Omit<ChangeOrderEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ChangeOrderEntity>;
  findById(id: string): Promise<ChangeOrderEntity | null>;
  findByCode(code: string): Promise<ChangeOrderEntity | null>;
  listByProject(projectId: string, status?: ChangeOrderStatus): Promise<ChangeOrderEntity[]>;
  updateById(id: string, updates: Partial<ChangeOrderEntity>): Promise<ChangeOrderEntity | null>;
  atomicTransitionStatus(
    id: string,
    expectedStatuses: ChangeOrderStatus[],
    updates: Partial<ChangeOrderEntity>
  ): Promise<ChangeOrderEntity | null>;
}

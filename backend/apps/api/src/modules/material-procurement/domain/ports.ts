import type {
  MaterialDeliveryEntity,
  MaterialInspectionEntity,
  MaterialReplacementEntity,
  MaterialSubstitutionEntity,
  SubstitutionApprovalStatus,
  PurchaseOrderEntity,
} from './types.js';

export interface PurchaseOrderRepositoryPort {
  create(entity: Omit<PurchaseOrderEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<PurchaseOrderEntity>;
  findById(id: string): Promise<PurchaseOrderEntity | null>;
  findByCode(code: string): Promise<PurchaseOrderEntity | null>;
  listByProject(projectId: string): Promise<PurchaseOrderEntity[]>;
  updateById(id: string, updates: Partial<PurchaseOrderEntity>): Promise<PurchaseOrderEntity | null>;
}

export interface MaterialDeliveryRepositoryPort {
  create(entity: Omit<MaterialDeliveryEntity, 'id' | 'createdAt'>): Promise<MaterialDeliveryEntity>;
  findById(id: string): Promise<MaterialDeliveryEntity | null>;
  listByPurchaseOrder(purchaseOrderId: string): Promise<MaterialDeliveryEntity[]>;
  listByProject(projectId: string): Promise<MaterialDeliveryEntity[]>;
}

export interface MaterialInspectionRepositoryPort {
  create(entity: Omit<MaterialInspectionEntity, 'id' | 'createdAt'>): Promise<MaterialInspectionEntity>;
  findById(id: string): Promise<MaterialInspectionEntity | null>;
  listByDelivery(deliveryId: string): Promise<MaterialInspectionEntity[]>;
  listByProject(projectId: string): Promise<MaterialInspectionEntity[]>;
}

export interface MaterialReplacementRepositoryPort {
  create(entity: Omit<MaterialReplacementEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<MaterialReplacementEntity>;
  findById(id: string): Promise<MaterialReplacementEntity | null>;
  listByProject(projectId: string): Promise<MaterialReplacementEntity[]>;
  updateById(id: string, updates: Partial<MaterialReplacementEntity>): Promise<MaterialReplacementEntity | null>;
}

export interface MaterialSubstitutionRepositoryPort {
  create(entity: Omit<MaterialSubstitutionEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<MaterialSubstitutionEntity>;
  findById(id: string): Promise<MaterialSubstitutionEntity | null>;
  listByProject(projectId: string): Promise<MaterialSubstitutionEntity[]>;
  updateById(id: string, updates: Partial<MaterialSubstitutionEntity>): Promise<MaterialSubstitutionEntity | null>;
  atomicTransitionStatus(
    id: string,
    expectedStatuses: SubstitutionApprovalStatus[],
    updates: Partial<MaterialSubstitutionEntity>
  ): Promise<MaterialSubstitutionEntity | null>;
}

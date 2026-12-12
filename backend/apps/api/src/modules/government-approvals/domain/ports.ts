import type {
  GovernmentApplicationEntity,
  GovernmentApprovalStatus,
  GovernmentChecklistItemEntity,
} from './types.js';

export interface GovernmentApplicationRepositoryPort {
  create(entity: Omit<GovernmentApplicationEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<GovernmentApplicationEntity>;
  findById(id: string): Promise<GovernmentApplicationEntity | null>;
  findByReferenceCode(code: string): Promise<GovernmentApplicationEntity | null>;
  listByProject(projectId: string): Promise<GovernmentApplicationEntity[]>;
  updateById(id: string, updates: Partial<GovernmentApplicationEntity>): Promise<GovernmentApplicationEntity | null>;
  atomicTransitionStatus(
    id: string,
    expectedStatuses: GovernmentApprovalStatus[],
    updates: Partial<GovernmentApplicationEntity>
  ): Promise<GovernmentApplicationEntity | null>;
}

export interface GovernmentChecklistRepositoryPort {
  createMany(items: Array<Omit<GovernmentChecklistItemEntity, 'id'>>): Promise<GovernmentChecklistItemEntity[]>;
  listByProject(projectId: string): Promise<GovernmentChecklistItemEntity[]>;
  deleteByProject(projectId: string): Promise<void>;
}

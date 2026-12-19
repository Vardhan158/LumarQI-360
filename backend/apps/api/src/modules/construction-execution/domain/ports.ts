import type {
  ConstructionScheduleEntity,
  ConstructionMilestoneEntity,
  DailyLogEntity,
  SiteEvidenceEntity,
  WorkPackageEntity,
} from './types.js';

export interface ConstructionScheduleRepositoryPort {
  createMany(
    items: Array<Omit<ConstructionScheduleEntity, 'id'>>,
  ): Promise<ConstructionScheduleEntity[]>;
  listByProject(projectId: string): Promise<ConstructionScheduleEntity[]>;
  updateById(
    id: string,
    updates: Partial<ConstructionScheduleEntity>,
  ): Promise<ConstructionScheduleEntity | null>;
}

export interface WorkPackageRepositoryPort {
  create(entity: Omit<WorkPackageEntity, 'id'>): Promise<WorkPackageEntity>;
  listByProject(projectId: string): Promise<WorkPackageEntity[]>;
  updateById(
    id: string,
    updates: Partial<WorkPackageEntity>,
  ): Promise<WorkPackageEntity | null>;
}

export interface ConstructionMilestoneRepositoryPort {
  create(
    entity: Omit<ConstructionMilestoneEntity, 'id'>,
  ): Promise<ConstructionMilestoneEntity>;
  listByProject(projectId: string): Promise<ConstructionMilestoneEntity[]>;
  updateById(
    id: string,
    updates: Partial<ConstructionMilestoneEntity>,
  ): Promise<ConstructionMilestoneEntity | null>;
}

export interface DailyLogRepositoryPort {
  create(
    entity: Omit<DailyLogEntity, 'id' | 'createdAt'>,
  ): Promise<DailyLogEntity>;
  listByProject(projectId: string): Promise<DailyLogEntity[]>;
}

export interface SiteEvidenceRepositoryPort {
  create(
    entity: Omit<SiteEvidenceEntity, 'id' | 'uploadedAt'>,
  ): Promise<SiteEvidenceEntity>;
  listByProject(projectId: string): Promise<SiteEvidenceEntity[]>;
}

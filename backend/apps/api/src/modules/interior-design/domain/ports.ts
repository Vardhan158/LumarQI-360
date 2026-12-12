import type {
  InteriorAcceptanceEntity,
  InteriorInstallationEntity,
  InteriorProposalEntity,
  InteriorScopeEntity,
  InteriorSelectionEntity,
  RoomRequirementEntity,
} from './types.js';

export interface InteriorScopeRepositoryPort {
  findByProject(projectId: string): Promise<InteriorScopeEntity | null>;
  create(entity: Omit<InteriorScopeEntity, 'id'>): Promise<InteriorScopeEntity>;
  updateByProject(projectId: string, updates: Partial<InteriorScopeEntity>): Promise<InteriorScopeEntity | null>;
}

export interface RoomRequirementRepositoryPort {
  create(entity: Omit<RoomRequirementEntity, 'id'>): Promise<RoomRequirementEntity>;
  listByProject(projectId: string): Promise<RoomRequirementEntity[]>;
}

export interface InteriorProposalRepositoryPort {
  create(entity: Omit<InteriorProposalEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<InteriorProposalEntity>;
  findById(id: string): Promise<InteriorProposalEntity | null>;
  listByProject(projectId: string): Promise<InteriorProposalEntity[]>;
  updateById(id: string, updates: Partial<InteriorProposalEntity>): Promise<InteriorProposalEntity | null>;
}

export interface InteriorSelectionRepositoryPort {
  create(entity: Omit<InteriorSelectionEntity, 'id'>): Promise<InteriorSelectionEntity>;
  listByProject(projectId: string): Promise<InteriorSelectionEntity[]>;
  updateById(id: string, updates: Partial<InteriorSelectionEntity>): Promise<InteriorSelectionEntity | null>;
}

export interface InteriorInstallationRepositoryPort {
  create(entity: Omit<InteriorInstallationEntity, 'id'>): Promise<InteriorInstallationEntity>;
  listByProject(projectId: string): Promise<InteriorInstallationEntity[]>;
  updateById(id: string, updates: Partial<InteriorInstallationEntity>): Promise<InteriorInstallationEntity | null>;
}

export interface InteriorAcceptanceRepositoryPort {
  create(entity: Omit<InteriorAcceptanceEntity, 'id' | 'timestamp'>): Promise<InteriorAcceptanceEntity>;
  findByProject(projectId: string): Promise<InteriorAcceptanceEntity | null>;
}

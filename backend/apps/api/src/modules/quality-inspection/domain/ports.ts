import type {
  DefectNcrEntity,
  QualityCertificateEntity,
  QualityInspectionEntity,
  RectificationEntity,
} from './types.js';

export interface QualityInspectionRepositoryPort {
  create(entity: Omit<QualityInspectionEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<QualityInspectionEntity>;
  findById(id: string): Promise<QualityInspectionEntity | null>;
  listByProject(projectId: string): Promise<QualityInspectionEntity[]>;
  updateById(id: string, updates: Partial<QualityInspectionEntity>): Promise<QualityInspectionEntity | null>;
}

export interface DefectNcrRepositoryPort {
  create(entity: Omit<DefectNcrEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<DefectNcrEntity>;
  findById(id: string): Promise<DefectNcrEntity | null>;
  listByProject(projectId: string): Promise<DefectNcrEntity[]>;
  updateById(id: string, updates: Partial<DefectNcrEntity>): Promise<DefectNcrEntity | null>;
}

export interface RectificationRepositoryPort {
  create(entity: Omit<RectificationEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<RectificationEntity>;
  findById(id: string): Promise<RectificationEntity | null>;
  listByProject(projectId: string): Promise<RectificationEntity[]>;
  updateById(id: string, updates: Partial<RectificationEntity>): Promise<RectificationEntity | null>;
}

export interface QualityCertificateRepositoryPort {
  create(entity: Omit<QualityCertificateEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<QualityCertificateEntity>;
  findById(id: string): Promise<QualityCertificateEntity | null>;
  listByProject(projectId: string): Promise<QualityCertificateEntity[]>;
  updateById(id: string, updates: Partial<QualityCertificateEntity>): Promise<QualityCertificateEntity | null>;
}

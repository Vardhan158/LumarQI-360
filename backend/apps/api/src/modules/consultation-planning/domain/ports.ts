import type {
  ConsultationAppointmentEntity,
  ConsultationStatus,
  DesignApprovalHistoryEntity,
  DesignRevisionRequestEntity,
  DrawingCommentEntity,
  DrawingPackageEntity,
  DrawingStatus,
  RfiEntity,
  RfiStatus,
  SiteSurveyReportEntity,
} from './types.js';

export interface DrawingPackageRepositoryPort {
  create(entity: Omit<DrawingPackageEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<DrawingPackageEntity>;
  findById(id: string): Promise<DrawingPackageEntity | null>;
  findLatestByProjectAndTitle(projectId: string, title: string): Promise<DrawingPackageEntity | null>;
  listByProject(projectId: string, category?: string): Promise<DrawingPackageEntity[]>;
  listRevisionsForDrawing(projectId: string, title: string): Promise<DrawingPackageEntity[]>;
  updateById(id: string, updates: Partial<DrawingPackageEntity>): Promise<DrawingPackageEntity | null>;
  atomicTransitionStatus(
    id: string,
    expectedStatuses: DrawingStatus[],
    updates: Partial<DrawingPackageEntity>
  ): Promise<DrawingPackageEntity | null>;
}

export interface DrawingCommentRepositoryPort {
  create(entity: Omit<DrawingCommentEntity, 'id' | 'createdAt'>): Promise<DrawingCommentEntity>;
  findById(id: string): Promise<DrawingCommentEntity | null>;
  listByDrawing(drawingId: string): Promise<DrawingCommentEntity[]>;
  updateById(id: string, updates: Partial<DrawingCommentEntity>): Promise<DrawingCommentEntity | null>;
}

export interface DesignRevisionRequestRepositoryPort {
  create(entity: Omit<DesignRevisionRequestEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<DesignRevisionRequestEntity>;
  findById(id: string): Promise<DesignRevisionRequestEntity | null>;
  listByProject(projectId: string): Promise<DesignRevisionRequestEntity[]>;
  updateById(id: string, updates: Partial<DesignRevisionRequestEntity>): Promise<DesignRevisionRequestEntity | null>;
}

export interface RfiRepositoryPort {
  create(entity: Omit<RfiEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<RfiEntity>;
  findById(id: string): Promise<RfiEntity | null>;
  listByProject(projectId: string, status?: RfiStatus): Promise<RfiEntity[]>;
  updateById(id: string, updates: Partial<RfiEntity>): Promise<RfiEntity | null>;
}

export interface ConsultationAppointmentRepositoryPort {
  create(entity: Omit<ConsultationAppointmentEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ConsultationAppointmentEntity>;
  findById(id: string): Promise<ConsultationAppointmentEntity | null>;
  findConflicting(architectUserId: string, requestedDate: string, requestedTimeSlot: string): Promise<ConsultationAppointmentEntity | null>;
  listByCustomer(customerUserId: string): Promise<ConsultationAppointmentEntity[]>;
  listByArchitect(architectUserId: string): Promise<ConsultationAppointmentEntity[]>;
  listByProject(projectId: string): Promise<ConsultationAppointmentEntity[]>;
  updateById(id: string, updates: Partial<ConsultationAppointmentEntity>): Promise<ConsultationAppointmentEntity | null>;
}

export interface DesignApprovalHistoryRepositoryPort {
  record(history: Omit<DesignApprovalHistoryEntity, 'id'>): Promise<DesignApprovalHistoryEntity>;
  listByDrawing(drawingId: string): Promise<DesignApprovalHistoryEntity[]>;
  listByProject(projectId: string): Promise<DesignApprovalHistoryEntity[]>;
}

export interface SiteSurveyReportRepositoryPort {
  create(entity: Omit<SiteSurveyReportEntity, 'id' | 'createdAt'>): Promise<SiteSurveyReportEntity>;
  findByProject(projectId: string): Promise<SiteSurveyReportEntity | null>;
}

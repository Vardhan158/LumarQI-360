import type {
  ConsultationAppointmentEntity,
  DesignApprovalHistoryEntity,
  DesignRevisionRequestEntity,
  DrawingCommentEntity,
  DrawingPackageEntity,
  DrawingStatus,
  RfiEntity,
  RfiStatus,
  SiteSurveyReportEntity,
} from '../../domain/types.js';
import type {
  ConsultationAppointmentRepositoryPort,
  DesignApprovalHistoryRepositoryPort,
  DesignRevisionRequestRepositoryPort,
  DrawingCommentRepositoryPort,
  DrawingPackageRepositoryPort,
  RfiRepositoryPort,
  SiteSurveyReportRepositoryPort,
} from '../../domain/ports.js';
import { DrawingPackageModel } from '../models/DrawingPackageModel.js';
import { DrawingCommentModel } from '../models/DrawingCommentModel.js';
import { DesignRevisionRequestModel } from '../models/DesignRevisionRequestModel.js';
import { RfiModel } from '../models/RfiModel.js';
import { ConsultationAppointmentModel } from '../models/ConsultationAppointmentModel.js';
import { DesignApprovalHistoryModel } from '../models/DesignApprovalHistoryModel.js';
import { SiteSurveyReportModel } from '../models/SiteSurveyReportModel.js';

function toDrawingPackageEntity(doc: any): DrawingPackageEntity {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    id: obj._id.toString(),
    tenantId: obj.tenantId,
    projectId: obj.projectId,
    scopeVersion: obj.scopeVersion,
    architectUserId: obj.architectUserId,
    title: obj.title,
    category: obj.category,
    versionNumber: obj.versionNumber,
    isLatest: obj.isLatest,
    status: obj.status,
    description: obj.description,
    files: obj.files || [],
    professionalSignoffs: obj.professionalSignoffs || [],
    approvedByUserId: obj.approvedByUserId,
    approvedAt: obj.approvedAt ? new Date(obj.approvedAt) : undefined,
    approvalRemarks: obj.approvalRemarks,
    createdAt: new Date(obj.createdAt),
    updatedAt: new Date(obj.updatedAt),
  };
}

function toCommentEntity(doc: any): DrawingCommentEntity {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    id: obj._id.toString(),
    drawingId: obj.drawingId,
    projectId: obj.projectId,
    versionNumber: obj.versionNumber,
    authorUserId: obj.authorUserId,
    authorName: obj.authorName,
    authorRole: obj.authorRole,
    commentText: obj.commentText,
    architectResponse: obj.architectResponse,
    respondedAt: obj.respondedAt ? new Date(obj.respondedAt) : undefined,
    createdAt: new Date(obj.createdAt),
  };
}

function toRevisionRequestEntity(doc: any): DesignRevisionRequestEntity {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    id: obj._id.toString(),
    drawingId: obj.drawingId,
    projectId: obj.projectId,
    requestedByUserId: obj.requestedByUserId,
    versionNumber: obj.versionNumber,
    reason: obj.reason,
    impactDescription: obj.impactDescription,
    scopeImpact: obj.scopeImpact,
    budgetImpact: obj.budgetImpact,
    scheduleImpact: obj.scheduleImpact,
    permitImpact: obj.permitImpact,
    changeApprovalStatus: obj.changeApprovalStatus || 'pending',
    changeApprovalBlocked: !!obj.changeApprovalBlocked,
    status: obj.status,
    addressedInVersionNumber: obj.addressedInVersionNumber,
    createdAt: new Date(obj.createdAt),
    updatedAt: new Date(obj.updatedAt),
  };
}

function toRfiEntity(doc: any): RfiEntity {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    id: obj._id.toString(),
    projectId: obj.projectId,
    drawingId: obj.drawingId,
    versionNumber: obj.versionNumber,
    requestedByUserId: obj.requestedByUserId,
    requestedByName: obj.requestedByName,
    assignedArchitectUserId: obj.assignedArchitectUserId,
    subject: obj.subject,
    question: obj.question,
    answer: obj.answer,
    answeredAt: obj.answeredAt ? new Date(obj.answeredAt) : undefined,
    status: obj.status,
    createdAt: new Date(obj.createdAt),
    updatedAt: new Date(obj.updatedAt),
  };
}

function toAppointmentEntity(doc: any): ConsultationAppointmentEntity {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    id: obj._id.toString(),
    projectId: obj.projectId,
    customerUserId: obj.customerUserId,
    architectUserId: obj.architectUserId,
    requestedDate: obj.requestedDate,
    requestedTimeSlot: obj.requestedTimeSlot,
    purpose: obj.purpose,
    meetingMode: obj.meetingMode,
    status: obj.status,
    cancellationReason: obj.cancellationReason,
    notes: obj.notes,
    createdAt: new Date(obj.createdAt),
    updatedAt: new Date(obj.updatedAt),
  };
}

function toApprovalHistoryEntity(doc: any): DesignApprovalHistoryEntity {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    id: obj._id.toString(),
    projectId: obj.projectId,
    drawingId: obj.drawingId,
    versionNumber: obj.versionNumber,
    decision: obj.decision,
    decisionReason: obj.decisionReason,
    actorUserId: obj.actorUserId,
    actorRole: obj.actorRole,
    timestamp: new Date(obj.timestamp),
  };
}

function toSiteSurveyReportEntity(doc: any): SiteSurveyReportEntity {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    id: obj._id.toString(),
    projectId: obj.projectId,
    surveyorUserId: obj.surveyorUserId,
    surveyorName: obj.surveyorName,
    surveyDate: new Date(obj.surveyDate),
    propertyDimensions: obj.propertyDimensions,
    siteObservations: obj.siteObservations || [],
    constraints: obj.constraints || [],
    feasibilityFindings: obj.feasibilityFindings,
    status: obj.status,
    conditions: obj.conditions || [],
    documents: obj.documents || [],
    createdAt: new Date(obj.createdAt),
  };
}

export class MongooseDrawingPackageRepository implements DrawingPackageRepositoryPort {
  async create(entity: Omit<DrawingPackageEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<DrawingPackageEntity> {
    const created = await DrawingPackageModel.create(entity);
    return toDrawingPackageEntity(created);
  }

  async findById(id: string): Promise<DrawingPackageEntity | null> {
    const found = await DrawingPackageModel.findById(id);
    return found ? toDrawingPackageEntity(found) : null;
  }

  async findLatestByProjectAndTitle(projectId: string, title: string): Promise<DrawingPackageEntity | null> {
    const found = await DrawingPackageModel.findOne({ projectId, title, isLatest: true });
    return found ? toDrawingPackageEntity(found) : null;
  }

  async listByProject(projectId: string, category?: string): Promise<DrawingPackageEntity[]> {
    const query: any = { projectId, isLatest: true };
    if (category) query.category = category;
    const docs = await DrawingPackageModel.find(query).sort({ category: 1, title: 1 });
    return docs.map(toDrawingPackageEntity);
  }

  async listRevisionsForDrawing(projectId: string, title: string): Promise<DrawingPackageEntity[]> {
    const docs = await DrawingPackageModel.find({ projectId, title }).sort({ versionNumber: -1 });
    return docs.map(toDrawingPackageEntity);
  }

  async updateById(id: string, updates: Partial<DrawingPackageEntity>): Promise<DrawingPackageEntity | null> {
    const updated = await DrawingPackageModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
    return updated ? toDrawingPackageEntity(updated) : null;
  }

  async atomicTransitionStatus(
    id: string,
    expectedStatuses: DrawingStatus[],
    updates: Partial<DrawingPackageEntity>
  ): Promise<DrawingPackageEntity | null> {
    const updated = await DrawingPackageModel.findOneAndUpdate(
      { _id: id, status: { $in: expectedStatuses } },
      { $set: updates },
      { returnDocument: 'after' }
    );
    return updated ? toDrawingPackageEntity(updated) : null;
  }
}

export class MongooseDrawingCommentRepository implements DrawingCommentRepositoryPort {
  async create(entity: Omit<DrawingCommentEntity, 'id' | 'createdAt'>): Promise<DrawingCommentEntity> {
    const created = await DrawingCommentModel.create(entity);
    return toCommentEntity(created);
  }

  async findById(id: string): Promise<DrawingCommentEntity | null> {
    const found = await DrawingCommentModel.findById(id);
    return found ? toCommentEntity(found) : null;
  }

  async listByDrawing(drawingId: string): Promise<DrawingCommentEntity[]> {
    const docs = await DrawingCommentModel.find({ drawingId }).sort({ createdAt: 1 });
    return docs.map(toCommentEntity);
  }

  async updateById(id: string, updates: Partial<DrawingCommentEntity>): Promise<DrawingCommentEntity | null> {
    const updated = await DrawingCommentModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
    return updated ? toCommentEntity(updated) : null;
  }
}

export class MongooseDesignRevisionRequestRepository implements DesignRevisionRequestRepositoryPort {
  async create(entity: Omit<DesignRevisionRequestEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<DesignRevisionRequestEntity> {
    const created = await DesignRevisionRequestModel.create(entity);
    return toRevisionRequestEntity(created);
  }

  async findById(id: string): Promise<DesignRevisionRequestEntity | null> {
    const found = await DesignRevisionRequestModel.findById(id);
    return found ? toRevisionRequestEntity(found) : null;
  }

  async listByProject(projectId: string): Promise<DesignRevisionRequestEntity[]> {
    const docs = await DesignRevisionRequestModel.find({ projectId }).sort({ createdAt: -1 });
    return docs.map(toRevisionRequestEntity);
  }

  async updateById(id: string, updates: Partial<DesignRevisionRequestEntity>): Promise<DesignRevisionRequestEntity | null> {
    const updated = await DesignRevisionRequestModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
    return updated ? toRevisionRequestEntity(updated) : null;
  }
}

export class MongooseRfiRepository implements RfiRepositoryPort {
  async create(entity: Omit<RfiEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<RfiEntity> {
    const created = await RfiModel.create(entity);
    return toRfiEntity(created);
  }

  async findById(id: string): Promise<RfiEntity | null> {
    const found = await RfiModel.findById(id);
    return found ? toRfiEntity(found) : null;
  }

  async listByProject(projectId: string, status?: RfiStatus): Promise<RfiEntity[]> {
    const query: any = { projectId };
    if (status) query.status = status;
    const docs = await RfiModel.find(query).sort({ createdAt: -1 });
    return docs.map(toRfiEntity);
  }

  async updateById(id: string, updates: Partial<RfiEntity>): Promise<RfiEntity | null> {
    const updated = await RfiModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
    return updated ? toRfiEntity(updated) : null;
  }
}

export class MongooseConsultationAppointmentRepository implements ConsultationAppointmentRepositoryPort {
  async create(entity: Omit<ConsultationAppointmentEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<ConsultationAppointmentEntity> {
    const created = await ConsultationAppointmentModel.create(entity);
    return toAppointmentEntity(created);
  }

  async findById(id: string): Promise<ConsultationAppointmentEntity | null> {
    const found = await ConsultationAppointmentModel.findById(id);
    return found ? toAppointmentEntity(found) : null;
  }

  async findConflicting(architectUserId: string, requestedDate: string, requestedTimeSlot: string): Promise<ConsultationAppointmentEntity | null> {
    const found = await ConsultationAppointmentModel.findOne({
      architectUserId,
      requestedDate,
      requestedTimeSlot,
      status: { $in: ['requested', 'confirmed'] },
    });
    return found ? toAppointmentEntity(found) : null;
  }

  async listByCustomer(customerUserId: string): Promise<ConsultationAppointmentEntity[]> {
    const docs = await ConsultationAppointmentModel.find({ customerUserId }).sort({ requestedDate: 1 });
    return docs.map(toAppointmentEntity);
  }

  async listByArchitect(architectUserId: string): Promise<ConsultationAppointmentEntity[]> {
    const docs = await ConsultationAppointmentModel.find({ architectUserId }).sort({ requestedDate: 1 });
    return docs.map(toAppointmentEntity);
  }

  async listByProject(projectId: string): Promise<ConsultationAppointmentEntity[]> {
    const docs = await ConsultationAppointmentModel.find({ projectId }).sort({ requestedDate: 1 });
    return docs.map(toAppointmentEntity);
  }

  async updateById(id: string, updates: Partial<ConsultationAppointmentEntity>): Promise<ConsultationAppointmentEntity | null> {
    const updated = await ConsultationAppointmentModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
    return updated ? toAppointmentEntity(updated) : null;
  }
}

export class MongooseDesignApprovalHistoryRepository implements DesignApprovalHistoryRepositoryPort {
  async record(history: Omit<DesignApprovalHistoryEntity, 'id'>): Promise<DesignApprovalHistoryEntity> {
    const created = await DesignApprovalHistoryModel.create(history);
    return toApprovalHistoryEntity(created);
  }

  async listByDrawing(drawingId: string): Promise<DesignApprovalHistoryEntity[]> {
    const docs = await DesignApprovalHistoryModel.find({ drawingId }).sort({ timestamp: -1 });
    return docs.map(toApprovalHistoryEntity);
  }

  async listByProject(projectId: string): Promise<DesignApprovalHistoryEntity[]> {
    const docs = await DesignApprovalHistoryModel.find({ projectId }).sort({ timestamp: -1 });
    return docs.map(toApprovalHistoryEntity);
  }
}

export class MongooseSiteSurveyReportRepository implements SiteSurveyReportRepositoryPort {
  async create(entity: Omit<SiteSurveyReportEntity, 'id' | 'createdAt'>): Promise<SiteSurveyReportEntity> {
    const created = await SiteSurveyReportModel.create(entity);
    return toSiteSurveyReportEntity(created);
  }

  async findByProject(projectId: string): Promise<SiteSurveyReportEntity | null> {
    const found = await SiteSurveyReportModel.findOne({ projectId });
    return found ? toSiteSurveyReportEntity(found) : null;
  }
}

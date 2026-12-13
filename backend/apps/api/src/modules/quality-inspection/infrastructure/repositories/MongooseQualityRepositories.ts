import type {
  DefectNcrEntity,
  QualityCertificateEntity,
  QualityInspectionEntity,
  RectificationEntity,
} from '../../domain/types.js';
import type {
  DefectNcrRepositoryPort,
  QualityCertificateRepositoryPort,
  QualityInspectionRepositoryPort,
  RectificationRepositoryPort,
} from '../../domain/ports.js';
import { QualityInspectionModel } from '../models/QualityInspectionModel.js';
import { DefectNcrModel } from '../models/DefectNcrModel.js';
import { RectificationModel } from '../models/RectificationModel.js';
import { QualityCertificateModel } from '../models/QualityCertificateModel.js';

function unwrapDoc<T>(doc: unknown): T & { _id?: { toString(): string }; id?: string } {
  const candidate = doc as { toObject?: () => unknown } | null;
  return (candidate && typeof candidate.toObject === 'function' ? candidate.toObject() : doc) as T & {
    _id?: { toString(): string };
    id?: string;
  };
}

function toInspectionEntity(doc: unknown): QualityInspectionEntity {
  const obj = unwrapDoc<Omit<QualityInspectionEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'insp-id');
  return {
    id: idStr,
    inspectionReference: obj.inspectionReference || `Q-INSP-${idStr}`,
    tenantId: obj.tenantId || 'default-tenant',
    projectId: obj.projectId,
    scopeVersion: obj.scopeVersion,
    sourceDrawingPackageId: obj.sourceDrawingPackageId,
    qualityPurpose: obj.qualityPurpose,
    phaseName: obj.phaseName || 'General Phase',
    workPackageId: obj.workPackageId,
    milestoneId: obj.milestoneId,
    inspectionType: obj.inspectionType || 'Standard Quality Inspection',
    inspectorUserId: obj.inspectorUserId,
    inspectorName: obj.inspectorName,
    plannedDate: new Date(obj.plannedDate || Date.now()),
    actualDate: obj.actualDate ? new Date(obj.actualDate) : undefined,
    status: obj.status || 'scheduled',
    criteria: obj.criteria || [],
    inspectorRemarks: obj.inspectorRemarks,
    evidenceKeys: obj.evidenceKeys || [],
    originalInspectionId: obj.originalInspectionId,
    ncrId: obj.ncrId,
    rectificationId: obj.rectificationId,
    specVersion: obj.specVersion || 'v1.0',
    createdAt: new Date(obj.createdAt || Date.now()),
    updatedAt: new Date(obj.updatedAt || Date.now()),
  };
}

function toDefectEntity(doc: unknown): DefectNcrEntity {
  const obj = unwrapDoc<Omit<DefectNcrEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'ncr-id');
  return {
    id: idStr,
    ncrReference: obj.ncrReference || `NCR-${idStr}`,
    tenantId: obj.tenantId || 'default-tenant',
    projectId: obj.projectId,
    inspectionId: obj.inspectionId,
    workPackageId: obj.workPackageId,
    milestoneId: obj.milestoneId,
    description: obj.description || 'Defect Description',
    severity: obj.severity || 'medium',
    responsibleContractorId: obj.responsibleContractorId || 'contractor-1',
    dueDate: new Date(obj.dueDate || Date.now()),
    status: obj.status || 'open',
    evidenceKeys: obj.evidenceKeys || [],
    createdAt: new Date(obj.createdAt || Date.now()),
    updatedAt: new Date(obj.updatedAt || Date.now()),
  };
}

function toRectificationEntity(doc: unknown): RectificationEntity {
  const obj = unwrapDoc<Omit<RectificationEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'rec-id');
  return {
    id: idStr,
    rectificationReference: obj.rectificationReference || `REC-${idStr}`,
    tenantId: obj.tenantId || 'default-tenant',
    projectId: obj.projectId,
    ncrId: obj.ncrId,
    assignedPersonnelId: obj.assignedPersonnelId || 'contractor-1',
    proposedAction: obj.proposedAction || 'Proposed Rectification',
    startDate: new Date(obj.startDate || Date.now()),
    expectedCompletionDate: new Date(obj.expectedCompletionDate || Date.now()),
    actualCompletionDate: obj.actualCompletionDate ? new Date(obj.actualCompletionDate) : undefined,
    evidenceKeys: obj.evidenceKeys || [],
    status: obj.status || 'in_progress',
    createdAt: new Date(obj.createdAt || Date.now()),
    updatedAt: new Date(obj.updatedAt || Date.now()),
  };
}

function toCertificateEntity(doc: unknown): QualityCertificateEntity {
  const obj = unwrapDoc<Omit<QualityCertificateEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'cert-id');
  return {
    id: idStr,
    certificateReference: obj.certificateReference || `CERT-${idStr}`,
    tenantId: obj.tenantId || 'default-tenant',
    projectId: obj.projectId,
    scopeVersion: obj.scopeVersion,
    workPackageId: obj.workPackageId,
    milestoneId: obj.milestoneId,
    inspectionId: obj.inspectionId,
    certifierUserId: obj.certifierUserId || 'inspector-1',
    certifierName: obj.certifierName || 'Independent Inspector',
    certificationDate: new Date(obj.certificationDate || Date.now()),
    status: obj.status || 'active',
    specVersion: obj.specVersion || 'v1.0',
    createdAt: new Date(obj.createdAt || Date.now()),
    updatedAt: new Date(obj.updatedAt || Date.now()),
  };
}

export class MongooseQualityInspectionRepository implements QualityInspectionRepositoryPort {
  async create(entity: Omit<QualityInspectionEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<QualityInspectionEntity> {
    const created = await QualityInspectionModel.create(entity);
    return toInspectionEntity(created);
  }

  async findById(id: string): Promise<QualityInspectionEntity | null> {
    const found = await QualityInspectionModel.findById(id);
    return found ? toInspectionEntity(found) : null;
  }

  async listByProject(projectId: string): Promise<QualityInspectionEntity[]> {
    const docs = await QualityInspectionModel.find({ projectId }).sort({ plannedDate: -1 });
    return docs.map(toInspectionEntity);
  }

  async updateById(id: string, updates: Partial<QualityInspectionEntity>): Promise<QualityInspectionEntity | null> {
    const updated = await QualityInspectionModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toInspectionEntity(updated) : null;
  }
}

export class MongooseDefectNcrRepository implements DefectNcrRepositoryPort {
  async create(entity: Omit<DefectNcrEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<DefectNcrEntity> {
    const created = await DefectNcrModel.create(entity);
    return toDefectEntity(created);
  }

  async findById(id: string): Promise<DefectNcrEntity | null> {
    const found = await DefectNcrModel.findById(id);
    return found ? toDefectEntity(found) : null;
  }

  async listByProject(projectId: string): Promise<DefectNcrEntity[]> {
    const docs = await DefectNcrModel.find({ projectId }).sort({ createdAt: -1 });
    return docs.map(toDefectEntity);
  }

  async updateById(id: string, updates: Partial<DefectNcrEntity>): Promise<DefectNcrEntity | null> {
    const updated = await DefectNcrModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toDefectEntity(updated) : null;
  }
}

export class MongooseRectificationRepository implements RectificationRepositoryPort {
  async create(entity: Omit<RectificationEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<RectificationEntity> {
    const created = await RectificationModel.create(entity);
    return toRectificationEntity(created);
  }

  async findById(id: string): Promise<RectificationEntity | null> {
    const found = await RectificationModel.findById(id);
    return found ? toRectificationEntity(found) : null;
  }

  async listByProject(projectId: string): Promise<RectificationEntity[]> {
    const docs = await RectificationModel.find({ projectId }).sort({ createdAt: -1 });
    return docs.map(toRectificationEntity);
  }

  async updateById(id: string, updates: Partial<RectificationEntity>): Promise<RectificationEntity | null> {
    const updated = await RectificationModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toRectificationEntity(updated) : null;
  }
}

export class MongooseQualityCertificateRepository implements QualityCertificateRepositoryPort {
  async create(entity: Omit<QualityCertificateEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<QualityCertificateEntity> {
    const created = await QualityCertificateModel.create(entity);
    return toCertificateEntity(created);
  }

  async findById(id: string): Promise<QualityCertificateEntity | null> {
    const found = await QualityCertificateModel.findById(id);
    return found ? toCertificateEntity(found) : null;
  }

  async listByProject(projectId: string): Promise<QualityCertificateEntity[]> {
    const docs = await QualityCertificateModel.find({ projectId }).sort({ certificationDate: -1 });
    return docs.map(toCertificateEntity);
  }

  async updateById(id: string, updates: Partial<QualityCertificateEntity>): Promise<QualityCertificateEntity | null> {
    const updated = await QualityCertificateModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toCertificateEntity(updated) : null;
  }
}

import type {
  ConstructionScheduleEntity,
  ConstructionMilestoneEntity,
  DailyLogEntity,
  SiteEvidenceEntity,
  WorkPackageEntity,
} from '../../domain/types.js';
import type {
  ConstructionScheduleRepositoryPort,
  ConstructionMilestoneRepositoryPort,
  DailyLogRepositoryPort,
  SiteEvidenceRepositoryPort,
  WorkPackageRepositoryPort,
} from '../../domain/ports.js';
import { ConstructionScheduleModel } from '../models/ConstructionScheduleModel.js';
import { WorkPackageModel } from '../models/WorkPackageModel.js';
import { ConstructionMilestoneModel } from '../models/ConstructionMilestoneModel.js';
import { DailyLogModel } from '../models/DailyLogModel.js';
import { SiteEvidenceModel } from '../models/SiteEvidenceModel.js';

function unwrapDoc<T>(doc: unknown): T & { _id?: { toString(): string }; id?: string } {
  const candidate = doc as { toObject?: () => unknown } | null;
  return (candidate && typeof candidate.toObject === 'function' ? candidate.toObject() : doc) as T & {
    _id?: { toString(): string };
    id?: string;
  };
}

function toScheduleEntity(doc: unknown): ConstructionScheduleEntity {
  const obj = unwrapDoc<Omit<ConstructionScheduleEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'sch-id');
  return {
    id: idStr,
    projectId: obj.projectId,
    phaseName: obj.phaseName || 'Phase 1',
    activityName: obj.activityName || 'Activity',
    plannedStartDate: new Date(obj.plannedStartDate || Date.now()),
    plannedEndDate: new Date(obj.plannedEndDate || Date.now()),
    revisedStartDate: obj.revisedStartDate ? new Date(obj.revisedStartDate) : undefined,
    revisedEndDate: obj.revisedEndDate ? new Date(obj.revisedEndDate) : undefined,
    dependencies: obj.dependencies || [],
    status: obj.status || 'not_started',
    delayReason: obj.delayReason,
    correctiveAction: obj.correctiveAction,
  };
}

function toWorkPackageEntity(doc: unknown): WorkPackageEntity {
  const obj = unwrapDoc<Omit<WorkPackageEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'wp-id');
  return {
    id: idStr,
    projectId: obj.projectId,
    tenantId: obj.tenantId,
    packageVersion: obj.packageVersion,
    completionEvidenceKeys: obj.completionEvidenceKeys || [],
    actualCompletionDate: obj.actualCompletionDate ? new Date(obj.actualCompletionDate) : undefined,
    safetyHold: !!obj.safetyHold,
    packageName: obj.packageName || 'Work Package',
    scope: obj.scope || 'Standard Scope',
    assignedContractorId: obj.assignedContractorId || 'contractor-1',
    plannedStartDate: new Date(obj.plannedStartDate || Date.now()),
    plannedEndDate: new Date(obj.plannedEndDate || Date.now()),
    status: obj.status || 'not_started',
  };
}

function toMilestoneEntity(doc: unknown): ConstructionMilestoneEntity {
  const obj = unwrapDoc<Omit<ConstructionMilestoneEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'ms-id');
  return {
    id: idStr,
    projectId: obj.projectId,
    title: obj.title || 'Milestone',
    category: obj.category || 'General',
    plannedDate: new Date(obj.plannedDate || Date.now()),
    actualDate: obj.actualDate ? new Date(obj.actualDate) : undefined,
    progressPercent: obj.progressPercent || 0,
    status: obj.status || 'not_started',
    certifiedCompleted: !!obj.certifiedCompleted,
    certificationId: obj.certificationId,
  };
}

function toDailyLogEntity(doc: unknown): DailyLogEntity {
  const obj = unwrapDoc<Omit<DailyLogEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'log-id');
  return {
    id: idStr,
    projectId: obj.projectId,
    date: new Date(obj.date || Date.now()),
    summary: obj.summary || 'Site Activity Summary',
    weather: obj.weather || 'Clear',
    workersOnSite: obj.workersOnSite || 0,
    equipmentAvailable: obj.equipmentAvailable || [],
    issuesAndDelays: obj.issuesAndDelays || [],
    recordedByUserId: obj.recordedByUserId || 'contractor-1',
    createdAt: new Date(obj.createdAt || Date.now()),
  };
}

function toEvidenceEntity(doc: unknown): SiteEvidenceEntity {
  const obj = unwrapDoc<Omit<SiteEvidenceEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'ev-id');
  return {
    id: idStr,
    projectId: obj.projectId,
    referenceId: obj.referenceId,
    referenceType: obj.referenceType || 'daily_log',
    title: obj.title || 'Site Photo',
    storageKey: obj.storageKey || 'uploads/site-photo.jpg',
    uploaderUserId: obj.uploaderUserId || 'contractor-1',
    uploadedAt: new Date(obj.uploadedAt || Date.now()),
  };
}

export class MongooseConstructionScheduleRepository implements ConstructionScheduleRepositoryPort {
  async createMany(items: Array<Omit<ConstructionScheduleEntity, 'id'>>): Promise<ConstructionScheduleEntity[]> {
    const created = await ConstructionScheduleModel.insertMany(items);
    return created.map(toScheduleEntity);
  }

  async listByProject(projectId: string): Promise<ConstructionScheduleEntity[]> {
    const docs = await ConstructionScheduleModel.find({ projectId });
    return docs.map(toScheduleEntity);
  }

  async updateById(id: string, updates: Partial<ConstructionScheduleEntity>): Promise<ConstructionScheduleEntity | null> {
    const updated = await ConstructionScheduleModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toScheduleEntity(updated) : null;
  }
}

export class MongooseWorkPackageRepository implements WorkPackageRepositoryPort {
  async create(entity: Omit<WorkPackageEntity, 'id'>): Promise<WorkPackageEntity> {
    const created = await WorkPackageModel.create(entity);
    return toWorkPackageEntity(created);
  }

  async listByProject(projectId: string): Promise<WorkPackageEntity[]> {
    const docs = await WorkPackageModel.find({ projectId });
    return docs.map(toWorkPackageEntity);
  }

  async updateById(id: string, updates: Partial<WorkPackageEntity>): Promise<WorkPackageEntity | null> {
    const updated = await WorkPackageModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toWorkPackageEntity(updated) : null;
  }
}

export class MongooseConstructionMilestoneRepository implements ConstructionMilestoneRepositoryPort {
  async create(entity: Omit<ConstructionMilestoneEntity, 'id'>): Promise<ConstructionMilestoneEntity> {
    const created = await ConstructionMilestoneModel.create(entity);
    return toMilestoneEntity(created);
  }

  async listByProject(projectId: string): Promise<ConstructionMilestoneEntity[]> {
    const docs = await ConstructionMilestoneModel.find({ projectId });
    return docs.map(toMilestoneEntity);
  }

  async updateById(id: string, updates: Partial<ConstructionMilestoneEntity>): Promise<ConstructionMilestoneEntity | null> {
    const updated = await ConstructionMilestoneModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toMilestoneEntity(updated) : null;
  }
}

export class MongooseDailyLogRepository implements DailyLogRepositoryPort {
  async create(entity: Omit<DailyLogEntity, 'id' | 'createdAt'>): Promise<DailyLogEntity> {
    const created = await DailyLogModel.create(entity);
    return toDailyLogEntity(created);
  }

  async listByProject(projectId: string): Promise<DailyLogEntity[]> {
    const docs = await DailyLogModel.find({ projectId }).sort({ date: -1 });
    return docs.map(toDailyLogEntity);
  }
}

export class MongooseSiteEvidenceRepository implements SiteEvidenceRepositoryPort {
  async create(entity: Omit<SiteEvidenceEntity, 'id' | 'uploadedAt'>): Promise<SiteEvidenceEntity> {
    const created = await SiteEvidenceModel.create(entity);
    return toEvidenceEntity(created);
  }

  async listByProject(projectId: string): Promise<SiteEvidenceEntity[]> {
    const docs = await SiteEvidenceModel.find({ projectId }).sort({ uploadedAt: -1 });
    return docs.map(toEvidenceEntity);
  }
}

import type {
  InteriorAcceptanceEntity,
  InteriorInstallationEntity,
  InteriorProposalEntity,
  InteriorScopeEntity,
  InteriorSelectionEntity,
  RoomRequirementEntity,
} from '../../domain/types.js';
import type {
  InteriorAcceptanceRepositoryPort,
  InteriorInstallationRepositoryPort,
  InteriorProposalRepositoryPort,
  InteriorScopeRepositoryPort,
  InteriorSelectionRepositoryPort,
  RoomRequirementRepositoryPort,
} from '../../domain/ports.js';
import { InteriorScopeModel } from '../models/InteriorScopeModel.js';
import { RoomRequirementModel } from '../models/RoomRequirementModel.js';
import { InteriorProposalModel } from '../models/InteriorProposalModel.js';
import { InteriorSelectionModel } from '../models/InteriorSelectionModel.js';
import { InteriorInstallationModel } from '../models/InteriorInstallationModel.js';
import { InteriorAcceptanceModel } from '../models/InteriorAcceptanceModel.js';
import { CustomerProject } from '../../../customer/index.js';

function unwrapDoc<T>(doc: unknown): T & { _id?: { toString(): string }; id?: string } {
  const candidate = doc as { toObject?: () => unknown } | null;
  return (candidate && typeof candidate.toObject === 'function' ? candidate.toObject() : doc) as T & {
    _id?: { toString(): string };
    id?: string;
  };
}

function toScopeEntity(doc: unknown): InteriorScopeEntity {
  const obj = unwrapDoc<Omit<InteriorScopeEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'scope-id');
  return {
    id: idStr,
    tenantId: obj.tenantId,
    projectId: obj.projectId,
    scopeVersion: obj.scopeVersion,
    interiorIncluded: !!obj.interiorIncluded,
    designerUserId: obj.designerUserId,
    designerName: obj.designerName,
    scopeNotes: obj.scopeNotes || '',
    status: obj.status,
    approvedByUserId: obj.approvedByUserId,
    approvedAt: obj.approvedAt,
    mandatoryInstallationRequirements: obj.mandatoryInstallationRequirements || [],
    approvalHistory: obj.approvalHistory || [],
  };
}

function toRoomEntity(doc: unknown): RoomRequirementEntity {
  const obj = unwrapDoc<Omit<RoomRequirementEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'room-id');
  return {
    id: idStr,
    projectId: obj.projectId,
    roomName: obj.roomName || '',
    measurements: obj.measurements || '',
    functionalSpecs: obj.functionalSpecs || '',
    preferences: obj.preferences || '',
  };
}

function toProposalEntity(doc: unknown): InteriorProposalEntity {
  const obj = unwrapDoc<Omit<InteriorProposalEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'prop-id');
  return {
    id: idStr,
    proposalReference: obj.proposalReference || '',
    projectId: obj.projectId,
    title: obj.title || '',
    versionNumber: obj.versionNumber || 0,
    drawings: obj.drawings || [],
    drawingPackageIds: obj.drawingPackageIds || [],
    status: obj.status || 'pending',
    tenantId: obj.tenantId,
    scopeVersion: obj.scopeVersion,
    customerDecisionStatus: obj.customerDecisionStatus || 'pending',
    customerComments: obj.customerComments,
    createdAt: new Date(obj.createdAt || Date.now()),
    updatedAt: new Date(obj.updatedAt || Date.now()),
  };
}

function toSelectionEntity(doc: unknown): InteriorSelectionEntity {
  const obj = unwrapDoc<Omit<InteriorSelectionEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'sel-id');
  return {
    id: idStr,
    projectId: obj.projectId,
    category: obj.category || '',
    itemName: obj.itemName || '',
    finishOrColor: obj.finishOrColor || '',
    selectedOption: obj.selectedOption || '',
    status: obj.status || 'proposed',
  };
}

function toInstallationEntity(doc: unknown): InteriorInstallationEntity {
  const obj = unwrapDoc<Omit<InteriorInstallationEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'inst-id');
  return {
    id: idStr,
    tenantId: obj.tenantId,
    projectId: obj.projectId,
    scopeVersion: obj.scopeVersion,
    requirementId: obj.requirementId,
    activityName: obj.activityName || '',
    plannedStartDate: new Date(obj.plannedStartDate || Date.now()),
    plannedEndDate: new Date(obj.plannedEndDate || Date.now()),
    status: obj.status || 'not_started',
    evidenceKeys: obj.evidenceKeys || [],
    completedAt: obj.completedAt ? new Date(obj.completedAt) : undefined,
  };
}

function toAcceptanceEntity(doc: unknown): InteriorAcceptanceEntity {
  const obj = unwrapDoc<Omit<InteriorAcceptanceEntity, 'id'>>(doc);
  const idStr = obj._id ? obj._id.toString() : (obj.id || 'acc-id');
  return {
    id: idStr,
    projectId: obj.projectId,
    tenantId: obj.tenantId,
    scopeVersion: obj.scopeVersion,
    proposalReference: obj.proposalReference,
    proposalVersion: obj.proposalVersion,
    decisionRound: obj.decisionRound,
    acceptedByUserId: obj.acceptedByUserId,
    decision: obj.decision,
    comments: obj.comments,
    timestamp: new Date(obj.timestamp),
  };
}

export class MongooseInteriorScopeRepository implements InteriorScopeRepositoryPort {
  async findByProject(projectId: string): Promise<InteriorScopeEntity | null> {
    const project = await CustomerProject.findById(projectId).select('scopeVersion');
    const found = project ? await InteriorScopeModel.findOne({ projectId, scopeVersion: project.scopeVersion }) : null;
    return found ? toScopeEntity(found) : null;
  }

  async create(entity: Omit<InteriorScopeEntity, 'id'>): Promise<InteriorScopeEntity> {
    const created = await InteriorScopeModel.create(entity);
    return toScopeEntity(created);
  }

  async updateByProject(projectId: string, updates: Partial<InteriorScopeEntity>): Promise<InteriorScopeEntity | null> {
    const project = await CustomerProject.findById(projectId).select('scopeVersion');
    if (!project) return null;
    const updated = await InteriorScopeModel.findOneAndUpdate({ projectId, scopeVersion: project.scopeVersion }, { $set: updates }, { new: true, upsert: true, runValidators: true });
    return updated ? toScopeEntity(updated) : null;
  }
}

export class MongooseRoomRequirementRepository implements RoomRequirementRepositoryPort {
  async create(entity: Omit<RoomRequirementEntity, 'id'>): Promise<RoomRequirementEntity> {
    const created = await RoomRequirementModel.create(entity);
    return toRoomEntity(created);
  }

  async listByProject(projectId: string): Promise<RoomRequirementEntity[]> {
    const docs = await RoomRequirementModel.find({ projectId });
    return docs.map(toRoomEntity);
  }
}

export class MongooseInteriorProposalRepository implements InteriorProposalRepositoryPort {
  async create(entity: Omit<InteriorProposalEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<InteriorProposalEntity> {
    const created = await InteriorProposalModel.create(entity);
    return toProposalEntity(created);
  }

  async findById(id: string): Promise<InteriorProposalEntity | null> {
    const found = await InteriorProposalModel.findById(id);
    return found ? toProposalEntity(found) : null;
  }

  async listByProject(projectId: string): Promise<InteriorProposalEntity[]> {
    const docs = await InteriorProposalModel.find({ tenantId: 'default-tenant', projectId }).sort({ versionNumber: -1 });
    return docs.map(toProposalEntity);
  }

  async updateById(id: string, updates: Partial<InteriorProposalEntity>): Promise<InteriorProposalEntity | null> {
    const updated = await InteriorProposalModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toProposalEntity(updated) : null;
  }
}

export class MongooseInteriorSelectionRepository implements InteriorSelectionRepositoryPort {
  async create(entity: Omit<InteriorSelectionEntity, 'id'>): Promise<InteriorSelectionEntity> {
    const created = await InteriorSelectionModel.create(entity);
    return toSelectionEntity(created);
  }

  async listByProject(projectId: string): Promise<InteriorSelectionEntity[]> {
    const docs = await InteriorSelectionModel.find({ projectId });
    return docs.map(toSelectionEntity);
  }

  async updateById(id: string, updates: Partial<InteriorSelectionEntity>): Promise<InteriorSelectionEntity | null> {
    const updated = await InteriorSelectionModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toSelectionEntity(updated) : null;
  }
}

export class MongooseInteriorInstallationRepository implements InteriorInstallationRepositoryPort {
  async create(entity: Omit<InteriorInstallationEntity, 'id'>): Promise<InteriorInstallationEntity> {
    const created = await InteriorInstallationModel.create(entity);
    return toInstallationEntity(created);
  }

  async listByProject(projectId: string): Promise<InteriorInstallationEntity[]> {
    const docs = await InteriorInstallationModel.find({ projectId });
    return docs.map(toInstallationEntity);
  }

  async updateById(id: string, updates: Partial<InteriorInstallationEntity>): Promise<InteriorInstallationEntity | null> {
    const updated = await InteriorInstallationModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
    return updated ? toInstallationEntity(updated) : null;
  }
}

export class MongooseInteriorAcceptanceRepository implements InteriorAcceptanceRepositoryPort {
  async create(entity: Omit<InteriorAcceptanceEntity, 'id' | 'timestamp'>): Promise<InteriorAcceptanceEntity> {
    const created = await InteriorAcceptanceModel.create(entity);
    return toAcceptanceEntity(created);
  }

  async findByProject(projectId: string): Promise<InteriorAcceptanceEntity | null> {
    const found = await InteriorAcceptanceModel.findOne({ tenantId: 'default-tenant', projectId }).sort({ timestamp: -1, decisionRound: -1 });
    return found ? toAcceptanceEntity(found) : null;
  }
}

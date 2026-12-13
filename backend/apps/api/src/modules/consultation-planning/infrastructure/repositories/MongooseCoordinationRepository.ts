import mongoose from 'mongoose';
import type { StructuralMepCoordinationEntity } from '../../domain/coordinationTypes.js';
import { ConsultationPlanningDomainError } from '../../domain/errors.js';
import type { CoordinationRepositoryPort } from '../../domain/ports.js';
import {
  StructuralMepCoordinationModel,
  type StructuralMepCoordinationDocument,
} from '../models/StructuralMepCoordinationModel.js';

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  );
}

function mapCoordination(
  doc: StructuralMepCoordinationDocument
): StructuralMepCoordinationEntity {
  const plain = doc.toObject<StructuralMepCoordinationDocument & { _id: unknown }>({
    flattenMaps: true,
    virtuals: false,
  });

  return {
    id: String(plain._id),
    tenantId: plain.tenantId,
    projectId: plain.projectId,
    customerProjectId: plain.customerProjectId,
    engagementId: plain.engagementId,
    engagementCode: plain.engagementCode,
    customerUserId: plain.customerUserId,
    customerName: plain.customerName,
    architectUserId: plain.architectUserId,
    architectName: plain.architectName,
    coordinationReference: plain.coordinationReference,
    designPackageId: plain.designPackageId,
    packageReference: plain.packageReference,
    packageVersion: Number(plain.packageVersion) || 1,
    designStage: plain.designStage,
    activeDesignPackageId: plain.activeDesignPackageId,
    activePackageVersion:
      plain.activePackageVersion !== undefined ? Number(plain.activePackageVersion) : undefined,
    packageVersionHistory: Array.isArray(plain.packageVersionHistory)
      ? plain.packageVersionHistory.map((h) => ({ ...h }))
      : [],
    associatedRequirementsVersion: Number(plain.associatedRequirementsVersion) || 1,
    associatedScopeVersion: plain.associatedScopeVersion,
    coordinationScopeSummary: plain.coordinationScopeSummary || '',
    internalCoordinationNotes: plain.internalCoordinationNotes,
    specialistAssignments: Array.isArray(plain.specialistAssignments)
      ? plain.specialistAssignments.map((a) => ({
          ...a,
          grantedPermissions: [...(a.grantedPermissions || [])],
          credentialSnapshot: a.credentialSnapshot
            ? {
                ...a.credentialSnapshot,
                specializations: [...(a.credentialSnapshot.specializations || [])],
              }
            : undefined,
        }))
      : [],
    technicalDocuments: Array.isArray(plain.technicalDocuments)
      ? plain.technicalDocuments.map((d) => ({
          ...d,
          associatedArchitecturalDrawings: (d.associatedArchitecturalDrawings || []).map(
            (ref) => ({ ...ref })
          ),
          revisions: (d.revisions || []).map((r) => ({
            ...r,
            associatedArchitecturalDrawings: (
              r.associatedArchitecturalDrawings || []
            ).map((ref) => ({ ...ref })),
          })),
        }))
      : [],
    coordinationIssues: Array.isArray(plain.coordinationIssues)
      ? plain.coordinationIssues.map((issue) => ({
          ...issue,
          affectedTechnicalDocuments: (issue.affectedTechnicalDocuments || []).map(
            (td) => ({ ...td })
          ),
          affectedArchitecturalDrawings: (
            issue.affectedArchitecturalDrawings || []
          ).map((ref) => ({ ...ref })),
          attachments: (issue.attachments || []).map((att) => ({ ...att })),
          activityHistory: (issue.activityHistory || []).map((act) => ({ ...act })),
        }))
      : [],
    professionalSignOffs: Array.isArray(plain.professionalSignOffs)
      ? plain.professionalSignOffs.map((so) => ({
          ...so,
          referencedArchitecturalDrawings: (
            so.referencedArchitecturalDrawings || []
          ).map((ref) => ({ ...ref })),
          conditions: [...(so.conditions || [])],
          certificationDocument: so.certificationDocument
            ? { ...so.certificationDocument }
            : undefined,
        }))
      : [],
    concurrencyVersion: Number(plain.concurrencyVersion) || 1,
    activityHistory: Array.isArray(plain.activityHistory)
      ? plain.activityHistory.map((h) => ({ ...h }))
      : [],
    createdByUserId: plain.createdByUserId,
    lastUpdatedByUserId: plain.lastUpdatedByUserId,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

export class MongooseCoordinationRepository implements CoordinationRepositoryPort {
  async create(
    input: Omit<
      StructuralMepCoordinationEntity,
      'id' | 'concurrencyVersion' | 'createdAt' | 'updatedAt'
    >
  ): Promise<StructuralMepCoordinationEntity> {
    try {
      const doc = await StructuralMepCoordinationModel.create({
        ...input,
        concurrencyVersion: 1,
      });
      return mapCoordination(doc);
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ConsultationPlanningDomainError(
          'A structural & MEP coordination workspace already exists for this architectural design package.',
          409,
          'DUPLICATE_COORDINATION_RECORD'
        );
      }
      throw err;
    }
  }

  async findById(
    coordinationId: string
  ): Promise<StructuralMepCoordinationEntity | null> {
    if (!mongoose.isValidObjectId(coordinationId)) {
      return null;
    }
    const doc = await StructuralMepCoordinationModel.findById(coordinationId);
    return doc ? mapCoordination(doc) : null;
  }

  async findByDesignPackage(
    tenantId: string,
    projectId: string,
    designPackageId: string
  ): Promise<StructuralMepCoordinationEntity | null> {
    const doc = await StructuralMepCoordinationModel.findOne({
      tenantId,
      projectId,
      designPackageId,
    });
    return doc ? mapCoordination(doc) : null;
  }

  async save(
    entity: StructuralMepCoordinationEntity
  ): Promise<StructuralMepCoordinationEntity> {
    if (!mongoose.isValidObjectId(entity.id)) {
      throw new ConsultationPlanningDomainError(
        'Coordination workspace identifier is invalid.',
        400,
        'INVALID_COORDINATION_ID'
      );
    }

    const { concurrencyVersion, ...rawRest } = entity;
    const rest = { ...rawRest } as Partial<typeof entity>;
    delete rest.id;
    delete rest.createdAt;
    delete rest.updatedAt;

    const updated = await StructuralMepCoordinationModel.findOneAndUpdate(
      { _id: entity.id, concurrencyVersion },
      { $set: rest, $inc: { concurrencyVersion: 1 } },
      { new: true, runValidators: true }
    );

    if (!updated) {
      const exists = await StructuralMepCoordinationModel.findById(entity.id).lean();
      if (!exists) {
        throw new ConsultationPlanningDomainError(
          'Structural & MEP coordination record not found.',
          404,
          'COORDINATION_NOT_FOUND'
        );
      }
      throw new ConsultationPlanningDomainError(
        'Coordination record was modified concurrently by another request. Reload and try again.',
        409,
        'STALE_COORDINATION_REVISION'
      );
    }

    return mapCoordination(updated);
  }

  async listByProject(
    tenantId: string,
    projectId: string
  ): Promise<StructuralMepCoordinationEntity[]> {
    const docs = await StructuralMepCoordinationModel.find({
      tenantId,
      projectId,
    }).sort({ updatedAt: -1 });
    return docs.map(mapCoordination);
  }

  async listByArchitectOrSpecialist(
    userId: string,
    filters?: { projectId?: string; discipline?: string }
  ): Promise<StructuralMepCoordinationEntity[]> {
    const query: Record<string, unknown> = {
      $or: [
        { architectUserId: userId },
        {
          specialistAssignments: {
            $elemMatch: {
              specialistUserId: userId,
              status: { $ne: 'revoked' },
            },
          },
        },
      ],
    };
    if (filters?.projectId) {
      query.projectId = filters.projectId;
    }
    if (filters?.discipline) {
      query['specialistAssignments.discipline'] = filters.discipline;
    }
    const docs = await StructuralMepCoordinationModel.find(query).sort({
      updatedAt: -1,
    });
    return docs.map(mapCoordination);
  }

  async listByCustomer(
    customerUserId: string,
    filters?: { projectId?: string }
  ): Promise<StructuralMepCoordinationEntity[]> {
    const query: Record<string, unknown> = { customerUserId };
    if (filters?.projectId) {
      query.projectId = filters.projectId;
    }
    const docs = await StructuralMepCoordinationModel.find(query).sort({
      updatedAt: -1,
    });
    return docs.map(mapCoordination);
  }

  async listAll(filters?: {
    projectId?: string;
  }): Promise<StructuralMepCoordinationEntity[]> {
    const query: Record<string, unknown> = {};
    if (filters?.projectId) {
      query.projectId = filters.projectId;
    }
    const docs = await StructuralMepCoordinationModel.find(query).sort({
      updatedAt: -1,
    });
    return docs.map(mapCoordination);
  }
}

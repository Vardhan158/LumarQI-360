import mongoose from 'mongoose';
import type { ArchitecturalDesignPackageEntity } from '../../domain/architecturalDesignTypes.js';
import { ConsultationPlanningDomainError } from '../../domain/errors.js';
import type { ArchitecturalDesignRepositoryPort } from '../../domain/ports.js';
import {
  ArchitecturalDesignPackageModel,
  type ArchitecturalDesignPackageDocument,
} from '../models/ArchitecturalDesignPackageModel.js';

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  );
}

function mapPackage(
  doc: ArchitecturalDesignPackageDocument
): ArchitecturalDesignPackageEntity {
  const plain = doc.toObject<ArchitecturalDesignPackageDocument & { _id: unknown }>({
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
    packageReference: plain.packageReference,
    packageVersion: Number(plain.packageVersion) || 1,
    parentPackageId: plain.parentPackageId,
    supersededByPackageId: plain.supersededByPackageId,
    associatedRequirementsVersion: Number(plain.associatedRequirementsVersion) || 1,
    associatedScopeVersion: plain.associatedScopeVersion,
    linkedSiteAssessmentId: plain.linkedSiteAssessmentId,
    linkedSiteAssessmentReference: plain.linkedSiteAssessmentReference,
    title: plain.title,
    description: plain.description || '',
    designStage: plain.designStage,
    applicableScope: plain.applicableScope || '',
    designNotes: plain.designNotes,
    architectInternalNotes: plain.architectInternalNotes,
    status: plain.status,
    projectSnapshot: { ...plain.projectSnapshot },
    drawings: Array.isArray(plain.drawings)
      ? plain.drawings.map((d) => ({
          ...d,
          revisions: Array.isArray(d.revisions)
            ? d.revisions.map((r) => ({ ...r }))
            : [],
        }))
      : [],
    completenessSnapshot: plain.completenessSnapshot
      ? {
          ...plain.completenessSnapshot,
          requiredCategories: [...(plain.completenessSnapshot.requiredCategories || [])],
          presentCategories: [...(plain.completenessSnapshot.presentCategories || [])],
          missingCategories: [...(plain.completenessSnapshot.missingCategories || [])],
          warnings: [...(plain.completenessSnapshot.warnings || [])],
        }
      : undefined,
    requirementsRevisionRequestId: plain.requirementsRevisionRequestId,
    submittedAt: plain.submittedAt,
    submittedByUserId: plain.submittedByUserId,
    approvedAt: plain.approvedAt,
    approvedByUserId: plain.approvedByUserId,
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

export class MongooseArchitecturalDesignRepository
  implements ArchitecturalDesignRepositoryPort
{
  async create(
    input: Omit<
      ArchitecturalDesignPackageEntity,
      'id' | 'concurrencyVersion' | 'createdAt' | 'updatedAt'
    >
  ): Promise<ArchitecturalDesignPackageEntity> {
    try {
      const doc = await ArchitecturalDesignPackageModel.create({
        ...input,
        concurrencyVersion: 1,
      });
      return mapPackage(doc);
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new ConsultationPlanningDomainError(
          'A design package with that reference and version already exists.',
          409,
          'DUPLICATE_DESIGN_PACKAGE_VERSION'
        );
      }
      throw err;
    }
  }

  async findById(packageId: string): Promise<ArchitecturalDesignPackageEntity | null> {
    if (!mongoose.isValidObjectId(packageId)) {
      return null;
    }
    const doc = await ArchitecturalDesignPackageModel.findById(packageId);
    return doc ? mapPackage(doc) : null;
  }

  async save(
    entity: ArchitecturalDesignPackageEntity
  ): Promise<ArchitecturalDesignPackageEntity> {
    if (!mongoose.isValidObjectId(entity.id)) {
      throw new ConsultationPlanningDomainError(
        'Design package identifier is invalid.',
        400,
        'INVALID_DESIGN_PACKAGE_ID'
      );
    }

    const { concurrencyVersion, ...rawRest } = entity;
    const rest = { ...rawRest } as Partial<typeof entity>;
    delete rest.id;
    delete rest.createdAt;
    delete rest.updatedAt;

    const updated = await ArchitecturalDesignPackageModel.findOneAndUpdate(
      { _id: entity.id, concurrencyVersion },
      { $set: rest, $inc: { concurrencyVersion: 1 } },
      { new: true, runValidators: true }
    );

    if (!updated) {
      const exists = await ArchitecturalDesignPackageModel.findById(entity.id).lean();
      if (!exists) {
        throw new ConsultationPlanningDomainError(
          'Architectural design package not found.',
          404,
          'DESIGN_PACKAGE_NOT_FOUND'
        );
      }
      throw new ConsultationPlanningDomainError(
        'Design package was modified concurrently by another request. Reload the latest version and try again.',
        409,
        'STALE_DESIGN_PACKAGE_REVISION'
      );
    }

    return mapPackage(updated);
  }

  async listByProject(
    tenantId: string,
    projectId: string
  ): Promise<ArchitecturalDesignPackageEntity[]> {
    const docs = await ArchitecturalDesignPackageModel.find({ tenantId, projectId }).sort({
      createdAt: -1,
      packageVersion: -1,
    });
    return docs.map(mapPackage);
  }

  async listByArchitect(
    architectUserId: string,
    filters?: { projectId?: string; status?: string; designStage?: string }
  ): Promise<ArchitecturalDesignPackageEntity[]> {
    const query: Record<string, unknown> = { architectUserId };
    if (filters?.projectId) query.projectId = filters.projectId;
    if (filters?.status) query.status = filters.status;
    if (filters?.designStage) query.designStage = filters.designStage;
    const docs = await ArchitecturalDesignPackageModel.find(query).sort({
      updatedAt: -1,
      packageVersion: -1,
    });
    return docs.map(mapPackage);
  }

  async listByCustomer(
    customerUserId: string,
    filters?: { projectId?: string; status?: string; designStage?: string }
  ): Promise<ArchitecturalDesignPackageEntity[]> {
    const query: Record<string, unknown> = {
      customerUserId,
      status: { $ne: 'draft' },
    };
    if (filters?.projectId) query.projectId = filters.projectId;
    if (filters?.status && filters.status !== 'draft') query.status = filters.status;
    if (filters?.designStage) query.designStage = filters.designStage;
    const docs = await ArchitecturalDesignPackageModel.find(query).sort({
      updatedAt: -1,
      packageVersion: -1,
    });
    return docs.map(mapPackage);
  }

  async listByPackageReference(
    tenantId: string,
    projectId: string,
    packageReference: string
  ): Promise<ArchitecturalDesignPackageEntity[]> {
    const docs = await ArchitecturalDesignPackageModel.find({
      tenantId,
      projectId,
      packageReference,
    }).sort({ packageVersion: 1 });
    return docs.map(mapPackage);
  }

  async listForReviewer(filters?: {
    projectId?: string;
    status?: string;
  }): Promise<ArchitecturalDesignPackageEntity[]> {
    const query: Record<string, unknown> =
      filters?.status && filters.status !== 'draft'
        ? { status: filters.status }
        : { status: { $ne: 'draft' } };
    if (filters?.projectId) query.projectId = filters.projectId;
    const docs = await ArchitecturalDesignPackageModel.find(query).sort({
      updatedAt: -1,
      packageVersion: -1,
    });
    return docs.map(mapPackage);
  }
}

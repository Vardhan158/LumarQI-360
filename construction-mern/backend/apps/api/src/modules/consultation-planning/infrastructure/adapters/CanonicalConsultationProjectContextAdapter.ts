import mongoose from 'mongoose';
import { membershipStore } from '../../../../shared/persistence/membership.js';
import { ProjectEngagementModel } from '../../../architect-selection/index.js';
import { UserModel } from '../../../auth/index.js';
import { CustomerProject, formatProjectAddress } from '../../../customer/index.js';
import { ProjectScopeMappingModel } from '../../../project-requirements/index.js';
import { ConsultationPlanningDomainError } from '../../domain/errors.js';
import type {
  ConsultationProjectContextPort,
  ResolvedConsultationProjectContext,
} from '../../domain/ports.js';
import type { ArchitectAuthorizedConsultationProject } from '../../domain/types.js';

export class CanonicalConsultationProjectContextAdapter
  implements ConsultationProjectContextPort
{
  async resolveUserAccount(
    userId: string
  ): Promise<{ id: string; name: string; email: string; role: string; status: string } | null> {
    if (!mongoose.isValidObjectId(userId)) {
      return null;
    }
    const doc = await UserModel.findById(userId).select('name email role status').lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      name: String(doc.name),
      email: String(doc.email),
      role: String(doc.role),
      status: String(doc.status),
    };
  }

  async listAuthorizedArchitectProjects(
    architectUserId: string
  ): Promise<ArchitectAuthorizedConsultationProject[]> {
    const activeEngagements = await ProjectEngagementModel.find({
      architectUserId,
      status: 'active',
    })
      .sort({ confirmedAt: -1 })
      .lean();

    if (activeEngagements.length === 0) {
      return [];
    }

    const authorizedPairs: Array<{
      engagement: (typeof activeEngagements)[number];
      permissions: string[];
    }> = [];

    for (const eng of activeEngagements) {
      const perms = await membershipStore.permissions(architectUserId, {
        tenantId: eng.tenantId,
        projectId: eng.projectId,
      });
      if (perms.includes('project:read')) {
        authorizedPairs.push({ engagement: eng, permissions: [...perms] });
      }
    }

    if (authorizedPairs.length === 0) {
      return [];
    }

    const projectIds = authorizedPairs.map((item) => item.engagement.projectId);
    const customerIds = [
      ...new Set(authorizedPairs.map((item) => item.engagement.customerUserId)),
    ].filter((id) => mongoose.isValidObjectId(id));

    const mappings = await ProjectScopeMappingModel.find({
      projectId: { $in: projectIds },
    }).lean();

    const mappingByScope = new Map(
      mappings.map((m) => [`${m.tenantId}:${m.projectId}`, m])
    );

    const customerProjectIds = mappings
      .map((m) => m.customerProjectId)
      .filter((id) => mongoose.isValidObjectId(id));

    const [customerProjects, customerUsers] = await Promise.all([
      customerProjectIds.length
        ? CustomerProject.find({ _id: { $in: customerProjectIds } }).lean()
        : Promise.resolve([]),
      customerIds.length
        ? UserModel.find({ _id: { $in: customerIds } }).select('name').lean()
        : Promise.resolve([]),
    ]);

    const cpById = new Map(customerProjects.map((cp) => [String(cp._id), cp]));
    const userById = new Map(customerUsers.map((u) => [String(u._id), u]));

    return authorizedPairs.map(({ engagement, permissions }) => {
      const mapping = mappingByScope.get(`${engagement.tenantId}:${engagement.projectId}`);
      const cp = mapping ? cpById.get(mapping.customerProjectId) : undefined;
      const customerUser = userById.get(engagement.customerUserId);
      const location =
        cp?.location?.trim() ||
        (cp?.address ? formatProjectAddress(cp.address as Record<string, string>) : '') ||
        engagement.location;

      return {
        tenantId: engagement.tenantId,
        projectId: engagement.projectId,
        customerProjectId: mapping?.customerProjectId || engagement.projectId,
        engagementId: String(engagement._id),
        engagementCode: engagement.engagementCode,
        customerUserId: engagement.customerUserId,
        customerName: customerUser?.name ? String(customerUser.name) : 'Project Owner',
        architectUserId: engagement.architectUserId,
        projectName: cp?.name || engagement.projectName,
        location,
        propertyType: cp?.propertyType || engagement.propertyType,
        currentRequirementsVersion: Math.max(1, Number(cp?.requirementsVersion) || 1),
        architectPermissions: permissions,
      };
    });
  }

  async listAuthorizedCustomerProjects(customerUserId: string) {
    const activeEngagements = await ProjectEngagementModel.find({
      customerUserId,
      status: 'active',
    })
      .sort({ confirmedAt: -1 })
      .lean();

    if (activeEngagements.length === 0) {
      return [];
    }

    const projectIds = activeEngagements.map((e) => e.projectId);
    const architectIds = [...new Set(activeEngagements.map((e) => e.architectUserId))].filter(
      (id) => mongoose.isValidObjectId(id)
    );

    const mappings = await ProjectScopeMappingModel.find({
      projectId: { $in: projectIds },
    }).lean();
    const mappingByScope = new Map(
      mappings.map((m) => [`${m.tenantId}:${m.projectId}`, m])
    );

    const customerProjectIds = mappings
      .map((m) => m.customerProjectId)
      .filter((id) => mongoose.isValidObjectId(id));

    const [customerProjects, architects] = await Promise.all([
      customerProjectIds.length
        ? CustomerProject.find({ _id: { $in: customerProjectIds } }).lean()
        : Promise.resolve([]),
      architectIds.length
        ? UserModel.find({ _id: { $in: architectIds } }).select('name').lean()
        : Promise.resolve([]),
    ]);

    const cpById = new Map(customerProjects.map((cp) => [String(cp._id), cp]));
    const archById = new Map(architects.map((u) => [String(u._id), u]));

    return activeEngagements
      .filter((eng) => {
        const mapping = mappingByScope.get(`${eng.tenantId}:${eng.projectId}`);
        const cp = mapping ? cpById.get(mapping.customerProjectId) : undefined;
        return !cp || cp.ownerId === customerUserId;
      })
      .map((eng) => {
        const mapping = mappingByScope.get(`${eng.tenantId}:${eng.projectId}`);
        const cp = mapping ? cpById.get(mapping.customerProjectId) : undefined;
        const arch = archById.get(eng.architectUserId);
        const location =
          cp?.location?.trim() ||
          (cp?.address ? formatProjectAddress(cp.address as Record<string, string>) : '') ||
          eng.location;

        return {
          tenantId: eng.tenantId,
          projectId: eng.projectId,
          customerProjectId: mapping?.customerProjectId || eng.projectId,
          engagementId: String(eng._id),
          engagementCode: eng.engagementCode,
          architectUserId: eng.architectUserId,
          architectName: arch?.name ? String(arch.name) : 'Assigned Architect',
          projectName: cp?.name || eng.projectName,
          location,
          currentRequirementsVersion: Math.max(1, Number(cp?.requirementsVersion) || 1),
        };
      });
  }

  async resolveProjectContext(input: {
    actorUserId: string;
    projectIdOrCanonicalId: string;
    tenantIdHint?: string;
    engagementIdHint?: string;
    requireActiveForMutation: boolean;
    allowFeasibilityReviewer?: boolean;
  }): Promise<ResolvedConsultationProjectContext> {
    const actor = await this.resolveUserAccount(input.actorUserId);
    if (!actor || actor.status !== 'active') {
      throw new ConsultationPlanningDomainError(
        'Authenticated active account required.',
        401,
        'UNAUTHORIZED'
      );
    }

    if (actor.role !== 'client' && actor.role !== 'architect' && actor.role !== 'admin') {
      throw new ConsultationPlanningDomainError(
        'Forbidden: role does not have consultation workspace access.',
        403,
        'FORBIDDEN_ROLE'
      );
    }

    const rawId = input.projectIdOrCanonicalId?.trim();
    if (!rawId) {
      throw new ConsultationPlanningDomainError(
        'Project identifier is required.',
        400,
        'PROJECT_ID_REQUIRED'
      );
    }

    let mapping = await (mongoose.isValidObjectId(rawId)
      ? ProjectScopeMappingModel.findOne({ customerProjectId: rawId }).lean().exec()
      : ProjectScopeMappingModel.findOne(
          input.tenantIdHint
            ? { tenantId: input.tenantIdHint, projectId: rawId }
            : { projectId: rawId }
        )
          .lean()
          .exec());

    let customerProject = mongoose.isValidObjectId(rawId)
      ? await CustomerProject.findById(rawId).lean().exec()
      : mapping && mongoose.isValidObjectId(mapping.customerProjectId)
        ? await CustomerProject.findById(mapping.customerProjectId).lean().exec()
        : null;

    if (mongoose.isValidObjectId(rawId) && !customerProject && !mapping) {
      throw new ConsultationPlanningDomainError(
        'Canonical customer project not found.',
        404,
        'PROJECT_NOT_FOUND'
      );
    }

    if (mongoose.isValidObjectId(rawId) && !mapping && customerProject) {
      throw new ConsultationPlanningDomainError(
        'An active architect engagement is required before scheduling project consultations.',
        409,
        'ENGAGEMENT_REQUIRED'
      );
    }

    let engagement =
      input.engagementIdHint && mongoose.isValidObjectId(input.engagementIdHint)
        ? await ProjectEngagementModel.findById(input.engagementIdHint).lean().exec()
        : null;

    if (mapping) {
      if (customerProject && customerProject.ownerId !== mapping.ownerId) {
        throw new ConsultationPlanningDomainError(
          'Canonical project ownership verification failed.',
          403,
          'FORBIDDEN_PROJECT_ACCESS'
        );
      }
      if (
        engagement &&
        (engagement.tenantId !== mapping.tenantId || engagement.projectId !== mapping.projectId)
      ) {
        throw new ConsultationPlanningDomainError(
          'Consultation engagement does not belong to the requested project scope.',
          403,
          'CROSS_PROJECT_ACCESS_DENIED'
        );
      }
      if (!engagement) {
        engagement =
          (await ProjectEngagementModel.findOne({
            tenantId: mapping.tenantId,
            projectId: mapping.projectId,
            status: { $in: ['active', 'replacement_pending'] },
          })
            .lean()
            .exec()) ||
          (await ProjectEngagementModel.findOne({
            tenantId: mapping.tenantId,
            projectId: mapping.projectId,
          })
            .sort({ confirmedAt: -1, createdAt: -1 })
            .lean()
            .exec());
      }
    } else if (!engagement) {
      const engQuery: Record<string, unknown> = { projectId: rawId };
      if (input.tenantIdHint) {
        engQuery.tenantId = input.tenantIdHint;
      }
      engagement =
        (await ProjectEngagementModel.findOne({
          ...engQuery,
          status: { $in: ['active', 'replacement_pending'] },
        })
          .lean()
          .exec()) ||
        (await ProjectEngagementModel.findOne(engQuery)
          .sort({ confirmedAt: -1, createdAt: -1 })
          .lean()
          .exec());

      if (engagement) {
        const linkedMapping = await ProjectScopeMappingModel.findOne({
          tenantId: engagement.tenantId,
          projectId: engagement.projectId,
        })
          .lean()
          .exec();
        if (linkedMapping) {
          mapping = linkedMapping;
          if (mongoose.isValidObjectId(linkedMapping.customerProjectId)) {
            customerProject = await CustomerProject.findById(linkedMapping.customerProjectId)
              .lean()
              .exec();
          }
        }
      }
    }

    if (!mapping && !engagement) {
      throw new ConsultationPlanningDomainError(
        'Project not found.',
        404,
        'PROJECT_NOT_FOUND'
      );
    }

    if (!engagement) {
      throw new ConsultationPlanningDomainError(
        'An active architect engagement is required before scheduling project consultations.',
        409,
        'ENGAGEMENT_REQUIRED'
      );
    }

    const tenantId = mapping?.tenantId || engagement.tenantId;
    const projectId = mapping?.projectId || engagement.projectId;
    const customerProjectId =
      (customerProject?._id ? String(customerProject._id) : undefined) ||
      mapping?.customerProjectId ||
      projectId;

    const perms = await membershipStore.permissions(actor.id, { tenantId, projectId });
    const hasActiveMembership = perms.includes('project:read');

    if (actor.role === 'architect') {
      const isAssignedFeasibilityReviewer =
        Boolean(input.allowFeasibilityReviewer) &&
        Boolean(customerProject?.feasibilityReviewerId) &&
        customerProject?.feasibilityReviewerId === actor.id;

      if (engagement.architectUserId !== actor.id && !isAssignedFeasibilityReviewer) {
        throw new ConsultationPlanningDomainError(
          'Forbidden: you are not the assigned architect for this project.',
          403,
          'FORBIDDEN_PROJECT_ACCESS'
        );
      }
      if (!isAssignedFeasibilityReviewer) {
        if (
          !hasActiveMembership ||
          engagement.status === 'terminated' ||
          engagement.status === 'replaced'
        ) {
          throw new ConsultationPlanningDomainError(
            'Consultation access has been revoked because this architect engagement or project membership is no longer active.',
            403,
            'CONSULTATION_ACCESS_REVOKED'
          );
        }
        if (input.requireActiveForMutation && engagement.status !== 'active') {
          throw new ConsultationPlanningDomainError(
            `Consultations cannot be modified because the project engagement is ${engagement.status}.`,
            409,
            'ENGAGEMENT_NOT_ACTIVE'
          );
        }
      }
    } else if (actor.role === 'client') {
      const ownerId = customerProject?.ownerId || engagement.customerUserId;
      if (ownerId !== actor.id) {
        throw new ConsultationPlanningDomainError(
          'Forbidden: you do not own this project.',
          403,
          'FORBIDDEN_PROJECT_ACCESS'
        );
      }
      if (input.requireActiveForMutation && engagement.status !== 'active') {
        throw new ConsultationPlanningDomainError(
          `Consultations cannot be scheduled or modified while engagement status is ${engagement.status}.`,
          409,
          'ENGAGEMENT_NOT_ACTIVE'
        );
      }
    } else if (actor.role === 'admin') {
      if (input.requireActiveForMutation && engagement.status !== 'active') {
        throw new ConsultationPlanningDomainError(
          `Consultations cannot be modified while engagement status is ${engagement.status}.`,
          409,
          'ENGAGEMENT_NOT_ACTIVE'
        );
      }
    }

    const [customerAcc, architectAcc] = await Promise.all([
      this.resolveUserAccount(engagement.customerUserId),
      this.resolveUserAccount(engagement.architectUserId),
    ]);

    const location =
      customerProject?.location?.trim() ||
      (customerProject?.address
        ? formatProjectAddress(customerProject.address as Record<string, string>)
        : '') ||
      engagement.location;

    return {
      tenantId,
      projectId,
      customerProjectId,
      engagementId: String(engagement._id),
      engagementCode: engagement.engagementCode,
      engagementStatus: engagement.status,
      customerUserId: engagement.customerUserId,
      customerName: customerAcc?.name || 'Project Owner',
      architectUserId: engagement.architectUserId,
      architectName: architectAcc?.name || 'Assigned Architect',
      projectName: customerProject?.name || engagement.projectName,
      location,
      propertyType: customerProject?.propertyType || engagement.propertyType,
      currentRequirementsVersion: Math.max(
        1,
        Number(customerProject?.requirementsVersion) || 1
      ),
      actorHasActiveMembership: hasActiveMembership,
      actorPermissions: [...perms],
      actorRole: actor.role,
    };
  }
}

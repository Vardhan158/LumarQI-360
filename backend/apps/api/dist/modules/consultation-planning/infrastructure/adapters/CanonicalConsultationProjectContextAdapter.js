import mongoose from 'mongoose';
import { membershipStore } from '../../../../shared/persistence/membership.js';
import { ProjectEngagementModel } from '../../../architect-selection/index.js';
import { UserModel } from '../../../auth/index.js';
import { CustomerProject, formatProjectAddress } from '../../../customer/index.js';
import { ProjectScopeMappingModel } from '../../../project-requirements/index.js';
import { ConsultationPlanningDomainError } from '../../domain/errors.js';
import { StructuralMepCoordinationModel } from '../models/StructuralMepCoordinationModel.js';
export class CanonicalConsultationProjectContextAdapter {
    async resolveUserAccount(userId) {
        if (!mongoose.isValidObjectId(userId)) {
            return null;
        }
        const doc = await UserModel.findById(userId).select('name email role status').lean();
        if (!doc)
            return null;
        return {
            id: String(doc._id),
            name: String(doc.name),
            email: String(doc.email),
            role: String(doc.role),
            status: String(doc.status),
        };
    }
    async listAuthorizedArchitectProjects(architectUserId) {
        const activeEngagements = await ProjectEngagementModel.find({
            architectUserId,
            status: 'active',
        })
            .sort({ confirmedAt: -1 })
            .lean();
        if (activeEngagements.length === 0) {
            return [];
        }
        const authorizedPairs = [];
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
        const mappingByScope = new Map(mappings.map((m) => [`${m.tenantId}:${m.projectId}`, m]));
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
            const location = cp?.location?.trim() ||
                (cp?.address ? formatProjectAddress(cp.address) : '') ||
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
    async listAuthorizedCoordinationProjects(userId) {
        const primaryProjects = await this.listAuthorizedArchitectProjects(userId);
        const byScope = new Map(primaryProjects.map((item) => [`${item.tenantId}:${item.projectId}`, item]));
        const specialistCoordinations = await StructuralMepCoordinationModel.find({
            specialistAssignments: {
                $elemMatch: {
                    specialistUserId: userId,
                    status: { $ne: 'revoked' },
                },
            },
        })
            .select('tenantId projectId engagementId')
            .lean();
        const memberProjects = await membershipStore.listAuthorizedProjects(userId);
        const extraScopes = new Map();
        for (const coord of specialistCoordinations) {
            const key = `${coord.tenantId}:${coord.projectId}`;
            if (!byScope.has(key)) {
                extraScopes.set(key, { tenantId: coord.tenantId, projectId: coord.projectId });
            }
        }
        for (const mp of memberProjects) {
            const key = `${mp.tenantId}:${mp.projectId}`;
            if (!byScope.has(key) &&
                mp.permissions.includes('project:read') &&
                mp.permissions.some((p) => p === 'coordination:read' ||
                    p.startsWith('coordination:') ||
                    p === 'specialist:certify')) {
                extraScopes.set(key, { tenantId: mp.tenantId, projectId: mp.projectId });
            }
        }
        if (extraScopes.size === 0) {
            return primaryProjects;
        }
        const extraProjectIds = [...extraScopes.values()].map((s) => s.projectId);
        const engagements = await ProjectEngagementModel.find({
            projectId: { $in: extraProjectIds },
            status: 'active',
        }).lean();
        const authorizedPairs = [];
        for (const eng of engagements) {
            const key = `${eng.tenantId}:${eng.projectId}`;
            if (!extraScopes.has(key) || byScope.has(key))
                continue;
            const perms = await membershipStore.permissions(userId, {
                tenantId: eng.tenantId,
                projectId: eng.projectId,
            });
            if (perms.includes('project:read') &&
                perms.some((p) => p === 'coordination:read' ||
                    p.startsWith('coordination:') ||
                    p === 'specialist:certify')) {
                authorizedPairs.push({ engagement: eng, permissions: [...perms] });
            }
        }
        if (authorizedPairs.length === 0) {
            return primaryProjects;
        }
        const mappings = await ProjectScopeMappingModel.find({
            projectId: { $in: authorizedPairs.map((p) => p.engagement.projectId) },
        }).lean();
        const mappingByScope = new Map(mappings.map((m) => [`${m.tenantId}:${m.projectId}`, m]));
        const customerProjectIds = mappings
            .map((m) => m.customerProjectId)
            .filter((id) => mongoose.isValidObjectId(id));
        const customerIds = [
            ...new Set(authorizedPairs.map((item) => item.engagement.customerUserId)),
        ].filter((id) => mongoose.isValidObjectId(id));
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
        for (const { engagement, permissions } of authorizedPairs) {
            const key = `${engagement.tenantId}:${engagement.projectId}`;
            const mapping = mappingByScope.get(key);
            const cp = mapping ? cpById.get(mapping.customerProjectId) : undefined;
            const customerUser = userById.get(engagement.customerUserId);
            const location = cp?.location?.trim() ||
                (cp?.address ? formatProjectAddress(cp.address) : '') ||
                engagement.location;
            byScope.set(key, {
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
            });
        }
        return [...byScope.values()];
    }
    async listAuthorizedCustomerProjects(customerUserId) {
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
        const architectIds = [...new Set(activeEngagements.map((e) => e.architectUserId))].filter((id) => mongoose.isValidObjectId(id));
        const mappings = await ProjectScopeMappingModel.find({
            projectId: { $in: projectIds },
        }).lean();
        const mappingByScope = new Map(mappings.map((m) => [`${m.tenantId}:${m.projectId}`, m]));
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
            const location = cp?.location?.trim() ||
                (cp?.address ? formatProjectAddress(cp.address) : '') ||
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
    async resolveProjectContext(input) {
        const actor = await this.resolveUserAccount(input.actorUserId);
        if (!actor || actor.status !== 'active') {
            throw new ConsultationPlanningDomainError('Authenticated active account required.', 401, 'UNAUTHORIZED');
        }
        if (actor.role !== 'client' && actor.role !== 'architect' && actor.role !== 'admin') {
            throw new ConsultationPlanningDomainError('Forbidden: role does not have consultation workspace access.', 403, 'FORBIDDEN_ROLE');
        }
        const rawId = input.projectIdOrCanonicalId?.trim();
        if (!rawId) {
            throw new ConsultationPlanningDomainError('Project identifier is required.', 400, 'PROJECT_ID_REQUIRED');
        }
        let mapping = await (mongoose.isValidObjectId(rawId)
            ? ProjectScopeMappingModel.findOne({ customerProjectId: rawId }).lean().exec()
            : ProjectScopeMappingModel.findOne(input.tenantIdHint
                ? { tenantId: input.tenantIdHint, projectId: rawId }
                : { projectId: rawId })
                .lean()
                .exec());
        let customerProject = mongoose.isValidObjectId(rawId)
            ? await CustomerProject.findById(rawId).lean().exec()
            : mapping && mongoose.isValidObjectId(mapping.customerProjectId)
                ? await CustomerProject.findById(mapping.customerProjectId).lean().exec()
                : null;
        if (mongoose.isValidObjectId(rawId) && !customerProject && !mapping) {
            throw new ConsultationPlanningDomainError('Canonical customer project not found.', 404, 'PROJECT_NOT_FOUND');
        }
        if (mongoose.isValidObjectId(rawId) && !mapping && customerProject) {
            throw new ConsultationPlanningDomainError('An active architect engagement is required before scheduling project consultations.', 409, 'ENGAGEMENT_REQUIRED');
        }
        let engagement = input.engagementIdHint && mongoose.isValidObjectId(input.engagementIdHint)
            ? await ProjectEngagementModel.findById(input.engagementIdHint).lean().exec()
            : null;
        if (mapping) {
            if (customerProject && customerProject.ownerId !== mapping.ownerId) {
                throw new ConsultationPlanningDomainError('Canonical project ownership verification failed.', 403, 'FORBIDDEN_PROJECT_ACCESS');
            }
            if (engagement &&
                (engagement.tenantId !== mapping.tenantId || engagement.projectId !== mapping.projectId)) {
                throw new ConsultationPlanningDomainError('Consultation engagement does not belong to the requested project scope.', 403, 'CROSS_PROJECT_ACCESS_DENIED');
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
        }
        else if (!engagement) {
            const engQuery = { projectId: rawId };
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
            throw new ConsultationPlanningDomainError('Project not found.', 404, 'PROJECT_NOT_FOUND');
        }
        if (!engagement) {
            throw new ConsultationPlanningDomainError('An active architect engagement is required before scheduling project consultations.', 409, 'ENGAGEMENT_REQUIRED');
        }
        const tenantId = mapping?.tenantId || engagement.tenantId;
        const projectId = mapping?.projectId || engagement.projectId;
        const customerProjectId = (customerProject?._id ? String(customerProject._id) : undefined) ||
            mapping?.customerProjectId ||
            projectId;
        const perms = await membershipStore.permissions(actor.id, { tenantId, projectId });
        const hasActiveMembership = perms.includes('project:read');
        if (actor.role === 'architect') {
            const isAssignedFeasibilityReviewer = Boolean(input.allowFeasibilityReviewer) &&
                Boolean(customerProject?.feasibilityReviewerId) &&
                customerProject?.feasibilityReviewerId === actor.id;
            let isAssignedSpecialist = false;
            let specialistWasRevoked = false;
            if (Boolean(input.allowAssignedSpecialist) && engagement.architectUserId !== actor.id) {
                const hasCoordPermission = perms.some((p) => p === 'coordination:read' ||
                    p.startsWith('coordination:') ||
                    p === 'specialist:certify');
                const [activeCoord, revokedCoord] = await Promise.all([
                    StructuralMepCoordinationModel.exists({
                        tenantId,
                        projectId,
                        specialistAssignments: {
                            $elemMatch: {
                                specialistUserId: actor.id,
                                status: { $ne: 'revoked' },
                            },
                        },
                    }),
                    StructuralMepCoordinationModel.exists({
                        tenantId,
                        projectId,
                        specialistAssignments: {
                            $elemMatch: {
                                specialistUserId: actor.id,
                                status: 'revoked',
                            },
                        },
                    }),
                ]);
                if (hasCoordPermission || Boolean(activeCoord)) {
                    isAssignedSpecialist = true;
                }
                else if (Boolean(revokedCoord)) {
                    specialistWasRevoked = true;
                }
            }
            if (engagement.architectUserId !== actor.id &&
                !isAssignedFeasibilityReviewer &&
                !isAssignedSpecialist) {
                if (specialistWasRevoked) {
                    throw new ConsultationPlanningDomainError('Specialist coordination access has been revoked for this project.', 403, 'SPECIALIST_ACCESS_REVOKED');
                }
                throw new ConsultationPlanningDomainError('Forbidden: you are not the assigned architect or authorized specialist for this project.', 403, 'FORBIDDEN_PROJECT_ACCESS');
            }
            if (!isAssignedFeasibilityReviewer) {
                if (!hasActiveMembership ||
                    engagement.status === 'terminated' ||
                    engagement.status === 'replaced') {
                    throw new ConsultationPlanningDomainError('Consultation access has been revoked because this architect engagement or project membership is no longer active.', 403, 'CONSULTATION_ACCESS_REVOKED');
                }
                if (input.requireActiveForMutation && engagement.status !== 'active') {
                    throw new ConsultationPlanningDomainError(`Consultations cannot be modified because the project engagement is ${engagement.status}.`, 409, 'ENGAGEMENT_NOT_ACTIVE');
                }
            }
        }
        else if (actor.role === 'client') {
            const ownerId = customerProject?.ownerId || engagement.customerUserId;
            if (ownerId !== actor.id) {
                throw new ConsultationPlanningDomainError('Forbidden: you do not own this project.', 403, 'FORBIDDEN_PROJECT_ACCESS');
            }
            if (input.requireActiveForMutation && engagement.status !== 'active') {
                throw new ConsultationPlanningDomainError(`Consultations cannot be scheduled or modified while engagement status is ${engagement.status}.`, 409, 'ENGAGEMENT_NOT_ACTIVE');
            }
        }
        else if (actor.role === 'admin') {
            if (input.requireActiveForMutation && engagement.status !== 'active') {
                throw new ConsultationPlanningDomainError(`Consultations cannot be modified while engagement status is ${engagement.status}.`, 409, 'ENGAGEMENT_NOT_ACTIVE');
            }
        }
        const [customerAcc, architectAcc] = await Promise.all([
            this.resolveUserAccount(engagement.customerUserId),
            this.resolveUserAccount(engagement.architectUserId),
        ]);
        const location = customerProject?.location?.trim() ||
            (customerProject?.address
                ? formatProjectAddress(customerProject.address)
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
            currentRequirementsVersion: Math.max(1, Number(customerProject?.requirementsVersion) || 1),
            actorHasActiveMembership: hasActiveMembership,
            actorPermissions: [...perms],
            actorRole: actor.role,
        };
    }
}

import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { membershipStore } from '../../../../shared/persistence/membership.js';
import { UserModel } from '../../../auth/index.js';
import { ArchitectProfileModel, CredentialDocumentModel, } from '../../../onboarding/index.js';
import { defaultProjectRequirementsFacade } from '../../../project-requirements/index.js';
import { ConsultationPlanningDomainError } from '../../domain/errors.js';
import { ArchitecturalDesignPackageModel } from '../models/ArchitecturalDesignPackageModel.js';
function isLicenseExpired(licenseExpiryDate, now = new Date()) {
    if (!licenseExpiryDate || !licenseExpiryDate.trim())
        return false;
    const parsed = Date.parse(`${licenseExpiryDate.trim()}T23:59:59.999Z`);
    if (Number.isNaN(parsed))
        return false;
    return parsed < now.getTime();
}
function evaluateCandidateEligibility(input) {
    const credentialStatus = input.profile?.credentialStatus || 'unregistered';
    const expired = credentialStatus === 'expired' ||
        isLicenseExpired(input.profile?.licenseExpiryDate);
    let eligible = true;
    let ineligibilityReason;
    if (input.user.status !== 'active') {
        eligible = false;
        ineligibilityReason = `User account status is "${input.user.status}" and must be active.`;
    }
    else if (input.user.role !== 'architect') {
        eligible = false;
        ineligibilityReason = `User role "${input.user.role}" is not eligible for professional specialist assignment.`;
    }
    else if (credentialStatus === 'rejected') {
        eligible = false;
        ineligibilityReason = 'Professional credentials were rejected.';
    }
    else if (expired) {
        eligible = false;
        ineligibilityReason = 'Professional license or credentials have expired.';
    }
    else if (input.requireVerifiedCredentials && credentialStatus !== 'verified') {
        eligible = false;
        ineligibilityReason = `Credential verification status is "${credentialStatus}" and must be verified.`;
    }
    return {
        userId: String(input.user._id),
        name: String(input.user.name),
        email: String(input.user.email),
        role: String(input.user.role),
        credentialStatus,
        licenseNumber: input.profile?.licenseNumber,
        licensingAuthority: input.profile?.licensingAuthority,
        licenseExpiryDate: input.profile?.licenseExpiryDate,
        specializations: [...(input.profile?.specializations || [])],
        verifiedAt: input.profile?.verifiedAt,
        credentialDocumentsCount: input.credentialDocumentsCount,
        eligible,
        ineligibilityReason,
    };
}
export class CanonicalCoordinationAdapter {
    async listEligibleSpecialists(input) {
        const excluded = new Set(input.excludeUserIds || []);
        const users = (await UserModel.find({ role: 'architect', status: 'active' })
            .select('name email role status')
            .lean()).filter((u) => !excluded.has(String(u._id)));
        if (users.length === 0)
            return [];
        const userIds = users.map((u) => String(u._id));
        const [profiles, docCounts] = await Promise.all([
            ArchitectProfileModel.find({ userId: { $in: userIds } }).lean(),
            CredentialDocumentModel.aggregate([
                { $match: { architectUserId: { $in: userIds } } },
                { $group: { _id: '$architectUserId', count: { $sum: 1 } } },
            ]),
        ]);
        const profileByUser = new Map(profiles.map((p) => [p.userId, p]));
        const countByUser = new Map(docCounts.map((c) => [c._id, c.count]));
        const disciplines = Object.keys(input.uploadPermissions);
        const candidates = await Promise.all(users.map(async (user) => {
            const uid = String(user._id);
            const evaluated = evaluateCandidateEligibility({
                user,
                profile: profileByUser.get(uid),
                credentialDocumentsCount: countByUser.get(uid) ?? 0,
                requireVerifiedCredentials: input.requireVerifiedCredentials,
                discipline: input.discipline,
            });
            // Discipline-specific authorization is an explicit, admin-granted project permission.
            // General architect verification alone never qualifies someone for a discipline.
            const perms = input.projectScope
                ? await membershipStore.permissions(uid, input.projectScope)
                : [];
            const authorizedDisciplines = disciplines.filter((d) => perms.includes(input.uploadPermissions[d]));
            if (evaluated.eligible && input.discipline && !authorizedDisciplines.includes(input.discipline)) {
                return {
                    ...evaluated,
                    authorizedDisciplines,
                    eligible: false,
                    ineligibilityReason: input.projectScope
                        ? `Not authorized for ${input.discipline} on this project. An administrator must grant "${input.uploadPermissions[input.discipline]}".`
                        : `Discipline authorization is project-specific; select a project to evaluate ${input.discipline} eligibility.`,
                };
            }
            if (evaluated.eligible && !input.discipline && authorizedDisciplines.length === 0) {
                return {
                    ...evaluated,
                    authorizedDisciplines,
                    eligible: false,
                    ineligibilityReason: 'No structural or MEP discipline authorization has been granted on this project.',
                };
            }
            return { ...evaluated, authorizedDisciplines };
        }));
        candidates.sort((a, b) => Number(b.eligible) - Number(a.eligible));
        return candidates;
    }
    async verifySpecialistCandidate(input) {
        if (!mongoose.isValidObjectId(input.userId)) {
            throw new ConsultationPlanningDomainError('Invalid specialist user identifier.', 400, 'INVALID_SPECIALIST_USER_ID');
        }
        const user = await UserModel.findById(input.userId)
            .select('name email role status')
            .lean();
        if (!user) {
            throw new ConsultationPlanningDomainError('Specialist user account not found.', 404, 'SPECIALIST_NOT_FOUND');
        }
        if (user.status !== 'active') {
            throw new ConsultationPlanningDomainError(`Specialist account "${user.name}" is ${user.status} and cannot be assigned.`, 409, 'SPECIALIST_INACTIVE_ACCOUNT');
        }
        if (user.role !== 'architect') {
            throw new ConsultationPlanningDomainError(`User "${user.name}" has role "${user.role}" and cannot be assigned as a technical coordination specialist.`, 403, 'SPECIALIST_INVALID_ROLE');
        }
        const [profile, docsCount] = await Promise.all([
            ArchitectProfileModel.findOne({ userId: String(user._id) }).lean(),
            CredentialDocumentModel.countDocuments({ architectUserId: String(user._id) }),
        ]);
        const evaluated = evaluateCandidateEligibility({
            user,
            profile: profile ?? undefined,
            credentialDocumentsCount: docsCount,
            requireVerifiedCredentials: input.requireVerifiedCredentials,
            discipline: input.discipline,
        });
        if (!evaluated.eligible) {
            throw new ConsultationPlanningDomainError(evaluated.ineligibilityReason ||
                'Candidate specialist does not meet credential verification requirements.', 409, 'SPECIALIST_CREDENTIAL_INELIGIBLE', {
                credentialStatus: evaluated.credentialStatus,
                licenseExpiryDate: evaluated.licenseExpiryDate,
            });
        }
        return {
            userId: evaluated.userId,
            name: evaluated.name,
            email: evaluated.email,
            role: evaluated.role,
            credentialSnapshot: {
                credentialStatus: evaluated.credentialStatus,
                licenseNumber: evaluated.licenseNumber,
                licensingAuthority: evaluated.licensingAuthority,
                licenseExpiryDate: evaluated.licenseExpiryDate,
                specializations: evaluated.specializations,
                verifiedAt: evaluated.verifiedAt,
                credentialDocumentsCount: evaluated.credentialDocumentsCount,
            },
        };
    }
    async getProjectPermissions(input) {
        return [
            ...(await membershipStore.permissions(input.userId, {
                tenantId: input.tenantId,
                projectId: input.projectId,
            })),
        ];
    }
    async grantProjectSpecialistPermissions(input) {
        const existing = await membershipStore.permissions(input.userId, {
            tenantId: input.tenantId,
            projectId: input.projectId,
        });
        const merged = [...new Set([...existing, ...input.grantPermissions])];
        await membershipStore.grantMembership({
            tenantId: input.tenantId,
            projectId: input.projectId,
            subject: input.userId,
            permissions: merged,
        });
        return merged;
    }
    async revokeProjectSpecialistPermissions(input) {
        const existing = await membershipStore.permissions(input.userId, {
            tenantId: input.tenantId,
            projectId: input.projectId,
        });
        const revokeSet = new Set(input.revokePermissions);
        if (!input.isPrimaryArchitect && input.remainingActiveAssignmentsCount === 0) {
            revokeSet.add('coordination:read');
        }
        const remaining = existing.filter((p) => !revokeSet.has(p));
        const hasNonBasicPermission = remaining.some((p) => p !== 'project:read' && p !== 'coordination:read');
        if (!input.isPrimaryArchitect &&
            input.remainingActiveAssignmentsCount === 0 &&
            !hasNonBasicPermission) {
            await membershipStore.revokeMembership({
                tenantId: input.tenantId,
                projectId: input.projectId,
                subject: input.userId,
            });
            return [];
        }
        await membershipStore.grantMembership({
            tenantId: input.tenantId,
            projectId: input.projectId,
            subject: input.userId,
            permissions: remaining,
        });
        return remaining;
    }
    async setProjectCoordinationPermissions(input) {
        const existing = await membershipStore.permissions(input.userId, {
            tenantId: input.tenantId,
            projectId: input.projectId,
        });
        const revokeSet = new Set(input.revokePermissions || []);
        const mergedSet = new Set(existing.filter((p) => !revokeSet.has(p)));
        const grants = (input.grantPermissions || []).filter(Boolean);
        for (const perm of grants) {
            mergedSet.add(perm);
        }
        if (grants.length > 0) {
            mergedSet.add('project:read');
            mergedSet.add('coordination:read');
        }
        const nextPerms = [...mergedSet];
        if (nextPerms.length === 0) {
            await membershipStore.revokeMembership({
                tenantId: input.tenantId,
                projectId: input.projectId,
                subject: input.userId,
            });
            return [];
        }
        await membershipStore.grantMembership({
            tenantId: input.tenantId,
            projectId: input.projectId,
            subject: input.userId,
            permissions: nextPerms,
        });
        return nextPerms;
    }
    async routeIssueToArchitecturalDesign(input) {
        if (!mongoose.isValidObjectId(input.designPackageId)) {
            throw new ConsultationPlanningDomainError('Invalid linked architectural design package identifier.', 400, 'INVALID_DESIGN_PACKAGE_ID');
        }
        const pkg = await ArchitecturalDesignPackageModel.findOne({
            _id: input.designPackageId,
            tenantId: input.tenantId,
            projectId: input.projectId,
        });
        if (!pkg) {
            throw new ConsultationPlanningDomainError('Linked architectural design package not found.', 404, 'DESIGN_PACKAGE_NOT_FOUND');
        }
        const fromStatus = pkg.status;
        if (pkg.status === 'submitted' || pkg.status === 'under_review') {
            pkg.status = 'revision_required';
        }
        pkg.activityHistory.push({
            id: randomUUID(),
            action: 'coordination_issue_routed',
            fromStatus,
            toStatus: pkg.status,
            actorUserId: input.actorUserId,
            actorRole: input.actorRole,
            remarks: `Coordination issue ${input.issueReference} (${input.discipline}): ${input.issueTitle} — ${input.remarks}`,
            occurredAt: new Date(),
        });
        pkg.lastUpdatedByUserId = input.actorUserId;
        pkg.concurrencyVersion += 1;
        await pkg.save();
        return {
            designPackageId: String(pkg._id),
            packageReference: pkg.packageReference,
            packageVersion: pkg.packageVersion,
            status: pkg.status,
        };
    }
    async routeIssueToRequirements(input) {
        try {
            return await defaultProjectRequirementsFacade.routeCoordinationRequirementsRevision(input);
        }
        catch (err) {
            const msg = err instanceof Error
                ? err.message
                : 'Failed to route coordination requirements revision.';
            const statusCode = typeof err === 'object' &&
                err !== null &&
                'statusCode' in err &&
                typeof err.statusCode === 'number'
                ? err.statusCode
                : 400;
            const code = typeof err === 'object' &&
                err !== null &&
                'code' in err &&
                typeof err.code === 'string'
                ? err.code
                : 'REVISION_ROUTING_ERROR';
            const details = typeof err === 'object' &&
                err !== null &&
                'details' in err &&
                typeof err.details === 'object'
                ? err.details
                : undefined;
            throw new ConsultationPlanningDomainError(msg, statusCode, code, details);
        }
    }
}

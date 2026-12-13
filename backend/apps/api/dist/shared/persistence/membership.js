import { Membership } from './records.js';
export const membershipStore = {
    async permissions(subject, scope) {
        const row = await Membership.findOne({
            tenantId: scope.tenantId,
            projectId: scope.projectId,
            subject,
            active: true,
        }).lean();
        return row?.permissions ?? [];
    },
    async listAuthorizedProjects(subject) {
        const rows = await Membership.find({ subject, active: true })
            .select('tenantId projectId permissions')
            .lean();
        return rows.map((row) => ({
            tenantId: String(row.tenantId),
            projectId: String(row.projectId),
            permissions: Array.isArray(row.permissions) ? row.permissions.map(String) : [],
        }));
    },
    async grantMembership(input) {
        await Membership.findOneAndUpdate({
            tenantId: input.tenantId,
            projectId: input.projectId,
            subject: input.subject,
        }, {
            $set: {
                permissions: [...input.permissions],
                active: true,
            },
        }, { upsert: true, new: true });
    },
    async revokeMembership(input) {
        const updated = await Membership.findOneAndUpdate({
            tenantId: input.tenantId,
            projectId: input.projectId,
            subject: input.subject,
        }, {
            $set: {
                permissions: [],
                active: false,
            },
        }, { new: true });
        return Boolean(updated);
    },
    async removeMembership(input) {
        const deleted = await Membership.deleteOne({
            tenantId: input.tenantId,
            projectId: input.projectId,
            subject: input.subject,
        });
        return (deleted.deletedCount ?? 0) > 0;
    },
    async listProjectMembers(scope) {
        const rows = await Membership.find({
            tenantId: scope.tenantId,
            projectId: scope.projectId,
        })
            .select('subject permissions active')
            .lean();
        return rows.map((row) => ({
            subject: String(row.subject),
            permissions: Array.isArray(row.permissions) ? row.permissions.map(String) : [],
            active: Boolean(row.active),
        }));
    },
};

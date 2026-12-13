import { membershipStore } from '../../../shared/persistence/membership.js';
export class SharedProjectMembershipControlAdapter {
    async grantMembership(input) {
        await membershipStore.grantMembership(input);
    }
    async revokeMembership(input) {
        return membershipStore.revokeMembership(input);
    }
    async removeMembership(input) {
        return membershipStore.removeMembership(input);
    }
    async hasActivePermission(input) {
        const perms = await membershipStore.permissions(input.subject, {
            tenantId: input.tenantId,
            projectId: input.projectId,
        });
        return perms.includes(input.permission);
    }
    async getActivePermissions(input) {
        const perms = await membershipStore.permissions(input.subject, {
            tenantId: input.tenantId,
            projectId: input.projectId,
        });
        return [...perms];
    }
    async listProjectMembers(scope) {
        return membershipStore.listProjectMembers(scope);
    }
}

import { membershipStore } from '../../../shared/persistence/membership.js';
export class SharedContractorMembershipAdapter {
    async grantMembership(input) {
        await membershipStore.grantMembership(input);
    }
    async revokeMembership(input) {
        return membershipStore.revokeMembership(input);
    }
    async listProjectMembers(scope) {
        return membershipStore.listProjectMembers(scope);
    }
}

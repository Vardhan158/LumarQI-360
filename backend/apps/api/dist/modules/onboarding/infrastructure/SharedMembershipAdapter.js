import { membershipStore } from '../../../shared/persistence/membership.js';
export class SharedMembershipAdapter {
    async listAuthorizedProjects(subject) {
        return membershipStore.listAuthorizedProjects(subject);
    }
}

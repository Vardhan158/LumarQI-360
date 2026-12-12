import { membershipStore } from '../../../shared/persistence/membership.js';
import type { ContractorMembershipControlPort } from '../domain/ports.js';

export class SharedContractorMembershipAdapter implements ContractorMembershipControlPort {
  async grantMembership(input: {
    tenantId: string;
    projectId: string;
    subject: string;
    permissions: string[];
  }): Promise<void> {
    await membershipStore.grantMembership(input);
  }

  async revokeMembership(input: {
    tenantId: string;
    projectId: string;
    subject: string;
  }): Promise<boolean> {
    return membershipStore.revokeMembership(input);
  }

  async listProjectMembers(scope: {
    tenantId: string;
    projectId: string;
  }): Promise<Array<{ subject: string; permissions: string[]; active: boolean }>> {
    return membershipStore.listProjectMembers(scope);
  }
}

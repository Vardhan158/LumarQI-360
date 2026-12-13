import { membershipStore } from '../../../shared/persistence/membership.js';
import type { ProjectMembershipControlPort } from '../domain/ports.js';

export class SharedProjectMembershipControlAdapter implements ProjectMembershipControlPort {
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

  async removeMembership(input: {
    tenantId: string;
    projectId: string;
    subject: string;
  }): Promise<boolean> {
    return membershipStore.removeMembership(input);
  }

  async hasActivePermission(input: {
    tenantId: string;
    projectId: string;
    subject: string;
    permission: string;
  }): Promise<boolean> {
    const perms = await membershipStore.permissions(input.subject, {
      tenantId: input.tenantId,
      projectId: input.projectId,
    });
    return perms.includes(input.permission);
  }

  async getActivePermissions(input: {
    tenantId: string;
    projectId: string;
    subject: string;
  }): Promise<string[]> {
    const perms = await membershipStore.permissions(input.subject, {
      tenantId: input.tenantId,
      projectId: input.projectId,
    });
    return [...perms];
  }

  async listProjectMembers(scope: {
    tenantId: string;
    projectId: string;
  }): Promise<Array<{ subject: string; permissions: string[]; active: boolean }>> {
    return membershipStore.listProjectMembers(scope);
  }
}

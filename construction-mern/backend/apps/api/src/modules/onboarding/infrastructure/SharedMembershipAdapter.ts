import { membershipStore } from '../../../shared/persistence/membership.js';
import type { ProjectMembershipPort } from '../domain/ports.js';
import type { AuthorizedProjectScope } from '../domain/types.js';

export class SharedMembershipAdapter implements ProjectMembershipPort {
  async listAuthorizedProjects(subject: string): Promise<AuthorizedProjectScope[]> {
    return membershipStore.listAuthorizedProjects(subject);
  }
}

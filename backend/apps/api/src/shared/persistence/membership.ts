import type { MembershipStore, Scope } from '../security/access.js';
import { Membership } from './records.js';

export interface AuthorizedProjectRecord {
  tenantId: string;
  projectId: string;
  permissions: string[];
}

export interface ProjectMemberRecord {
  subject: string;
  permissions: string[];
  active: boolean;
}

export const membershipStore: MembershipStore & {
  listAuthorizedProjects: (subject: string) => Promise<AuthorizedProjectRecord[]>;
  grantMembership: (input: {
    tenantId: string;
    projectId: string;
    subject: string;
    permissions: string[];
  }) => Promise<void>;
  revokeMembership: (input: {
    tenantId: string;
    projectId: string;
    subject: string;
  }) => Promise<boolean>;
  removeMembership: (input: {
    tenantId: string;
    projectId: string;
    subject: string;
  }) => Promise<boolean>;
  listProjectMembers: (scope: Scope) => Promise<ProjectMemberRecord[]>;
} = {
  async permissions(subject, scope) {
    const row = await Membership.findOne({
      tenantId: scope.tenantId,
      projectId: scope.projectId,
      subject,
      active: true,
    }).lean();
    return row?.permissions ?? [];
  },

  async listAuthorizedProjects(subject: string): Promise<AuthorizedProjectRecord[]> {
    const rows = await Membership.find({ subject, active: true })
      .select('tenantId projectId permissions')
      .lean();
    return rows.map((row) => ({
      tenantId: String(row.tenantId),
      projectId: String(row.projectId),
      permissions: Array.isArray(row.permissions) ? row.permissions.map(String) : [],
    }));
  },

  async grantMembership(input: {
    tenantId: string;
    projectId: string;
    subject: string;
    permissions: string[];
  }): Promise<void> {
    await Membership.findOneAndUpdate(
      {
        tenantId: input.tenantId,
        projectId: input.projectId,
        subject: input.subject,
      },
      {
        $set: {
          permissions: [...input.permissions],
          active: true,
        },
      },
      { upsert: true, new: true }
    );
  },

  async revokeMembership(input: {
    tenantId: string;
    projectId: string;
    subject: string;
  }): Promise<boolean> {
    const updated = await Membership.findOneAndUpdate(
      {
        tenantId: input.tenantId,
        projectId: input.projectId,
        subject: input.subject,
      },
      {
        $set: {
          permissions: [],
          active: false,
        },
      },
      { new: true }
    );
    return Boolean(updated);
  },

  async removeMembership(input: {
    tenantId: string;
    projectId: string;
    subject: string;
  }): Promise<boolean> {
    const deleted = await Membership.deleteOne({
      tenantId: input.tenantId,
      projectId: input.projectId,
      subject: input.subject,
    });
    return (deleted.deletedCount ?? 0) > 0;
  },

  async listProjectMembers(scope: Scope): Promise<ProjectMemberRecord[]> {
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

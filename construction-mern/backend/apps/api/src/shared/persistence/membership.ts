import type { MembershipStore } from '../security/access.js';
import { Membership } from './records.js';
export const membershipStore:MembershipStore={async permissions(subject,scope){const row=await Membership.findOne({tenantId:scope.tenantId,projectId:scope.projectId,subject,active:true}).lean();return row?.permissions??[];}};

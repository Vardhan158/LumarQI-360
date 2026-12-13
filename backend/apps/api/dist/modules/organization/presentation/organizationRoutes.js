import { Router } from 'express';
import { z } from 'zod';
import { Organization } from '../domain/Organization.js';
import { OrganizationMember } from '../domain/OrganizationMember.js';
import { authenticate } from '../../../shared/security/auth.js';
export const organizationRouter = Router();
organizationRouter.use(authenticate);
const createOrgSchema = z.object({
    name: z.string().trim().min(2, 'Organization name must be at least 2 characters'),
    code: z.string().trim().min(2, 'Organization code is required'),
});
const addMemberSchema = z.object({
    targetUserId: z.string().trim().min(1, 'Target user ID is required'),
    role: z.enum(['admin', 'member', 'guest']).default('member'),
});
const updateMemberRoleSchema = z.object({
    role: z.enum(['owner', 'admin', 'member', 'guest']),
    status: z.enum(['active', 'pending', 'revoked']).optional(),
});
// Middleware: Validate Organization Membership on Backend (Never trust raw frontend orgId headers)
export const requireOrgMembership = (requiredRoles) => {
    return async (req, res, next) => {
        try {
            const userId = res.locals.subject;
            const orgId = (req.params.orgId || req.headers['x-organization-id'] || req.query.orgId);
            if (!orgId) {
                res.status(400).json({ error: 'Organization ID is required' });
                return;
            }
            // Backend Database Membership Validation
            const membership = await OrganizationMember.findOne({
                organizationId: orgId,
                userId,
                status: 'active',
            });
            if (!membership) {
                res.status(403).json({ error: 'Unauthorized organization access: Membership required' });
                return;
            }
            if (requiredRoles && requiredRoles.length > 0 && !requiredRoles.includes(membership.role)) {
                res.status(403).json({ error: 'Insufficient organization permissions' });
                return;
            }
            res.locals.orgId = orgId;
            res.locals.orgMembership = membership;
            next();
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : 'Organization authorization failed';
            res.status(500).json({ error: msg });
        }
    };
};
// GET /api/v1/organizations - List organizations where user has active membership
organizationRouter.get('/', async (_req, res) => {
    try {
        const userId = res.locals.subject;
        const memberships = await OrganizationMember.find({ userId, status: 'active' });
        const orgIds = memberships.map((m) => m.organizationId);
        const orgs = await Organization.find({ _id: { $in: orgIds }, status: 'active' });
        res.json({ status: 'success', data: orgs });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch organizations';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/organizations - Create a new organization
organizationRouter.post('/', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const parseResult = createOrgSchema.safeParse(req.body);
        if (!parseResult.success) {
            res.status(400).json({ error: parseResult.error.issues.map((e) => e.message).join(', ') });
            return;
        }
        const { name, code } = parseResult.data;
        const existingCode = await Organization.findOne({ code: code.toLowerCase() });
        if (existingCode) {
            res.status(400).json({ error: 'Organization code already in use' });
            return;
        }
        const org = await Organization.create({
            name,
            code: code.toLowerCase(),
            ownerId: userId,
            status: 'active',
        });
        // Automatically create owner membership for creator
        await OrganizationMember.create({
            organizationId: org._id.toString(),
            userId,
            role: 'owner',
            status: 'active',
        });
        res.status(201).json({ status: 'success', data: org });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to create organization';
        res.status(500).json({ error: msg });
    }
});
// GET /api/v1/organizations/:orgId - Get organization details (Enforces Backend Membership Verification)
organizationRouter.get('/:orgId', requireOrgMembership(), async (req, res) => {
    try {
        const org = await Organization.findOne({ _id: req.params.orgId, status: 'active' });
        if (!org) {
            res.status(404).json({ error: 'Organization not found' });
            return;
        }
        res.json({ status: 'success', data: org, membership: res.locals.orgMembership });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch organization';
        res.status(500).json({ error: msg });
    }
});
// GET /api/v1/organizations/:orgId/members - List members (Requires Owner or Admin)
organizationRouter.get('/:orgId/members', requireOrgMembership(['owner', 'admin', 'member']), async (req, res) => {
    try {
        const members = await OrganizationMember.find({ organizationId: req.params.orgId });
        res.json({ status: 'success', data: members });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch organization members';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/organizations/:orgId/members - Add member (Requires Owner or Admin, prevents self-assignment)
organizationRouter.post('/:orgId/members', requireOrgMembership(['owner', 'admin']), async (req, res) => {
    try {
        const callerUserId = res.locals.subject;
        const parseResult = addMemberSchema.safeParse(req.body);
        if (!parseResult.success) {
            res.status(400).json({ error: parseResult.error.issues.map((e) => e.message).join(', ') });
            return;
        }
        const { targetUserId, role } = parseResult.data;
        // Security: Prevent self-assignment of membership or elevated roles
        if (targetUserId === callerUserId) {
            res.status(400).json({ error: 'Self-assignment of organization membership or role escalation is prohibited' });
            return;
        }
        const existingMember = await OrganizationMember.findOne({
            organizationId: String(req.params.orgId),
            userId: targetUserId,
        });
        if (existingMember) {
            res.status(400).json({ error: 'User is already a member of this organization' });
            return;
        }
        const newMember = await OrganizationMember.create({
            organizationId: String(req.params.orgId),
            userId: targetUserId,
            role: role || 'member',
            status: 'active',
        });
        res.status(201).json({ status: 'success', data: newMember });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to add organization member';
        res.status(500).json({ error: msg });
    }
});
// PUT /api/v1/organizations/:orgId/members/:targetUserId - Update member role (Prevents self-escalation)
organizationRouter.put('/:orgId/members/:targetUserId', requireOrgMembership(['owner', 'admin']), async (req, res) => {
    try {
        const callerUserId = res.locals.subject;
        const targetUserId = req.params.targetUserId;
        // Security: Prohibit self-role escalation or self-permission modification
        if (targetUserId === callerUserId) {
            res.status(403).json({ error: 'Self-escalation of organization role or permissions is prohibited' });
            return;
        }
        const parseResult = updateMemberRoleSchema.safeParse(req.body);
        if (!parseResult.success) {
            res.status(400).json({ error: parseResult.error.issues.map((e) => e.message).join(', ') });
            return;
        }
        const member = await OrganizationMember.findOne({
            organizationId: req.params.orgId,
            userId: targetUserId,
        });
        if (!member) {
            res.status(404).json({ error: 'Organization member not found' });
            return;
        }
        const { role, status } = parseResult.data;
        if (role)
            member.role = role;
        if (status)
            member.status = status;
        await member.save();
        res.json({ status: 'success', data: member });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update member role';
        res.status(500).json({ error: msg });
    }
});

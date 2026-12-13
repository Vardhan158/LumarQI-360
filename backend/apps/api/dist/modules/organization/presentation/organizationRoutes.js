import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../../shared/security/auth.js';
import { Organization } from '../infrastructure/models/Organization.js';
import { OrganizationMember } from '../infrastructure/models/OrganizationMember.js';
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
function getParam(req, name) {
    const raw = req.params[name];
    return Array.isArray(raw) ? raw[0] : raw ?? '';
}
export const requireOrgMembership = (requiredRoles) => {
    return async (req, res, next) => {
        try {
            const userId = res.locals.subject;
            const orgId = (getParam(req, 'orgId') ||
                req.headers['x-organization-id'] ||
                req.query.orgId);
            if (!orgId) {
                res.status(400).json({ error: 'Organization ID is required' });
                return;
            }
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
organizationRouter.post('/', async (req, res) => {
    try {
        const userId = res.locals.subject;
        const parseResult = createOrgSchema.safeParse(req.body);
        if (!parseResult.success) {
            res.status(400).json({ error: parseResult.error.errors.map((e) => e.message).join(', ') });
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
organizationRouter.get('/:orgId', requireOrgMembership(), async (req, res) => {
    try {
        const org = await Organization.findOne({ _id: getParam(req, 'orgId'), status: 'active' });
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
organizationRouter.get('/:orgId/members', requireOrgMembership(['owner', 'admin', 'member']), async (req, res) => {
    try {
        const members = await OrganizationMember.find({ organizationId: getParam(req, 'orgId') });
        res.json({ status: 'success', data: members });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch organization members';
        res.status(500).json({ error: msg });
    }
});
organizationRouter.post('/:orgId/members', requireOrgMembership(['owner', 'admin']), async (req, res) => {
    try {
        const callerUserId = res.locals.subject;
        const parseResult = addMemberSchema.safeParse(req.body);
        if (!parseResult.success) {
            res.status(400).json({ error: parseResult.error.errors.map((e) => e.message).join(', ') });
            return;
        }
        const { targetUserId, role } = parseResult.data;
        if (targetUserId === callerUserId) {
            res.status(400).json({
                error: 'Self-assignment of organization membership or role escalation is prohibited',
            });
            return;
        }
        const orgId = getParam(req, 'orgId');
        const existingMember = await OrganizationMember.findOne({
            organizationId: orgId,
            userId: targetUserId,
        });
        if (existingMember) {
            res.status(400).json({ error: 'User is already a member of this organization' });
            return;
        }
        const newMember = await OrganizationMember.create({
            organizationId: orgId,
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
organizationRouter.put('/:orgId/members/:targetUserId', requireOrgMembership(['owner', 'admin']), async (req, res) => {
    try {
        const callerUserId = res.locals.subject;
        const targetUserId = getParam(req, 'targetUserId');
        if (targetUserId === callerUserId) {
            res.status(403).json({
                error: 'Self-escalation of organization role or permissions is prohibited',
            });
            return;
        }
        const parseResult = updateMemberRoleSchema.safeParse(req.body);
        if (!parseResult.success) {
            res.status(400).json({ error: parseResult.error.errors.map((e) => e.message).join(', ') });
            return;
        }
        const member = await OrganizationMember.findOne({
            organizationId: getParam(req, 'orgId'),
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

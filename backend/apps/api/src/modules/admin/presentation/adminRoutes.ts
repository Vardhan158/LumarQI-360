import { Router, Request, Response, RequestHandler } from 'express';
import { User } from '../../auth/domain/User.js';
import { CustomerProject } from '../../customer/domain/CustomerProject.js';
import { RevokedToken } from '../../auth/domain/RevokedToken.js';
import { revokeAllUserSessions } from '../../auth/infrastructure/authUtils.js';
import { authenticate } from '../../../shared/security/auth.js';

export const adminRouter = Router();

adminRouter.use(authenticate);

// Middleware: Require Administrator Role
export const requireAdmin: RequestHandler = (req, res, next) => {
  const userRole = res.locals.user?.role;
  if (userRole !== 'admin') {
    res.status(403).json({ error: 'Access denied: Administrator privileges required' });
    return;
  }
  next();
};

// GET /api/v1/admin/customers - List all registered customers with associated projects
adminRouter.get('/customers', requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  try {
    const customers = await User.find({ role: 'client' }).sort({ createdAt: -1 }).lean();
    const customerIds = customers.map((c) => c._id.toString());
    const projects = await CustomerProject.find({ ownerId: { $in: customerIds } }).lean();

    const projectsByOwner = new Map<string, any[]>();
    for (const proj of projects) {
      const ownerId = String(proj.ownerId);
      if (!projectsByOwner.has(ownerId)) projectsByOwner.set(ownerId, []);
      projectsByOwner.get(ownerId)!.push(proj);
    }

    const data = customers.map((cust) => ({
      id: cust._id.toString(),
      name: cust.name,
      email: cust.email,
      phone: cust.phone,
      status: cust.status || 'active',
      isVerified: cust.isVerified || false,
      createdAt: cust.createdAt,
      projects: projectsByOwner.get(cust._id.toString()) || [],
    }));

    res.status(200).json({ status: 'success', customers: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to retrieve customers';
    res.status(500).json({ error: msg });
  }
});

// POST /api/v1/admin/users/:userId/suspend - Suspend Customer Account & Revoke Sessions Immediately
adminRouter.post('/users/:userId/suspend', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const callerId = res.locals.subject as string;
    const targetUserId = req.params.userId as string;

    // Security: Prevent self-suspension
    if (targetUserId === callerId) {
      res.status(400).json({ error: 'Self-modification of account status is prohibited' });
      return;
    }

    const targetUser = await User.findById(targetUserId);
    if (!targetUser) {
      res.status(404).json({ error: 'Target user account not found' });
      return;
    }

    // Update DB status to suspended
    targetUser.status = 'suspended';
    await targetUser.save();

    // Revoke active sessions immediately in memory and database
    revokeAllUserSessions(targetUserId);
    await RevokedToken.create({
      tokenHash: `user-suspended-${targetUserId}-${Date.now()}`,
      userId: targetUserId,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30-day retention
    }).catch(() => {});

    res.status(200).json({
      status: 'success',
      message: 'Customer account suspended and all active sessions revoked immediately.',
      user: {
        id: targetUser._id.toString(),
        email: targetUser.email,
        status: targetUser.status,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to suspend account';
    res.status(500).json({ error: msg });
  }
});

// POST /api/v1/admin/users/:userId/reactivate - Reactivate Customer Account
adminRouter.post('/users/:userId/reactivate', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const targetUserId = req.params.userId;

    const targetUser = await User.findById(targetUserId);
    if (!targetUser) {
      res.status(404).json({ error: 'Target user account not found' });
      return;
    }

    // Update DB status to active
    targetUser.status = 'active';
    await targetUser.save();

    res.status(200).json({
      status: 'success',
      message: 'Customer account reactivated successfully. Previously revoked sessions remain invalid.',
      user: {
        id: targetUser._id.toString(),
        email: targetUser.email,
        status: targetUser.status,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to reactivate account';
    res.status(500).json({ error: msg });
  }
});

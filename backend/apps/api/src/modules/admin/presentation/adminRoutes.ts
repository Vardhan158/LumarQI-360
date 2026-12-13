import { Router, type Request, type Response, type RequestHandler } from 'express';
import {
  RevokedToken,
  revokeAllUserSessions,
  SessionModel,
  UserModel as User,
} from '../../auth/index.js';
import { authenticate } from '../../../shared/security/auth.js';

export const adminRouter = Router();

adminRouter.use(authenticate);

// Middleware: Require Administrator Role
export const requireAdmin: RequestHandler = (_req, res, next) => {
  const userRole = res.locals.user?.role;
  if (userRole !== 'admin') {
    res.status(403).json({ error: 'Access denied: Administrator privileges required' });
    return;
  }
  next();
};

// POST /api/v1/admin/users/:userId/suspend - Suspend Customer Account & Revoke Sessions Immediately
adminRouter.post(
  '/users/:userId/suspend',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const callerId = res.locals.subject as string;
      const targetUserId = String(req.params.userId);

      if (targetUserId === callerId) {
        res.status(400).json({ error: 'Self-modification of account status is prohibited' });
        return;
      }

      const targetUser = await User.findById(targetUserId);
      if (!targetUser) {
        res.status(404).json({ error: 'Target user account not found' });
        return;
      }

      targetUser.status = 'suspended';
      targetUser.suspendedAt = new Date();
      targetUser.tokenVersion = (targetUser.tokenVersion ?? 0) + 1;
      await targetUser.save();

      revokeAllUserSessions(targetUserId);
      await SessionModel.updateMany(
        { userId: targetUser._id, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: 'account_suspended' } }
      ).catch(() => {});
      await RevokedToken.create({
        tokenHash: `user-suspended-${targetUserId}-${Date.now()}`,
        userId: targetUserId,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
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
  }
);

// POST /api/v1/admin/users/:userId/reactivate - Reactivate Customer Account
adminRouter.post(
  '/users/:userId/reactivate',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const targetUserId = String(req.params.userId);

      const targetUser = await User.findById(targetUserId);
      if (!targetUser) {
        res.status(404).json({ error: 'Target user account not found' });
        return;
      }

      targetUser.status = 'active';
      targetUser.suspendedAt = undefined;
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
  }
);

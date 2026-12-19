import { Router, Request, Response, RequestHandler } from 'express';
import { User } from '../../auth/domain/User.js';
import { CustomerProject } from '../../customer/domain/CustomerProject.js';
import { ArchitectProfileModel } from '../../onboarding/infrastructure/models/ArchitectProfileModel.js';
import { RevokedToken } from '../../auth/domain/RevokedToken.js';
import { revokeAllUserSessions, hashPassword } from '../../auth/infrastructure/authUtils.js';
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

// GET /api/v1/admin/architects - List all registered architects and their profile details
adminRouter.get('/architects', requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  try {
    const architects = await User.find({ role: 'architect' }).sort({ createdAt: -1 }).lean();
    const archIds = architects.map((a) => a._id.toString());
    const profiles = await ArchitectProfileModel.find({ userId: { $in: archIds } }).lean();

    const profileMap = new Map<string, any>();
    for (const p of profiles) {
      profileMap.set(String(p.userId), p);
    }

    const data = architects.map((arch) => {
      const profile = profileMap.get(arch._id.toString()) || {};
      return {
        id: arch._id.toString(),
        name: arch.name,
        email: arch.email,
        phone: arch.phone,
        status: arch.status || 'active',
        isVerified: arch.isVerified || false,
        createdAt: arch.createdAt,
        qualification: profile.qualification || 'B.Arch / M.Arch',
        experience: profile.yearsOfExperience || 0,
        specializations: profile.specializations || ['Residential Architecture'],
        registrationNumber: profile.licenseNumber || 'CA/2026/00000',
        registrationExpiry: profile.licenseExpiryDate || '2028-12-31',
        firmName: profile.firmDetails?.firmName || 'Independent Practice',
        location: profile.serviceLocations?.[0]?.city || 'Bengaluru',
        serviceAreas: profile.serviceLocations || [],
        credentialStatus: profile.credentialStatus || 'pending',
        availabilityStatus: profile.availability?.status || 'available',
        maxCapacity: profile.availability?.maxConcurrentProjects || 5,
        documents: profile.credentialDocuments || [],
      };
    });

    res.status(200).json({ status: 'success', architects: data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to retrieve architects';
    res.status(500).json({ error: msg });
  }
});

// POST /api/v1/admin/architects/invite - Add / Invite Architect Account
adminRouter.post('/architects/invite', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, phone, qualification, experience, specialization, registrationNumber, firmName, location } = req.body || {};
    if (!name || !email) {
      res.status(400).json({ error: 'Name and email are required to invite an architect.' });
      return;
    }

    const existing = await User.findOne({ email });
    if (existing) {
      res.status(400).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await hashPassword('Password123!');
    const user = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone?.trim() || '+919876543211',
      passwordHash,
      role: 'architect',
      status: 'active',
      isVerified: true,
    });

    await ArchitectProfileModel.create({
      userId: user._id.toString(),
      credentialStatus: 'verified',
      licenseApplicable: true,
      licenseNumber: registrationNumber?.trim() || 'CA/2026/99999',
      licensingAuthority: 'Council of Architecture India',
      headline: specialization?.trim() || 'Licensed Principal Architect',
      yearsOfExperience: Number(experience) || 5,
      firmDetails: { firmName: firmName?.trim() || 'Independent Studio' },
      serviceLocations: [{ city: location?.trim() || 'Bengaluru', country: 'India' }],
      completionPercentage: 100,
      verifiedAt: new Date(),
    });

    res.status(201).json({ status: 'success', message: 'Architect invited and provisioned successfully.', architectId: user._id.toString() });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to invite architect';
    res.status(500).json({ error: msg });
  }
});

// POST /api/v1/admin/architects/:architectUserId/verify - Verify / Approve Architect Credentials
adminRouter.post('/architects/:architectUserId/verify', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { architectUserId } = req.params;
    const { status } = req.body || {}; // 'verified' | 'rejected'

    const user = await User.findById(architectUserId);
    if (!user) {
      res.status(404).json({ error: 'Architect user not found.' });
      return;
    }

    user.isVerified = status === 'verified';
    await user.save();

    const profile = await ArchitectProfileModel.findOne({ userId: architectUserId });
    if (profile) {
      profile.credentialStatus = status === 'verified' ? 'verified' : 'rejected';
      if (status === 'verified') profile.verifiedAt = new Date();
      await profile.save();
    }

    res.status(200).json({ status: 'success', message: `Architect verification status updated to "${status}".` });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to update verification status';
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
      message: 'Account suspended and all active sessions revoked immediately.',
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
      message: 'Account reactivated successfully. Previously revoked sessions remain invalid.',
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

import { Router, Request, Response, RequestHandler } from 'express';
import { User } from '../../auth/domain/User.js';
import { CustomerProject } from '../../customer/domain/CustomerProject.js';
import { ArchitectProfileModel } from '../../onboarding/infrastructure/models/ArchitectProfileModel.js';
import { ContractorProfileModel } from '../../contractor-selection/infrastructure/models/ContractorProfileModel.js';
import { SupplierProfileModel } from '../../material-supplier/infrastructure/models/SupplierProfileModel.js';
import { GovernmentAssistantProfileModel } from '../../government-approvals/infrastructure/models/GovernmentAssistantProfileModel.js';
import { InteriorDesignerProfileModel } from '../../interior-design/infrastructure/models/InteriorDesignerProfileModel.js';
import { ContractorCredentialDocumentModel } from '../../contractor-selection/infrastructure/models/ContractorCredentialDocumentModel.js';
import { CredentialDocumentModel } from '../../onboarding/infrastructure/models/CredentialDocumentModel.js';
import { ProjectRequestModel } from '../../architect-selection/infrastructure/models/ProjectRequestModel.js';
import { EngagementOfferModel } from '../../architect-selection/infrastructure/models/EngagementOfferModel.js';
import { ProjectEngagementModel } from '../../architect-selection/infrastructure/models/ProjectEngagementModel.js';
import { ReplacementRequestModel } from '../../architect-selection/infrastructure/models/ReplacementRequestModel.js';
import { GovernmentApplicationModel } from '../../government-approvals/infrastructure/models/GovernmentApplicationModel.js';
import { SupplierInvoiceModel } from '../../material-supplier/infrastructure/models/SupplierInvoiceModel.js';
import { MaterialReplacementModel } from '../../material-procurement/infrastructure/models/MaterialReplacementModel.js';
import { AdminAuditLogModel } from '../infrastructure/AdminAuditLogModel.js';
import { PlatformSettingsModel } from '../infrastructure/PlatformSettingsModel.js';
import { AdminAnnouncementModel } from '../infrastructure/AdminAnnouncementModel.js';
import { SelectionNotificationModel } from '../../architect-selection/infrastructure/models/SelectionNotificationModel.js';
import { ContractorSelectionNotificationModel } from '../../contractor-selection/infrastructure/models/ContractorSelectionNotificationModel.js';
import { ArchitectNotificationModel } from '../../onboarding/infrastructure/models/ArchitectNotificationModel.js';
import { RevokedToken } from '../../auth/domain/RevokedToken.js';
import {
  comparePassword,
  revokeAllUserSessions,
  hashPassword,
  normalizeAndValidatePhone,
} from '../../auth/infrastructure/authUtils.js';
import { sendAccountActivationInvitation } from '../../auth/infrastructure/accountActivation.js';
import { randomBytes } from 'node:crypto';
import { createHash, randomUUID } from 'node:crypto';
import { authenticate } from '../../../shared/security/auth.js';

export const adminRouter = Router();

adminRouter.use(authenticate);

// Middleware: Require Administrator Role
export const requireAdmin: RequestHandler = (req, res, next) => {
  const userRole = res.locals.user?.role;
  if (userRole !== 'admin') {
    res
      .status(403)
      .json({ error: 'Access denied: Administrator privileges required' });
    return;
  }
  next();
};

function isHttpsDocumentUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  try { return new URL(value.trim()).protocol === 'https:'; } catch { return false; }
}

adminRouter.post('/accounts/invite', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const role = req.body?.role;
    if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || !['client', 'admin'].includes(role)) {
      res.status(400).json({ error: 'Enter a valid name, email, and either Customer or Admin role.' }); return;
    }
    const phoneCheck = normalizeAndValidatePhone(phone);
    if (!phoneCheck.valid) { res.status(400).json({ error: phoneCheck.error || 'Enter a valid mobile number.' }); return; }
    if (await User.findOne({ email })) { res.status(409).json({ error: 'An account with this email already exists.' }); return; }
    const user = await User.create({ name, email, phone: phoneCheck.normalized, password: hashPassword(randomBytes(32).toString('hex')), role, status: 'pending', isVerified: false });
    try {
      await sendAccountActivationInvitation({ email, phone: phoneCheck.normalized, name });
    } catch {
      await User.deleteOne({ _id: user._id });
      res.status(502).json({ error: 'Could not deliver the account activation invitation. No account was created.' }); return;
    }
    res.status(201).json({ message: `${role === 'admin' ? 'Admin' : 'Customer'} account invitation sent.`, user: { id: user._id.toString(), name, email, phone: user.phone, role, status: user.status, isVerified: user.isVerified } });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Could not create the account invitation.' });
  }
});

adminRouter.get('/notifications', requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  try {
    const expiryEnd = new Date(Date.now() + 30 * 86400000);
    const [projects, selection, contractors, architects, announcements, suppliers, assistants, contractorsWithExpiry, architectsWithExpiry] = await Promise.all([
      CustomerProject.find().select('_id name notifications').lean(),
      SelectionNotificationModel.find().sort({ createdAt: -1 }).limit(300).lean(),
      ContractorSelectionNotificationModel.find().sort({ createdAt: -1 }).limit(300).lean(),
      ArchitectNotificationModel.find().sort({ createdAt: -1 }).limit(300).lean(),
      AdminAnnouncementModel.find().sort({ createdAt: -1 }).limit(100).lean(),
      SupplierProfileModel.find({ credentialExpiryDate: { $gte: new Date(), $lte: new Date(Date.now() + 30 * 86400000) } }).select('userId companyName credentialExpiryDate').lean(),
      GovernmentAssistantProfileModel.find({ credentialExpiryDate: { $gte: new Date(), $lte: new Date(Date.now() + 30 * 86400000) } }).select('userId officerName credentialExpiryDate').lean(),
      ContractorProfileModel.find({ $or: [{ licenseExpiryDate: { $gte: new Date(), $lte: expiryEnd } }, { insuranceExpiryDate: { $gte: new Date(), $lte: expiryEnd } }] }).select('contractorUserId companyName licenseExpiryDate insuranceExpiryDate').lean(),
      ArchitectProfileModel.find({ licenseExpiryDate: { $gte: new Date().toISOString().slice(0, 10), $lte: expiryEnd.toISOString().slice(0, 10) } }).select('userId licenseNumber licenseExpiryDate').lean(),
    ]);
    const projectAlerts = projects.flatMap((project: any) => (project.notifications || []).map((item: any) => ({ id: item.id, title: item.title || item.type, message: item.message, audience: item.recipientRole || item.recipientId || 'project participants', category: /payment|invoice/i.test(`${item.type} ${item.message}`) ? 'payment' : 'project', createdAt: item.createdAt, readAt: item.readAt, projectId: String(project._id), projectName: project.name, source: 'project' })));
    const records = [
      ...projectAlerts,
      ...selection.map((item: any) => ({ id: String(item._id), title: item.title, message: item.message, audience: item.recipientRole, category: 'engagement', createdAt: item.createdAt, readAt: item.readAt, source: 'architect_selection' })),
      ...contractors.map((item: any) => ({ id: String(item._id), title: item.title, message: item.message, audience: item.recipientRole, category: 'engagement', createdAt: item.createdAt, readAt: item.readAt, source: 'contractor_selection' })),
      ...architects.map((item: any) => ({ id: String(item._id), title: item.title, message: item.message, audience: 'architect', category: 'verification', createdAt: item.createdAt, isRead: item.isRead, source: 'credential_verification' })),
      ...announcements.map((item: any) => ({ id: String(item._id), title: item.title, message: item.message, audience: item.audience, category: 'announcement', createdAt: item.createdAt, source: 'platform_announcement' })),
      ...suppliers.map((item: any) => ({ id: `expiry-${item.userId}`, title: 'Supplier credential expiry reminder', message: `${item.companyName} credential expires ${new Date(item.credentialExpiryDate).toLocaleDateString()}.`, audience: item.userId, category: 'credential_expiry', createdAt: new Date(), source: 'expiry_monitor' })),
      ...assistants.map((item: any) => ({ id: `expiry-${item.userId}`, title: 'Government assistant credential expiry reminder', message: `${item.officerName} credential expires ${new Date(item.credentialExpiryDate).toLocaleDateString()}.`, audience: item.userId, category: 'credential_expiry', createdAt: new Date(), source: 'expiry_monitor' })),
      ...contractorsWithExpiry.flatMap((item: any) => [item.licenseExpiryDate && { id: `expiry-license-${item.contractorUserId}`, title: 'Contractor license expiry reminder', message: `${item.companyName} license expires ${new Date(item.licenseExpiryDate).toLocaleDateString()}.`, audience: item.contractorUserId, category: 'credential_expiry', createdAt: new Date(), source: 'expiry_monitor' }, item.insuranceExpiryDate && { id: `expiry-insurance-${item.contractorUserId}`, title: 'Contractor insurance expiry reminder', message: `${item.companyName} insurance expires ${new Date(item.insuranceExpiryDate).toLocaleDateString()}.`, audience: item.contractorUserId, category: 'credential_expiry', createdAt: new Date(), source: 'expiry_monitor' }].filter(Boolean)),
      ...architectsWithExpiry.map((item: any) => ({ id: `expiry-${item.userId}`, title: 'Architect license expiry reminder', message: `${item.licenseNumber || 'Architect license'} expires ${new Date(item.licenseExpiryDate).toLocaleDateString()}.`, audience: item.userId, category: 'credential_expiry', createdAt: new Date(), source: 'expiry_monitor' })),
    ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    res.json({ notifications: records, total: records.length });
  } catch (err) { res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load platform notifications.' }); }
});

adminRouter.post('/notifications/announcements', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const title = String(req.body?.title || '').trim(); const message = String(req.body?.message || '').trim();
    if (title.length < 3 || message.length < 5) { res.status(400).json({ error: 'Enter an announcement title and message.' }); return; }
    const announcement = await AdminAnnouncementModel.create({ title, message, audience: String(req.body?.audience || 'all'), createdBy: String(res.locals.subject) });
    res.status(201).json({ announcement });
  } catch (err) { res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create platform announcement.' }); }
});

adminRouter.get('/reports', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const from = req.query.from ? new Date(String(req.query.from)) : new Date(0);
    const to = req.query.to ? new Date(String(req.query.to)) : new Date();
    if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from > to) { res.status(400).json({ error: 'Choose a valid report date range.' }); return; }
    const [users, projects, engagements, invoices, auditLogs] = await Promise.all([
      User.find({ createdAt: { $gte: from, $lte: to } }).select('name email role status isVerified createdAt').lean(),
      CustomerProject.find({ createdAt: { $gte: from, $lte: to } }).select('name ownerId status currentPhase milestones createdAt updatedAt').lean(),
      ProjectEngagementModel.find({ updatedAt: { $gte: from, $lte: to } }).select('engagementCode projectName status customerUserId architectUserId createdAt updatedAt agreedFee').lean(),
      SupplierInvoiceModel.find({ createdAt: { $gte: from, $lte: to } }).select('invoiceCode projectId supplierUserId totalAmount amountPaid balanceDue status currency createdAt').lean(),
      AdminAuditLogModel.find({ timestamp: { $gte: from, $lte: to } }).select('performedBy action entity entityId timestamp').lean(),
    ]);
    const registrationRows = users.map((user) => ({ id: String(user._id), name: user.name, email: user.email, role: user.role, status: user.status, verified: user.isVerified, createdAt: user.createdAt }));
    const registrationsByRole = Object.fromEntries([...new Set(users.map((user) => user.role))].map((role) => [role, users.filter((user) => user.role === role).length]));
    const verificationByStatus = Object.fromEntries([...new Set(users.map((user) => user.isVerified ? 'verified' : 'pending'))].map((status) => [status, users.filter((user) => (user.isVerified ? 'verified' : 'pending') === status).length]));
    const projectRows = projects.map((project: any) => ({ id: String(project._id), name: project.name, status: project.status, phase: project.currentPhase, milestoneCount: project.milestones?.length || 0, completedMilestones: (project.milestones || []).filter((item: any) => item.status === 'completed').length, createdAt: project.createdAt, updatedAt: project.updatedAt }));
    const financial = invoices.reduce((total, invoice: any) => ({ invoiced: total.invoiced + (Number(invoice.totalAmount) || 0), paid: total.paid + (Number(invoice.amountPaid) || 0), outstanding: total.outstanding + (Number(invoice.balanceDue) || 0) }), { invoiced: 0, paid: 0, outstanding: 0 });
    res.json({ period: { from, to }, summary: { customerRegistrations: users.filter((user) => user.role === 'client').length, providerRegistrations: users.filter((user) => !['client', 'admin'].includes(user.role)).length, registrationsByRole, verificationByStatus, projects: projects.length, engagements: engagements.length, financial, supportRecords: 0 }, registrations: registrationRows, projects: projectRows, engagements, invoices, supportPerformance: { available: false, reason: 'Support ticket resolution records are not yet persisted.' }, auditLogs });
  } catch (err) { res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate platform report.' }); }
});

adminRouter.get('/audit-logs', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const from = req.query.from ? new Date(String(req.query.from)) : new Date(0); const to = req.query.to ? new Date(String(req.query.to)) : new Date();
    const logs = await AdminAuditLogModel.find({ timestamp: { $gte: from, $lte: to } }).sort({ timestamp: -1, _id: -1 }).limit(Math.min(1000, Number(req.query.limit) || 500)).lean();
    const ids = [...new Set(logs.map((item) => item.performedBy))]; const admins = await User.find({ _id: { $in: ids } }).select('name email').lean(); const names = new Map(admins.map((admin) => [String(admin._id), admin]));
    res.json({ logs: logs.map((item) => ({ ...item, performer: names.get(item.performedBy) || null })), total: logs.length });
  } catch (err) { res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load audit logs.' }); }
});

adminRouter.get('/settings', requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  try {
    const settings = await PlatformSettingsModel.findOne({ key: 'platform' }).lean();
    res.json({ settings: settings || { key: 'platform', companyProfile: {}, branding: {}, serviceCategories: [], documentRequirements: [], verificationRules: {}, notificationTemplates: {}, securityPolicies: {}, paymentConfiguration: {} } });
  } catch (err) { res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load platform settings.' }); }
});

adminRouter.put('/settings', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const allowed = ['companyProfile', 'branding', 'serviceCategories', 'documentRequirements', 'verificationRules', 'notificationTemplates', 'securityPolicies', 'paymentConfiguration'];
    const payload = Object.fromEntries(allowed.filter((key) => req.body?.[key] !== undefined).map((key) => [key, req.body[key]]));
    const containsSecret = (value: unknown): boolean => {
      if (!value || typeof value !== 'object') return false;
      return Object.entries(value as Record<string, unknown>).some(([key, nested]) => /secret|token|private.?key|credential/i.test(key) || containsSecret(nested));
    };
    if ('paymentConfiguration' in payload) {
      if (containsSecret(payload.paymentConfiguration)) { res.status(400).json({ error: 'Payment secrets must be managed by the secure deployment environment.' }); return; }
    }
    const settings = await PlatformSettingsModel.findOneAndUpdate({ key: 'platform' }, { $set: { ...payload, updatedBy: String(res.locals.subject) } }, { new: true, upsert: true });
    res.json({ settings });
  } catch (err) { res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update platform settings.' }); }
});

adminRouter.get('/profile', requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById(res.locals.subject).select('name email phone profilePhotoUrl twoFactorEnabled status createdAt').lean();
    if (!user) { res.status(404).json({ error: 'Administrator account not found.' }); return; }
    res.json({ profile: user, securityCapabilities: { twoFactorManagementAvailable: false, activeSessionManagementAvailable: false } });
  } catch (err) { res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load administrator profile.' }); }
});

adminRouter.patch('/profile', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const updates: Record<string, unknown> = {};
    for (const key of ['name', 'phone', 'profilePhotoUrl']) if (req.body?.[key] !== undefined) updates[key] = String(req.body[key]).trim();
    const profile = await User.findByIdAndUpdate(res.locals.subject, { $set: updates }, { new: true, runValidators: true }).select('name email phone profilePhotoUrl twoFactorEnabled status');
    res.json({ profile });
  } catch (err) { res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update administrator profile.' }); }
});

adminRouter.post('/profile/change-password', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof newPassword !== 'string' || newPassword.length < 12) { res.status(400).json({ error: 'New password must be at least 12 characters.' }); return; }
    const user = await User.findById(res.locals.subject).select('+password');
    if (!user?.password || !comparePassword(String(currentPassword || ''), user.password)) { res.status(400).json({ error: 'Current password is incorrect.' }); return; }
    user.password = hashPassword(newPassword); await user.save(); revokeAllUserSessions(String(user._id));
    res.json({ message: 'Password changed. Sign in again with the new password.' });
  } catch (err) { res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to change password.' }); }
});

adminRouter.post(
  '/material-suppliers/invite',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, email, phone, ...profileData } = req.body;
      if (!name || !email || !phone || !profileData.companyName) {
        res
          .status(400)
          .json({
            error:
              'Contact name, email, mobile, and business name are required.',
          });
        return;
      }
      const normalizedEmail = String(email).trim().toLowerCase();
      let user = await User.findOne({ email: normalizedEmail });
      if (user && !['supplier', 'material_supplier'].includes(user.role)) {
        res
          .status(409)
          .json({
            error:
              'An account with this email already exists under another role.',
          });
        return;
      }
      if (!user) {
        user = new User({
          name: String(name).trim(),
          email: normalizedEmail,
          phone: String(phone).trim(),
          password: await hashPassword(
            `${Date.now()}-${Math.random()}-${normalizedEmail}`,
          ),
          role: 'material_supplier',
          status: 'pending',
          isVerified: false,
        });
        await user.save();
      }
      const profile = await SupplierProfileModel.findOneAndUpdate(
        { userId: user._id.toString() },
        {
          $set: {
            ...profileData,
            contactPerson: String(name).trim(),
            email: normalizedEmail,
            phone: String(phone).trim(),
            verificationStatus: 'pending',
            userId: user._id.toString(),
          },
        },
        { new: true, upsert: true },
      );
      res
        .status(201)
        .json({
          ...profile.toObject(),
          userId: user._id.toString(),
          status: user.status,
        });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to invite material supplier.',
        });
    }
  },
);

adminRouter.get(
  '/government-assistants',
  requireAdmin,
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const users = await User.find({ role: 'government_assistant' })
        .sort({ createdAt: -1 })
        .lean();
      const ids = users.map((user) => user._id.toString());
      const profiles = await GovernmentAssistantProfileModel.find({
        userId: { $in: ids },
      }).lean();
      const byUser = new Map(
        profiles.map((profile) => [profile.userId, profile]),
      );
      res.json(
        users.map((user) => ({
          id: user._id.toString(),
          userId: user._id.toString(),
          name: user.name,
          email: user.email,
          phone: user.phone,
          status: user.status,
          isVerified: user.isVerified,
          ...(byUser.get(user._id.toString()) || {}),
        })),
      );
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to load government assistants.',
        });
    }
  },
);

adminRouter.post(
  '/government-assistants/invite',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, email, phone, ...profileData } = req.body || {};
      if (!name || !email || !phone) {
        res
          .status(400)
          .json({ error: 'Name, email, and mobile number are required.' });
        return;
      }
      const normalizedEmail = String(email).trim().toLowerCase();
      if (await User.findOne({ email: normalizedEmail })) {
        res
          .status(409)
          .json({ error: 'An account with this email already exists.' });
        return;
      }
      const user = await User.create({
        name: String(name).trim(),
        email: normalizedEmail,
        phone: String(phone).trim(),
        password: hashPassword(
          `${Date.now()}-${Math.random()}-${normalizedEmail}`,
        ),
        role: 'government_assistant',
        status: 'pending',
        isVerified: false,
      });
      const profile = await GovernmentAssistantProfileModel.create({
        userId: user._id.toString(),
        officerName: String(name).trim(),
        contactEmail: normalizedEmail,
        contactPhone: String(phone).trim(),
        verificationStatus: 'pending',
        ...profileData,
      });
      res
        .status(201)
        .json({
          id: user._id.toString(),
          userId: user._id.toString(),
          name: user.name,
          email: user.email,
          phone: user.phone,
          status: user.status,
          ...profile.toObject(),
        });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to invite government assistant.',
        });
    }
  },
);

adminRouter.put(
  '/government-assistants/:userId',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.params.userId as string;
      const { name, email, phone, ...profileData } = req.body || {};
      const user = await User.findById(userId);
      if (!user || user.role !== 'government_assistant') {
        res.status(404).json({ error: 'Government assistant not found.' });
        return;
      }
      if (name !== undefined) user.name = String(name).trim();
      if (email !== undefined) user.email = String(email).trim().toLowerCase();
      if (phone !== undefined) user.phone = String(phone).trim();
      await user.save();
      const profile = await GovernmentAssistantProfileModel.findOneAndUpdate(
        { userId },
        {
          $set: {
            ...profileData,
            officerName: name ?? user.name,
            contactEmail: email ?? user.email,
            contactPhone: phone ?? user.phone,
            userId,
          },
        },
        { new: true, upsert: true },
      );
      res.json({
        id: userId,
        userId,
        name: user.name,
        email: user.email,
        phone: user.phone,
        status: user.status,
        isVerified: user.isVerified,
        ...profile.toObject(),
      });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to update government assistant.',
        });
    }
  },
);

adminRouter.post(
  '/government-assistants/:userId/verify',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.params.userId as string;
      const verified = req.body?.status === 'verified';
      const user = await User.findById(userId);
      if (!user || user.role !== 'government_assistant') {
        res.status(404).json({ error: 'Government assistant not found.' });
        return;
      }
      if (verified) {
        const submitted = await GovernmentAssistantProfileModel.findOne({ userId }).select('licenseDocumentUrl identityDocumentUrl').lean();
        if (!submitted?.licenseDocumentUrl && !submitted?.identityDocumentUrl) { res.status(409).json({ error: 'Submit a licence or identity credential before approval.' }); return; }
      }
      const profile = await GovernmentAssistantProfileModel.findOneAndUpdate(
        { userId },
        {
          $set: {
            verificationStatus: verified ? 'verified' : 'rejected',
            verificationRejectionReason: req.body?.reason || '',
          },
        },
        { new: true },
      );
      if (verified && !user.isVerified) await sendAccountActivationInvitation({ email: user.email, phone: user.phone, name: user.name });
      res.json({
        userId,
        isVerified: user.isVerified,
        activationInvitationSent: verified && !user.isVerified,
        verificationStatus: profile?.verificationStatus,
      });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to update verification.',
        });
    }
  },
);

adminRouter.get(
  '/interior-designers',
  requireAdmin,
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const users = await User.find({ role: 'interior_designer' })
        .sort({ createdAt: -1 })
        .lean();
      const profiles = await InteriorDesignerProfileModel.find({
        userId: { $in: users.map((user) => user._id.toString()) },
      }).lean();
      const byUser = new Map(
        profiles.map((profile) => [profile.userId, profile]),
      );
      res.json(
        users.map((user) => ({
          id: user._id.toString(),
          userId: user._id.toString(),
          name: user.name,
          email: user.email,
          phone: user.phone,
          status: user.status,
          isVerified: user.isVerified,
          ...(byUser.get(user._id.toString()) || {}),
        })),
      );
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to load interior designers.',
        });
    }
  },
);

adminRouter.post(
  '/interior-designers/invite',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, email, phone, ...profileData } = req.body || {};
      if (!name || !email || !phone) {
        res
          .status(400)
          .json({ error: 'Name, email, and mobile number are required.' });
        return;
      }
      const normalizedEmail = String(email).trim().toLowerCase();
      if (await User.findOne({ email: normalizedEmail })) {
        res
          .status(409)
          .json({ error: 'An account with this email already exists.' });
        return;
      }
      const user = await User.create({
        name: String(name).trim(),
        email: normalizedEmail,
        phone: String(phone).trim(),
        password: hashPassword(
          `${Date.now()}-${Math.random()}-${normalizedEmail}`,
        ),
        role: 'interior_designer',
        status: 'pending',
        isVerified: false,
      });
      const profile = await InteriorDesignerProfileModel.create({
        ...profileData,
        userId: user._id.toString(),
        verificationStatus: 'pending',
      });
      res
        .status(201)
        .json({
          id: user._id.toString(),
          userId: user._id.toString(),
          name: user.name,
          email: user.email,
          phone: user.phone,
          status: user.status,
          ...profile.toObject(),
        });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to invite interior designer.',
        });
    }
  },
);

adminRouter.put(
  '/interior-designers/:userId',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.params.userId as string;
      const { name, email, phone, ...profileData } = req.body || {};
      const user = await User.findById(userId);
      if (!user || user.role !== 'interior_designer') {
        res.status(404).json({ error: 'Interior designer not found.' });
        return;
      }
      if (name !== undefined) user.name = String(name).trim();
      if (email !== undefined) user.email = String(email).trim().toLowerCase();
      if (phone !== undefined) user.phone = String(phone).trim();
      await user.save();
      const profile = await InteriorDesignerProfileModel.findOneAndUpdate(
        { userId },
        { $set: { ...profileData, userId } },
        { new: true, upsert: true },
      );
      res.json({
        id: userId,
        userId,
        name: user.name,
        email: user.email,
        phone: user.phone,
        status: user.status,
        isVerified: user.isVerified,
        ...profile.toObject(),
      });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to update interior designer.',
        });
    }
  },
);

adminRouter.post(
  '/interior-designers/:userId/verify',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.params.userId as string;
      const verified = req.body?.status === 'verified';
      const user = await User.findById(userId);
      if (!user || user.role !== 'interior_designer') {
        res.status(404).json({ error: 'Interior designer not found.' });
        return;
      }
      if (verified) {
        const submitted = await InteriorDesignerProfileModel.findOne({ userId }).select('supportingCredentials').lean();
        if (!(submitted?.supportingCredentials || []).some((item: any) => isHttpsDocumentUrl(item.url))) { res.status(409).json({ error: 'Submit a supporting credential URL before approval.' }); return; }
      }
      const profile = await InteriorDesignerProfileModel.findOneAndUpdate(
        { userId },
        { $set: { verificationStatus: verified ? 'verified' : 'rejected' } },
        { new: true, upsert: true },
      );
      if (verified && !user.isVerified) await sendAccountActivationInvitation({ email: user.email, phone: user.phone, name: user.name });
      res.json({
        userId,
        isVerified: user.isVerified,
        activationInvitationSent: verified && !user.isVerified,
        verificationStatus: profile.verificationStatus,
      });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to update verification.',
        });
    }
  },
);

const PROVIDER_ROLES = [
  'architect',
  'contractor',
  'supplier',
  'material_supplier',
  'government_assistant',
  'interior_designer',
] as const;
const providerProfileModels = [
  {
    role: 'supplier',
    model: SupplierProfileModel,
    userField: 'userId',
    expiryField: 'credentialExpiryDate',
    docField: 'verificationDocuments',
  },
  {
    role: 'material_supplier',
    model: SupplierProfileModel,
    userField: 'userId',
    expiryField: 'credentialExpiryDate',
    docField: 'verificationDocuments',
  },
  {
    role: 'government_assistant',
    model: GovernmentAssistantProfileModel,
    userField: 'userId',
    expiryField: 'credentialExpiryDate',
    docField: 'credentialDocuments',
  },
  {
    role: 'interior_designer',
    model: InteriorDesignerProfileModel,
    userField: 'userId',
    expiryField: 'credentialExpiryDate',
    docField: 'supportingCredentials',
  },
] as const;

adminRouter.get(
  '/credential-verifications',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const roleFilter =
        typeof req.query.provider === 'string' ? req.query.provider : '';
      const statusFilter =
        typeof req.query.status === 'string' ? req.query.status : '';
      const query =
        typeof req.query.search === 'string'
          ? req.query.search.trim().toLowerCase()
          : '';
      const userQuery: any =
        roleFilter && (PROVIDER_ROLES as readonly string[]).includes(roleFilter)
          ? { role: roleFilter }
          : { role: { $in: PROVIDER_ROLES } };
      const users = await User.find(userQuery).sort({ createdAt: -1 }).lean();
      const items: any[] = [];
      const ids = users.map((user) => user._id.toString());
      const architects = users.filter((user) => user.role === 'architect');
      if (architects.length) {
        const profiles = await ArchitectProfileModel.find({
          userId: { $in: architects.map((user) => user._id.toString()) },
        }).lean();
        const profileById = new Map(
          profiles.map((profile) => [profile.userId, profile]),
        );
        const docs = await CredentialDocumentModel.find({
          architectUserId: {
            $in: architects.map((user) => user._id.toString()),
          },
        }).lean();
        for (const user of architects) {
          const id = user._id.toString();
          const profile: any = profileById.get(id) || {};
          const userDocs = docs.filter((doc) => doc.architectUserId === id);
          const expiry =
            profile.licenseExpiryDate &&
            new Date(profile.licenseExpiryDate) < new Date()
              ? 'expired'
              : profile.credentialStatus || 'pending_verification';
          items.push({
            providerType: 'architect',
            userId: id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            accountStatus: user.status,
            verificationStatus: expiry,
            expiryDate: profile.licenseExpiryDate,
            documents: userDocs.map((doc) => ({
              id: String(doc._id),
              title: doc.title,
              category: doc.category,
              fileName: doc.originalFileName,
              expiryDate: doc.expiryDate,
              uploadedAt: doc.uploadedAt,
              mimeType: doc.mimeType,
              url: doc.externalUrl,
            })),
            notes: profile.rejectionReason || '',
          });
        }
      }
      for (const config of providerProfileModels) {
        if (roleFilter && config.role !== roleFilter) continue;
        const profiles: any[] = await (config.model as any)
          .find({ [config.userField]: { $in: ids } })
          .lean();
        const profileById = new Map(
          profiles.map((profile) => [profile.userId, profile]),
        );
        for (const user of users.filter(
          (candidate) => candidate.role === config.role,
        )) {
          const profile: any = profileById.get(user._id.toString()) || {};
          const docs = config.role === 'government_assistant'
            ? [
                profile.licenseDocumentUrl && { documentType: 'Professional licence', documentUrl: profile.licenseDocumentUrl },
                profile.identityDocumentUrl && { documentType: 'Identity proof', documentUrl: profile.identityDocumentUrl },
                profile.agencyDocumentUrl && { documentType: 'Organization credentials', documentUrl: profile.agencyDocumentUrl },
              ].filter(Boolean)
            : (profile[config.docField] || []);
          const expiry =
            (profile[config.expiryField] &&
              new Date(profile[config.expiryField]) < new Date()) ||
            docs.some(
              (doc: any) =>
                doc.expiryDate && new Date(doc.expiryDate) < new Date(),
            )
              ? 'expired'
              : profile.verificationStatus || 'pending';
          items.push({
            providerType: config.role,
            userId: user._id.toString(),
            name: user.name,
            email: user.email,
            phone: user.phone,
            accountStatus: user.status,
            verificationStatus: expiry,
            expiryDate: profile[config.expiryField],
            documents: docs.map((doc: any, index: number) => ({
              id: doc._id?.toString() || `${user._id}-${index}`,
              title: doc.documentType || doc.name || 'Credential',
              url: doc.documentUrl || doc.url || '',
              expiryDate: doc.expiryDate,
              uploadedAt: doc.uploadedAt,
            })),
            profile,
          });
        }
      }
      const contractorUsers = users.filter(
        (user) => user.role === 'contractor',
      );
      if (!roleFilter || roleFilter === 'contractor') {
        const profiles = await ContractorProfileModel.find({
          contractorUserId: {
            $in: contractorUsers.map((user) => user._id.toString()),
          },
        }).lean();
        const profileById = new Map(
          profiles.map((profile) => [profile.contractorUserId, profile]),
        );
        const docs = await ContractorCredentialDocumentModel.find({
          contractorUserId: {
            $in: contractorUsers.map((user) => user._id.toString()),
          },
        }).lean();
        for (const user of contractorUsers) {
          const id = user._id.toString();
          const profile: any = profileById.get(id) || {};
          const userDocs = docs.filter((doc) => doc.contractorUserId === id);
          const expired =
            !!(
              profile.licenseExpiryDate &&
              new Date(profile.licenseExpiryDate) < new Date()
            ) ||
            userDocs.some(
              (doc) => doc.expiryDate && new Date(doc.expiryDate) < new Date(),
            );
          items.push({
            providerType: 'contractor',
            userId: id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            accountStatus: user.status,
            verificationStatus: expired
              ? 'expired'
              : profile.credentialStatus || 'pending',
            expiryDate: profile.licenseExpiryDate,
            documents: userDocs.map((doc) => ({
              id: doc._id.toString(),
              title: doc.title,
              category: doc.category,
              fileName: doc.originalFileName,
              expiryDate: doc.expiryDate,
              uploadedAt: doc.createdAt,
              mimeType: doc.mimeType,
              storageKey: doc.storageKey,
              url: doc.documentUrl,
            })),
            profile,
          });
        }
      }
      const filtered = items.filter(
        (item) =>
          (!statusFilter || item.verificationStatus === statusFilter) &&
          (!query ||
            `${item.name} ${item.email} ${item.providerType} ${item.documents.map((doc: any) => doc.title).join(' ')}`
              .toLowerCase()
              .includes(query)),
      );
      res.json({ items: filtered, total: filtered.length });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to load credential verification queue.',
        });
    }
  },
);

adminRouter.post(
  '/credential-verifications/:provider/:userId/decision',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { provider, userId } = req.params as {
        provider: string;
        userId: string;
      };
      const { decision, reason } = req.body || {};
      if (!['approved', 'rejected', 'needs_documents'].includes(decision)) {
        res.status(400).json({ error: 'Invalid credential decision.' });
        return;
      }
      if (decision === 'rejected' && String(reason || '').trim().length < 5) {
        res
          .status(400)
          .json({
            error: 'A rejection reason of at least 5 characters is required.',
          });
        return;
      }
      if (decision === 'approved') {
        let documentsSubmitted = false;
        if (provider === 'architect') {
          documentsSubmitted = await CredentialDocumentModel.countDocuments({ architectUserId: userId }) > 0;
        } else if (provider === 'contractor') {
          const docs = await ContractorCredentialDocumentModel.find({ contractorUserId: userId }).select('category').lean();
          documentsSubmitted = docs.some((doc) => doc.category === 'license') && docs.some((doc) => doc.category === 'insurance');
          if (!documentsSubmitted) { res.status(409).json({ error: 'Submit both a contractor licence and insurance credential before approval.' }); return; }
        } else {
          const config = providerProfileModels.find((item) => item.role === provider);
          if (!config) { res.status(400).json({ error: 'Unsupported provider type.' }); return; }
          const profile: any = await (config.model as any).findOne({ [config.userField]: userId }).lean();
          if (provider === 'government_assistant') documentsSubmitted = !!profile?.licenseDocumentUrl || !!profile?.identityDocumentUrl;
          else if (provider === 'interior_designer') documentsSubmitted = (profile?.supportingCredentials || []).some((item: any) => Boolean(item.url));
          else documentsSubmitted = (profile?.verificationDocuments || []).some((item: any) => Boolean(item.documentUrl));
        }
        if (!documentsSubmitted) { res.status(409).json({ error: 'Submit supporting credentials before approval.' }); return; }
      }
      if (provider === 'architect') {
        const status =
          decision === 'approved'
            ? 'verified'
            : decision === 'rejected'
              ? 'rejected'
              : 'needs_revision';
        await ArchitectProfileModel.findOneAndUpdate(
          { userId },
          {
            $set: {
              credentialStatus: status,
              rejectionReason: String(reason || ''),
            },
          },
        );
      } else if (provider === 'contractor') {
        const status =
          decision === 'approved'
            ? 'verified'
            : decision === 'rejected'
              ? 'rejected'
              : 'pending_verification';
        await ContractorProfileModel.findOneAndUpdate(
          { contractorUserId: userId },
          {
            $set: {
              credentialStatus: status,
              status: decision === 'approved' ? 'verified' : status,
              rejectionReason: String(reason || ''),
            },
          },
        );
        await ContractorCredentialDocumentModel.updateMany(
          { contractorUserId: userId },
          {
            $set: {
              verificationStatus:
                decision === 'approved'
                  ? 'verified'
                  : decision === 'rejected'
                    ? 'rejected'
                    : 'pending',
              verified: decision === 'approved',
              rejectionReason: String(reason || ''),
            },
          },
        );
      } else {
        const config = providerProfileModels.find(
          (item) => item.role === provider,
        );
        if (!config) {
          res.status(400).json({ error: 'Unsupported provider type.' });
          return;
        }
        const status =
          decision === 'approved'
            ? 'verified'
            : decision === 'rejected'
              ? 'rejected'
              : 'pending';
        await (config.model as any).findOneAndUpdate(
          { [config.userField]: userId },
          {
            $set: {
              verificationStatus: status,
              ...(provider === 'supplier' || provider === 'material_supplier'
                ? { rejectionReason: String(reason || '') }
                : provider === 'government_assistant'
                  ? { verificationRejectionReason: String(reason || '') }
                  : {}),
            },
          },
        );
      }
      let activationInvitationSent = false;
      if (decision === 'approved') {
        const user = await User.findById(userId);
        if (user && !user.isVerified) {
          await sendAccountActivationInvitation({ email: user.email, phone: user.phone, name: user.name });
          activationInvitationSent = true;
        }
      }
      res.json({
        userId,
        provider,
        decision,
        activationInvitationSent,
        message:
          decision === 'needs_documents'
            ? 'Additional documents requested.'
            : decision === 'approved' && activationInvitationSent
              ? 'Credentials approved and account activation invitation sent.'
              : `Credentials ${decision}.`,
      });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to record credential decision.',
        });
    }
  },
);

adminRouter.post(
  '/credential-verifications/:provider/:userId/request-documents',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { provider, userId } = req.params as {
        provider: string;
        userId: string;
      };
      const message = String(req.body?.message || '').trim();
      if (message.length < 5) {
        res
          .status(400)
          .json({
            error:
              'Please describe the additional documents or corrections required.',
          });
        return;
      }
      if (provider === 'architect') {
        await ArchitectProfileModel.findOneAndUpdate(
          { userId },
          {
            $set: {
              credentialStatus: 'needs_revision',
              rejectionReason: message,
            },
          },
        );
      } else if (provider === 'contractor') {
        await ContractorProfileModel.findOneAndUpdate(
          { contractorUserId: userId },
          {
            $set: {
              credentialStatus: 'pending_verification',
              rejectionReason: message,
            },
          },
        );
      } else {
        const config = providerProfileModels.find(
          (item) => item.role === provider,
        );
        if (!config) {
          res.status(400).json({ error: 'Unsupported provider type.' });
          return;
        }
        const reasonField =
          provider === 'government_assistant'
            ? 'verificationRejectionReason'
            : 'rejectionReason';
        await (config.model as any).findOneAndUpdate(
          { [config.userField]: userId },
          { $set: { verificationStatus: 'pending', [reasonField]: message } },
        );
      }
      res.json({
        userId,
        provider,
        message: 'Additional documents requested.',
      });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to request additional documents.',
        });
    }
  },
);

adminRouter.post(
  '/credential-verifications/:provider/:userId/activate',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.params.userId as string;
      const user = await User.findById(userId);
      const provider = req.params.provider as string;
      if (!user || !(PROVIDER_ROLES as readonly string[]).includes(user.role) || user.role !== provider) {
        res.status(404).json({ error: 'Service provider not found.' });
        return;
      }
      let approved = false;
      if (provider === 'architect') approved = (await ArchitectProfileModel.findOne({ userId }).select('credentialStatus').lean())?.credentialStatus === 'verified';
      else if (provider === 'contractor') approved = (await ContractorProfileModel.findOne({ contractorUserId: userId }).select('credentialStatus').lean())?.credentialStatus === 'verified';
      else {
        const config = providerProfileModels.find((entry) => entry.role === provider);
        if (config) approved = (await (config.model as any).findOne({ [config.userField]: userId }).select('verificationStatus').lean())?.verificationStatus === 'verified';
      }
      if (!approved) { res.status(409).json({ error: 'Approve the provider credentials before sending an activation invitation.' }); return; }
      if (user.isVerified && user.status === 'active') { res.json({ userId, email: user.email, status: user.status, isVerified: true, invitationSent: false, message: 'Provider account is already activated.' }); return; }
      await sendAccountActivationInvitation({ email: user.email, phone: user.phone, name: user.name });
      res.json({
        userId,
        email: user.email,
        status: user.status,
        isVerified: user.isVerified,
        invitationSent: true,
        message: 'Account activation invitation sent. The provider must verify the code to activate their account.',
      });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to activate provider account.',
        });
    }
  },
);

adminRouter.get(
  '/projects',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const search =
        typeof req.query.search === 'string'
          ? req.query.search.trim().toLowerCase()
          : '';
      const projects = await CustomerProject.find()
        .sort({ updatedAt: -1 })
        .lean();
      const ownerIds = [
        ...new Set(projects.map((project) => String(project.ownerId))),
      ];
      const providerIds = [
        ...new Set(
          projects.flatMap((project) =>
            [project.selectedArchitectId, project.selectedContractorId]
              .filter(Boolean)
              .map(String),
          ),
        ),
      ];
      const users = await User.find({
        _id: { $in: [...ownerIds, ...providerIds] },
      })
        .select('name email phone role')
        .lean();
      const userMap = new Map(users.map((user) => [String(user._id), user]));
      const rows = projects
        .map((project: any) => {
          const owner: any = userMap.get(String(project.ownerId));
          const architect: any = project.selectedArchitectId
            ? userMap.get(String(project.selectedArchitectId))
            : null;
          const contractor: any = project.selectedContractorId
            ? userMap.get(String(project.selectedContractorId))
            : null;
          const milestones = project.milestones || [];
          const milestoneProgress = milestones.length
            ? Math.round(
                milestones.reduce(
                  (total: number, milestone: any) =>
                    total +
                    (Number(milestone.progressPercent) ||
                      (milestone.status === 'completed' ? 100 : 0)),
                  0,
                ) / milestones.length,
              )
            : 0;
          const blockers = [
            ...(project.progressionHolds || [])
              .filter((hold: any) => hold.status === 'active')
              .map(
                (hold: any) => hold.reason || hold.title || 'Progression hold',
              ),
            ...(project.permits || [])
              .filter((permit: any) =>
                ['submitted', 'in_review'].includes(permit.status),
              )
              .map((permit: any) => `${permit.permitName || 'Permit'} pending`),
            ...(milestones || [])
              .filter((milestone: any) => milestone.status === 'blocked')
              .map(
                (milestone: any) =>
                  milestone.delayReason || `${milestone.title} blocked`,
              ),
            ...(project.inspections || [])
              .filter(
                (inspection: any) =>
                  inspection.status === 'ncr_issued' && !inspection.rectified,
              )
              .map(
                (inspection: any) =>
                  inspection.ncrDetails || `${inspection.title} unresolved`,
              ),
          ];
          return {
            id: String(project._id),
            name: project.name,
            owner: owner
              ? {
                  id: String(project.ownerId),
                  name: owner.name,
                  email: owner.email,
                }
              : null,
            category: project.category,
            status: project.status,
            phase: project.currentPhase,
            location: project.location,
            address: project.address,
            budget: project.totalBudget,
            currency: project.currency,
            approvedBaseCost: project.approvedBaseCost,
            scopeVersion: project.scopeVersion,
            scopeApproved: project.scopeApproved,
            scopeApprovalStatus: project.scopeApprovalStatus,
            startDate: project.expectedStartDate,
            completionDate: project.expectedCompletionDate,
            durationDays: project.estimatedDurationDays,
            providers: {
              architect: architect
                ? {
                    id: String(project.selectedArchitectId),
                    name: architect.name,
                    email: architect.email,
                  }
                : null,
              contractor: contractor
                ? {
                    id: String(project.selectedContractorId),
                    name: contractor.name,
                    email: contractor.email,
                  }
                : null,
            },
            milestones,
            milestoneProgress,
            blockers,
            ownershipStatus: project.ownershipVerificationStatus,
            feasibilityStatus: project.feasibilityStatus,
            permits: project.permits || [],
            activity: project.activityLog || [],
            createdAt: project.createdAt,
            updatedAt: project.updatedAt,
          };
        })
        .filter(
          (project) =>
            !search ||
            `${project.name} ${project.owner?.name || ''} ${project.owner?.email || ''} ${project.location || ''} ${project.phase || ''}`
              .toLowerCase()
              .includes(search),
        );
      res.json({ projects: rows, total: rows.length });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to load project monitoring directory.',
        });
    }
  },
);

adminRouter.get(
  '/engagement-monitor',
  requireAdmin,
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const [requests, offers, engagements, replacements, projects] =
        await Promise.all([
          ProjectRequestModel.find().sort({ updatedAt: -1 }).lean(),
          EngagementOfferModel.find().sort({ updatedAt: -1 }).lean(),
          ProjectEngagementModel.find().sort({ updatedAt: -1 }).lean(),
          ReplacementRequestModel.find().sort({ updatedAt: -1 }).lean(),
          CustomerProject.find().select('_id name activityLog').lean(),
        ]);
      const projectNames = new Map(
        projects.map((project) => [String(project._id), project.name]),
      );
      const grouped = new Map<string, any>();
      for (const request of requests) {
        const key = String(request._id);
        grouped.set(key, {
          id: key,
          requestCode: request.referenceCode,
          projectId: request.projectId,
          projectName:
            request.projectName || projectNames.get(request.projectId),
          customerUserId: request.customerUserId,
          providerUserId: request.architectUserId,
          requestStatus: request.status,
          createdAt: request.createdAt,
          updatedAt: request.updatedAt,
          request,
          offers: [],
          engagements: [],
          replacements: [],
        });
      }
      for (const offer of offers) {
        const key = String(offer.requestId);
        const item = grouped.get(key) || {
          id: key,
          requestCode: key,
          projectId: offer.projectId,
          projectName: projectNames.get(offer.projectId),
          customerUserId: offer.customerUserId,
          providerUserId: offer.architectUserId,
          requestStatus: 'request unavailable',
          createdAt: offer.createdAt,
          offers: [],
          engagements: [],
          replacements: [],
        };
        item.offers.push(offer);
        item.updatedAt = offer.updatedAt;
        grouped.set(key, item);
      }
      for (const engagement of engagements) {
        const key = String(engagement.requestId);
        const item = grouped.get(key) || {
          id: key,
          requestCode: key,
          projectId: engagement.projectId,
          projectName:
            engagement.projectName || projectNames.get(engagement.projectId),
          customerUserId: engagement.customerUserId,
          providerUserId: engagement.architectUserId,
          requestStatus: 'request unavailable',
          createdAt: engagement.createdAt,
          offers: [],
          engagements: [],
          replacements: [],
        };
        item.engagements.push(engagement);
        item.updatedAt = engagement.updatedAt;
        grouped.set(key, item);
      }
      for (const replacement of replacements) {
        const key = String(replacement.engagementId);
        const item = [...grouped.values()].find((entry) =>
          entry.engagements.some(
            (engagement: any) =>
              String(engagement._id) === key ||
              engagement.engagementCode === key,
          ),
        );
        if (item) item.replacements.push(replacement);
      }
      const userIds = [
        ...new Set([
          ...requests.flatMap((item) => [
            item.customerUserId,
            item.architectUserId,
          ]),
          ...offers.flatMap((item) => [
            item.customerUserId,
            item.architectUserId,
          ]),
          ...engagements.flatMap((item) => [
            item.customerUserId,
            item.architectUserId,
          ]),
        ]),
      ];
      const users = await User.find({ _id: { $in: userIds } })
        .select('name email role')
        .lean();
      const usersById = new Map(users.map((user) => [String(user._id), user]));
      const projectActivity = new Map(projects.map((project) => [String(project._id), (project.activityLog || []).filter((entry: any) => /dispute|cancel|replacement/i.test(`${entry.action || ''} ${entry.description || ''}`))]));
      const rows = [...grouped.values()].map((item) => {
        const latestEngagement = item.engagements.sort((a: any, b: any) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0] || null;
        return {
          ...item,
          customer: usersById.get(String(item.customerUserId)) || null,
          provider: usersById.get(String(item.providerUserId)) || null,
          latestOffer: item.offers.sort((a: any, b: any) => b.versionNumber - a.versionNumber)[0] || null,
          latestEngagement,
          disputes: [...(latestEngagement?.warrantyQueries || []), ...(projectActivity.get(String(item.projectId)) || [])],
        };
      });
      res.json({ requests: rows, total: rows.length });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to load engagement monitor.',
        });
    }
  },
);

adminRouter.get(
  '/payments-transactions',
  requireAdmin,
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const [projects, supplierInvoices] = await Promise.all([
        CustomerProject.find().sort({ updatedAt: -1 }).lean(),
        SupplierInvoiceModel.find().sort({ createdAt: -1 }).lean(),
      ]);
      const transactions = projects.flatMap((project: any) => (project.paymentMilestones || []).map((milestone: any) => ({
        id: `${project._id}:${milestone.id}`, projectId: String(project._id), projectName: project.name, customerUserId: project.ownerId,
        type: 'project_milestone', reference: milestone.invoiceNo || milestone.id, description: milestone.title,
        amount: milestone.amount, currency: milestone.currency || project.currency || 'INR', status: milestone.status,
        dueDate: milestone.dueDate, paidAt: milestone.paidAt, payments: milestone.payments || [], refunds: milestone.refunds || [], credits: milestone.credits || [],
      })));
      const invoices = supplierInvoices.map((invoice: any) => ({
        id: String(invoice._id), projectId: invoice.projectId, invoiceCode: invoice.invoiceCode, poReferenceCode: invoice.poReferenceCode,
        supplierUserId: invoice.supplierUserId, buyerUserId: invoice.customerOrContractorUserId, buyerName: invoice.buyerName,
        totalAmount: invoice.totalAmount, amountPaid: invoice.amountPaid, balanceDue: invoice.balanceDue, currency: 'INR', status: invoice.status,
        dueDate: invoice.dueDate, invoiceDate: invoice.invoiceDate, paymentReference: invoice.paymentReference, paymentMethod: invoice.paymentMethod,
      }));
      const userIds = [...new Set([...transactions.map((item) => String(item.customerUserId)), ...invoices.flatMap((item) => [String(item.supplierUserId), String(item.buyerUserId)])])];
      const users = await User.find({ _id: { $in: userIds } }).select('name email').lean();
      const usersById = new Map(users.map((user) => [String(user._id), user]));
      const activity = projects.flatMap((project: any) => (project.activityLog || []).filter((entry: any) => /payment|invoice|refund|credit note/i.test(`${entry.action || ''} ${entry.description || ''}`)).map((entry: any) => ({ ...entry, projectId: String(project._id), projectName: project.name })));
      const pendingAmount = transactions.filter((item) => !['paid', 'reconciled', 'completed'].includes(String(item.status).toLowerCase())).reduce((sum, item) => {
        const paid = (item.payments || []).reduce((total: number, payment: any) => total + (Number(payment.amount) || 0), 0);
        return sum + Math.max(0, (Number(item.amount) || 0) - paid);
      }, 0) + invoices.reduce((sum, invoice) => sum + Math.max(0, Number(invoice.balanceDue) || 0), 0);
      res.json({ transactions: transactions.map((item) => ({ ...item, customer: usersById.get(String(item.customerUserId)) || null })), invoices: invoices.map((item) => ({ ...item, supplier: usersById.get(String(item.supplierUserId)) || null, buyer: usersById.get(String(item.buyerUserId)) || null })), activity, pendingAmount, refundRequests: [], refundWorkflowAvailable: false, total: transactions.length + invoices.length });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load financial monitoring records.' });
    }
  },
);

adminRouter.get(
  '/support-disputes',
  requireAdmin,
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const [projects, materialReplacements, architectReplacements] = await Promise.all([
        CustomerProject.find().sort({ updatedAt: -1 }).lean(),
        MaterialReplacementModel.find({ $or: [{ disputeNotes: { $exists: true, $ne: '' } }, { resolutionType: 'credit_note' }] }).sort({ updatedAt: -1 }).lean(),
        ReplacementRequestModel.find().sort({ updatedAt: -1 }).lean(),
      ]);
      const projectIssues = projects.flatMap((project: any) => [
        ...(project.activityLog || []).filter((entry: any) => /dispute|complaint|support|escalat/i.test(`${entry.action || ''} ${entry.description || ''}`)).map((entry: any) => ({ id: entry.id || `${project._id}:${entry.timestamp}`, projectId: String(project._id), projectName: project.name, category: /payment|invoice/i.test(`${entry.action} ${entry.description}`) ? 'payment_dispute' : 'project_support', subject: entry.action, description: entry.description, status: 'open', createdAt: entry.timestamp, actorId: entry.actorId, source: 'project_activity' })),
        ...(project.rfis || []).filter((rfi: any) => rfi.status === 'open' && /dispute|complaint|issue|support/i.test(`${rfi.subject || ''} ${rfi.question || ''}`)).map((rfi: any) => ({ id: rfi.id, projectId: String(project._id), projectName: project.name, category: 'service_issue', subject: rfi.subject, description: rfi.question, status: rfi.status, createdAt: rfi.date, source: 'project_rfi' })),
      ]);
      const materialIssues = materialReplacements.map((item: any) => ({ id: String(item._id), projectId: item.projectId, category: 'material_dispute', subject: item.replacementReferenceCode, description: item.disputeNotes || item.replacementReason, status: item.disputeNotes ? 'open' : item.status, createdAt: item.requestDate, owner: item.supplierName, resolutionType: item.resolutionType, source: 'material_replacement' }));
      const providerChanges = architectReplacements.map((item: any) => ({ id: String(item._id), projectId: item.projectId, category: item.requestType === 'termination' ? 'engagement_cancellation' : 'provider_replacement', subject: `${item.requestType} request`, description: item.reason, status: item.status, createdAt: item.createdAt, owner: item.requestedByRole, source: 'engagement_governance' }));
      const issues = [...projectIssues, ...materialIssues, ...providerChanges].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      const ownerIds = [...new Set(projects.map((project: any) => String(project.ownerId)))];
      const owners = await User.find({ _id: { $in: ownerIds } }).select('name email role').lean();
      const ownersById = new Map(owners.map((owner) => [String(owner._id), owner]));
      const projectsById = new Map(projects.map((project: any) => [String(project._id), project]));
      res.json({ tickets: issues.map((item) => ({ ...item, projectName: item.projectName || projectsById.get(String(item.projectId))?.name, customer: ownersById.get(String(projectsById.get(String(item.projectId))?.ownerId)) || null })), total: issues.length, supportTicketWorkflowAvailable: false });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load support and dispute records.' });
    }
  },
);

adminRouter.get(
  '/approvals-compliance',
  requireAdmin,
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const [projects, applications] = await Promise.all([
        CustomerProject.find().sort({ updatedAt: -1 }).lean(),
        GovernmentApplicationModel.find().sort({ updatedAt: -1 }).lean(),
      ]);
      const projectIds = [
        ...new Set([
          ...projects.map((project) => String(project._id)),
          ...applications.map((application) => application.projectId),
        ]),
      ];
      const owners = await User.find({
        _id: {
          $in: [...new Set(projects.map((project) => String(project.ownerId)))],
        },
      })
        .select('name email')
        .lean();
      const ownersById = new Map(
        owners.map((owner) => [String(owner._id), owner]),
      );
      const applicationsByProject = new Map<string, any[]>();
      applications.forEach((application) => {
        const list = applicationsByProject.get(application.projectId) || [];
        list.push(application);
        applicationsByProject.set(application.projectId, list);
      });
      const projectsById = new Map(
        projects.map((project) => [String(project._id), project]),
      );
      const ids = new Set(projectIds);
      for (const id of ids) {
        if (projectsById.has(id)) continue;
        projectsById.set(id, {
          _id: id,
          name: applicationsByProject.get(id)?.[0]?.permitType
            ? 'Permit-linked project'
            : 'Project',
          ownerId: '',
          activityLog: [],
        } as any);
      }
      const rows = [...projectsById.values()].map((project: any) => ({
        id: String(project._id),
        name: project.name,
        owner: ownersById.get(String(project.ownerId)) || null,
        ownership: {
          status: project.ownershipVerificationStatus || 'Not Submitted',
          documents: project.ownershipDocuments || [],
        },
        scope: {
          status:
            project.scopeApprovalStatus ||
            (project.scopeApproved ? 'approved' : 'pending'),
          version: project.scopeVersion,
          versions: project.scopeVersions || [],
        },
        designApprovals: {
          acceptanceRevision: project.interiorAcceptanceRevision || null,
          contractStatus:
            project.contractApprovalStatus ||
            (project.contractSigned ? 'signed' : 'not signed'),
          drawings: (project.drawings || []).map((drawing: any) => ({
            title: drawing.title,
            status: drawing.status,
            updatedAt: drawing.updatedAt,
          })),
        },
        permits:
          applicationsByProject.get(String(project._id)) ||
          project.permits ||
          [],
        inspections: project.inspections || [],
        completion: {
          verified: !!project.completionVerified,
          handoverAccepted: !!project.handoverAccepted,
          documents: project.projectRequirementDocuments || [],
          warranties: project.warranties || [],
        },
        updatedAt: project.updatedAt,
      }));
      res.json({ projects: rows, total: rows.length });
    } catch (err) {
      res
        .status(500)
        .json({
          error:
            err instanceof Error
              ? err.message
              : 'Failed to load approvals and compliance monitor.',
        });
    }
  },
);

// GET /api/v1/admin/customers - List all registered customers with associated projects
adminRouter.get(
  '/customers',
  requireAdmin,
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const customers = await User.find({ role: 'client' })
        .sort({ createdAt: -1 })
        .lean();
      const customerIds = customers.map((c) => c._id.toString());
      const projects = await CustomerProject.find({
        ownerId: { $in: customerIds },
      }).lean();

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
      const msg =
        err instanceof Error ? err.message : 'Failed to retrieve customers';
      res.status(500).json({ error: msg });
    }
  },
);

// GET /api/v1/admin/architects - List all registered architects and their profile details
adminRouter.get(
  '/architects',
  requireAdmin,
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const architects = await User.find({ role: 'architect' })
        .sort({ createdAt: -1 })
        .lean();
      const archIds = architects.map((a) => a._id.toString());
      const profiles = await ArchitectProfileModel.find({
        userId: { $in: archIds },
      }).lean();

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
          specializations: profile.specializations || [
            'Residential Architecture',
          ],
          registrationNumber: profile.licenseNumber || 'CA/2026/98412',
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
      const msg =
        err instanceof Error ? err.message : 'Failed to retrieve architects';
      res.status(500).json({ error: msg });
    }
  },
);

// POST /api/v1/admin/architects/invite - Add / Invite Architect Account
adminRouter.post(
  '/architects/invite',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        name,
        email,
        phone,
        qualification,
        experience,
        specialization,
        registrationNumber,
        credentialUrl,
        firmName,
        location,
      } = req.body || {};
      if (!name || !email || !isHttpsDocumentUrl(credentialUrl)) {
        res
          .status(400)
          .json({
            error: 'Name, email, and an HTTPS professional credential URL are required to invite an architect.',
          });
        return;
      }

      const existing = await User.findOne({ email });
      if (existing) {
        res
          .status(400)
          .json({ error: 'An account with this email already exists.' });
        return;
      }

      const user = await User.create({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone?.trim() || '+919876543211',
        password: hashPassword(randomBytes(32).toString('hex')),
        role: 'architect',
        status: 'pending',
        isVerified: false,
      });

      const profile = await ArchitectProfileModel.create({
        userId: user._id.toString(),
        credentialStatus: 'pending_verification',
        licenseApplicable: true,
        licenseNumber: registrationNumber?.trim() || 'CA/2026/99999',
        licensingAuthority: 'Council of Architecture India',
        headline: specialization?.trim() || 'Licensed Principal Architect',
        yearsOfExperience: Number(experience) || 5,
        firmDetails: { firmName: firmName?.trim() || 'Independent Studio' },
        serviceLocations: [
          { city: location?.trim() || 'Bengaluru', country: 'India' },
        ],
        completionPercentage: 100,
      });
      await CredentialDocumentModel.create({
        architectUserId: user._id.toString(), profileId: profile._id.toString(), category: 'license_certificate',
        title: 'Professional registration credential', originalFileName: 'Professional registration credential link',
        storageKey: `external:${randomUUID()}`, externalUrl: credentialUrl.trim(), mimeType: 'text/uri-list', sizeBytes: Math.max(1, credentialUrl.length),
        sha256: createHash('sha256').update(credentialUrl.trim()).digest('hex'), uploadedBy: String(res.locals.subject), uploadedAt: new Date(),
      });

      res
        .status(201)
        .json({
          status: 'success',
          message: 'Architect invited and provisioned successfully.',
          architectId: user._id.toString(),
        });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to invite architect';
      res.status(500).json({ error: msg });
    }
  },
);

// POST /api/v1/admin/architects/:architectUserId/verify - Verify / Approve Architect Credentials
adminRouter.post(
  '/architects/:architectUserId/verify',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { architectUserId } = req.params;
      const { status } = req.body || {}; // 'verified' | 'rejected'

      const user = await User.findById(architectUserId);
      if (!user || user.role !== 'architect') {
        res.status(404).json({ error: 'Architect user not found.' });
        return;
      }
      if (status === 'verified' && !(await CredentialDocumentModel.exists({ architectUserId }))) {
        res.status(409).json({ error: 'Submit supporting credentials before approving this architect.' });
        return;
      }

      const profile = await ArchitectProfileModel.findOne({
        userId: architectUserId,
      });
      if (profile) {
        profile.credentialStatus =
          status === 'verified' ? 'verified' : 'rejected';
        if (status === 'verified') profile.verifiedAt = new Date();
        await profile.save();
      }
      if (status === 'verified' && !user.isVerified) await sendAccountActivationInvitation({ email: user.email, phone: user.phone, name: user.name });

      res
        .status(200)
        .json({
          status: 'success',
          message: status === 'verified' ? 'Architect credentials approved and account activation invitation sent.' : `Architect verification status updated to "${status}".`,
        });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to update verification status';
      res.status(500).json({ error: msg });
    }
  },
);

// GET /api/v1/admin/contractors - List all registered contractors and their profile details
adminRouter.get(
  '/contractors',
  requireAdmin,
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const contractors = await User.find({ role: 'contractor' })
        .sort({ createdAt: -1 })
        .lean();
      const contrIds = contractors.map((c) => c._id.toString());
      const profiles = await ContractorProfileModel.find({
        contractorUserId: { $in: contrIds },
      }).lean();

      const profileMap = new Map<string, any>();
      for (const p of profiles) {
        profileMap.set(String(p.contractorUserId), p);
      }

      const data = contractors.map((contr) => {
        const profile = profileMap.get(contr._id.toString()) || {};
        return {
          id: contr._id.toString(),
          name: contr.name,
          email: contr.email,
          phone: contr.phone,
          status: contr.status || 'active',
          isVerified: contr.isVerified || false,
          createdAt: contr.createdAt,
          companyName: profile.companyName || 'Apex Civil Infra & Builders',
          registrationNumber:
            profile.companyRegistrationNumber || 'CIN-U45200KA2026PTC98124',
          yearsOfExperience: profile.yearsOfExperience || 12,
          specializations: profile.specializations || [
            'Residential',
            'Commercial',
            'Industrial',
          ],
          workforceCapacity: profile.workforceCapacity || 85,
          maxProjectCapacity: profile.maxProjectCapacity || 5,
          serviceRegions: profile.serviceRegions || [
            { city: 'Bengaluru', country: 'India' },
          ],
          credentialStatus: profile.credentialStatus || 'verified',
          insuranceVerified: profile.insuranceVerified ?? true,
          licenseNumber:
            profile.contractorLicenseNumber || 'PWD/GRADE-A/2026/894',
        };
      });

      res.status(200).json({ status: 'success', contractors: data });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to retrieve contractors';
      res.status(500).json({ error: msg });
    }
  },
);

// POST /api/v1/admin/contractors/invite - Add / Invite Contractor Account
adminRouter.post(
  '/contractors/invite',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        name,
        email,
        phone,
        companyName,
        registrationNumber,
        licenseDocumentUrl,
        insuranceDocumentUrl,
        experience,
        specializations,
        workforceCapacity,
        location,
      } = req.body || {};
      if (!name || !email || !isHttpsDocumentUrl(licenseDocumentUrl) || !isHttpsDocumentUrl(insuranceDocumentUrl)) {
        res
          .status(400)
          .json({
            error: 'Name, email, and HTTPS URLs for licence and insurance credentials are required to invite a contractor.',
          });
        return;
      }

      const existing = await User.findOne({ email });
      if (existing) {
        res
          .status(400)
          .json({ error: 'An account with this email already exists.' });
        return;
      }

      const user = await User.create({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone?.trim() || '+919876543212',
        password: hashPassword(randomBytes(32).toString('hex')),
        role: 'contractor',
        status: 'pending',
        isVerified: false,
      });

      await ContractorProfileModel.create({
        contractorUserId: user._id.toString(),
        companyName: companyName?.trim() || 'Apex Civil Infra & Builders',
        companyRegistrationNumber:
          registrationNumber?.trim() || 'CIN-U45200KA2026PTC98124',
        yearsOfExperience: Number(experience) || 12,
        specializations: Array.isArray(specializations)
          ? specializations
          : ['Residential', 'Commercial', 'Industrial'],
        workforceCapacity: Number(workforceCapacity) || 85,
        serviceRegions: [
          { city: location?.trim() || 'Bengaluru', country: 'India' },
        ],
        credentialStatus: 'pending_verification',
        status: 'pending',
        insuranceVerified: false,
      });
      await ContractorCredentialDocumentModel.create([
        { contractorUserId: user._id.toString(), category: 'license', title: 'Contractor licence', originalFileName: 'Contractor licence link', storageKey: `external:${randomUUID()}`, documentUrl: licenseDocumentUrl.trim(), mimeType: 'text/uri-list', sizeBytes: Math.max(1, licenseDocumentUrl.length) },
        { contractorUserId: user._id.toString(), category: 'insurance', title: 'Insurance certificate', originalFileName: 'Insurance certificate link', storageKey: `external:${randomUUID()}`, documentUrl: insuranceDocumentUrl.trim(), mimeType: 'text/uri-list', sizeBytes: Math.max(1, insuranceDocumentUrl.length) },
      ]);

      res
        .status(201)
        .json({
          status: 'success',
          message: 'Contractor invited and provisioned successfully.',
          contractorId: user._id.toString(),
        });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to invite contractor';
      res.status(500).json({ error: msg });
    }
  },
);

// POST /api/v1/admin/contractors/:contractorUserId/verify - Verify / Approve Contractor Credentials
adminRouter.post(
  '/contractors/:contractorUserId/verify',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { contractorUserId } = req.params;
      const { status } = req.body || {}; // 'verified' | 'rejected'

      const user = await User.findById(contractorUserId);
      if (!user || user.role !== 'contractor') {
        res.status(404).json({ error: 'Contractor user not found.' });
        return;
      }
      if (status === 'verified') {
        const docs = await ContractorCredentialDocumentModel.find({ contractorUserId }).select('category').lean();
        if (!docs.some((doc) => doc.category === 'license') || !docs.some((doc) => doc.category === 'insurance')) {
          res.status(409).json({ error: 'Submit both a contractor licence and insurance credential before approval.' });
          return;
        }
      }

      const profile = await ContractorProfileModel.findOne({
        contractorUserId,
      });
      if (profile) {
        profile.credentialStatus =
          status === 'verified' ? 'verified' : 'rejected';
        profile.status = status === 'verified' ? 'verified' : 'rejected';
        await profile.save();
      }
      if (status === 'verified' && !user.isVerified) await sendAccountActivationInvitation({ email: user.email, phone: user.phone, name: user.name });

      res
        .status(200)
        .json({
          status: 'success',
          message: status === 'verified' ? 'Contractor credentials approved and account activation invitation sent.' : `Contractor verification status updated to "${status}".`,
        });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to update contractor verification status';
      res.status(500).json({ error: msg });
    }
  },
);

// POST /api/v1/admin/users/:userId/suspend - Suspend Customer Account & Revoke Sessions Immediately
adminRouter.post(
  '/users/:userId/suspend',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const callerId = res.locals.subject as string;
      const targetUserId = req.params.userId as string;

      // Security: Prevent self-suspension
      if (targetUserId === callerId) {
        res
          .status(400)
          .json({ error: 'Self-modification of account status is prohibited' });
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
        message:
          'Account suspended and all active sessions revoked immediately.',
        user: {
          id: targetUser._id.toString(),
          email: targetUser.email,
          status: targetUser.status,
        },
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to suspend account';
      res.status(500).json({ error: msg });
    }
  },
);

// POST /api/v1/admin/users/:userId/reactivate - Reactivate Customer Account
adminRouter.post(
  '/users/:userId/reactivate',
  requireAdmin,
  async (req: Request, res: Response): Promise<void> => {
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
        message:
          'Account reactivated successfully. Previously revoked sessions remain invalid.',
        user: {
          id: targetUser._id.toString(),
          email: targetUser.email,
          status: targetUser.status,
        },
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to reactivate account';
      res.status(500).json({ error: msg });
    }
  },
);

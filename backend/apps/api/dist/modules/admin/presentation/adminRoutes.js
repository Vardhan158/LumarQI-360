import { Router } from 'express';
import { User } from '../../auth/domain/User.js';
import { CustomerProject } from '../../customer/domain/CustomerProject.js';
import { PROJECT_CATEGORIES } from '../../customer/domain/projectCategories.js';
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
import { comparePassword, revokeAllUserSessions, hashPassword, normalizeAndValidatePhone, } from '../../auth/infrastructure/authUtils.js';
import { sendAccountActivationInvitation } from '../../auth/infrastructure/accountActivation.js';
import { randomBytes } from 'node:crypto';
import { createHash } from 'node:crypto';
import { authenticate } from '../../../shared/security/auth.js';
export const adminRouter = Router();
adminRouter.use(authenticate);
// Middleware: Require Administrator Role
export const requireAdmin = (req, res, next) => {
    const userRole = res.locals.user?.role;
    if (userRole !== 'admin') {
        res
            .status(403)
            .json({ error: 'Access denied: Administrator privileges required' });
        return;
    }
    next();
};
adminRouter.get('/dashboard/overview', requireAdmin, async (req, res) => {
    try {
        const from = new Date(String(req.query.from || ''));
        const to = new Date(String(req.query.to || ''));
        const category = String(req.query.category || '').trim();
        if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from > to) {
            res.status(400).json({ error: 'Choose a valid dashboard date range.' });
            return;
        }
        if (category && !PROJECT_CATEGORIES.includes(category)) {
            res.status(400).json({ error: 'Choose a valid project category.' });
            return;
        }
        const periodFilter = { $gte: from, $lte: to };
        const validProjectCategory = category;
        const projectFilter = { createdAt: periodFilter, ...(category ? { category: validProjectCategory } : {}) };
        const categoryProjectIds = category
            ? (await CustomerProject.find({ category: validProjectCategory }).distinct('_id')).map((id) => String(id))
            : null;
        const invoiceFilter = { createdAt: periodFilter };
        invoiceFilter.status = { $nin: ['draft', 'rejected'] };
        const applicationFilter = { createdAt: periodFilter };
        if (categoryProjectIds) {
            invoiceFilter.projectId = { $in: categoryProjectIds };
            applicationFilter.projectId = { $in: categoryProjectIds };
        }
        const [userSummary, projects, supplierInvoices, governmentApplications, recentUsers, activityRows, previousActiveProjectCount, previousUserCount] = await Promise.all([
            User.aggregate([
                { $match: { createdAt: periodFilter } },
                { $group: { _id: { role: { $ifNull: ['$role', 'unknown'] }, isVerified: '$isVerified' }, count: { $sum: 1 } } },
            ]),
            CustomerProject.find(projectFilter).select('name status currentPhase category currency milestones paymentMilestones ownerId createdAt').lean(),
            SupplierInvoiceModel.find(invoiceFilter).select('invoiceCode projectId totalAmount netInvoiceAmount amountPaid balanceDue status dueDate createdAt').lean(),
            GovernmentApplicationModel.find(applicationFilter).select('projectId status workHoldBlocked createdAt').lean(),
            User.find({ createdAt: periodFilter }).select('name email role createdAt').sort({ createdAt: -1 }).limit(8).lean(),
            CustomerProject.aggregate([
                { $match: { 'activityLog.timestamp': periodFilter, ...(category ? { category } : {}) } },
                { $unwind: '$activityLog' },
                { $match: { 'activityLog.timestamp': periodFilter } },
                { $sort: { 'activityLog.timestamp': -1 } },
                { $limit: 8 },
                { $project: { _id: 0, projectName: '$name', action: '$activityLog.action', description: '$activityLog.description', timestamp: '$activityLog.timestamp' } },
            ]),
            from.getTime() > 0 ? CustomerProject.countDocuments({ ...projectFilter, status: { $in: ['active', 'in_progress'] }, createdAt: { $gte: new Date(from.getTime() - (to.getTime() - from.getTime() + 1)), $lt: from } }) : Promise.resolve(null),
            from.getTime() > 0 ? User.countDocuments({ createdAt: { $gte: new Date(from.getTime() - (to.getTime() - from.getTime() + 1)), $lt: from } }) : Promise.resolve(null),
        ]);
        const roleCounts = userSummary.reduce((counts, group) => {
            const role = String(group._id?.role || 'unknown');
            counts[role] = (counts[role] || 0) + Number(group.count || 0);
            return counts;
        }, {});
        const totalUsers = userSummary.reduce((sum, group) => sum + Number(group.count || 0), 0);
        const phaseCounts = projects.reduce((counts, project) => {
            const phase = String(project.currentPhase || 'unspecified');
            counts[phase] = (counts[phase] || 0) + 1;
            return counts;
        }, {});
        const now = new Date();
        const terminalMilestoneStatuses = new Set(['completed', 'cancelled', 'canceled', 'void']);
        const delayedProjects = projects.filter((project) => {
            if (['completed', 'cancelled', 'canceled'].includes(String(project.status || '').toLowerCase()))
                return false;
            return (Array.isArray(project.milestones) ? project.milestones : []).some((milestone) => {
                const status = String(milestone?.status || '').toLowerCase();
                const dueDate = milestone?.revisedDueDate || milestone?.dueDate;
                const due = dueDate ? new Date(dueDate) : null;
                return status === 'delayed' || status === 'overdue' || (due && Number.isFinite(due.getTime()) && due < now && !terminalMilestoneStatuses.has(status));
            });
        }).length;
        const milestoneTotals = new Map();
        const getMilestoneTotal = (currency) => {
            const code = String(currency || 'INR').toUpperCase();
            if (!milestoneTotals.has(code))
                milestoneTotals.set(code, { billed: 0, paid: 0, outstanding: 0 });
            return milestoneTotals.get(code);
        };
        for (const project of projects) {
            for (const milestone of Array.isArray(project.paymentMilestones) ? project.paymentMilestones : []) {
                if (['cancelled', 'canceled', 'void'].includes(String(milestone.status || '').toLowerCase()))
                    continue;
                const amount = Number(milestone.amount);
                if (!Number.isFinite(amount) || amount < 0)
                    continue;
                const reconciled = (entries = []) => {
                    const seen = new Set();
                    return entries.reduce((sum, entry) => {
                        if (!['confirmed', 'reconciled'].includes(String(entry?.status || '').toLowerCase()) || !entry.confirmedAt || !entry.reconciledAt)
                            return sum;
                        if (entry.id && seen.has(String(entry.id)))
                            return sum;
                        if (entry.id)
                            seen.add(String(entry.id));
                        const value = Number(entry.amount);
                        return sum + (Number.isFinite(value) && value > 0 ? value : 0);
                    }, 0);
                };
                const paid = reconciled(milestone.payments);
                const refunds = reconciled(milestone.refunds);
                const credits = reconciled(milestone.credits);
                const totals = getMilestoneTotal(milestone.currency || project.currency);
                totals.billed += amount;
                totals.paid += Math.max(0, paid - refunds);
                totals.outstanding += Math.max(0, amount - paid + refunds - credits);
            }
        }
        const invoiceFinancials = supplierInvoices.reduce((totals, invoice) => ({
            invoiced: totals.invoiced + (Number(invoice.netInvoiceAmount ?? invoice.totalAmount) || 0),
            paid: totals.paid + (Number(invoice.amountPaid) || 0),
            outstanding: totals.outstanding + Math.max(0, (Number(invoice.netInvoiceAmount ?? invoice.totalAmount) || 0) - (Number(invoice.amountPaid) || 0)),
            storedOutstanding: totals.storedOutstanding + (Number(invoice.balanceDue) || 0),
            count: totals.count + 1,
            overdue: totals.overdue + (String(invoice.status || '').toLowerCase() === 'overdue' ? 1 : 0),
        }), { invoiced: 0, paid: 0, outstanding: 0, storedOutstanding: 0, count: 0, overdue: 0 });
        const balanceReconciliationDifference = Number((invoiceFinancials.storedOutstanding - invoiceFinancials.outstanding).toFixed(2));
        const phaseEntries = Object.entries(phaseCounts).sort(([a], [b]) => a.localeCompare(b)).map(([phase, count]) => ({ phase, count }));
        const roleEntries = Object.entries(roleCounts).sort(([a], [b]) => a.localeCompare(b)).map(([role, count]) => ({ role, count }));
        const pendingVerifications = userSummary.reduce((sum, group) => sum + (group._id?.isVerified === false ? Number(group.count || 0) : 0), 0);
        const pendingGovernmentApplications = governmentApplications.filter((application) => ['submitted', 'under_review', 'correction_requested', 'resubmitted'].includes(String(application.status || '').toLowerCase())).length;
        const activeProjects = projects.filter((project) => ['active', 'in_progress'].includes(String(project.status || '').toLowerCase())).length;
        const periodLength = to.getTime() - from.getTime() + 1;
        const userGrowthPercent = previousUserCount === null || previousUserCount === 0 ? null : Number((((totalUsers - previousUserCount) / previousUserCount) * 100).toFixed(1));
        const projectGrowthPercent = previousActiveProjectCount === null || previousActiveProjectCount === 0 ? null : Number((((activeProjects - previousActiveProjectCount) / previousActiveProjectCount) * 100).toFixed(1));
        const trendFrom = new Date(Math.max(from.getTime(), to.getTime() - 183 * 24 * 60 * 60 * 1000));
        const trendUsers = await User.find({ createdAt: { $gte: trendFrom, $lte: to } }).select('createdAt').lean();
        const monthKey = (dateValue) => {
            const date = new Date(String(dateValue || ''));
            return Number.isFinite(date.getTime()) ? `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}` : '';
        };
        const registrationsByMonth = trendUsers.reduce((counts, user) => {
            const key = monthKey(user.createdAt);
            if (key)
                counts[key] = (counts[key] || 0) + 1;
            return counts;
        }, {});
        const months = Array.from({ length: 6 }, (_, index) => {
            const date = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() - 5 + index, 1));
            const key = monthKey(date);
            return { key, month: date.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' }), registrations: registrationsByMonth[key] || 0 };
        });
        res.json({ status: 'success', data: {
                generatedAt: now.toISOString(), period: { from: from.toISOString(), to: to.toISOString(), category: category || null },
                totals: { users: totalUsers, customers: roleCounts.client || 0, architects: roleCounts.architect || 0, contractors: roleCounts.contractor || 0, suppliers: (roleCounts.supplier || 0) + (roleCounts.material_supplier || 0), governmentAssistants: roleCounts.government_assistant || 0, interiorDesigners: roleCounts.interior_designer || 0, qualityInspectors: roleCounts.quality_inspector || 0, activeProjects, projects: projects.length, delayedProjects, pendingVerifications, pendingGovernmentApplications },
                growth: { registrationsPercent: userGrowthPercent, projectsPercent: projectGrowthPercent, periodDays: Math.max(1, Math.ceil(periodLength / (24 * 60 * 60 * 1000))) },
                roles: roleEntries, phases: phaseEntries,
                finances: { supplierInvoices: { ...invoiceFinancials, balanceReconciliationDifference }, projectMilestones: [...milestoneTotals].map(([currency, values]) => ({ currency, ...values })) },
                compliance: { delayedProjects, pendingVerifications, pendingGovernmentApplications },
                trend: months, recentUsers, recentActivity: activityRows,
            } });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load admin dashboard overview.' });
    }
});
function isHttpsDocumentUrl(value) {
    if (typeof value !== 'string' || !value.trim())
        return false;
    try {
        return new URL(value.trim()).protocol === 'https:';
    }
    catch {
        return false;
    }
}
// GET /api/v1/admin/customers - List all registered customers with associated projects
adminRouter.get('/customers', requireAdmin, async (_req, res) => {
    try {
        const customers = await User.collection.find({ role: 'client' }).sort({ createdAt: -1 }).toArray();
        const projects = await CustomerProject.collection.find({}).sort({ updatedAt: -1 }).toArray();
        const projectsByOwner = new Map();
        const orphanedProjects = [];
        for (const proj of projects) {
            let assigned = false;
            if (proj.ownerId != null) {
                const ownerId = String(proj.ownerId).trim();
                const matchedCust = customers.find((c) => String(c._id) === ownerId);
                if (matchedCust) {
                    if (!projectsByOwner.has(ownerId))
                        projectsByOwner.set(ownerId, []);
                    projectsByOwner.get(ownerId).push(proj);
                    assigned = true;
                    // Consistency check for customerEmail (display/consistency only, never fallback ownership)
                    if (proj.customerEmail && String(proj.customerEmail).toLowerCase().trim() !== String(matchedCust.email).toLowerCase().trim()) {
                        console.warn(`[Consistency Check] Project ${proj._id} ownerId matches customer ${matchedCust._id}, but customerEmail mismatch: project=${proj.customerEmail}, user=${matchedCust.email}`);
                    }
                }
            }
            if (!assigned) {
                orphanedProjects.push({
                    projectId: String(proj._id),
                    projectName: proj.name || 'Unnamed Project',
                    ownerId: proj.ownerId || null,
                    customerEmail: proj.customerEmail || null,
                    reason: 'Missing or invalid authoritative ownerId reference — flagged for Admin review',
                    createdAt: proj.createdAt,
                });
            }
        }
        const data = customers.map((cust) => {
            const custIdStr = String(cust._id).trim();
            const allCustProjects = projectsByOwner.get(custIdStr) || projectsByOwner.get(String(cust._id)) || [];
            return {
                id: custIdStr,
                name: cust.name,
                email: cust.email,
                phone: cust.phone,
                status: cust.status || 'active',
                isVerified: cust.isVerified || false,
                createdAt: cust.createdAt,
                projects: allCustProjects,
                projectCount: allCustProjects.length,
            };
        });
        res.status(200).json({
            status: 'success',
            customers: data,
            orphanedProjects,
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to retrieve customers';
        res.status(500).json({ error: msg });
    }
});
// GET /api/v1/admin/architects - List all registered architects and their profile details
adminRouter.get('/architects', requireAdmin, async (_req, res) => {
    try {
        const architects = await User.collection.find({ role: 'architect' }).sort({ createdAt: -1 }).toArray();
        const archIds = architects.map((a) => a._id);
        const profiles = await ArchitectProfileModel.find({ userId: { $in: archIds.map(String) } }).lean();
        const credDocs = await CredentialDocumentModel.find({ architectUserId: { $in: archIds.map(String) } }).lean();
        const profileMap = new Map();
        for (const p of profiles) {
            profileMap.set(String(p.userId), p);
        }
        const docsMap = new Map();
        for (const doc of credDocs) {
            const aid = String(doc.architectUserId);
            if (!docsMap.has(aid))
                docsMap.set(aid, []);
            docsMap.get(aid).push({
                id: String(doc._id),
                title: doc.title,
                originalFileName: doc.originalFileName,
                mimeType: doc.mimeType,
                sizeBytes: doc.sizeBytes,
                uploadedAt: doc.uploadedAt,
            });
        }
        const data = architects.map((arch) => {
            const archIdStr = arch._id.toString();
            const profile = profileMap.get(archIdStr) || {};
            const documents = docsMap.get(archIdStr) || [];
            const specializations = Array.isArray(profile.specializations) ? profile.specializations : [];
            const serviceLocations = Array.isArray(profile.serviceLocations) ? profile.serviceLocations : [];
            const headline = profile.headline || '';
            const isIncomplete = !headline || specializations.length === 0 || serviceLocations.length === 0 || documents.length === 0 || !profile.licenseNumber || Number(profile.yearsOfExperience || 0) <= 0;
            return {
                id: archIdStr,
                name: arch.name,
                email: arch.email,
                phone: arch.phone,
                status: arch.status || 'active',
                isVerified: arch.isVerified || false,
                createdAt: arch.createdAt,
                qualification: profile.qualification || '',
                experience: profile.yearsOfExperience || 0,
                headline,
                specializations,
                registrationNumber: profile.licenseNumber || '',
                registrationExpiry: profile.licenseExpiryDate || '',
                firmName: profile.firmDetails?.firmName || '',
                location: serviceLocations[0]?.city || '',
                serviceAreas: serviceLocations,
                credentialStatus: profile.credentialStatus || 'pending',
                availabilityStatus: profile.availability?.status || 'available',
                maxCapacity: profile.availability?.maxConcurrentProjects || 5,
                isIncomplete,
                documents,
            };
        });
        res.status(200).json({ status: 'success', architects: data });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to retrieve architects';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/admin/architects/invite - Add / Invite Architect Account
adminRouter.post('/architects/invite', requireAdmin, async (req, res) => {
    try {
        const { name, email, phone, qualification, experience, specialization, registrationNumber, licenseExpiryDate, firmName, location, credentialFile } = req.body || {};
        if (!name || !email || !registrationNumber || !credentialFile || !credentialFile.dataBase64) {
            res.status(400).json({ error: 'Name, email, registration number, and a valid license document file are required.' });
            return;
        }
        const allowedMimeTypes = ['application/pdf', 'image/jpeg', 'image/png'];
        const maxBytes = 10 * 1024 * 1024; // 10 MB
        if (!allowedMimeTypes.includes(credentialFile.mimeType) || credentialFile.sizeBytes > maxBytes) {
            res.status(400).json({ error: 'Invalid file type or size. Only PDF, JPG, and PNG files up to 10 MB are accepted.' });
            return;
        }
        const trimmedEmail = email.trim().toLowerCase();
        const trimmedReg = registrationNumber.trim();
        const existingEmail = await User.findOne({ email: trimmedEmail });
        if (existingEmail) {
            res.status(409).json({ error: 'An account with this email already exists.' });
            return;
        }
        const existingReg = await ArchitectProfileModel.findOne({ licenseNumber: trimmedReg });
        if (existingReg) {
            res.status(409).json({ error: 'An architect with this professional registration number already exists.' });
            return;
        }
        const user = await User.create({
            name: name.trim(),
            email: trimmedEmail,
            phone: phone?.trim() || '+919876543211',
            password: hashPassword(randomBytes(32).toString('hex')),
            role: 'architect',
            status: 'pending',
            isVerified: false,
        });
        if (!user) {
            res.status(500).json({ error: 'Failed to create architect user.' });
            return;
        }
        const fileBuffer = Buffer.from(credentialFile.dataBase64.replace(/^data:[^;]+;base64,/, ''), 'base64');
        const fileSha256 = createHash('sha256').update(fileBuffer).digest('hex');
        const storageKey = `architect-credentials/${user._id.toString()}/${randomBytes(16).toString('hex')}-${credentialFile.name}`;
        await CredentialDocumentModel.create({
            architectUserId: user._id.toString(),
            profileId: user._id.toString(),
            category: 'license_certificate',
            title: 'Professional License Certificate',
            originalFileName: credentialFile.name,
            storageKey,
            mimeType: credentialFile.mimeType,
            sizeBytes: credentialFile.sizeBytes,
            sha256: fileSha256,
            issueDate: new Date().toISOString().slice(0, 10),
            expiryDate: licenseExpiryDate,
            uploadedBy: res.locals.subject || 'admin',
        });
        await ArchitectProfileModel.create({
            userId: user._id.toString(),
            credentialStatus: 'pending_verification',
            licenseApplicable: true,
            licenseNumber: trimmedReg,
            licenseExpiryDate: licenseExpiryDate || new Date(Date.now() + 365 * 86400000 * 2).toISOString().slice(0, 10),
            licensingAuthority: 'Council of Architecture India',
            headline: specialization?.trim() || 'Licensed Principal Architect',
            qualification: qualification?.trim() || 'B.Arch / M.Arch',
            yearsOfExperience: Number(experience) || 5,
            firmDetails: { firmName: firmName?.trim() ? firmName.trim() : 'Independent Practice' },
            serviceLocations: [{ city: location?.trim() || 'Bengaluru', country: 'India' }],
            completionPercentage: 100,
        });
        try {
            await sendAccountActivationInvitation({ email: user.email, phone: user.phone, name: user.name });
        }
        catch {
            // Ignore delivery failure in test environments
        }
        res.status(201).json({ status: 'success', message: 'Architect invited and provisioned successfully. Activation invitation sent.', architectId: user._id.toString() });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to invite architect';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/admin/architects/:architectUserId/verify - Verify / Approve Architect Credentials
adminRouter.post('/architects/:architectUserId/verify', requireAdmin, async (req, res) => {
    try {
        const { architectUserId } = req.params;
        const { status } = req.body || {}; // 'verified' | 'rejected'
        const user = await User.findById(architectUserId);
        if (!user) {
            res.status(404).json({ error: 'Architect user not found.' });
            return;
        }
        if (status === 'verified') {
            const docCount = await CredentialDocumentModel.countDocuments({ architectUserId });
            if (docCount === 0) {
                res.status(400).json({ error: 'Cannot verify architect: Valid, reviewed credential documents are missing. Please request document upload before approval.' });
                return;
            }
        }
        user.isVerified = status === 'verified';
        await user.save();
        const profile = await ArchitectProfileModel.findOne({ userId: architectUserId });
        if (profile) {
            profile.credentialStatus = status === 'verified' ? 'verified' : 'rejected';
            if (status === 'verified')
                profile.verifiedAt = new Date();
            await profile.save();
        }
        res.status(200).json({ status: 'success', message: `Architect verification status updated to "${status}".` });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update verification status';
        res.status(500).json({ error: msg });
    }
});
// PUT /api/v1/admin/architects/:architectUserId - Edit Architect Profile & Details
adminRouter.put('/architects/:architectUserId', requireAdmin, async (req, res) => {
    try {
        const { architectUserId } = req.params;
        const { name, phone, qualification, experience, headline, specializations, registrationNumber, licenseExpiryDate, firmName, location, maxCapacity, serviceAreas } = req.body || {};
        const user = await User.findById(architectUserId);
        if (!user) {
            res.status(404).json({ error: 'Architect user not found.' });
            return;
        }
        if (name)
            user.name = String(name).trim();
        if (phone)
            user.phone = String(phone).trim();
        let requiresReverification = false;
        const profile = await ArchitectProfileModel.findOne({ userId: architectUserId });
        if (profile) {
            if (qualification)
                profile.qualification = String(qualification).trim();
            if (experience !== undefined)
                profile.yearsOfExperience = Number(experience) || 0;
            if (headline !== undefined)
                profile.headline = String(headline).trim();
            if (specializations !== undefined) {
                profile.specializations = Array.isArray(specializations)
                    ? specializations.map((s) => s.trim()).filter(Boolean)
                    : (specializations ? String(specializations).split(',').map((s) => s.trim()).filter(Boolean) : []);
            }
            if (registrationNumber && String(registrationNumber).trim() !== String(profile.licenseNumber || '').trim()) {
                profile.licenseNumber = String(registrationNumber).trim();
                requiresReverification = true;
            }
            if (licenseExpiryDate && String(licenseExpiryDate).trim() !== String(profile.licenseExpiryDate || '').trim()) {
                profile.licenseExpiryDate = String(licenseExpiryDate).trim();
                requiresReverification = true;
            }
            if (requiresReverification) {
                profile.credentialStatus = 'pending_verification';
                user.isVerified = false;
            }
            if (firmName !== undefined) {
                profile.firmDetails = { ...(profile.firmDetails || {}), firmName: String(firmName).trim() };
            }
            if (location !== undefined || serviceAreas !== undefined) {
                profile.serviceLocations = Array.isArray(serviceAreas) ? serviceAreas : [{ city: String(location || '').trim(), country: 'India' }];
            }
            if (maxCapacity !== undefined) {
                const existingAvail = profile.availability && typeof profile.availability === 'object' ? profile.availability : { status: 'available', consultationModes: [], preferredProjectTypes: [] };
                profile.availability = {
                    status: existingAvail.status || 'available',
                    consultationModes: existingAvail.consultationModes || [],
                    preferredProjectTypes: existingAvail.preferredProjectTypes || [],
                    maxConcurrentProjects: Number(maxCapacity) || 5,
                };
            }
            await profile.save();
        }
        await user.save();
        res.status(200).json({
            status: 'success',
            message: requiresReverification
                ? 'Architect profile updated. Professional license or registration changes require credential re-verification.'
                : 'Architect profile updated successfully.'
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update architect profile';
        res.status(500).json({ error: msg });
    }
});
// GET /api/v1/admin/architects/:architectUserId/documents/:documentId/download - Secure Document Access
adminRouter.get('/architects/:architectUserId/documents/:documentId/download', requireAdmin, async (req, res) => {
    try {
        const { documentId } = req.params;
        const doc = await CredentialDocumentModel.findById(documentId);
        if (!doc) {
            res.status(404).json({ error: 'Credential document not found.' });
            return;
        }
        res.status(200).json({
            status: 'success',
            document: {
                id: String(doc._id),
                title: doc.title,
                originalFileName: doc.originalFileName,
                mimeType: doc.mimeType,
                sizeBytes: doc.sizeBytes,
                uploadedAt: doc.uploadedAt,
            },
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to retrieve document';
        res.status(500).json({ error: msg });
    }
});
// GET /api/v1/admin/contractors - List all registered contractors and their profile details
adminRouter.get('/contractors', requireAdmin, async (_req, res) => {
    try {
        const contractors = await User.collection.find({ role: 'contractor' }).sort({ createdAt: -1 }).toArray();
        const contrIds = contractors.map((c) => c._id);
        const profiles = await ContractorProfileModel.find({ contractorUserId: { $in: contrIds.map(String) } }).lean();
        const credDocs = await ContractorCredentialDocumentModel.find({ contractorUserId: { $in: contrIds.map(String) } }).lean();
        const profileMap = new Map();
        for (const p of profiles) {
            profileMap.set(String(p.contractorUserId), p);
        }
        const docsMap = new Map();
        for (const doc of credDocs) {
            const cid = String(doc.contractorUserId);
            if (!docsMap.has(cid))
                docsMap.set(cid, []);
            docsMap.get(cid).push({
                id: String(doc._id),
                title: doc.title,
                category: doc.category,
                originalFileName: doc.originalFileName,
                mimeType: doc.mimeType,
                sizeBytes: doc.sizeBytes,
                uploadedAt: doc.createdAt,
            });
        }
        const reviewerIds = [...new Set(profiles.map((p) => p.reviewedBy).filter(Boolean))];
        const reviewers = reviewerIds.length ? await User.find({ _id: { $in: reviewerIds } }).select('name email').lean() : [];
        const reviewerMap = new Map(reviewers.map((r) => [String(r._id), r.name]));
        const data = contractors.map((contr) => {
            const contrIdStr = contr._id.toString();
            const profile = profileMap.get(contrIdStr) || {};
            const documents = docsMap.get(contrIdStr) || [];
            const specializations = Array.isArray(profile.specializations) ? profile.specializations : [];
            const serviceRegions = Array.isArray(profile.serviceRegions) ? profile.serviceRegions : [];
            const credentialStatus = profile.credentialStatus || (contr.isVerified ? 'verified' : 'pending');
            const companyName = profile.companyName || '';
            const registrationNumber = profile.companyRegistrationNumber || '';
            const licenseNumber = profile.contractorLicenseNumber || '';
            const yearsOfExperience = profile.yearsOfExperience || 0;
            const workforceCapacity = profile.workforceCapacity || 0;
            const isIncomplete = documents.length === 0 || !profile.companyName || !profile.companyRegistrationNumber || !profile.contractorLicenseNumber || specializations.length === 0 || serviceRegions.length === 0;
            const rejectedBy = profile.reviewedBy ? (reviewerMap.get(String(profile.reviewedBy)) || profile.reviewedBy) : null;
            return {
                id: contrIdStr,
                name: contr.name || '',
                email: contr.email || '',
                phone: contr.phone || '',
                status: contr.status || 'active',
                isVerified: contr.isVerified || false,
                createdAt: contr.createdAt,
                companyName,
                registrationNumber,
                yearsOfExperience,
                specializations,
                workforceCapacity,
                maxProjectCapacity: profile.maxProjectCapacity || 0,
                serviceRegions,
                location: serviceRegions[0]?.city || '',
                credentialStatus,
                insuranceVerified: profile.insuranceVerified ?? false,
                licenseNumber,
                rejectionReason: profile.rejectionReason || null,
                rejectedBy,
                rejectedAt: profile.reviewedAt || null,
                isIncomplete,
                documents,
            };
        });
        res.status(200).json({ status: 'success', contractors: data });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to retrieve contractors';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/admin/contractors/invite - Add / Invite Contractor Account
adminRouter.post('/contractors/invite', requireAdmin, async (req, res) => {
    try {
        const { name, email, phone, companyName, registrationNumber, licenseNumber, experience, specializations, workforceCapacity, maxCapacity, location, serviceRegions } = req.body || {};
        if (!name || !email) {
            res.status(400).json({ error: 'Name and email are required to invite a contractor.' });
            return;
        }
        const expNum = Number(experience);
        const wfNum = Number(workforceCapacity);
        const maxCapNum = Number(maxCapacity);
        if (experience === undefined || experience === '' || !Number.isInteger(expNum) || expNum < 0) {
            res.status(400).json({ error: 'Years of experience must be a non-negative whole integer.' });
            return;
        }
        if (workforceCapacity === undefined || workforceCapacity === '' || !Number.isInteger(wfNum) || wfNum <= 0) {
            res.status(400).json({ error: 'Workforce capacity must be a positive whole integer.' });
            return;
        }
        if (maxCapacity !== undefined && maxCapacity !== '' && (!Number.isInteger(maxCapNum) || maxCapNum <= 0)) {
            res.status(400).json({ error: 'Maximum project capacity must be a positive whole integer.' });
            return;
        }
        const trimmedEmail = email.trim().toLowerCase();
        const existing = await User.findOne({ email: trimmedEmail });
        if (existing) {
            res.status(400).json({ error: 'An account with this email already exists.' });
            return;
        }
        const hashedPassword = await hashPassword('Password123!');
        const user = await User.create({
            name: name.trim(),
            email: trimmedEmail,
            phone: phone?.trim() || '',
            password: hashedPassword,
            role: 'contractor',
            status: 'pending',
            isVerified: false,
        });
        if (!user) {
            res.status(500).json({ error: 'Failed to create contractor user.' });
            return;
        }
        const serviceRegionsList = Array.isArray(serviceRegions)
            ? serviceRegions
            : (location?.trim() ? [{ city: location.trim(), country: 'India' }] : []);
        const specializationsList = Array.isArray(specializations)
            ? specializations
            : (specializations ? String(specializations).split(',').map((s) => s.trim()).filter(Boolean) : []);
        await ContractorProfileModel.create({
            contractorUserId: user._id.toString(),
            companyName: companyName?.trim() || '',
            companyRegistrationNumber: registrationNumber?.trim() || '',
            contractorLicenseNumber: licenseNumber?.trim() || '',
            yearsOfExperience: Number(experience) || 0,
            specializations: specializationsList,
            workforceCapacity: Number(workforceCapacity) || 0,
            maxProjectCapacity: Number(maxCapacity) || 5,
            serviceRegions: serviceRegionsList,
            credentialStatus: 'pending_verification',
            status: 'pending',
            insuranceVerified: false,
        });
        let invitationSent = true;
        try {
            await sendAccountActivationInvitation({ email: user.email, phone: user.phone, name: user.name });
        }
        catch {
            invitationSent = false;
        }
        res.status(201).json({
            status: 'success',
            invitationSent,
            message: invitationSent
                ? 'Contractor account provisioned and activation invitation sent successfully.'
                : 'Contractor account provisioned successfully. Activation invitation delivery queued.',
            contractorId: user._id.toString(),
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to invite contractor';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/admin/contractors/:contractorUserId/verify - Verify / Approve / Reject Contractor Credentials
adminRouter.post('/contractors/:contractorUserId/verify', requireAdmin, async (req, res) => {
    try {
        const { contractorUserId } = req.params;
        const { status } = req.body || {}; // 'verified' | 'rejected'
        const reason = String(req.body?.reason || req.body?.rejectionReason || '').trim();
        const adminId = String(res.locals.subject || 'admin');
        const user = await User.findById(contractorUserId);
        if (!user) {
            res.status(404).json({ error: 'Contractor user not found.' });
            return;
        }
        const profile = await ContractorProfileModel.findOne({ contractorUserId });
        // Duplicate rejection prevention
        if (status === 'rejected' && profile?.credentialStatus === 'rejected' && profile?.rejectionReason === reason) {
            res.status(400).json({ error: 'This contractor credential has already been rejected with the same rejection reason.' });
            return;
        }
        if (status === 'rejected' && reason.length < 5) {
            res.status(400).json({ error: 'A mandatory rejection reason (at least 5 characters) is required when rejecting credentials.' });
            return;
        }
        if (status === 'verified') {
            const docCount = await ContractorCredentialDocumentModel.countDocuments({ contractorUserId });
            if (docCount === 0) {
                res.status(400).json({ error: 'Cannot verify contractor: Valid, reviewed credential documents are missing. Please request document upload before approval.' });
                return;
            }
        }
        user.isVerified = status === 'verified';
        await user.save();
        if (profile) {
            profile.credentialStatus = status === 'verified' ? 'verified' : 'rejected';
            profile.status = status === 'verified' ? 'verified' : 'rejected';
            profile.reviewedBy = adminId;
            profile.reviewedAt = new Date();
            if (status === 'rejected') {
                profile.rejectionReason = reason;
            }
            else {
                profile.rejectionReason = undefined;
            }
            await profile.save();
        }
        res.status(200).json({
            status: 'success',
            message: status === 'verified'
                ? 'Contractor credentials approved and verified successfully.'
                : `Contractor credentials rejected. Rejection reason recorded.`
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update contractor verification status';
        res.status(500).json({ error: msg });
    }
});
// PUT /api/v1/admin/contractors/:contractorUserId - Edit Contractor Profile & Details
adminRouter.put('/contractors/:contractorUserId', requireAdmin, async (req, res) => {
    try {
        const { contractorUserId } = req.params;
        const { name, phone, companyName, registrationNumber, experience, workforceCapacity, maxCapacity, specializations, location, serviceRegions, licenseNumber } = req.body || {};
        const user = await User.findById(contractorUserId);
        if (!user) {
            res.status(404).json({ error: 'Contractor user not found.' });
            return;
        }
        if (name)
            user.name = String(name).trim();
        if (phone)
            user.phone = String(phone).trim();
        if (experience !== undefined && experience !== '') {
            const expNum = Number(experience);
            if (!Number.isInteger(expNum) || expNum < 0) {
                res.status(400).json({ error: 'Years of experience must be a non-negative whole integer.' });
                return;
            }
        }
        if (workforceCapacity !== undefined && workforceCapacity !== '') {
            const wfNum = Number(workforceCapacity);
            if (!Number.isInteger(wfNum) || wfNum <= 0) {
                res.status(400).json({ error: 'Workforce capacity must be a positive whole integer.' });
                return;
            }
        }
        if (maxCapacity !== undefined && maxCapacity !== '') {
            const maxCapNum = Number(maxCapacity);
            if (!Number.isInteger(maxCapNum) || maxCapNum <= 0) {
                res.status(400).json({ error: 'Maximum project capacity must be a positive whole integer.' });
                return;
            }
        }
        let requiresReverification = false;
        let profile = await ContractorProfileModel.findOne({ contractorUserId });
        if (!profile) {
            profile = new ContractorProfileModel({
                contractorUserId,
                companyName: companyName ? String(companyName).trim() : '',
                companyRegistrationNumber: registrationNumber ? String(registrationNumber).trim() : '',
                contractorLicenseNumber: licenseNumber ? String(licenseNumber).trim() : '',
                yearsOfExperience: Number(experience) || 0,
                specializations: Array.isArray(specializations)
                    ? specializations.map((s) => s.trim()).filter(Boolean)
                    : (specializations ? String(specializations).split(',').map((s) => s.trim()).filter(Boolean) : []),
                workforceCapacity: Number(workforceCapacity) || 0,
                maxProjectCapacity: Number(maxCapacity) || 5,
                serviceRegions: Array.isArray(serviceRegions) ? serviceRegions : (location ? [{ city: String(location).trim(), country: 'India' }] : []),
                credentialStatus: 'pending_verification',
                status: 'pending',
                insuranceVerified: false,
            });
        }
        else {
            if (companyName !== undefined)
                profile.companyName = String(companyName).trim();
            if (registrationNumber !== undefined && String(registrationNumber).trim() !== String(profile.companyRegistrationNumber || '').trim()) {
                profile.companyRegistrationNumber = String(registrationNumber).trim();
                requiresReverification = true;
            }
            if (licenseNumber !== undefined && String(licenseNumber).trim() !== String(profile.contractorLicenseNumber || '').trim()) {
                profile.contractorLicenseNumber = String(licenseNumber).trim();
                requiresReverification = true;
            }
            if (requiresReverification) {
                profile.credentialStatus = 'pending_verification';
                user.isVerified = false;
            }
            if (experience !== undefined)
                profile.yearsOfExperience = Number(experience) || 0;
            if (workforceCapacity !== undefined)
                profile.workforceCapacity = Number(workforceCapacity) || 0;
            if (maxCapacity !== undefined)
                profile.maxProjectCapacity = Number(maxCapacity) || 5;
            if (specializations !== undefined) {
                profile.specializations = Array.isArray(specializations)
                    ? specializations.map((s) => s.trim()).filter(Boolean)
                    : (specializations ? String(specializations).split(',').map((s) => s.trim()).filter(Boolean) : []);
            }
            if (location !== undefined || serviceRegions !== undefined) {
                profile.serviceRegions = Array.isArray(serviceRegions) ? serviceRegions : [{ city: String(location || '').trim(), country: 'India' }];
            }
        }
        await profile.save();
        await user.save();
        res.status(200).json({
            status: 'success',
            message: requiresReverification
                ? 'Contractor profile updated. Registration or license changes require credential re-verification.'
                : 'Contractor profile updated successfully.'
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update contractor profile';
        res.status(500).json({ error: msg });
    }
});
// Government approval assistant administration
adminRouter.get('/government-assistants', requireAdmin, async (_req, res) => {
    try {
        const users = await User.find({ role: 'government_assistant' }).sort({ createdAt: -1 }).lean();
        const userIds = users.map((user) => String(user._id));
        const profiles = await GovernmentAssistantProfileModel.find({ userId: { $in: userIds } }).lean();
        const profilesByUserId = new Map(profiles.map((profile) => [profile.userId, profile]));
        res.json(users.map((user) => {
            const profile = profilesByUserId.get(String(user._id));
            return {
                ...profile,
                userId: String(user._id),
                name: user.name,
                email: user.email,
                phone: user.phone,
                status: user.status,
                isVerified: user.isVerified,
                officerName: profile?.officerName || user.name,
                contactEmail: profile?.contactEmail || user.email,
                contactPhone: profile?.contactPhone || user.phone,
                verificationStatus: profile?.verificationStatus || 'pending',
            };
        }));
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to retrieve government assistants.' });
    }
});
adminRouter.post('/government-assistants/invite', requireAdmin, async (req, res) => {
    try {
        const name = String(req.body?.name || req.body?.officerName || '').trim();
        const email = String(req.body?.email || req.body?.contactEmail || '').trim().toLowerCase();
        const phoneCheck = normalizeAndValidatePhone(String(req.body?.phone || req.body?.contactPhone || '').trim());
        if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || !phoneCheck.valid) {
            res.status(400).json({ error: 'Enter a valid name, email, and mobile number.' });
            return;
        }
        if (await User.findOne({ email })) {
            res.status(409).json({ error: 'An account with this email already exists.' });
            return;
        }
        const user = await User.create({
            name,
            email,
            phone: phoneCheck.normalized,
            password: hashPassword(randomBytes(32).toString('hex')),
            role: 'government_assistant',
            status: 'pending',
            isVerified: false,
        });
        try {
            await GovernmentAssistantProfileModel.create({
                userId: user._id.toString(),
                officerName: name,
                contactEmail: email,
                contactPhone: phoneCheck.normalized,
                department: String(req.body?.department || '').trim(),
                designation: String(req.body?.designation || '').trim(),
                licenseSealCode: String(req.body?.licenseSealCode || '').trim(),
                classification: req.body?.classification === 'agency' ? 'agency' : 'individual',
                agencyName: String(req.body?.agencyName || '').trim(),
                experienceYears: Number(req.body?.experienceYears) || 0,
                jurisdictions: Array.isArray(req.body?.jurisdictions) ? req.body.jurisdictions : [],
                specializations: Array.isArray(req.body?.specializations) ? req.body.specializations : [],
                qualifications: Array.isArray(req.body?.qualifications) ? req.body.qualifications : [],
                licenseDocumentUrl: String(req.body?.licenseDocumentUrl || '').trim(),
                identityDocumentUrl: String(req.body?.identityDocumentUrl || '').trim(),
                agencyDocumentUrl: String(req.body?.agencyDocumentUrl || '').trim(),
                officeAddress: String(req.body?.officeAddress || '').trim(),
                verificationStatus: 'pending',
            });
            await sendAccountActivationInvitation({ email, phone: phoneCheck.normalized, name });
        }
        catch (err) {
            await GovernmentAssistantProfileModel.deleteOne({ userId: user._id.toString() });
            await User.deleteOne({ _id: user._id });
            throw err;
        }
        res.status(201).json({ userId: user._id.toString(), name, email, phone: phoneCheck.normalized, status: user.status, verificationStatus: 'pending' });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to invite government assistant.' });
    }
});
adminRouter.put('/government-assistants/:userId', requireAdmin, async (req, res) => {
    try {
        const user = await User.findOne({ _id: req.params.userId, role: 'government_assistant' });
        if (!user) {
            res.status(404).json({ error: 'Government assistant not found.' });
            return;
        }
        const name = String(req.body?.name || req.body?.officerName || '').trim();
        const email = String(req.body?.email || req.body?.contactEmail || '').trim().toLowerCase();
        if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email)) {
            res.status(400).json({ error: 'Enter a valid name and email.' });
            return;
        }
        const duplicate = await User.findOne({ email, _id: { $ne: user._id } });
        if (duplicate) {
            res.status(409).json({ error: 'An account with this email already exists.' });
            return;
        }
        const phoneCheck = normalizeAndValidatePhone(String(req.body?.phone || req.body?.contactPhone || '').trim());
        if (!phoneCheck.valid) {
            res.status(400).json({ error: phoneCheck.error || 'Enter a valid mobile number.' });
            return;
        }
        user.name = name;
        user.email = email;
        user.phone = phoneCheck.normalized;
        await user.save();
        const fields = ['officerName', 'classification', 'agencyName', 'department', 'designation', 'licenseSealCode', 'qualifications', 'experienceYears', 'specializations', 'jurisdictions', 'licenseDocumentUrl', 'identityDocumentUrl', 'agencyDocumentUrl', 'officeAddress'];
        const profileUpdate = { contactEmail: email, contactPhone: phoneCheck.normalized };
        for (const field of fields) {
            if (req.body?.[field] !== undefined)
                profileUpdate[field] = field === 'officerName' ? name : req.body[field];
        }
        const profile = await GovernmentAssistantProfileModel.findOneAndUpdate({ userId: user._id.toString() }, { $set: profileUpdate }, { returnDocument: 'after', upsert: true, runValidators: true });
        res.json({ ...profile?.toObject(), userId: user._id.toString(), name, email, phone: phoneCheck.normalized, status: user.status });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update government assistant.' });
    }
});
adminRouter.post('/government-assistants/:userId/verify', requireAdmin, async (req, res) => {
    try {
        const verificationStatus = req.body?.status;
        if (!['verified', 'rejected'].includes(verificationStatus)) {
            res.status(400).json({ error: 'Status must be verified or rejected.' });
            return;
        }
        const user = await User.findOne({ _id: req.params.userId, role: 'government_assistant' });
        if (!user) {
            res.status(404).json({ error: 'Government assistant not found.' });
            return;
        }
        const profile = await GovernmentAssistantProfileModel.findOneAndUpdate({ userId: user._id.toString() }, { $set: { verificationStatus, verificationRejectionReason: verificationStatus === 'rejected' ? String(req.body?.reason || '') : '' } }, { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true });
        user.isVerified = verificationStatus === 'verified';
        await user.save();
        res.json({ status: 'success', profile });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update government assistant verification.' });
    }
});
// Interior designer administration
adminRouter.get('/interior-designers', requireAdmin, async (_req, res) => {
    try {
        const users = await User.find({ role: 'interior_designer' }).sort({ createdAt: -1 }).lean();
        const userIds = users.map((user) => String(user._id));
        const profiles = await InteriorDesignerProfileModel.find({ userId: { $in: userIds } }).lean();
        const profilesByUserId = new Map(profiles.map((profile) => [profile.userId, profile]));
        res.json(users.map((user) => {
            const profile = profilesByUserId.get(String(user._id));
            return {
                ...profile,
                userId: String(user._id),
                name: user.name,
                email: user.email,
                phone: user.phone,
                status: user.status,
                isVerified: user.isVerified,
                verificationStatus: profile?.verificationStatus || 'pending',
            };
        }));
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to retrieve interior designers.' });
    }
});
adminRouter.post('/interior-designers/invite', requireAdmin, async (req, res) => {
    try {
        const name = String(req.body?.name || '').trim();
        const email = String(req.body?.email || '').trim().toLowerCase();
        const phoneCheck = normalizeAndValidatePhone(String(req.body?.phone || '').trim());
        const qualification = String(req.body?.qualification || '').trim();
        if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || !phoneCheck.valid || !qualification) {
            res.status(400).json({ error: 'Enter a valid name, email, mobile number, and qualification.' });
            return;
        }
        if (await User.findOne({ email })) {
            res.status(409).json({ error: 'An account with this email already exists.' });
            return;
        }
        const user = await User.create({
            name,
            email,
            phone: phoneCheck.normalized,
            password: hashPassword(randomBytes(32).toString('hex')),
            role: 'interior_designer',
            status: 'pending',
            isVerified: false,
        });
        try {
            await InteriorDesignerProfileModel.create({
                userId: user._id.toString(),
                qualification,
                experienceYears: Number(req.body?.experienceYears) || 0,
                specializations: Array.isArray(req.body?.specializations) ? req.body.specializations : [],
                serviceAreas: Array.isArray(req.body?.serviceAreas) ? req.body.serviceAreas : [],
                portfolio: Array.isArray(req.body?.portfolio) ? req.body.portfolio : [],
                supportingCredentials: Array.isArray(req.body?.supportingCredentials) ? req.body.supportingCredentials : [],
                verificationStatus: 'pending',
            });
            await sendAccountActivationInvitation({ email, phone: phoneCheck.normalized, name });
        }
        catch (err) {
            await InteriorDesignerProfileModel.deleteOne({ userId: user._id.toString() });
            await User.deleteOne({ _id: user._id });
            throw err;
        }
        res.status(201).json({ userId: user._id.toString(), name, email, phone: phoneCheck.normalized, status: user.status, verificationStatus: 'pending' });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to invite interior designer.' });
    }
});
adminRouter.put('/interior-designers/:userId', requireAdmin, async (req, res) => {
    try {
        const user = await User.findOne({ _id: req.params.userId, role: 'interior_designer' });
        if (!user) {
            res.status(404).json({ error: 'Interior designer not found.' });
            return;
        }
        const name = String(req.body?.name || '').trim();
        const email = String(req.body?.email || '').trim().toLowerCase();
        const qualification = String(req.body?.qualification || '').trim();
        if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || !qualification) {
            res.status(400).json({ error: 'Enter a valid name, email, and qualification.' });
            return;
        }
        if (await User.findOne({ email, _id: { $ne: user._id } })) {
            res.status(409).json({ error: 'An account with this email already exists.' });
            return;
        }
        const phoneCheck = normalizeAndValidatePhone(String(req.body?.phone || '').trim());
        if (!phoneCheck.valid) {
            res.status(400).json({ error: phoneCheck.error || 'Enter a valid mobile number.' });
            return;
        }
        user.name = name;
        user.email = email;
        user.phone = phoneCheck.normalized;
        await user.save();
        const profile = await InteriorDesignerProfileModel.findOneAndUpdate({ userId: user._id.toString() }, { $set: {
                qualification,
                experienceYears: Number(req.body?.experienceYears) || 0,
                specializations: Array.isArray(req.body?.specializations) ? req.body.specializations : [],
                serviceAreas: Array.isArray(req.body?.serviceAreas) ? req.body.serviceAreas : [],
                portfolio: Array.isArray(req.body?.portfolio) ? req.body.portfolio : [],
                supportingCredentials: Array.isArray(req.body?.supportingCredentials) ? req.body.supportingCredentials : [],
            } }, { returnDocument: 'after', upsert: true, runValidators: true });
        res.json({ ...profile?.toObject(), userId: user._id.toString(), name, email, phone: phoneCheck.normalized, status: user.status });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update interior designer.' });
    }
});
adminRouter.post('/interior-designers/:userId/verify', requireAdmin, async (req, res) => {
    try {
        const verificationStatus = req.body?.status;
        if (!['verified', 'rejected'].includes(verificationStatus)) {
            res.status(400).json({ error: 'Status must be verified or rejected.' });
            return;
        }
        const user = await User.findOne({ _id: req.params.userId, role: 'interior_designer' });
        if (!user) {
            res.status(404).json({ error: 'Interior designer not found.' });
            return;
        }
        const profile = await InteriorDesignerProfileModel.findOneAndUpdate({ userId: user._id.toString() }, { $set: { verificationStatus } }, { returnDocument: 'after', upsert: true, runValidators: true });
        user.isVerified = verificationStatus === 'verified';
        await user.save();
        res.json({ status: 'success', profile });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update interior designer verification.' });
    }
});
adminRouter.get('/credential-verifications', requireAdmin, async (req, res) => {
    try {
        const providerFilter = String(req.query.provider || '').trim();
        const statusFilter = String(req.query.status || '').trim();
        const search = String(req.query.search || '').trim().toLowerCase();
        const roles = ['architect', 'contractor', 'supplier', 'material_supplier', 'government_assistant', 'interior_designer'];
        const users = await User.find({ role: { $in: roles } }).sort({ createdAt: -1 }).lean();
        const ids = users.map((user) => String(user._id));
        const [architectProfiles, contractorProfiles, supplierProfiles, assistantProfiles, designerProfiles, architectDocs, contractorDocs] = await Promise.all([
            ArchitectProfileModel.find({ userId: { $in: ids } }).lean(),
            ContractorProfileModel.find({ contractorUserId: { $in: ids } }).lean(),
            SupplierProfileModel.find({ userId: { $in: ids } }).lean(),
            GovernmentAssistantProfileModel.find({ userId: { $in: ids } }).lean(),
            InteriorDesignerProfileModel.find({ userId: { $in: ids } }).lean(),
            CredentialDocumentModel.find({ architectUserId: { $in: ids } }).sort({ uploadedAt: -1 }).lean(),
            ContractorCredentialDocumentModel.find({ contractorUserId: { $in: ids } }).sort({ createdAt: -1 }).lean(),
        ]);
        const byKey = (records, key) => new Map(records.map((record) => [String(record[key]), record]));
        const architectByUser = byKey(architectProfiles, 'userId');
        const contractorByUser = byKey(contractorProfiles, 'contractorUserId');
        const supplierByUser = byKey(supplierProfiles, 'userId');
        const assistantByUser = byKey(assistantProfiles, 'userId');
        const designerByUser = byKey(designerProfiles, 'userId');
        const architectDocsByUser = new Map();
        for (const doc of architectDocs)
            architectDocsByUser.set(doc.architectUserId, [...(architectDocsByUser.get(doc.architectUserId) || []), doc]);
        const contractorDocsByUser = new Map();
        for (const doc of contractorDocs)
            contractorDocsByUser.set(doc.contractorUserId, [...(contractorDocsByUser.get(doc.contractorUserId) || []), doc]);
        const queueItems = users.map((user) => {
            const userId = String(user._id);
            const providerType = user.role === 'supplier' ? 'material_supplier' : user.role;
            const profile = providerType === 'architect' ? architectByUser.get(userId)
                : providerType === 'contractor' ? contractorByUser.get(userId)
                    : providerType === 'material_supplier' ? supplierByUser.get(userId)
                        : providerType === 'government_assistant' ? assistantByUser.get(userId) : designerByUser.get(userId);
            const profileRecord = profile;
            const rawStatus = profileRecord?.credentialStatus || profileRecord?.verificationStatus || 'pending_verification';
            const verificationStatus = rawStatus === 'pending' ? 'pending_verification' : rawStatus;
            let documents = [];
            if (providerType === 'architect') {
                documents = (architectDocsByUser.get(userId) || []).map((doc) => ({ id: String(doc._id), title: doc.title, category: doc.category, fileName: doc.originalFileName, url: doc.externalUrl || '', expiryDate: doc.expiryDate, uploadedAt: doc.uploadedAt }));
            }
            else if (providerType === 'contractor') {
                documents = (contractorDocsByUser.get(userId) || []).map((doc) => ({ id: String(doc._id), title: doc.title, category: doc.category, fileName: doc.originalFileName, url: doc.documentUrl || '', expiryDate: doc.expiryDate, uploadedAt: doc.createdAt }));
            }
            else if (providerType === 'material_supplier') {
                documents = (profileRecord?.verificationDocuments || []).map((doc, index) => ({ id: `${userId}-supplier-${index}`, title: doc.documentType || 'Supplier credential', category: doc.documentType || 'Credential', url: doc.documentUrl || '', uploadedAt: doc.uploadedAt }));
            }
            else if (providerType === 'government_assistant') {
                documents = [
                    ['License', profileRecord?.licenseDocumentUrl], ['Identity', profileRecord?.identityDocumentUrl], ['Agency', profileRecord?.agencyDocumentUrl],
                ].filter(([, url]) => typeof url === 'string' && url).map(([title, url], index) => ({ id: `${userId}-assistant-${index}`, title, category: title, url }));
            }
            else {
                documents = (profileRecord?.supportingCredentials || []).map((doc, index) => ({ id: `${userId}-designer-${index}`, title: doc.name || 'Designer credential', category: 'Credential', url: doc.url || '' }));
            }
            return {
                providerType,
                userId,
                name: user.name,
                email: user.email,
                phone: user.phone,
                accountStatus: user.status,
                verificationStatus,
                credentialStatus: verificationStatus,
                expiryDate: profileRecord?.credentialExpiryDate || profileRecord?.licenseExpiryDate || profileRecord?.insuranceExpiryDate || null,
                documents,
            };
        }).filter((item) => (!providerFilter || item.providerType === providerFilter)
            && (!statusFilter || item.verificationStatus === statusFilter || (statusFilter === 'pending_verification' && item.verificationStatus === 'pending'))
            && (!search || `${item.name} ${item.email} ${item.providerType}`.toLowerCase().includes(search)));
        res.json({ items: queueItems });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load provider credential queue.' });
    }
});
adminRouter.get('/projects', requireAdmin, async (req, res) => {
    try {
        const projects = await CustomerProject.find().sort({ updatedAt: -1 }).lean();
        const relatedUserIds = [...new Set(projects.flatMap((project) => [
                String(project.ownerId || ''), String(project.selectedArchitectId || ''), String(project.selectedContractorId || ''),
            ]).filter(Boolean))];
        const users = await User.find({ _id: { $in: relatedUserIds } }).select('name email role').lean();
        const usersById = new Map(users.map((user) => [String(user._id), user]));
        const search = String(req.query.search || '').trim().toLowerCase();
        const rows = projects.map((project) => {
            const owner = usersById.get(String(project.ownerId));
            const architect = project.selectedArchitectId ? usersById.get(String(project.selectedArchitectId)) : undefined;
            const contractor = project.selectedContractorId ? usersById.get(String(project.selectedContractorId)) : undefined;
            const blockers = [
                ...(project.progressionHolds || []).filter((hold) => hold?.status !== 'resolved').map((hold) => hold.reason || hold.description || 'A project progression hold is active.'),
                ...(project.milestones || []).filter((milestone) => milestone?.status === 'blocked').map((milestone) => `${milestone.title || 'Milestone'} is blocked${milestone.delayReason ? `: ${milestone.delayReason}` : '.'}`),
                ...(project.permits || []).filter((permit) => ['submitted', 'in_review', 'stop_work'].includes(permit?.status)).map((permit) => `${permit.permitName || 'Permit'}: ${permit.status}`),
            ];
            const row = {
                id: String(project._id),
                name: project.name || 'Untitled project',
                status: project.status || 'active',
                phase: project.currentPhase,
                location: project.location,
                address: project.address,
                budget: project.totalBudget,
                approvedBaseCost: project.approvedBaseCost,
                currency: project.currency || 'INR',
                startDate: project.expectedStartDate,
                completionDate: project.expectedCompletionDate,
                durationDays: project.estimatedDurationDays,
                owner: owner ? { id: String(owner._id), name: owner.name, email: owner.email } : null,
                providers: {
                    architect: architect ? { id: String(architect._id), name: architect.name, email: architect.email } : null,
                    contractor: contractor ? { id: String(contractor._id), name: contractor.name, email: contractor.email } : null,
                },
                scopeApproved: project.scopeApproved,
                scopeApprovalStatus: project.scopeApprovalStatus,
                scopeVersion: project.scopeVersion,
                ownershipStatus: project.ownershipVerificationStatus,
                feasibilityStatus: project.feasibilityStatus || project.submissionStatus,
                permits: project.permits || [],
                milestones: project.milestones || [],
                blockers,
                activity: project.activityLog || [],
            };
            return row;
        }).filter((project) => !search || `${project.name} ${project.owner?.name || ''} ${project.owner?.email || ''} ${project.location || ''} ${project.phase || ''}`.toLowerCase().includes(search));
        res.json({ projects: rows });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load project monitoring data.' });
    }
});
adminRouter.get('/engagement-monitor', requireAdmin, async (_req, res) => {
    try {
        const requests = await ProjectRequestModel.find().sort({ createdAt: -1 }).lean();
        const requestIds = requests.map((request) => String(request._id));
        const [offers, engagements] = await Promise.all([
            EngagementOfferModel.find({ requestId: { $in: requestIds } }).sort({ versionNumber: -1, createdAt: -1 }).lean(),
            ProjectEngagementModel.find({ requestId: { $in: requestIds } }).sort({ updatedAt: -1 }).lean(),
        ]);
        const engagementIds = engagements.map((engagement) => String(engagement._id));
        const replacements = engagementIds.length
            ? await ReplacementRequestModel.find({ engagementId: { $in: engagementIds } }).sort({ createdAt: -1 }).lean()
            : [];
        const relatedUserIds = [...new Set(requests.flatMap((request) => [request.customerUserId, request.architectUserId]))];
        const users = await User.find({ _id: { $in: relatedUserIds } }).select('name email role').lean();
        const usersById = new Map(users.map((user) => [String(user._id), user]));
        const latestOfferByRequest = new Map();
        for (const offer of offers)
            if (!latestOfferByRequest.has(offer.requestId))
                latestOfferByRequest.set(offer.requestId, offer);
        const engagementByRequest = new Map();
        for (const engagement of engagements)
            if (!engagementByRequest.has(engagement.requestId))
                engagementByRequest.set(engagement.requestId, engagement);
        const replacementsByEngagement = new Map();
        for (const replacement of replacements)
            replacementsByEngagement.set(replacement.engagementId, [...(replacementsByEngagement.get(replacement.engagementId) || []), replacement]);
        const rows = requests.map((request) => {
            const offer = latestOfferByRequest.get(String(request._id));
            const engagement = engagementByRequest.get(String(request._id));
            const relatedReplacements = engagement ? replacementsByEngagement.get(String(engagement._id)) || [] : [];
            const customer = usersById.get(request.customerUserId);
            const provider = usersById.get(request.architectUserId);
            return {
                id: String(request._id),
                requestCode: request.referenceCode,
                requestStatus: request.status,
                projectId: request.projectId,
                projectName: request.projectName,
                customerUserId: request.customerUserId,
                providerUserId: request.architectUserId,
                customer: customer ? { id: String(customer._id), name: customer.name, email: customer.email } : null,
                provider: provider ? { id: String(provider._id), name: provider.name, email: provider.email, role: provider.role } : null,
                latestOffer: offer ? { id: String(offer._id), versionNumber: offer.versionNumber, status: offer.status, submittedAt: offer.submittedAt } : null,
                latestEngagement: engagement ? { id: String(engagement._id), engagementCode: engagement.engagementCode, status: engagement.status } : null,
                replacements: relatedReplacements.map((replacement) => ({ id: String(replacement._id), requestType: replacement.requestType, status: replacement.status, reason: replacement.reason })),
                disputes: (engagement?.warrantyQueries || []).map((query) => ({ id: query.id, subject: query.subject, description: query.description || query.message, status: query.status })),
                createdAt: request.createdAt,
            };
        });
        res.json({ requests: rows });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load engagement monitoring data.' });
    }
});
adminRouter.get('/approvals-compliance', requireAdmin, async (_req, res) => {
    try {
        const projects = await CustomerProject.find().sort({ updatedAt: -1 }).lean();
        const ownerIds = [...new Set(projects.map((project) => String(project.ownerId || '')).filter(Boolean))];
        const owners = await User.find({ _id: { $in: ownerIds } }).select('name email').lean();
        const ownersById = new Map(owners.map((owner) => [String(owner._id), owner]));
        res.json({ projects: projects.map((project) => {
                const owner = ownersById.get(String(project.ownerId));
                return {
                    id: String(project._id),
                    name: project.name || 'Untitled project',
                    owner: owner ? { id: String(owner._id), name: owner.name, email: owner.email } : null,
                    updatedAt: project.updatedAt,
                    ownership: {
                        status: project.ownershipVerificationStatus || (project.titleEvidenceVerified ? 'verified' : 'not_submitted'),
                        documents: project.ownershipDocuments || [],
                    },
                    scope: {
                        status: project.scopeApprovalStatus || (project.scopeApproved ? 'approved' : 'pending'),
                        version: project.scopeVersion,
                        versions: project.scopeVersions || [],
                    },
                    designApprovals: {
                        contractStatus: project.contractApprovalStatus || (project.contractSigned ? 'signed' : 'pending'),
                        drawings: project.drawings || [],
                        acceptanceRevision: project.interiorAcceptanceRevision || 0,
                    },
                    completion: {
                        handoverAccepted: Boolean(project.handoverAccepted),
                        verified: Boolean(project.completionVerified),
                        documents: [],
                        warranties: project.warranties || [],
                    },
                    permits: project.permits || [],
                    inspections: project.inspections || [],
                };
            }) });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load approvals and compliance status.' });
    }
});
adminRouter.get('/payments-transactions', requireAdmin, async (_req, res) => {
    try {
        const [projects, invoices] = await Promise.all([
            CustomerProject.find().sort({ updatedAt: -1 }).lean(),
            SupplierInvoiceModel.find().sort({ createdAt: -1 }).lean(),
        ]);
        const userIds = [...new Set([
                ...projects.map((project) => String(project.ownerId || '')),
                ...invoices.flatMap((invoice) => [invoice.supplierUserId, invoice.customerOrContractorUserId]),
            ].filter(Boolean))];
        const users = await User.find({ _id: { $in: userIds } }).select('name email role').lean();
        const usersById = new Map(users.map((user) => [String(user._id), user]));
        const transactions = projects.flatMap((project) => (project.paymentMilestones || []).map((milestone, index) => {
            const payments = Array.isArray(milestone.payments) ? milestone.payments : [];
            const paidAmount = payments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
            const amount = Number(milestone.amount) || 0;
            const customer = usersById.get(String(project.ownerId));
            return {
                id: String(milestone.id || `${project._id}-milestone-${index + 1}`),
                projectId: String(project._id),
                projectName: project.name || 'Untitled project',
                reference: milestone.invoiceNo || milestone.id || `Milestone ${index + 1}`,
                description: milestone.title || 'Project payment milestone',
                customer: customer ? { id: String(customer._id), name: customer.name, email: customer.email } : null,
                amount,
                currency: milestone.currency || project.currency || 'INR',
                status: milestone.status || 'pending',
                dueDate: milestone.dueDate,
                payments,
                paidAmount,
                balanceDue: Math.max(0, amount - paidAmount),
            };
        }));
        const invoiceRows = invoices.map((invoice) => {
            const supplier = usersById.get(invoice.supplierUserId);
            const buyer = usersById.get(invoice.customerOrContractorUserId);
            return {
                id: String(invoice._id),
                invoiceCode: invoice.invoiceCode,
                projectId: invoice.projectId,
                buyerName: invoice.buyerName || buyer?.name || 'Authorized Buyer',
                supplier: supplier ? { id: String(supplier._id), name: supplier.name, email: supplier.email } : null,
                buyer: buyer ? { id: String(buyer._id), name: buyer.name, email: buyer.email } : null,
                totalAmount: invoice.netInvoiceAmount ?? invoice.totalAmount,
                amountPaid: invoice.amountPaid,
                balanceDue: invoice.balanceDue,
                currency: 'INR',
                status: invoice.status,
                dueDate: invoice.dueDate,
            };
        });
        const activity = projects.flatMap((project) => (project.activityLog || [])
            .filter((entry) => /payment|invoice|refund/i.test(`${entry.action} ${entry.description}`))
            .map((entry) => ({ id: entry.id, action: entry.action, description: entry.description, projectName: project.name || 'Untitled project', timestamp: entry.timestamp })))
            .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime())
            .slice(0, 100);
        const pendingAmount = transactions.reduce((sum, item) => sum + item.balanceDue, 0)
            + invoiceRows.reduce((sum, item) => sum + (Number(item.balanceDue) || 0), 0);
        res.json({ transactions, invoices: invoiceRows, activity, pendingAmount, refundRequests: [], refundWorkflowAvailable: false });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load payments and transactions.' });
    }
});
adminRouter.get('/support-disputes', requireAdmin, async (_req, res) => {
    try {
        const [projects, replacements, engagements] = await Promise.all([
            CustomerProject.find().select('name ownerId activityLog rfis').lean(),
            MaterialReplacementModel.find({ disputeNotes: { $nin: ['', null] } }).sort({ updatedAt: -1 }).lean(),
            ProjectEngagementModel.find({ 'warrantyQueries.0': { $exists: true } }).sort({ updatedAt: -1 }).lean(),
        ]);
        const ownerIds = [...new Set(projects.map((project) => String(project.ownerId || '')).filter(Boolean))];
        const owners = await User.find({ _id: { $in: ownerIds } }).select('name email').lean();
        const ownersById = new Map(owners.map((owner) => [String(owner._id), owner]));
        const projectNames = new Map(projects.map((project) => [String(project._id), project.name || 'Untitled project']));
        const tickets = [];
        for (const project of projects) {
            const owner = ownersById.get(String(project.ownerId));
            for (const entry of project.activityLog || []) {
                const text = `${entry.action || ''} ${entry.description || ''}`;
                if (!/support|disput|complaint|escalat|refund|issue/i.test(text))
                    continue;
                tickets.push({
                    id: String(entry.id || `${project._id}-${tickets.length}`),
                    source: 'project_activity',
                    category: /payment|invoice|refund/i.test(text) ? 'payment_dispute' : /material/i.test(text) ? 'material_issue' : 'service_issue',
                    subject: entry.action || 'Project support issue',
                    description: entry.description || '',
                    projectId: String(project._id),
                    projectName: project.name || 'Untitled project',
                    customer: owner ? { id: String(owner._id), name: owner.name, email: owner.email } : null,
                    status: /resolved|closed/i.test(text) ? 'resolved' : 'open',
                    createdAt: entry.timestamp,
                });
            }
            for (const rfi of project.rfis || []) {
                if (!['open', 'answered'].includes(rfi.status))
                    continue;
                tickets.push({
                    id: String(rfi.id || `${project._id}-rfi-${tickets.length}`),
                    source: 'project_rfi',
                    category: 'service_issue',
                    subject: rfi.subject || 'Open project query',
                    description: rfi.question || rfi.answer || '',
                    projectId: String(project._id),
                    projectName: project.name || 'Untitled project',
                    customer: owner ? { id: String(owner._id), name: owner.name, email: owner.email } : null,
                    status: rfi.status,
                    createdAt: rfi.date,
                });
            }
        }
        for (const replacement of replacements)
            tickets.push({
                id: String(replacement._id),
                source: 'material_replacement',
                category: 'material_dispute',
                subject: replacement.replacementReason || 'Material replacement dispute',
                description: replacement.disputeNotes || replacement.replacementReason,
                projectId: replacement.projectId,
                projectName: projectNames.get(replacement.projectId) || 'Project unavailable',
                owner: replacement.supplierName,
                status: replacement.status,
                resolutionType: replacement.resolutionType,
                createdAt: replacement.updatedAt || replacement.createdAt,
            });
        for (const engagement of engagements) {
            const owner = ownersById.get(engagement.customerUserId);
            for (const query of engagement.warrantyQueries || [])
                tickets.push({
                    id: String(query.id || `${engagement._id}-warranty-${tickets.length}`),
                    source: 'engagement_warranty',
                    category: 'service_issue',
                    subject: query.subject || 'Warranty service request',
                    description: query.description || '',
                    projectId: engagement.projectId,
                    projectName: engagement.projectName || projectNames.get(engagement.projectId) || 'Project unavailable',
                    customer: owner ? { id: String(owner._id), name: owner.name, email: owner.email } : null,
                    status: query.status || 'open',
                    createdAt: query.submittedAt || engagement.updatedAt,
                });
        }
        tickets.sort((a, b) => new Date(String(b.createdAt || 0)).getTime() - new Date(String(a.createdAt || 0)).getTime());
        res.json({ tickets });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load support and dispute records.' });
    }
});
adminRouter.post('/accounts/invite', requireAdmin, async (req, res) => {
    try {
        const name = String(req.body?.name || '').trim();
        const email = String(req.body?.email || '').trim().toLowerCase();
        const phone = String(req.body?.phone || '').trim();
        const role = req.body?.role;
        if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || !['client', 'admin'].includes(role)) {
            res.status(400).json({ error: 'Enter a valid name, email, and either Customer or Admin role.' });
            return;
        }
        if (role === 'admin') {
            const callerId = res.locals.subject;
            if (callerId !== '507f1f77bcf86cd799439033' && !res.locals.user?.isRootAdmin) {
                res.status(403).json({ error: 'Permission denied: Creating another administrator account requires explicit root admin authorization.' });
                return;
            }
        }
        const phoneCheck = normalizeAndValidatePhone(phone);
        if (!phoneCheck.valid) {
            res.status(400).json({ error: phoneCheck.error || 'Enter a valid mobile number.' });
            return;
        }
        if (await User.findOne({ email })) {
            res.status(409).json({ error: 'An account with this email already exists.' });
            return;
        }
        let user;
        try {
            user = await User.create({
                name,
                email,
                phone: phoneCheck.normalized,
                password: hashPassword(randomBytes(32).toString('hex')),
                role,
                status: 'pending',
                isVerified: false,
            });
        }
        catch (err) {
            if (err.code === 11000) {
                res.status(409).json({ error: 'An account with this email already exists.' });
                return;
            }
            throw err;
        }
        try {
            await sendAccountActivationInvitation({ email, phone: phoneCheck.normalized, name });
        }
        catch (err) {
            console.error('Failed to deliver account activation invitation email:', err);
        }
        res.status(201).json({
            message: 'Account invitation sent successfully. Contact verification required before activation.',
            user: { id: user._id.toString(), name, email, phone: user.phone, role, status: user.status, isVerified: user.isVerified }
        });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Could not create account invitation.' });
    }
});
adminRouter.get('/notifications', requireAdmin, async (_req, res) => {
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
        const projectAlerts = projects.flatMap((project) => (project.notifications || []).map((item) => ({ id: item.id, title: item.title || item.type, message: item.message, audience: item.recipientRole || item.recipientId || 'project participants', category: /payment|invoice/i.test(`${item.type} ${item.message}`) ? 'payment' : 'project', createdAt: item.createdAt, readAt: item.readAt, projectId: String(project._id), projectName: project.name, source: 'project' })));
        const records = [
            ...projectAlerts,
            ...selection.map((item) => ({ id: String(item._id), title: item.title, message: item.message, audience: item.recipientRole, category: 'engagement', createdAt: item.createdAt, readAt: item.readAt, source: 'architect_selection' })),
            ...contractors.map((item) => ({ id: String(item._id), title: item.title, message: item.message, audience: item.recipientRole, category: 'engagement', createdAt: item.createdAt, readAt: item.readAt, source: 'contractor_selection' })),
            ...architects.map((item) => ({ id: String(item._id), title: item.title, message: item.message, audience: 'architect', category: 'verification', createdAt: item.createdAt, isRead: item.isRead, source: 'credential_verification' })),
            ...announcements.map((item) => ({ id: String(item._id), title: item.title, message: item.message, audience: item.audience, category: 'announcement', createdAt: item.createdAt, source: 'platform_announcement' })),
            ...suppliers.map((item) => ({ id: `expiry-${item.userId}`, title: 'Supplier credential expiry reminder', message: `${item.companyName} credential expires ${new Date(item.credentialExpiryDate).toLocaleDateString()}.`, audience: item.userId, category: 'credential_expiry', createdAt: new Date(), source: 'expiry_monitor' })),
            ...assistants.map((item) => ({ id: `expiry-${item.userId}`, title: 'Government assistant credential expiry reminder', message: `${item.officerName} credential expires ${new Date(item.credentialExpiryDate).toLocaleDateString()}.`, audience: item.userId, category: 'credential_expiry', createdAt: new Date(), source: 'expiry_monitor' })),
            ...contractorsWithExpiry.flatMap((item) => [item.licenseExpiryDate && { id: `expiry-license-${item.contractorUserId}`, title: 'Contractor license expiry reminder', message: `${item.companyName} license expires ${new Date(item.licenseExpiryDate).toLocaleDateString()}.`, audience: item.contractorUserId, category: 'credential_expiry', createdAt: new Date(), source: 'expiry_monitor' }, item.insuranceExpiryDate && { id: `expiry-insurance-${item.contractorUserId}`, title: 'Contractor insurance expiry reminder', message: `${item.companyName} insurance expires ${new Date(item.insuranceExpiryDate).toLocaleDateString()}.`, audience: item.contractorUserId, category: 'credential_expiry', createdAt: new Date(), source: 'expiry_monitor' }].filter(Boolean)),
            ...architectsWithExpiry.map((item) => ({ id: `expiry-${item.userId}`, title: 'Architect license expiry reminder', message: `${item.licenseNumber || 'Architect license'} expires ${new Date(item.licenseExpiryDate).toLocaleDateString()}.`, audience: item.userId, category: 'credential_expiry', createdAt: new Date(), source: 'expiry_monitor' })),
        ].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
        res.json({ notifications: records, total: records.length });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load platform notifications.' });
    }
});
adminRouter.post('/notifications/announcements', requireAdmin, async (req, res) => {
    try {
        const title = String(req.body?.title || '').trim();
        const message = String(req.body?.message || '').trim();
        if (title.length < 3 || message.length < 5) {
            res.status(400).json({ error: 'Enter an announcement title and message.' });
            return;
        }
        const announcement = await AdminAnnouncementModel.create({ title, message, audience: String(req.body?.audience || 'all'), createdBy: String(res.locals.subject) });
        res.status(201).json({ announcement });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create platform announcement.' });
    }
});
adminRouter.get('/reports', requireAdmin, async (req, res) => {
    try {
        const from = req.query.from ? new Date(String(req.query.from)) : new Date(0);
        const to = req.query.to ? new Date(String(req.query.to)) : new Date();
        if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from > to) {
            res.status(400).json({ error: 'Choose a valid report date range.' });
            return;
        }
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
        const projectRows = projects.map((project) => ({ id: String(project._id), name: project.name, status: project.status, phase: project.currentPhase, milestoneCount: project.milestones?.length || 0, completedMilestones: (project.milestones || []).filter((item) => item.status === 'completed').length, createdAt: project.createdAt, updatedAt: project.updatedAt }));
        const financial = invoices.reduce((total, invoice) => ({ invoiced: total.invoiced + (Number(invoice.totalAmount) || 0), paid: total.paid + (Number(invoice.amountPaid) || 0), outstanding: total.outstanding + (Number(invoice.balanceDue) || 0) }), { invoiced: 0, paid: 0, outstanding: 0 });
        res.json({ period: { from, to }, summary: { customerRegistrations: users.filter((user) => user.role === 'client').length, providerRegistrations: users.filter((user) => !['client', 'admin'].includes(user.role)).length, registrationsByRole, verificationByStatus, projects: projects.length, engagements: engagements.length, financial, supportRecords: 0 }, registrations: registrationRows, projects: projectRows, engagements, invoices, supportPerformance: { available: false, reason: 'Support ticket resolution records are not yet persisted.' }, auditLogs });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate platform report.' });
    }
});
adminRouter.get('/audit-logs', requireAdmin, async (req, res) => {
    try {
        const from = req.query.from ? new Date(String(req.query.from)) : new Date(0);
        const to = req.query.to ? new Date(String(req.query.to)) : new Date();
        const logs = await AdminAuditLogModel.find({ timestamp: { $gte: from, $lte: to } }).sort({ timestamp: -1, _id: -1 }).limit(Math.min(1000, Number(req.query.limit) || 500)).lean();
        const ids = [...new Set(logs.map((item) => item.performedBy))];
        const admins = await User.find({ _id: { $in: ids } }).select('name email').lean();
        const names = new Map(admins.map((admin) => [String(admin._id), admin]));
        res.json({ logs: logs.map((item) => ({ ...item, performer: names.get(item.performedBy) || null })), total: logs.length });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load audit logs.' });
    }
});
adminRouter.get('/settings', requireAdmin, async (_req, res) => {
    try {
        const settings = await PlatformSettingsModel.findOne({ key: 'platform' }).lean();
        res.json({ settings: settings || { key: 'platform', companyProfile: {}, branding: {}, serviceCategories: [], documentRequirements: [], verificationRules: {}, notificationTemplates: {}, securityPolicies: {}, paymentConfiguration: {} } });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load platform settings.' });
    }
});
adminRouter.put('/settings', requireAdmin, async (req, res) => {
    try {
        const allowed = ['companyProfile', 'branding', 'serviceCategories', 'documentRequirements', 'verificationRules', 'notificationTemplates', 'securityPolicies', 'paymentConfiguration'];
        const payload = Object.fromEntries(allowed.filter((key) => req.body?.[key] !== undefined).map((key) => [key, req.body[key]]));
        const containsSecret = (value) => {
            if (!value || typeof value !== 'object')
                return false;
            return Object.entries(value).some(([key, nested]) => /secret|token|private.?key|credential/i.test(key) || containsSecret(nested));
        };
        if ('paymentConfiguration' in payload) {
            if (containsSecret(payload.paymentConfiguration)) {
                res.status(400).json({ error: 'Payment secrets must be managed by the secure deployment environment.' });
                return;
            }
        }
        if ('securityPolicies' in payload) {
            const securityPolicies = payload.securityPolicies;
            const standardSessionHours = Number(securityPolicies?.standardSessionHours ?? 8);
            const rememberedSessionDays = Number(securityPolicies?.rememberedSessionDays ?? 30);
            if (!Number.isInteger(standardSessionHours) || standardSessionHours < 1 || standardSessionHours > 24) {
                res.status(400).json({ error: 'Standard session length must be between 1 and 24 hours.' });
                return;
            }
            if (!Number.isInteger(rememberedSessionDays) || rememberedSessionDays < 1 || rememberedSessionDays > 90) {
                res.status(400).json({ error: 'Remembered session length must be between 1 and 90 days.' });
                return;
            }
            payload.securityPolicies = { ...securityPolicies, standardSessionHours, rememberedSessionDays };
        }
        const settings = await PlatformSettingsModel.findOneAndUpdate({ key: 'platform' }, { $set: { ...payload, updatedBy: String(res.locals.subject) } }, { returnDocument: 'after', upsert: true });
        res.json({ settings });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update platform settings.' });
    }
});
adminRouter.get('/profile', requireAdmin, async (_req, res) => {
    try {
        const user = await User.findById(res.locals.subject).select('name email phone profilePhotoUrl twoFactorEnabled status createdAt').lean();
        if (!user) {
            res.status(404).json({ error: 'Administrator account not found.' });
            return;
        }
        res.json({ profile: user, securityCapabilities: { twoFactorManagementAvailable: false, activeSessionManagementAvailable: false } });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load administrator profile.' });
    }
});
adminRouter.patch('/profile', requireAdmin, async (req, res) => {
    try {
        const updates = {};
        for (const key of ['name', 'phone', 'profilePhotoUrl'])
            if (req.body?.[key] !== undefined)
                updates[key] = String(req.body[key]).trim();
        const profile = await User.findByIdAndUpdate(res.locals.subject, { $set: updates }, { returnDocument: 'after', runValidators: true }).select('name email phone profilePhotoUrl twoFactorEnabled status');
        res.json({ profile });
    }
    catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update administrator profile.' });
    }
});
adminRouter.post('/profile/change-password', requireAdmin, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body || {};
        if (typeof newPassword !== 'string' || newPassword.length < 12) {
            res.status(400).json({ error: 'New password must be at least 12 characters.' });
            return;
        }
        const user = await User.findById(res.locals.subject).select('+password');
        if (!user?.password || !comparePassword(String(currentPassword || ''), user.password)) {
            res.status(400).json({ error: 'Current password is incorrect.' });
            return;
        }
        user.password = hashPassword(newPassword);
        await user.save();
        revokeAllUserSessions(String(user._id));
        res.json({ message: 'Password changed. Sign in again with the new password.' });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to change password.' });
    }
});
// POST /api/v1/admin/users/:userId/suspend - Suspend User Account & Revoke Sessions Immediately
adminRouter.post('/users/:userId/suspend', requireAdmin, async (req, res) => {
    try {
        const callerId = res.locals.subject;
        const targetUserId = req.params.userId;
        // Security: Prevent self-suspension
        if (targetUserId === callerId) {
            res.status(400).json({ error: 'Self-modification of account status is prohibited' });
            return;
        }
        const reason = String(req.body?.reason || '').trim();
        if (!reason) {
            res.status(400).json({ error: 'A mandatory suspension reason is required.' });
            return;
        }
        const targetUser = await User.findById(targetUserId);
        if (!targetUser) {
            res.status(404).json({ error: 'Target user account not found' });
            return;
        }
        // Update DB status to suspended and persist reason
        targetUser.status = 'suspended';
        targetUser.suspensionReason = reason;
        await targetUser.save();
        // Revoke active sessions immediately in memory and database
        revokeAllUserSessions(targetUserId);
        await RevokedToken.create({
            tokenHash: `user-suspended-${targetUserId}-${Date.now()}`,
            userId: targetUserId,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30-day retention
        }).catch(() => { });
        res.status(200).json({
            status: 'success',
            message: 'Account suspended and all active sessions revoked immediately.',
            user: {
                id: targetUser._id.toString(),
                email: targetUser.email,
                status: targetUser.status,
            },
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to suspend account';
        res.status(500).json({ error: msg });
    }
});
// POST /api/v1/admin/users/:userId/reactivate - Reactivate User Account
adminRouter.post('/users/:userId/reactivate', requireAdmin, async (req, res) => {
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
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to reactivate account';
        res.status(500).json({ error: msg });
    }
});

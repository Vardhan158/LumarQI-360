import { AdminAuditLogModel } from './AdminAuditLogModel.js';
import { User } from '../../auth/domain/User.js';
import { CustomerProject } from '../../customer/domain/CustomerProject.js';
import { PlatformSettingsModel } from './PlatformSettingsModel.js';
function safeRecord(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return null;
    const denied = /password|token|secret|authorization|cookie|accountNumber|ifsc/i;
    const clean = (item) => {
        if (Array.isArray(item))
            return item.map(clean);
        if (item && typeof item === 'object' && !(item instanceof Date)) {
            return Object.fromEntries(Object.entries(item).filter(([key]) => !denied.test(key)).map(([key, nested]) => [key, clean(nested)]));
        }
        return item;
    };
    return clean(value);
}
export const auditAdminRequest = async (req, res, next) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
        next();
        return;
    }
    const adminId = String(res.locals.subject || '');
    const path = req.originalUrl.split('?')[0];
    const parts = path.split('/').filter(Boolean);
    const entity = parts[3] || 'platform';
    const entityId = parts.find((part, index) => index >= 3 && /^[a-f\d]{24}$/i.test(part));
    let previousValue = null;
    try {
        if (entity === 'users' && entityId) {
            const user = await User.findById(entityId).select('name email phone role status isVerified').lean();
            previousValue = safeRecord(user);
        }
        else if (entity === 'projects' && entityId) {
            const project = await CustomerProject.findById(entityId).select('name status currentPhase scopeVersion scopeApproved totalBudget selectedArchitectId selectedContractorId').lean();
            previousValue = safeRecord(project);
        }
        else if (entity === 'settings') {
            const settings = await PlatformSettingsModel.findOne({ key: 'platform' }).lean();
            previousValue = safeRecord(settings);
        }
        else if (entity === 'profile') {
            const user = await User.findById(adminId).select('name email phone profilePhotoUrl role status isVerified').lean();
            previousValue = safeRecord(user);
        }
    }
    catch { /* preserve the audit entry even when the prior snapshot cannot be read */ }
    const json = res.json.bind(res);
    res.json = ((body) => {
        res.locals.auditUpdatedValue = body;
        return json(body);
    });
    res.once('finish', () => {
        if (!adminId || res.statusCode >= 400)
            return;
        void AdminAuditLogModel.create({
            performedBy: adminId, action: `${req.method.toLowerCase()}:${parts.slice(3).join('/')}`,
            entity, ...(entityId ? { entityId } : {}), previousValue,
            updatedValue: safeRecord({ request: req.body, response: res.locals.auditUpdatedValue }),
            timestamp: new Date(), method: req.method, path, responseStatus: res.statusCode,
        }).catch(() => { });
    });
    next();
};

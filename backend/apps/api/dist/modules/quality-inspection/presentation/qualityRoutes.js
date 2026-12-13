import { Router } from 'express';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { QualityInspectionDomainError } from '../domain/errors.js';
function handleControllerError(res, err, defaultMessage) {
    const errObj = err;
    if (err instanceof QualityInspectionDomainError || (errObj && typeof errObj === 'object' && errObj.name === 'QualityInspectionDomainError')) {
        res.status(errObj?.statusCode || 400).json({
            error: errObj?.message || defaultMessage,
            code: errObj?.code,
            details: errObj?.details,
        });
        return;
    }
    const msg = err instanceof Error ? err.message : defaultMessage;
    res.status(500).json({ error: msg });
}
export function createQualityInspectionRouter(service) {
    const router = Router();
    router.use(authenticate);
    // 123-126 Inspections
    router.get('/projects/:projectId/inspections', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const data = await service.listInspections(userId, projectId);
            res.json({ status: 'success', data });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load quality inspections.');
        }
    });
    router.post('/projects/:projectId/interior-inspections', requireRole('quality_inspector'), async (req, res) => {
        try {
            const data = await service.scheduleInteriorInspection(res.locals.subject, req.params.projectId, req.body);
            res.status(201).json({ status: 'success', message: 'Interior inspection scheduled against the approved scope and specification.', data });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to schedule interior inspection.');
        }
    });
    router.post('/inspections/:inspectionId/result', requireRole('quality_inspector', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const inspectionId = req.params.inspectionId;
            const updated = await service.recordInspectionResult(userId, inspectionId, req.body);
            res.json({ status: 'success', message: 'Inspection result recorded.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to record inspection result.');
        }
    });
    // 127 Defects & NCRs
    router.get('/projects/:projectId/defects', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const data = await service.listDefects(userId, projectId);
            res.json({ status: 'success', data });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load defects.');
        }
    });
    // 128 Rectification
    router.get('/projects/:projectId/rectifications', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const data = await service.listRectifications(userId, projectId);
            res.json({ status: 'success', data });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load rectifications.');
        }
    });
    router.post('/defects/:ncrId/rectifications', requireRole('contractor', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const ncrId = req.params.ncrId;
            const payload = {
                ...req.body,
                expectedCompletionDate: new Date(req.body.expectedCompletionDate),
            };
            const created = await service.submitRectification(userId, ncrId, payload);
            res.status(201).json({ status: 'success', message: 'Rectification submitted.', data: created });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to submit rectification.');
        }
    });
    router.post('/defects/:ncrId/verify', requireRole('quality_inspector', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const ncrId = req.params.ncrId;
            const verified = await service.verifyRectificationAndCloseDefect(userId, ncrId);
            res.json({ status: 'success', message: 'Defect verified and closed.', data: verified });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to verify defect.');
        }
    });
    // 130-131 Quality Certificates
    router.get('/projects/:projectId/certificates', async (req, res) => {
        try {
            const userId = res.locals.subject;
            const projectId = req.params.projectId;
            const data = await service.listCertificates(userId, projectId);
            res.json({ status: 'success', data });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to load quality certificates.');
        }
    });
    router.post('/inspections/:inspectionId/certificate', requireRole('quality_inspector', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const inspectionId = req.params.inspectionId;
            const cert = await service.issueQualityCertificate(userId, inspectionId);
            res.status(201).json({ status: 'success', message: 'Quality certificate issued.', data: cert });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to issue quality certificate.');
        }
    });
    router.put('/certificates/:certificateId/status', requireRole('quality_inspector', 'admin'), async (req, res) => {
        try {
            const userId = res.locals.subject;
            const certificateId = req.params.certificateId;
            const { status } = req.body;
            const updated = await service.updateCertificateStatus(userId, certificateId, status);
            res.json({ status: 'success', message: 'Certificate status updated.', data: updated });
        }
        catch (err) {
            handleControllerError(res, err, 'Failed to update certificate status.');
        }
    });
    return router;
}

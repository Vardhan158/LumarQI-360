import { QualityInspectionModel } from '../models/QualityInspectionModel.js';
import { DefectNcrModel } from '../models/DefectNcrModel.js';
import { RectificationModel } from '../models/RectificationModel.js';
import { QualityCertificateModel } from '../models/QualityCertificateModel.js';
function unwrapDoc(doc) {
    const candidate = doc;
    return (candidate && typeof candidate.toObject === 'function' ? candidate.toObject() : doc);
}
function toInspectionEntity(doc) {
    const obj = unwrapDoc(doc);
    const idStr = obj._id ? obj._id.toString() : (obj.id || 'insp-id');
    return {
        id: idStr,
        inspectionReference: obj.inspectionReference || `Q-INSP-${idStr}`,
        tenantId: obj.tenantId || 'default-tenant',
        projectId: obj.projectId,
        scopeVersion: obj.scopeVersion,
        sourceDrawingPackageId: obj.sourceDrawingPackageId,
        qualityPurpose: obj.qualityPurpose,
        phaseName: obj.phaseName || 'General Phase',
        workPackageId: obj.workPackageId,
        milestoneId: obj.milestoneId,
        inspectionType: obj.inspectionType || 'Standard Quality Inspection',
        inspectorUserId: obj.inspectorUserId,
        inspectorName: obj.inspectorName,
        plannedDate: new Date(obj.plannedDate || Date.now()),
        actualDate: obj.actualDate ? new Date(obj.actualDate) : undefined,
        status: obj.status || 'scheduled',
        criteria: obj.criteria || [],
        inspectorRemarks: obj.inspectorRemarks,
        evidenceKeys: obj.evidenceKeys || [],
        originalInspectionId: obj.originalInspectionId,
        ncrId: obj.ncrId,
        rectificationId: obj.rectificationId,
        specVersion: obj.specVersion || 'v1.0',
        createdAt: new Date(obj.createdAt || Date.now()),
        updatedAt: new Date(obj.updatedAt || Date.now()),
    };
}
function toDefectEntity(doc) {
    const obj = unwrapDoc(doc);
    const idStr = obj._id ? obj._id.toString() : (obj.id || 'ncr-id');
    return {
        id: idStr,
        ncrReference: obj.ncrReference || `NCR-${idStr}`,
        tenantId: obj.tenantId || 'default-tenant',
        projectId: obj.projectId,
        inspectionId: obj.inspectionId,
        workPackageId: obj.workPackageId,
        milestoneId: obj.milestoneId,
        description: obj.description || 'Defect Description',
        severity: obj.severity || 'medium',
        responsibleContractorId: obj.responsibleContractorId || 'contractor-1',
        dueDate: new Date(obj.dueDate || Date.now()),
        status: obj.status || 'open',
        evidenceKeys: obj.evidenceKeys || [],
        createdAt: new Date(obj.createdAt || Date.now()),
        updatedAt: new Date(obj.updatedAt || Date.now()),
    };
}
function toRectificationEntity(doc) {
    const obj = unwrapDoc(doc);
    const idStr = obj._id ? obj._id.toString() : (obj.id || 'rec-id');
    return {
        id: idStr,
        rectificationReference: obj.rectificationReference || `REC-${idStr}`,
        tenantId: obj.tenantId || 'default-tenant',
        projectId: obj.projectId,
        ncrId: obj.ncrId,
        assignedPersonnelId: obj.assignedPersonnelId || 'contractor-1',
        proposedAction: obj.proposedAction || 'Proposed Rectification',
        startDate: new Date(obj.startDate || Date.now()),
        expectedCompletionDate: new Date(obj.expectedCompletionDate || Date.now()),
        actualCompletionDate: obj.actualCompletionDate ? new Date(obj.actualCompletionDate) : undefined,
        evidenceKeys: obj.evidenceKeys || [],
        status: obj.status || 'in_progress',
        createdAt: new Date(obj.createdAt || Date.now()),
        updatedAt: new Date(obj.updatedAt || Date.now()),
    };
}
function toCertificateEntity(doc) {
    const obj = unwrapDoc(doc);
    const idStr = obj._id ? obj._id.toString() : (obj.id || 'cert-id');
    return {
        id: idStr,
        certificateReference: obj.certificateReference || `CERT-${idStr}`,
        tenantId: obj.tenantId || 'default-tenant',
        projectId: obj.projectId,
        scopeVersion: obj.scopeVersion,
        workPackageId: obj.workPackageId,
        milestoneId: obj.milestoneId,
        inspectionId: obj.inspectionId,
        certifierUserId: obj.certifierUserId || 'inspector-1',
        certifierName: obj.certifierName || 'Independent Inspector',
        certificationDate: new Date(obj.certificationDate || Date.now()),
        status: obj.status || 'active',
        specVersion: obj.specVersion || 'v1.0',
        createdAt: new Date(obj.createdAt || Date.now()),
        updatedAt: new Date(obj.updatedAt || Date.now()),
    };
}
export class MongooseQualityInspectionRepository {
    async create(entity) {
        const created = await QualityInspectionModel.create(entity);
        return toInspectionEntity(created);
    }
    async findById(id) {
        const found = await QualityInspectionModel.findById(id);
        return found ? toInspectionEntity(found) : null;
    }
    async listByProject(projectId) {
        const docs = await QualityInspectionModel.find({ projectId }).sort({ plannedDate: -1 });
        return docs.map(toInspectionEntity);
    }
    async updateById(id, updates) {
        const updated = await QualityInspectionModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
        return updated ? toInspectionEntity(updated) : null;
    }
}
export class MongooseDefectNcrRepository {
    async create(entity) {
        const created = await DefectNcrModel.create(entity);
        return toDefectEntity(created);
    }
    async findById(id) {
        const found = await DefectNcrModel.findById(id);
        return found ? toDefectEntity(found) : null;
    }
    async listByProject(projectId) {
        const docs = await DefectNcrModel.find({ projectId }).sort({ createdAt: -1 });
        return docs.map(toDefectEntity);
    }
    async updateById(id, updates) {
        const updated = await DefectNcrModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
        return updated ? toDefectEntity(updated) : null;
    }
}
export class MongooseRectificationRepository {
    async create(entity) {
        const created = await RectificationModel.create(entity);
        return toRectificationEntity(created);
    }
    async findById(id) {
        const found = await RectificationModel.findById(id);
        return found ? toRectificationEntity(found) : null;
    }
    async listByProject(projectId) {
        const docs = await RectificationModel.find({ projectId }).sort({ createdAt: -1 });
        return docs.map(toRectificationEntity);
    }
    async updateById(id, updates) {
        const updated = await RectificationModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
        return updated ? toRectificationEntity(updated) : null;
    }
}
export class MongooseQualityCertificateRepository {
    async create(entity) {
        const created = await QualityCertificateModel.create(entity);
        return toCertificateEntity(created);
    }
    async findById(id) {
        const found = await QualityCertificateModel.findById(id);
        return found ? toCertificateEntity(found) : null;
    }
    async listByProject(projectId) {
        const docs = await QualityCertificateModel.find({ projectId }).sort({ certificationDate: -1 });
        return docs.map(toCertificateEntity);
    }
    async updateById(id, updates) {
        const updated = await QualityCertificateModel.findByIdAndUpdate(id, { $set: updates }, { new: true });
        return updated ? toCertificateEntity(updated) : null;
    }
}

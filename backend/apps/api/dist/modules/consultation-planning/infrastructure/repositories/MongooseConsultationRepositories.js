import { DrawingPackageModel } from '../models/DrawingPackageModel.js';
import { DrawingCommentModel } from '../models/DrawingCommentModel.js';
import { DesignRevisionRequestModel } from '../models/DesignRevisionRequestModel.js';
import { RfiModel } from '../models/RfiModel.js';
import { ConsultationAppointmentModel } from '../models/ConsultationAppointmentModel.js';
import { DesignApprovalHistoryModel } from '../models/DesignApprovalHistoryModel.js';
import { SiteSurveyReportModel } from '../models/SiteSurveyReportModel.js';
function toDrawingPackageEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
        id: obj._id.toString(),
        tenantId: obj.tenantId,
        projectId: obj.projectId,
        scopeVersion: obj.scopeVersion,
        architectUserId: obj.architectUserId,
        title: obj.title,
        category: obj.category,
        versionNumber: obj.versionNumber,
        isLatest: obj.isLatest,
        status: obj.status,
        description: obj.description,
        files: obj.files || [],
        professionalSignoffs: obj.professionalSignoffs || [],
        approvedByUserId: obj.approvedByUserId,
        approvedAt: obj.approvedAt ? new Date(obj.approvedAt) : undefined,
        approvalRemarks: obj.approvalRemarks,
        createdAt: new Date(obj.createdAt),
        updatedAt: new Date(obj.updatedAt),
    };
}
function toCommentEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
        id: obj._id.toString(),
        drawingId: obj.drawingId,
        projectId: obj.projectId,
        versionNumber: obj.versionNumber,
        authorUserId: obj.authorUserId,
        authorName: obj.authorName,
        authorRole: obj.authorRole,
        commentText: obj.commentText,
        architectResponse: obj.architectResponse,
        respondedAt: obj.respondedAt ? new Date(obj.respondedAt) : undefined,
        createdAt: new Date(obj.createdAt),
    };
}
function toRevisionRequestEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
        id: obj._id.toString(),
        drawingId: obj.drawingId,
        projectId: obj.projectId,
        requestedByUserId: obj.requestedByUserId,
        versionNumber: obj.versionNumber,
        reason: obj.reason,
        impactDescription: obj.impactDescription,
        scopeImpact: obj.scopeImpact,
        budgetImpact: obj.budgetImpact,
        scheduleImpact: obj.scheduleImpact,
        permitImpact: obj.permitImpact,
        changeApprovalStatus: obj.changeApprovalStatus || 'pending',
        changeApprovalBlocked: !!obj.changeApprovalBlocked,
        status: obj.status,
        addressedInVersionNumber: obj.addressedInVersionNumber,
        createdAt: new Date(obj.createdAt),
        updatedAt: new Date(obj.updatedAt),
    };
}
function toRfiEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
        id: obj._id.toString(),
        projectId: obj.projectId,
        drawingId: obj.drawingId,
        versionNumber: obj.versionNumber,
        requestedByUserId: obj.requestedByUserId,
        requestedByName: obj.requestedByName,
        assignedArchitectUserId: obj.assignedArchitectUserId,
        subject: obj.subject,
        question: obj.question,
        answer: obj.answer,
        answeredAt: obj.answeredAt ? new Date(obj.answeredAt) : undefined,
        status: obj.status,
        createdAt: new Date(obj.createdAt),
        updatedAt: new Date(obj.updatedAt),
    };
}
function toAppointmentEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
        id: obj._id.toString(),
        projectId: obj.projectId,
        customerUserId: obj.customerUserId,
        architectUserId: obj.architectUserId,
        requestedDate: obj.requestedDate,
        requestedTimeSlot: obj.requestedTimeSlot,
        purpose: obj.purpose,
        meetingMode: obj.meetingMode,
        status: obj.status,
        cancellationReason: obj.cancellationReason,
        notes: obj.notes,
        createdAt: new Date(obj.createdAt),
        updatedAt: new Date(obj.updatedAt),
    };
}
function toApprovalHistoryEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
        id: obj._id.toString(),
        projectId: obj.projectId,
        drawingId: obj.drawingId,
        versionNumber: obj.versionNumber,
        decision: obj.decision,
        decisionReason: obj.decisionReason,
        actorUserId: obj.actorUserId,
        actorRole: obj.actorRole,
        timestamp: new Date(obj.timestamp),
    };
}
function toSiteSurveyReportEntity(doc) {
    const obj = doc.toObject ? doc.toObject() : doc;
    return {
        id: obj._id.toString(),
        projectId: obj.projectId,
        surveyorUserId: obj.surveyorUserId,
        surveyorName: obj.surveyorName,
        surveyDate: new Date(obj.surveyDate),
        propertyDimensions: obj.propertyDimensions,
        siteObservations: obj.siteObservations || [],
        constraints: obj.constraints || [],
        feasibilityFindings: obj.feasibilityFindings,
        status: obj.status,
        conditions: obj.conditions || [],
        documents: obj.documents || [],
        createdAt: new Date(obj.createdAt),
    };
}
export class MongooseDrawingPackageRepository {
    async create(entity) {
        const created = await DrawingPackageModel.create(entity);
        return toDrawingPackageEntity(created);
    }
    async findById(id) {
        const found = await DrawingPackageModel.findById(id);
        return found ? toDrawingPackageEntity(found) : null;
    }
    async findLatestByProjectAndTitle(projectId, title) {
        const found = await DrawingPackageModel.findOne({ projectId, title, isLatest: true });
        return found ? toDrawingPackageEntity(found) : null;
    }
    async listByProject(projectId, category) {
        const query = { projectId, isLatest: true };
        if (category)
            query.category = category;
        const docs = await DrawingPackageModel.find(query).sort({ category: 1, title: 1 });
        return docs.map(toDrawingPackageEntity);
    }
    async listRevisionsForDrawing(projectId, title) {
        const docs = await DrawingPackageModel.find({ projectId, title }).sort({ versionNumber: -1 });
        return docs.map(toDrawingPackageEntity);
    }
    async updateById(id, updates) {
        const updated = await DrawingPackageModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
        return updated ? toDrawingPackageEntity(updated) : null;
    }
    async atomicTransitionStatus(id, expectedStatuses, updates) {
        const updated = await DrawingPackageModel.findOneAndUpdate({ _id: id, status: { $in: expectedStatuses } }, { $set: updates }, { returnDocument: 'after' });
        return updated ? toDrawingPackageEntity(updated) : null;
    }
}
export class MongooseDrawingCommentRepository {
    async create(entity) {
        const created = await DrawingCommentModel.create(entity);
        return toCommentEntity(created);
    }
    async findById(id) {
        const found = await DrawingCommentModel.findById(id);
        return found ? toCommentEntity(found) : null;
    }
    async listByDrawing(drawingId) {
        const docs = await DrawingCommentModel.find({ drawingId }).sort({ createdAt: 1 });
        return docs.map(toCommentEntity);
    }
    async updateById(id, updates) {
        const updated = await DrawingCommentModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
        return updated ? toCommentEntity(updated) : null;
    }
}
export class MongooseDesignRevisionRequestRepository {
    async create(entity) {
        const created = await DesignRevisionRequestModel.create(entity);
        return toRevisionRequestEntity(created);
    }
    async findById(id) {
        const found = await DesignRevisionRequestModel.findById(id);
        return found ? toRevisionRequestEntity(found) : null;
    }
    async listByProject(projectId) {
        const docs = await DesignRevisionRequestModel.find({ projectId }).sort({ createdAt: -1 });
        return docs.map(toRevisionRequestEntity);
    }
    async updateById(id, updates) {
        const updated = await DesignRevisionRequestModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
        return updated ? toRevisionRequestEntity(updated) : null;
    }
}
export class MongooseRfiRepository {
    async create(entity) {
        const created = await RfiModel.create(entity);
        return toRfiEntity(created);
    }
    async findById(id) {
        const found = await RfiModel.findById(id);
        return found ? toRfiEntity(found) : null;
    }
    async listByProject(projectId, status) {
        const query = { projectId };
        if (status)
            query.status = status;
        const docs = await RfiModel.find(query).sort({ createdAt: -1 });
        return docs.map(toRfiEntity);
    }
    async updateById(id, updates) {
        const updated = await RfiModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
        return updated ? toRfiEntity(updated) : null;
    }
}
export class MongooseConsultationAppointmentRepository {
    async create(entity) {
        const created = await ConsultationAppointmentModel.create(entity);
        return toAppointmentEntity(created);
    }
    async findById(id) {
        const found = await ConsultationAppointmentModel.findById(id);
        return found ? toAppointmentEntity(found) : null;
    }
    async findConflicting(architectUserId, requestedDate, requestedTimeSlot) {
        const found = await ConsultationAppointmentModel.findOne({
            architectUserId,
            requestedDate,
            requestedTimeSlot,
            status: { $in: ['requested', 'confirmed'] },
        });
        return found ? toAppointmentEntity(found) : null;
    }
    async listByCustomer(customerUserId) {
        const docs = await ConsultationAppointmentModel.find({ customerUserId }).sort({ requestedDate: 1 });
        return docs.map(toAppointmentEntity);
    }
    async listByArchitect(architectUserId) {
        const docs = await ConsultationAppointmentModel.find({ architectUserId }).sort({ requestedDate: 1 });
        return docs.map(toAppointmentEntity);
    }
    async listByProject(projectId) {
        const docs = await ConsultationAppointmentModel.find({ projectId }).sort({ requestedDate: 1 });
        return docs.map(toAppointmentEntity);
    }
    async updateById(id, updates) {
        const updated = await ConsultationAppointmentModel.findByIdAndUpdate(id, { $set: updates }, { returnDocument: 'after' });
        return updated ? toAppointmentEntity(updated) : null;
    }
}
export class MongooseDesignApprovalHistoryRepository {
    async record(history) {
        const created = await DesignApprovalHistoryModel.create(history);
        return toApprovalHistoryEntity(created);
    }
    async listByDrawing(drawingId) {
        const docs = await DesignApprovalHistoryModel.find({ drawingId }).sort({ timestamp: -1 });
        return docs.map(toApprovalHistoryEntity);
    }
    async listByProject(projectId) {
        const docs = await DesignApprovalHistoryModel.find({ projectId }).sort({ timestamp: -1 });
        return docs.map(toApprovalHistoryEntity);
    }
}
export class MongooseSiteSurveyReportRepository {
    async create(entity) {
        const created = await SiteSurveyReportModel.create(entity);
        return toSiteSurveyReportEntity(created);
    }
    async findByProject(projectId) {
        const found = await SiteSurveyReportModel.findOne({ projectId });
        return found ? toSiteSurveyReportEntity(found) : null;
    }
}

import { SelectionAuditModel } from '../../../architect-selection/index.js';
export class SelectionConsultationAuditAdapter {
    async record(input) {
        const doc = await SelectionAuditModel.create({
            tenantId: input.tenantId,
            projectId: input.projectId,
            engagementId: input.engagementId,
            action: input.action,
            actorUserId: input.actorUserId,
            actorRole: input.actorRole,
            reason: input.reason,
            notes: input.notes,
            metadata: input.metadata,
            occurredAt: input.occurredAt,
        });
        return {
            id: String(doc._id),
            tenantId: doc.tenantId,
            projectId: doc.projectId,
            engagementId: doc.engagementId,
            action: doc.action,
            actorUserId: doc.actorUserId,
            actorRole: doc.actorRole,
            reason: doc.reason,
            notes: doc.notes,
            metadata: doc.metadata,
            occurredAt: doc.occurredAt,
        };
    }
    async listByConsultation(tenantId, projectId, consultationId) {
        const docs = await SelectionAuditModel.find({
            tenantId,
            projectId,
            'metadata.consultationId': consultationId,
        })
            .sort({ occurredAt: 1 })
            .lean();
        return docs.map((doc) => ({
            id: String(doc._id),
            tenantId: doc.tenantId,
            projectId: doc.projectId,
            engagementId: doc.engagementId,
            action: doc.action,
            actorUserId: doc.actorUserId,
            actorRole: doc.actorRole,
            reason: doc.reason,
            notes: doc.notes,
            metadata: doc.metadata,
            occurredAt: doc.occurredAt,
        }));
    }
    async listBySiteAssessment(tenantId, projectId, assessmentId) {
        const docs = await SelectionAuditModel.find({
            tenantId,
            projectId,
            'metadata.assessmentId': assessmentId,
        })
            .sort({ occurredAt: 1 })
            .lean();
        return docs.map((doc) => ({
            id: String(doc._id),
            tenantId: doc.tenantId,
            projectId: doc.projectId,
            engagementId: doc.engagementId,
            action: doc.action,
            actorUserId: doc.actorUserId,
            actorRole: doc.actorRole,
            reason: doc.reason,
            notes: doc.notes,
            metadata: doc.metadata,
            occurredAt: doc.occurredAt,
        }));
    }
    async listByDesignPackage(tenantId, projectId, designPackageId) {
        const docs = await SelectionAuditModel.find({
            tenantId,
            projectId,
            'metadata.designPackageId': designPackageId,
        })
            .sort({ occurredAt: 1 })
            .lean();
        return docs.map((doc) => ({
            id: String(doc._id),
            tenantId: doc.tenantId,
            projectId: doc.projectId,
            engagementId: doc.engagementId,
            action: doc.action,
            actorUserId: doc.actorUserId,
            actorRole: doc.actorRole,
            reason: doc.reason,
            notes: doc.notes,
            metadata: doc.metadata,
            occurredAt: doc.occurredAt,
        }));
    }
    async listByCoordination(tenantId, projectId, coordinationId) {
        const docs = await SelectionAuditModel.find({
            tenantId,
            projectId,
            'metadata.coordinationId': coordinationId,
        })
            .sort({ occurredAt: 1 })
            .lean();
        return docs.map((doc) => ({
            id: String(doc._id),
            tenantId: doc.tenantId,
            projectId: doc.projectId,
            engagementId: doc.engagementId,
            action: doc.action,
            actorUserId: doc.actorUserId,
            actorRole: doc.actorRole,
            reason: doc.reason,
            notes: doc.notes,
            metadata: doc.metadata,
            occurredAt: doc.occurredAt,
        }));
    }
}

import { SelectionAuditModel } from '../../../architect-selection/index.js';
import type { ConsultationAuditPort } from '../../domain/ports.js';
import type { ConsultationAuditAction, ConsultationAuditLogEntry } from '../../domain/types.js';

export class SelectionConsultationAuditAdapter implements ConsultationAuditPort {
  async record(input: {
    tenantId: string;
    projectId: string;
    engagementId?: string;
    action: ConsultationAuditAction;
    actorUserId: string;
    actorRole: string;
    reason?: string;
    notes?: string;
    metadata?: Record<string, unknown>;
    occurredAt: Date;
  }): Promise<ConsultationAuditLogEntry> {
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

  async listByConsultation(
    tenantId: string,
    projectId: string,
    consultationId: string
  ): Promise<ConsultationAuditLogEntry[]> {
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
      metadata: doc.metadata as Record<string, unknown> | undefined,
      occurredAt: doc.occurredAt,
    }));
  }

  async listBySiteAssessment(
    tenantId: string,
    projectId: string,
    assessmentId: string
  ): Promise<ConsultationAuditLogEntry[]> {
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
      metadata: doc.metadata as Record<string, unknown> | undefined,
      occurredAt: doc.occurredAt,
    }));
  }

  async listByDesignPackage(
    tenantId: string,
    projectId: string,
    designPackageId: string
  ): Promise<ConsultationAuditLogEntry[]> {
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
      metadata: doc.metadata as Record<string, unknown> | undefined,
      occurredAt: doc.occurredAt,
    }));
  }

  async listByCoordination(
    tenantId: string,
    projectId: string,
    coordinationId: string
  ): Promise<ConsultationAuditLogEntry[]> {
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
      metadata: doc.metadata as Record<string, unknown> | undefined,
      occurredAt: doc.occurredAt,
    }));
  }
}

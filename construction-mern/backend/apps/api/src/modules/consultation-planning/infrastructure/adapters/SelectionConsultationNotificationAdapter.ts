import { SelectionNotificationModel } from '../../../architect-selection/index.js';
import type { ConsultationNotificationPort } from '../../domain/ports.js';
import type {
  ConsultationNotificationItem,
  ConsultationNotificationType,
} from '../../domain/types.js';

export class SelectionConsultationNotificationAdapter implements ConsultationNotificationPort {
  async notify(input: {
    recipientUserId: string;
    recipientRole: string;
    type: ConsultationNotificationType;
    title: string;
    message: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await SelectionNotificationModel.create({
      recipientUserId: input.recipientUserId,
      recipientRole: input.recipientRole,
      type: input.type,
      title: input.title,
      message: input.message,
      metadata: input.metadata,
    });
  }

  async listConsultationNotifications(
    recipientUserId: string
  ): Promise<ConsultationNotificationItem[]> {
    const docs = await SelectionNotificationModel.find({
      recipientUserId,
      type: {
        $regex:
          /^(CONSULTATION_|SITE_VISIT_|SITE_ASSESSMENT_|ARCHITECTURAL_DESIGN_|ARCHITECTURAL_DRAWING_|COORDINATION_|SPECIALIST_)/,
      },
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return docs.map((doc) => ({
      id: String(doc._id),
      recipientUserId: doc.recipientUserId,
      recipientRole: doc.recipientRole,
      type: doc.type,
      title: doc.title,
      message: doc.message,
      isRead: Boolean(doc.isRead),
      readAt: doc.readAt,
      metadata: doc.metadata as Record<string, unknown> | undefined,
      createdAt: doc.createdAt,
    }));
  }
}

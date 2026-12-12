export {
  ConsultationPlanningService,
  type CreateActionItemInput,
  type CreateConsultationInput,
  type ProposeRescheduleInput,
  type RecordConsultationNotesInput,
  type UpdateActionItemInput,
} from './application/ConsultationPlanningService.js';
export { ConsultationPlanningDomainError } from './domain/errors.js';
export type {
  ActionItemStatus,
  ArchitectAuthorizedConsultationProject,
  ConsultationActionItemEntity,
  ConsultationAppointmentEntity,
  ConsultationAuditAction,
  ConsultationAuditLogEntry,
  ConsultationDetailView,
  ConsultationMode,
  ConsultationNotificationItem,
  ConsultationNotificationType,
  ConsultationPendingReschedule,
  ConsultationRescheduleHistoryEntry,
  ConsultationScheduleListView,
  ConsultationStatus,
  ConsultationSupportingDocumentEntity,
  CustomerVisibleConsultationView,
} from './domain/types.js';
export { ConsultationAppointmentModel } from './infrastructure/models/ConsultationAppointmentModel.js';
export {
  createArchitectConsultationRouter,
  createCustomerConsultationRouter,
  createDefaultConsultationPlanningService,
} from './presentation/consultationRoutes.js';

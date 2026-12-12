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
export {
  SiteAssessmentService,
  type CreateSiteAssessmentDraftInput,
  type ScheduleSiteVisitInput,
  type UpdateSiteAssessmentDraftInput,
} from './application/SiteAssessmentService.js';
export type {
  AreaUnit,
  CustomerVisibleSiteAssessmentView,
  DimensionUnit,
  FeasibilityRecommendation,
  MeasurementDiscrepancyEntry,
  MissingInformationRequestItem,
  MissingInformationStatus,
  PlotShape,
  ProjectProgressionReadinessView,
  SiteAssessmentDetailView,
  SiteAssessmentDocumentCategory,
  SiteAssessmentDocumentEntity,
  SiteAssessmentEntity,
  SiteAssessmentFeasibilityContext,
  SiteAssessmentHistoryEntry,
  SiteAssessmentProgressionBlocker,
  SiteAssessmentProjectSnapshot,
  SiteAssessmentRiskItem,
  SiteAssessmentStatus,
  SiteObservations,
  SpecialistDiscipline,
  SpecialistInvestigationItem,
  SpecialistInvestigationStatus,
  SurveyedPlotMeasurements,
} from './domain/siteAssessmentTypes.js';
export { SiteAssessmentModel } from './infrastructure/models/SiteAssessmentModel.js';
export {
  createAdminSiteAssessmentRouter,
  createArchitectSiteAssessmentRouter,
  createCustomerSiteAssessmentRouter,
  createDefaultSiteAssessmentService,
} from './presentation/siteAssessmentRoutes.js';
export {
  ArchitecturalDesignService,
  type AddDrawingInput,
  type ArchitecturalDesignServiceOptions,
  type CreateDesignPackageInput,
  type UpdateDesignPackageInput,
  type UpdateDrawingMetadataInput,
  type UploadDrawingRevisionInput,
} from './application/ArchitecturalDesignService.js';
export type {
  ArchitecturalDesignCompletenessCheck,
  ArchitecturalDesignPackageEntity,
  ArchitecturalDesignPackageHistoryEntry,
  ArchitecturalDesignPackageProjectSnapshot,
  ArchitecturalDesignPackageStatus,
  ArchitecturalDesignProjectContextView,
  ArchitecturalDesignReadinessView,
  ArchitecturalDesignStage,
  ArchitecturalDesignStagePolicy,
  ArchitecturalDrawingCategory,
  ArchitecturalDrawingEntity,
  ArchitecturalDrawingFileFormat,
  ArchitecturalDrawingRevisionEntity,
  ArchitecturalDrawingRevisionStatus,
  DesignProgressionBlocker,
  SanitizedArchitecturalDesignPackageView,
  SanitizedArchitecturalDrawingRevisionView,
  SanitizedArchitecturalDrawingView,
} from './domain/architecturalDesignTypes.js';
export { ArchitecturalDesignPackageModel } from './infrastructure/models/ArchitecturalDesignPackageModel.js';
export {
  createAdminArchitecturalDesignRouter,
  createArchitectArchitecturalDesignRouter,
  createCustomerArchitecturalDesignRouter,
  createDefaultArchitecturalDesignService,
} from './presentation/architecturalDesignRoutes.js';

export {
  CoordinationService,
} from './application/CoordinationService.js';
export type {
  CoordinationDiscipline,
  CoordinationDocumentCategory,
  CoordinationIssueDiscipline,
  CoordinationIssuePriority,
  CoordinationIssueStatus,
  SpecialistAssignmentStatus,
} from './domain/coordinationTypes.js';
export { StructuralMepCoordinationModel } from './infrastructure/models/StructuralMepCoordinationModel.js';
export {
  createAdminCoordinationRouter,
  createArchitectCoordinationRouter,
  createCustomerCoordinationRouter,
  createDefaultCoordinationService,
} from './presentation/coordinationRoutes.js';


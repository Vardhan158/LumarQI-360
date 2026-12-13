import {
  MongooseDesignApprovalHistoryRepository,
  MongooseDesignRevisionRequestRepository,
  MongooseDrawingCommentRepository,
  MongooseDrawingPackageRepository,
  MongooseRfiRepository,
  MongooseSiteSurveyReportRepository,
} from './infrastructure/repositories/MongooseR01ConsultationDrawingRepositories.js';
import { R01ConsultationDrawingService } from './application/R01ConsultationDrawingService.js';
import { createR01ConsultationDrawingRouter } from './presentation/r01ConsultationDrawingRoutes.js';

const r01DrawingRepo = new MongooseDrawingPackageRepository();
const r01CommentRepo = new MongooseDrawingCommentRepository();
const r01RevisionRequestRepo = new MongooseDesignRevisionRequestRepository();
const r01RfiRepo = new MongooseRfiRepository();
const r01ApprovalHistoryRepo = new MongooseDesignApprovalHistoryRepository();
const r01SurveyRepo = new MongooseSiteSurveyReportRepository();

export const r01ConsultationDrawingService = new R01ConsultationDrawingService(
  r01DrawingRepo,
  r01CommentRepo,
  r01RevisionRequestRepo,
  r01RfiRepo,
  r01ApprovalHistoryRepo,
  r01SurveyRepo
);

export const r01ConsultationDrawingRouter = createR01ConsultationDrawingRouter(
  r01ConsultationDrawingService
);

export { R01ConsultationDrawingService } from './application/R01ConsultationDrawingService.js';
export { DrawingPackageModel } from './infrastructure/models/DrawingPackageModel.js';
export { DesignRevisionRequestModel } from './infrastructure/models/DesignRevisionRequestModel.js';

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

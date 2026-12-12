import {
  MongooseDrawingPackageRepository,
  MongooseDrawingCommentRepository,
  MongooseDesignRevisionRequestRepository,
  MongooseRfiRepository,
  MongooseConsultationAppointmentRepository,
  MongooseDesignApprovalHistoryRepository,
  MongooseSiteSurveyReportRepository,
} from './infrastructure/repositories/MongooseConsultationRepositories.js';
import { ConsultationPlanningService } from './application/ConsultationPlanningService.js';
import { createConsultationPlanningRouter } from './presentation/consultationRoutes.js';

const drawingRepo = new MongooseDrawingPackageRepository();
const commentRepo = new MongooseDrawingCommentRepository();
const revisionRequestRepo = new MongooseDesignRevisionRequestRepository();
const rfiRepo = new MongooseRfiRepository();
const appointmentRepo = new MongooseConsultationAppointmentRepository();
const approvalHistoryRepo = new MongooseDesignApprovalHistoryRepository();
const surveyRepo = new MongooseSiteSurveyReportRepository();

export const consultationPlanningService = new ConsultationPlanningService(
  drawingRepo,
  commentRepo,
  revisionRequestRepo,
  rfiRepo,
  appointmentRepo,
  approvalHistoryRepo,
  surveyRepo
);

export const consultationPlanningRouter = createConsultationPlanningRouter(consultationPlanningService);

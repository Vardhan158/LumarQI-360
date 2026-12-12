import {
  MongooseQualityInspectionRepository,
  MongooseDefectNcrRepository,
  MongooseRectificationRepository,
  MongooseQualityCertificateRepository,
} from './infrastructure/repositories/MongooseQualityRepositories.js';
import { QualityInspectionService } from './application/QualityInspectionService.js';
import { createQualityInspectionRouter } from './presentation/qualityRoutes.js';

const inspectionRepo = new MongooseQualityInspectionRepository();
const defectRepo = new MongooseDefectNcrRepository();
const rectificationRepo = new MongooseRectificationRepository();
const certificateRepo = new MongooseQualityCertificateRepository();

export const qualityInspectionService = new QualityInspectionService(
  inspectionRepo,
  defectRepo,
  rectificationRepo,
  certificateRepo
);

export const qualityInspectionRouter = createQualityInspectionRouter(qualityInspectionService);

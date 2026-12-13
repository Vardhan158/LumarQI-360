import {
  MongooseQualityInspectionRepository,
  MongooseDefectNcrRepository,
  MongooseRectificationRepository,
  MongooseQualityCertificateRepository,
} from './infrastructure/repositories/MongooseQualityRepositories.js';
import { QualityInspectionService } from './application/QualityInspectionService.js';
import { createQualityInspectionRouter } from './presentation/qualityRoutes.js';
import { QualityCertificateModel } from './infrastructure/models/QualityCertificateModel.js';
import { QualityInspectionModel } from './infrastructure/models/QualityInspectionModel.js';
import { InteriorScopeModel, InteriorAcceptanceModel } from '../interior-design/index.js';
import { SiteEvidenceModel } from '../construction-execution/index.js';

const inspectionRepo = new MongooseQualityInspectionRepository();
const defectRepo = new MongooseDefectNcrRepository();
const rectificationRepo = new MongooseRectificationRepository();
const certificateRepo = new MongooseQualityCertificateRepository();

export const qualityInspectionService = new QualityInspectionService(
  inspectionRepo,
  defectRepo,
  rectificationRepo,
  certificateRepo,
  {
    get QualityCertificateModel() {
      return QualityCertificateModel;
    },
    get QualityInspectionModel() {
      return QualityInspectionModel;
    },
    get InteriorScopeModel() {
      return InteriorScopeModel;
    },
    get InteriorAcceptanceModel() {
      return InteriorAcceptanceModel;
    },
    get SiteEvidenceModel() {
      return SiteEvidenceModel;
    },
  }
);

export const qualityInspectionRouter = createQualityInspectionRouter(qualityInspectionService);

export { DefectNcrModel } from './infrastructure/models/DefectNcrModel.js';
export { QualityInspectionModel };
export { QualityCertificateModel };

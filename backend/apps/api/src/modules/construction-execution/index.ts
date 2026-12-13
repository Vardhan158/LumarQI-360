import {
  MongooseConstructionScheduleRepository,
  MongooseWorkPackageRepository,
  MongooseConstructionMilestoneRepository,
  MongooseDailyLogRepository,
  MongooseSiteEvidenceRepository,
} from './infrastructure/repositories/MongooseConstructionRepositories.js';
import { ConstructionExecutionService } from './application/ConstructionExecutionService.js';
import { createConstructionExecutionRouter } from './presentation/constructionRoutes.js';
import { WorkPackageModel } from './infrastructure/models/WorkPackageModel.js';
import { SiteEvidenceModel } from './infrastructure/models/SiteEvidenceModel.js';
import { InteriorScopeModel, InteriorAcceptanceModel } from '../interior-design/index.js';

const scheduleRepo = new MongooseConstructionScheduleRepository();
const wpRepo = new MongooseWorkPackageRepository();
const milestoneRepo = new MongooseConstructionMilestoneRepository();
const dailyLogRepo = new MongooseDailyLogRepository();
const evidenceRepo = new MongooseSiteEvidenceRepository();

export const constructionExecutionService = new ConstructionExecutionService(
  scheduleRepo,
  wpRepo,
  milestoneRepo,
  dailyLogRepo,
  evidenceRepo,
  {
    get WorkPackageModel() {
      return WorkPackageModel;
    },
    get SiteEvidenceModel() {
      return SiteEvidenceModel;
    },
    get InteriorScopeModel() {
      return InteriorScopeModel;
    },
    get InteriorAcceptanceModel() {
      return InteriorAcceptanceModel;
    },
  }
);

export const constructionExecutionRouter = createConstructionExecutionRouter(constructionExecutionService);

export { WorkPackageModel };
export { ConstructionScheduleModel } from './infrastructure/models/ConstructionScheduleModel.js';
export { SiteEvidenceModel };

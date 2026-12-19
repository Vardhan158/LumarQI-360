import {
  MongooseConstructionScheduleRepository,
  MongooseWorkPackageRepository,
  MongooseConstructionMilestoneRepository,
  MongooseDailyLogRepository,
  MongooseSiteEvidenceRepository,
} from './infrastructure/repositories/MongooseConstructionRepositories.js';
import { ConstructionExecutionService } from './application/ConstructionExecutionService.js';
import { createConstructionExecutionRouter } from './presentation/constructionRoutes.js';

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
);

export const constructionExecutionRouter = createConstructionExecutionRouter(
  constructionExecutionService,
);

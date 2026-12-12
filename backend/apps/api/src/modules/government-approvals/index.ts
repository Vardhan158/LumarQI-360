import {
  MongooseGovernmentApplicationRepository,
  MongooseGovernmentChecklistRepository,
} from './infrastructure/repositories/MongooseGovernmentRepositories.js';
import { GovernmentApprovalsService } from './application/GovernmentApprovalsService.js';
import { createGovernmentApprovalsRouter } from './presentation/governmentRoutes.js';

const applicationRepo = new MongooseGovernmentApplicationRepository();
const checklistRepo = new MongooseGovernmentChecklistRepository();

export const governmentApprovalsService = new GovernmentApprovalsService(
  applicationRepo,
  checklistRepo
);

export const governmentApprovalsRouter = createGovernmentApprovalsRouter(governmentApprovalsService);

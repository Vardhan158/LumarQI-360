import {
  MongooseInteriorScopeRepository,
  MongooseRoomRequirementRepository,
  MongooseInteriorProposalRepository,
  MongooseInteriorSelectionRepository,
  MongooseInteriorInstallationRepository,
  MongooseInteriorAcceptanceRepository,
} from './infrastructure/repositories/MongooseInteriorRepositories.js';
import { InteriorDesignService } from './application/InteriorDesignService.js';
import { createInteriorDesignRouter } from './presentation/interiorRoutes.js';

const scopeRepo = new MongooseInteriorScopeRepository();
const roomRepo = new MongooseRoomRequirementRepository();
const proposalRepo = new MongooseInteriorProposalRepository();
const selectionRepo = new MongooseInteriorSelectionRepository();
const installationRepo = new MongooseInteriorInstallationRepository();
const acceptanceRepo = new MongooseInteriorAcceptanceRepository();

export const interiorDesignService = new InteriorDesignService(
  scopeRepo,
  roomRepo,
  proposalRepo,
  selectionRepo,
  installationRepo,
  acceptanceRepo
);

export const interiorDesignRouter = createInteriorDesignRouter(interiorDesignService);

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
import { InteriorScopeModel } from './infrastructure/models/InteriorScopeModel.js';
import { InteriorProposalModel } from './infrastructure/models/InteriorProposalModel.js';
import { InteriorAcceptanceModel } from './infrastructure/models/InteriorAcceptanceModel.js';
import { ContractDocumentModel, QuotationPackageModel } from '../quotation-contracts/index.js';
import { ConstructionScheduleModel, WorkPackageModel } from '../construction-execution/index.js';
import { DefectNcrModel } from '../quality-inspection/index.js';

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
  acceptanceRepo,
  {
    get InteriorProposalModel() {
      return InteriorProposalModel;
    },
    get InteriorAcceptanceModel() {
      return InteriorAcceptanceModel;
    },
    get InteriorScopeModel() {
      return InteriorScopeModel;
    },
    get ContractDocumentModel() {
      return ContractDocumentModel;
    },
    get QuotationPackageModel() {
      return QuotationPackageModel;
    },
    get ConstructionScheduleModel() {
      return ConstructionScheduleModel;
    },
    get WorkPackageModel() {
      return WorkPackageModel;
    },
    get DefectNcrModel() {
      return DefectNcrModel;
    },
  }
);

export const interiorDesignRouter = createInteriorDesignRouter(interiorDesignService);

export { InteriorScopeModel };
export { InteriorProposalModel };
export { InteriorAcceptanceModel };

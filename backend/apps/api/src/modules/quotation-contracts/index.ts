import {
  MongooseQuotationPackageRepository,
  MongooseContractDocumentRepository,
  MongooseChangeOrderRepository,
} from './infrastructure/repositories/MongooseQuotationRepositories.js';
import { QuotationContractsService } from './application/QuotationContractsService.js';
import { createQuotationContractsRouter } from './presentation/quotationRoutes.js';
import { QuotationAuditModel } from './infrastructure/models/QuotationAuditModel.js';
import { InteriorProposalModel, InteriorAcceptanceModel } from '../interior-design/index.js';

const quotationRepo = new MongooseQuotationPackageRepository();
const contractRepo = new MongooseContractDocumentRepository();
const changeOrderRepo = new MongooseChangeOrderRepository();

export const quotationContractsService = new QuotationContractsService(
  quotationRepo,
  contractRepo,
  changeOrderRepo,
  {
    get QuotationAuditModel() {
      return QuotationAuditModel;
    },
    get InteriorProposalModel() {
      return InteriorProposalModel;
    },
    get InteriorAcceptanceModel() {
      return InteriorAcceptanceModel;
    },
  }
);

export const quotationContractsRouter = createQuotationContractsRouter(quotationContractsService);

export { ContractDocumentModel } from './infrastructure/models/ContractDocumentModel.js';
export { QuotationPackageModel } from './infrastructure/models/QuotationPackageModel.js';

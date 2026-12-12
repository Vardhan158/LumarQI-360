import {
  MongooseQuotationPackageRepository,
  MongooseContractDocumentRepository,
  MongooseChangeOrderRepository,
} from './infrastructure/repositories/MongooseQuotationRepositories.js';
import { QuotationContractsService } from './application/QuotationContractsService.js';
import { createQuotationContractsRouter } from './presentation/quotationRoutes.js';

const quotationRepo = new MongooseQuotationPackageRepository();
const contractRepo = new MongooseContractDocumentRepository();
const changeOrderRepo = new MongooseChangeOrderRepository();

export const quotationContractsService = new QuotationContractsService(
  quotationRepo,
  contractRepo,
  changeOrderRepo
);

export const quotationContractsRouter = createQuotationContractsRouter(quotationContractsService);

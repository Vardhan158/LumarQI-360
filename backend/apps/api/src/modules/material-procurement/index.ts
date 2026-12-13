import {
  MongoosePurchaseOrderRepository,
  MongooseMaterialDeliveryRepository,
  MongooseMaterialInspectionRepository,
  MongooseMaterialReplacementRepository,
  MongooseMaterialSubstitutionRepository,
} from './infrastructure/repositories/MongooseProcurementRepositories.js';
import { MaterialProcurementService } from './application/MaterialProcurementService.js';
import { createMaterialProcurementRouter } from './presentation/procurementRoutes.js';
import { PurchaseOrderModel } from './infrastructure/models/PurchaseOrderModel.js';

const poRepo = new MongoosePurchaseOrderRepository();
const deliveryRepo = new MongooseMaterialDeliveryRepository();
const inspectionRepo = new MongooseMaterialInspectionRepository();
const replacementRepo = new MongooseMaterialReplacementRepository();
const substitutionRepo = new MongooseMaterialSubstitutionRepository();

export const materialProcurementService = new MaterialProcurementService(
  poRepo,
  deliveryRepo,
  inspectionRepo,
  replacementRepo,
  substitutionRepo,
  {
    get PurchaseOrderModel() {
      return PurchaseOrderModel;
    },
  }
);

export const materialProcurementRouter = createMaterialProcurementRouter(materialProcurementService);

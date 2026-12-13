export {
  CustomerProject,
  interiorAcceptanceRevisionCondition,
  type IBid,
  type IBOQItem,
  type ICustomerProject,
  type IDailyLog,
  type IDrawing,
  type IFinancialAdjustment,
  type IInspectionReport,
  type IMaterialRequisition,
  type IMilestone,
  type IPaymentMilestone,
  type IPermit,
  type IProjectActivity,
  type IRFI,
  type IRoomSpec,
  type ISiteAssessmentRequiredInvestigation,
  type IVariationOrder,
  type IWarrantyItem,
} from './infrastructure/models/CustomerProject.js';
export {
  appendProjectActivity,
  appendRequirementsVersion,
  formatProjectAddress,
  progressionBlockers,
  projectProgressionBlockers,
  requirementSnapshot,
  snapshotProjectBrief,
  synchronizeProgressionHolds,
  toCustomerProjectResponse,
  validateNoProtectedFields,
  validatePlotInformation,
  validateProjectBrief,
} from './infrastructure/briefHelpers.js';
export {
  CO_OWNER_AUTHORIZATION_DOCUMENT_TYPE,
  INTENDED_USES,
  OWNERSHIP_TYPES,
  OWNERSHIP_TYPES_REQUIRING_COOWNERS,
  PROPERTY_TYPES,
} from './domain/projectCategories.js';
export { readOwnershipFileBuffer } from './infrastructure/ownershipStorage.js';
export { customerRouter } from './presentation/customerRoutes.js';

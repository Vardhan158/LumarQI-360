import { ProjectRequirementsFacade } from './application/ProjectRequirementsFacade.js';
import { ProjectScopeMappingModel } from './infrastructure/models/ProjectScopeMappingModel.js';
export const defaultProjectRequirementsFacade = new ProjectRequirementsFacade(ProjectScopeMappingModel);
export { ProjectRequirementsFacade };
export { ProjectRequirementsFacadeError } from './domain/types.js';
export { ProjectScopeMappingModel };

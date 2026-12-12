export type ProposalStatus = 'pending' | 'revision_requested' | 'approved' | 'rejected';

export type InstallationStatus = 'not_started' | 'in_progress' | 'completed' | 'delayed' | 'quality_certified';

export interface InteriorScopeEntity {
  id: string;
  projectId: string;
  tenantId?: string;
  scopeVersion?: string;
  interiorIncluded: boolean;
  designerUserId?: string;
  designerName?: string;
  scopeNotes: string;
  status?: 'draft' | 'approved';
  approvedByUserId?: string;
  approvedAt?: Date;
  mandatoryInstallationRequirements?: Array<{ requirementId: string; description: string; predecessorWorkPackageIds: string[]; installationWorkPackageIds: string[]; workPackageVersions: Record<string, number>; requiredInspectionTypes: string[]; requiredDocumentTypes: string[] }>;
  approvalHistory?: Array<{ scopeVersion: string; actorId: string; approvedAt: Date; requirements: unknown[] }>;
}

export interface RoomRequirementEntity {
  id: string;
  projectId: string;
  roomName: string;
  measurements: string;
  functionalSpecs: string;
  preferences: string;
}

export interface InteriorProposalEntity {
  id: string;
  proposalReference: string;
  projectId: string;
  title: string;
  versionNumber: number;
  drawings: string[];
  drawingPackageIds?: string[];
  status: ProposalStatus;
  tenantId?: string;
  scopeVersion?: string;
  customerDecisionStatus?: 'pending' | 'approved' | 'rejected';
  customerComments?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface InteriorSelectionEntity {
  id: string;
  projectId: string;
  category: string;
  itemName: string;
  finishOrColor: string;
  selectedOption: string;
  status: 'proposed' | 'selected' | 'approved';
}

export interface InteriorInstallationEntity {
  id: string;
  tenantId?: string;
  projectId: string;
  scopeVersion?: string;
  requirementId?: string;
  activityName: string;
  plannedStartDate: Date;
  plannedEndDate: Date;
  status: InstallationStatus;
  evidenceKeys: string[];
  completedAt?: Date;
}

export interface InteriorAcceptanceEntity {
  id: string;
  tenantId: string;
  projectId: string;
  scopeVersion: string;
  proposalReference: string;
  proposalVersion: number;
  decisionRound: number;
  acceptedByUserId: string;
  decision: 'accepted' | 'rejected';
  comments: string;
  timestamp: Date;
}

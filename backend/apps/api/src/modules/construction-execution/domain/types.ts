export type ActivityStatus =
  | 'not_started'
  | 'ready_to_start'
  | 'in_progress'
  | 'on_hold'
  | 'delayed'
  | 'pending_inspection'
  | 'completed'
  | 'quality_certified'
  | 'cancelled';

export interface ConstructionScheduleEntity {
  id: string;
  projectId: string;
  phaseName: string;
  activityName: string;
  plannedStartDate: Date;
  plannedEndDate: Date;
  revisedStartDate?: Date;
  revisedEndDate?: Date;
  dependencies: string[];
  status: ActivityStatus;
  delayReason?: string;
  correctiveAction?: string;
}

export interface WorkPackageEntity {
  id: string;
  tenantId?: string;
  projectId: string;
  packageVersion?: number;
  completionEvidenceKeys?: string[];
  actualCompletionDate?: Date;
  safetyHold?: boolean;
  packageName: string;
  scope: string;
  assignedContractorId: string;
  plannedStartDate: Date;
  plannedEndDate: Date;
  status: ActivityStatus;
}

export interface ConstructionMilestoneEntity {
  id: string;
  projectId: string;
  title: string;
  category: string;
  plannedDate: Date;
  actualDate?: Date;
  progressPercent: number;
  status: ActivityStatus;
  certifiedCompleted: boolean;
  certificationId?: string;
}

export interface DailyLogEntity {
  id: string;
  projectId: string;
  date: Date;
  summary: string;
  weather: string;
  workersOnSite: number;
  equipmentAvailable: string[];
  issuesAndDelays: string[];
  recordedByUserId: string;
  createdAt: Date;
}

export interface SiteEvidenceEntity {
  id: string;
  projectId: string;
  referenceId: string;
  referenceType: 'work_package' | 'milestone' | 'daily_log';
  title: string;
  storageKey: string;
  uploaderUserId: string;
  uploadedAt: Date;
}

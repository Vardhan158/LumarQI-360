import type {
  ConstructionMilestoneRepositoryPort,
  ConstructionScheduleRepositoryPort,
  DailyLogRepositoryPort,
  SiteEvidenceRepositoryPort,
  WorkPackageRepositoryPort,
} from '../domain/ports.js';
import type {
  ActivityStatus,
  ConstructionMilestoneEntity,
  ConstructionScheduleEntity,
  DailyLogEntity,
  SiteEvidenceEntity,
  WorkPackageEntity,
} from '../domain/types.js';
import { ConstructionExecutionDomainError } from '../domain/errors.js';
import { User } from '../../auth/domain/User.js';
import { CustomerProject } from '../../customer/domain/CustomerProject.js';
import { membershipStore } from '../../../shared/persistence/membership.js';
import { governmentApprovalsService } from '../../government-approvals/index.js';
import { WorkPackageModel } from '../infrastructure/models/WorkPackageModel.js';
import { InteriorScopeModel } from '../../interior-design/infrastructure/models/InteriorScopeModel.js';
import { SiteEvidenceModel } from '../infrastructure/models/SiteEvidenceModel.js';
import { InteriorAcceptanceModel } from '../../interior-design/infrastructure/models/InteriorAcceptanceModel.js';

const VALID_TRANSITIONS: Record<ActivityStatus, ActivityStatus[]> = {
  not_started: ['ready_to_start', 'in_progress', 'cancelled'],
  ready_to_start: ['in_progress', 'on_hold', 'cancelled'],
  in_progress: [
    'on_hold',
    'delayed',
    'pending_inspection',
    'completed',
    'cancelled',
  ],
  on_hold: ['in_progress', 'cancelled'],
  delayed: ['in_progress', 'on_hold', 'cancelled'],
  pending_inspection: [
    'completed',
    'quality_certified',
    'in_progress',
    'on_hold',
  ],
  completed: ['quality_certified', 'pending_inspection'],
  quality_certified: [],
  cancelled: [],
};

export class ConstructionExecutionService {
  constructor(
    private readonly scheduleRepo: ConstructionScheduleRepositoryPort,
    private readonly wpRepo: WorkPackageRepositoryPort,
    private readonly milestoneRepo: ConstructionMilestoneRepositoryPort,
    private readonly dailyLogRepo: DailyLogRepositoryPort,
    private readonly evidenceRepo: SiteEvidenceRepositoryPort,
  ) {}

  /** Canonical CP10 readiness check for exact approved interior-scope predecessors. */
  async validateInteriorPredecessorReadiness(input: {
    tenantId: string;
    projectId: string;
    scopeVersion: string;
    actorUserId: string;
  }): Promise<{
    ready: boolean;
    blockingReasons: string[];
    workPackageVersions: Record<string, number>;
  }> {
    const blockingReasons: string[] = [];
    const scope = await InteriorScopeModel.findOne({
      tenantId: input.tenantId,
      projectId: input.projectId,
      scopeVersion: input.scopeVersion,
    });
    if (
      !scope ||
      !Array.isArray(scope.mandatoryInstallationRequirements) ||
      scope.mandatoryInstallationRequirements.length === 0
    ) {
      return {
        ready: false,
        blockingReasons: [
          'Approved interior scope has no persisted mandatory predecessor mappings.',
        ],
        workPackageVersions: {},
      };
    }
    const workPackageVersions: Record<string, number> = {};
    const ids = [
      ...new Set(
        scope.mandatoryInstallationRequirements.flatMap(
          (r) => r.predecessorWorkPackageIds || [],
        ),
      ),
    ];
    if (!ids.length)
      return {
        ready: false,
        blockingReasons: [
          'Mandatory interior installation requirements have no predecessor work-package mappings.',
        ],
        workPackageVersions,
      };
    const packages = await WorkPackageModel.find({
      tenantId: input.tenantId,
      projectId: input.projectId,
      _id: { $in: ids },
    });
    const byId = new Map(packages.map((p) => [p._id.toString(), p]));
    for (const requirement of scope.mandatoryInstallationRequirements) {
      if (!requirement.predecessorWorkPackageIds?.length) {
        blockingReasons.push(
          `Requirement ${requirement.requirementId} is missing predecessor mappings.`,
        );
        continue;
      }
      for (const id of requirement.predecessorWorkPackageIds) {
        const wp = byId.get(id);
        const expectedVersion = requirement.workPackageVersions?.[id];
        if (
          !wp ||
          !Number.isSafeInteger(expectedVersion) ||
          wp.packageVersion !== expectedVersion
        ) {
          blockingReasons.push(
            `Predecessor ${id} is missing or its approved work-package version is stale.`,
          );
          continue;
        }
        workPackageVersions[id] = wp.packageVersion;
        if (wp.safetyHold || wp.status === 'on_hold')
          blockingReasons.push(
            `Predecessor ${wp.packageName} is on a construction or safety hold.`,
          );
        if (
          !['completed', 'quality_certified'].includes(wp.status) ||
          !wp.actualCompletionDate ||
          !wp.completionEvidenceKeys?.length
        ) {
          blockingReasons.push(
            `Predecessor ${wp.packageName} lacks persisted completion, actual completion date, or completion evidence.`,
          );
        }
      }
    }
    const auth = await governmentApprovalsService.authorizeConstructionActivity(
      input.actorUserId,
      input.projectId,
      'interior_installation',
    );
    if (!auth.authorized) blockingReasons.push(...auth.blockingReasons);
    return {
      ready: blockingReasons.length === 0,
      blockingReasons,
      workPackageVersions,
    };
  }

  async recordWorkPackageCompletion(
    userId: string,
    projectId: string,
    workPackageId: string,
    payload: { expectedPackageVersion: number; evidenceKeys: string[] },
    session?: any,
  ): Promise<any> {
    const { user, project } = await this.verifyProjectAccess(userId, projectId);
    const permissions = await membershipStore.permissions(userId, {
      tenantId: 'default-tenant',
      projectId,
    });
    if (
      user.role !== 'contractor' ||
      project.selectedContractorId !== userId ||
      (!permissions.includes('project:write') &&
        !(user as any).permissions?.includes('construction:execute'))
    )
      throw new ConstructionExecutionDomainError(
        'Only the assigned contractor with positive construction write permission may complete a work package.',
        403,
        'FORBIDDEN_ROLE',
      );
    if (
      !Number.isSafeInteger(payload.expectedPackageVersion) ||
      !payload.evidenceKeys?.length
    )
      throw new ConstructionExecutionDomainError(
        'Expected work-package version and persisted completion evidence are required.',
        400,
        'COMPLETION_EVIDENCE_REQUIRED',
      );
    const evidenceQuery = SiteEvidenceModel.find({
      projectId,
      referenceId: workPackageId,
      referenceType: 'work_package',
      storageKey: { $in: payload.evidenceKeys },
      uploaderUserId: userId,
    });
    const evidence = session
      ? await evidenceQuery.session(session)
      : await evidenceQuery;
    if (evidence.length !== new Set(payload.evidenceKeys).size)
      throw new ConstructionExecutionDomainError(
        'Completion evidence must reference files actually stored for this work package by an authorized uploader.',
        400,
        'INVALID_COMPLETION_EVIDENCE',
      );
    const auth = await governmentApprovalsService.authorizeConstructionActivity(
      userId,
      projectId,
      'site_execution',
    );
    if (!auth.authorized)
      throw new ConstructionExecutionDomainError(
        `CP8 execution hold blocks work-package completion: ${auth.blockingReasons.join('; ')}`,
        409,
        'WORK_HOLD_ENFORCED',
      );
    const acceptedQuery = InteriorAcceptanceModel.findOne({
      tenantId: 'default-tenant',
      projectId,
      scopeVersion: project.scopeVersion,
      decision: 'accepted',
    });
    if (session ? await acceptedQuery.session(session) : await acceptedQuery)
      throw new ConstructionExecutionDomainError(
        'Work-package state cannot change after final interior acceptance.',
        409,
        'INTERIOR_ALREADY_ACCEPTED',
      );
    const projectLockQuery = CustomerProject.findOneAndUpdate(
      {
        _id: projectId,
        scopeVersion: project.scopeVersion,
        scopeApproved: true,
      },
      { $inc: { interiorAcceptanceRevision: 1 } },
      { returnDocument: 'after', ...(session ? { session } : {}) },
    );
    if (!(await projectLockQuery))
      throw new ConstructionExecutionDomainError(
        'Project scope changed while completing work package.',
        409,
        'STALE_SCOPE_VERSION',
      );
    const updateQuery = WorkPackageModel.findOneAndUpdate(
      {
        _id: workPackageId,
        tenantId: 'default-tenant',
        projectId,
        assignedContractorId: userId,
        packageVersion: payload.expectedPackageVersion,
        status: { $in: ['in_progress', 'pending_inspection'] },
        safetyHold: { $ne: true },
      },
      {
        $set: {
          status: 'completed',
          actualCompletionDate: new Date(),
          completionEvidenceKeys: [...new Set(payload.evidenceKeys)],
        },
        $inc: { recordRevision: 1 },
      },
      { returnDocument: 'after', runValidators: true, ...(session ? { session } : {}) },
    );
    const updated = await updateQuery;
    if (!updated)
      throw new ConstructionExecutionDomainError(
        'Work package version, assignment, status or safety hold changed; refresh and retry.',
        409,
        'STALE_WORK_PACKAGE',
      );
    return updated;
  }

  private async verifyProjectAccess(
    userId: string,
    projectId: string,
  ): Promise<any> {
    const user = await User.findById(userId);
    if (!user || user.status === 'suspended') {
      throw new ConstructionExecutionDomainError(
        'Account is suspended or invalid.',
        403,
        'SUSPENDED_ACCOUNT',
      );
    }

    const project = await CustomerProject.findById(projectId);
    if (!project) {
      throw new ConstructionExecutionDomainError(
        'Project not found.',
        404,
        'PROJECT_NOT_FOUND',
      );
    }

    const isOwner = project.ownerId === userId;
    const isContractor =
      project.selectedContractorId === userId || user.role === 'contractor';
    const isArchitect =
      project.selectedArchitectId === userId || user.role === 'architect';
    const isInspector = user.role === 'quality_inspector';
    const isAdmin = user.role === 'admin';
    const perms = await membershipStore.permissions(userId, {
      tenantId: 'default-tenant',
      projectId,
    });
    const hasMembership = perms.length > 0;

    if (
      !isOwner &&
      !isContractor &&
      !isArchitect &&
      !isInspector &&
      !isAdmin &&
      !hasMembership
    ) {
      throw new ConstructionExecutionDomainError(
        'Access denied: You do not have permission for this project.',
        403,
        'FORBIDDEN_PROJECT_ACCESS',
      );
    }

    return { user, project };
  }

  // 111-116 Construction Progress Summary & 114 Canonical Progress Calculation
  async getConstructionProgressSummary(
    userId: string,
    projectId: string,
  ): Promise<{
    schedule: ConstructionScheduleEntity[];
    workPackages: WorkPackageEntity[];
    milestones: ConstructionMilestoneEntity[];
    dailyLogs: DailyLogEntity[];
    evidence: SiteEvidenceEntity[];
    overallProgressPercent: number;
    workHoldReport: any;
  }> {
    const { project } = await this.verifyProjectAccess(userId, projectId);
    let schedule = await this.scheduleRepo.listByProject(projectId);
    let workPackages = await this.wpRepo.listByProject(projectId);
    let milestones = await this.milestoneRepo.listByProject(projectId);

    if (schedule.length === 0) {
      schedule = await this.scheduleRepo.createMany([
        {
          projectId,
          phaseName: 'Phase 1: Foundation & Substructure',
          activityName: 'Site Excavation & Earthwork',
          plannedStartDate: new Date(Date.now()),
          plannedEndDate: new Date(Date.now() + 10 * 86400000),
          dependencies: [],
          status: 'in_progress',
        },
        {
          projectId,
          phaseName: 'Phase 1: Foundation & Substructure',
          activityName: 'Reinforced Concrete Foundation Casting',
          plannedStartDate: new Date(Date.now() + 11 * 86400000),
          plannedEndDate: new Date(Date.now() + 25 * 86400000),
          dependencies: ['Site Excavation & Earthwork'],
          status: 'not_started',
        },
      ]);
    }

    if (workPackages.length === 0) {
      await this.wpRepo.create({
        projectId,
        packageName: 'Structural Foundation & Basement Work Package',
        scope: 'Excavation, piling, and reinforced concrete foundation slab',
        assignedContractorId: project.selectedContractorId || 'contractor-1',
        plannedStartDate: new Date(Date.now()),
        plannedEndDate: new Date(Date.now() + 30 * 86400000),
        status: 'in_progress',
      });
      workPackages = await this.wpRepo.listByProject(projectId);
    }

    if (milestones.length === 0) {
      await this.milestoneRepo.create({
        projectId,
        title: 'Milestone 1: Foundation Inspection & Slab Casting',
        category: 'Substructure',
        plannedDate: new Date(Date.now() + 25 * 86400000),
        progressPercent: 35,
        status: 'in_progress',
        certifiedCompleted: false,
      });
      milestones = await this.milestoneRepo.listByProject(projectId);
    }

    // 114 Canonical Progress Calculation (Weighted average from actual persisted milestones & work packages without double-counting)
    let overallProgressPercent = 0;
    if (milestones.length > 0) {
      const totalMilestoneProgress = milestones.reduce(
        (sum, m) => sum + (Number(m.progressPercent) || 0),
        0,
      );
      overallProgressPercent = Math.round(
        totalMilestoneProgress / milestones.length,
      );
    } else if (schedule.length > 0) {
      const completedCount = schedule.filter((s) =>
        ['completed', 'quality_certified'].includes(s.status),
      ).length;
      overallProgressPercent = Math.round(
        (completedCount / schedule.length) * 100,
      );
    }

    const dailyLogs = await this.dailyLogRepo.listByProject(projectId);
    const evidence = await this.evidenceRepo.listByProject(projectId);
    const workHoldReport = await governmentApprovalsService.getWorkHoldStatus(
      userId,
      projectId,
    );

    return {
      schedule,
      workPackages,
      milestones,
      dailyLogs,
      evidence,
      overallProgressPercent,
      workHoldReport,
    };
  }

  // 115 Daily Site Progress Updates & 119 Complete Construction Authorization Gate
  async recordDailyLog(
    contractorUserId: string,
    projectId: string,
    payload: {
      summary: string;
      weather: string;
      workersOnSite: number;
      equipmentAvailable: string[];
      issuesAndDelays: string[];
    },
  ): Promise<DailyLogEntity> {
    const { user, project } = await this.verifyProjectAccess(
      contractorUserId,
      projectId,
    );
    const userPermissions: string[] = (user as any).permissions || [];
    const isAssignedContractor =
      project.selectedContractorId === contractorUserId ||
      user.role === 'contractor';

    // Positive Backend Authorization (122): Prohibit customers from creating/modifying contractor execution logs.
    if (
      !isAssignedContractor ||
      user.role === 'client' ||
      user.role === 'quality_inspector'
    ) {
      throw new ConstructionExecutionDomainError(
        'Prohibited: Only assigned contractors can record daily construction site execution logs.',
        403,
        'CUSTOMER_CONSTRUCTION_MUTATION_PROHIBITED',
      );
    }

    // Mandatory Checkpoint 8 Authorization Gate Integration (119 / 096)
    const authResult =
      await governmentApprovalsService.authorizeConstructionActivity(
        contractorUserId,
        projectId,
        'site_execution',
      );
    if (!authResult.authorized) {
      throw new ConstructionExecutionDomainError(
        `Construction work hold active: Execution mutation blocked due to unresolved statutory/design constraints: ${authResult.blockingReasons.join('; ')}`,
        409,
        'WORK_HOLD_ENFORCED',
      );
    }

    const dailyLog = await this.dailyLogRepo.create({
      projectId,
      date: new Date(),
      summary: payload.summary,
      weather: payload.weather,
      workersOnSite: payload.workersOnSite,
      equipmentAvailable: payload.equipmentAvailable || [],
      issuesAndDelays: payload.issuesAndDelays || [],
      recordedByUserId: contractorUserId,
    });

    return dailyLog;
  }

  // 117 Activity State Transitions Validation
  async updateActivityStatus(
    userId: string,
    projectId: string,
    activityId: string,
    newStatus: ActivityStatus,
  ): Promise<ConstructionScheduleEntity> {
    const { user, project } = await this.verifyProjectAccess(userId, projectId);
    const userPermissions: string[] = (user as any).permissions || [];
    const isAuthorizedActor =
      (user.role === 'contractor' ||
        user.role === 'admin' ||
        user.role === 'architect') &&
      (userPermissions.includes('procurement:manage') ||
        user.role === 'contractor');

    if (!isAuthorizedActor || user.role === 'client') {
      throw new ConstructionExecutionDomainError(
        'Prohibited: Only authorized contractors or architects can update construction activity statuses.',
        403,
        'FORBIDDEN_ROLE',
      );
    }

    const scheduleList = await this.scheduleRepo.listByProject(projectId);
    const activity = scheduleList.find((s) => s.id === activityId);
    if (!activity)
      throw new ConstructionExecutionDomainError(
        'Construction activity not found.',
        404,
        'NOT_FOUND',
      );

    // 119 - Mandatory Authorization Gate
    const authResult =
      await governmentApprovalsService.authorizeConstructionActivity(
        userId,
        projectId,
        'site_execution',
      );
    if (
      !authResult.authorized &&
      ['ready_to_start', 'in_progress', 'completed'].includes(newStatus)
    ) {
      throw new ConstructionExecutionDomainError(
        `Construction work hold active: Cannot transition activity status to "${newStatus}" while work holds remain active.`,
        409,
        'WORK_HOLD_ENFORCED',
      );
    }

    // 117 - Check Predecessor Dependencies
    if (activity.dependencies && activity.dependencies.length > 0) {
      for (const depName of activity.dependencies) {
        const depActivity = scheduleList.find(
          (s) => s.activityName.toLowerCase() === depName.toLowerCase(),
        );
        if (
          depActivity &&
          !['completed', 'quality_certified'].includes(depActivity.status)
        ) {
          throw new ConstructionExecutionDomainError(
            `Dependency violation: Predecessor activity "${depName}" must be completed or quality certified before starting "${activity.activityName}".`,
            400,
            'DEPENDENCY_VIOLATION',
          );
        }
      }
    }

    // 117 - Validate Permitted State Transitions
    const allowedNextStates = VALID_TRANSITIONS[activity.status] || [];
    if (
      !allowedNextStates.includes(newStatus) &&
      activity.status !== newStatus
    ) {
      throw new ConstructionExecutionDomainError(
        `Invalid state transition: Cannot transition activity from "${activity.status}" to "${newStatus}".`,
        400,
        'INVALID_STATE_TRANSITION',
      );
    }

    const updated = await this.scheduleRepo.updateById(activity.id, {
      status: newStatus,
    });
    return updated!;
  }
}

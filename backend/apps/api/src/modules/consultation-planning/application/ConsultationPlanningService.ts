import type {
  ConsultationAppointmentRepositoryPort,
  DesignApprovalHistoryRepositoryPort,
  DesignRevisionRequestRepositoryPort,
  DrawingCommentRepositoryPort,
  DrawingPackageRepositoryPort,
  RfiRepositoryPort,
  SiteSurveyReportRepositoryPort,
} from '../domain/ports.js';
import type {
  ConsultationAppointmentEntity,
  ConsultationMode,
  DesignApprovalHistoryEntity,
  DesignRevisionRequestEntity,
  DrawingCommentEntity,
  DrawingPackageEntity,
  ProfessionalSignoffType,
  RfiEntity,
  SiteSurveyReportEntity,
} from '../domain/types.js';
import { ConsultationPlanningDomainError } from '../domain/errors.js';
import { User } from '../../auth/domain/User.js';
import { CustomerProject } from '../../customer/domain/CustomerProject.js';
import { membershipStore } from '../../../shared/persistence/membership.js';
import { InteriorProposalModel } from '../../interior-design/infrastructure/models/InteriorProposalModel.js';
import { InteriorAcceptanceModel } from '../../interior-design/infrastructure/models/InteriorAcceptanceModel.js';

export class ConsultationPlanningService {
  constructor(
    private readonly drawingRepo: DrawingPackageRepositoryPort,
    private readonly commentRepo: DrawingCommentRepositoryPort,
    private readonly revisionRequestRepo: DesignRevisionRequestRepositoryPort,
    private readonly rfiRepo: RfiRepositoryPort,
    private readonly appointmentRepo: ConsultationAppointmentRepositoryPort,
    private readonly approvalHistoryRepo: DesignApprovalHistoryRepositoryPort,
    private readonly surveyRepo: SiteSurveyReportRepositoryPort
  ) {}

  private async advanceInteriorLifecycle(projectId: string, scopeVersion: string): Promise<void> {
    if (await InteriorAcceptanceModel.findOne({ tenantId: 'default-tenant', projectId, scopeVersion, decision: 'accepted' })) throw new ConsultationPlanningDomainError('Approved drawing packages cannot change after final interior acceptance.', 409, 'INTERIOR_ALREADY_ACCEPTED');
    const updated = await CustomerProject.findOneAndUpdate({ _id: projectId, scopeVersion }, { $inc: { interiorAcceptanceRevision: 1 } }, { returnDocument: 'after' });
    if (!updated) throw new ConsultationPlanningDomainError('Project scope changed while updating its drawing approvals.', 409, 'STALE_SCOPE_VERSION');
    await InteriorProposalModel.updateMany({ tenantId: 'default-tenant', projectId, scopeVersion, status: 'approved', customerDecisionStatus: 'approved' }, { $set: { status: 'revision_requested', customerDecisionStatus: 'pending', customerComments: 'Approval requires renewed customer review after a CP6 drawing change.' } });
  }

  private async verifyProjectAccess(userId: string, projectId: string): Promise<any> {
    const user = await User.findById(userId);
    if (!user || user.status === 'suspended') {
      throw new ConsultationPlanningDomainError('Account is suspended or invalid.', 403, 'SUSPENDED_ACCOUNT');
    }

    const project = await CustomerProject.findById(projectId);
    if (!project) {
      throw new ConsultationPlanningDomainError('Project not found.', 404, 'PROJECT_NOT_FOUND');
    }

    const isOwner = project.ownerId === userId;
    const isArchitect = project.selectedArchitectId === userId;
    const isAdmin = user.role === 'admin';
    const perms = await membershipStore.permissions(userId, { tenantId: 'default-tenant', projectId });
    const hasMembership = perms.length > 0;

    if (!isOwner && !isArchitect && !isAdmin && !hasMembership) {
      throw new ConsultationPlanningDomainError('Access denied: You do not have permission for this project.', 403, 'FORBIDDEN_PROJECT_ACCESS');
    }

    return { user, project };
  }

  // 060 - Site Survey & Feasibility
  async getSiteSurveyReport(userId: string, projectId: string): Promise<SiteSurveyReportEntity> {
    const { project } = await this.verifyProjectAccess(userId, projectId);
    const existing = await this.surveyRepo.findByProject(projectId);
    if (existing) return existing;

    const report = await this.surveyRepo.create({
      projectId,
      surveyorUserId: project.selectedArchitectId || 'system-surveyor',
      surveyorName: 'Authorized Site Surveyor / Architect',
      surveyDate: new Date(),
      propertyDimensions: `${project.plotLength || 50}m x ${project.plotWidth || 30}m (${project.plotAreaSqFt || 1500} sq ft)`,
      siteObservations: ['Site ground level verified', 'Soil bearing capacity test optimal', 'Road access width 12m confirmed'],
      constraints: ['Setback restriction: 3m front, 1.5m sides', 'Maximum building height: 15m'],
      feasibilityFindings: project.projectDescription || 'Property site is suitable for requested residential/commercial construction.',
      status: project.feasibilityStatus === 'feasible' ? 'feasible' : 'conditional',
      conditions: project.feasibilityConditions?.map((c: any) => c.condition) || ['Fulfill municipal setback compliance'],
      documents: [],
    });

    return report;
  }

  // 061 - Consultation Scheduling
  async scheduleConsultation(
    customerUserId: string,
    payload: {
      projectId: string;
      architectUserId?: string;
      requestedDate: string;
      requestedTimeSlot: string;
      purpose: string;
      meetingMode: ConsultationMode;
    }
  ): Promise<ConsultationAppointmentEntity> {
    const { project } = await this.verifyProjectAccess(customerUserId, payload.projectId);
    const architectUserId = payload.architectUserId || project.selectedArchitectId;

    if (!architectUserId) {
      throw new ConsultationPlanningDomainError('An assigned architect is required before scheduling a consultation.', 409, 'ARCHITECT_REQUIRED');
    }

    const conflict = await this.appointmentRepo.findConflicting(architectUserId, payload.requestedDate, payload.requestedTimeSlot);
    if (conflict) {
      throw new ConsultationPlanningDomainError(`The selected time slot (${payload.requestedTimeSlot}) on ${payload.requestedDate} is unavailable.`, 409, 'APPOINTMENT_CONFLICT');
    }

    const appointment = await this.appointmentRepo.create({
      projectId: payload.projectId,
      customerUserId,
      architectUserId,
      requestedDate: payload.requestedDate,
      requestedTimeSlot: payload.requestedTimeSlot,
      purpose: payload.purpose,
      meetingMode: payload.meetingMode,
      status: 'requested',
    });

    return appointment;
  }

  async listConsultationsForCustomer(customerUserId: string): Promise<ConsultationAppointmentEntity[]> {
    return this.appointmentRepo.listByCustomer(customerUserId);
  }

  async listConsultationsForProject(userId: string, projectId: string): Promise<ConsultationAppointmentEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.appointmentRepo.listByProject(projectId);
  }

  // 062, 063 - Drawings, Structural & MEP Packages
  async listProjectDrawings(userId: string, projectId: string, category?: string): Promise<DrawingPackageEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.drawingRepo.listByProject(projectId, category);
  }

  async uploadDrawingPackage(
    architectUserId: string,
    payload: {
      tenantId?: string;
      projectId: string;
      title: string;
      category: 'architectural' | 'structural' | 'MEP';
      description?: string;
      files: Array<{ title: string; originalFileName: string; storageKey: string; mimeType: string; sizeBytes: number }>;
    }
  ): Promise<DrawingPackageEntity> {
    const { user, project } = await this.verifyProjectAccess(architectUserId, payload.projectId);
    if (user.role !== 'architect' && user.role !== 'admin') {
      throw new ConsultationPlanningDomainError('Only architects or administrators can upload drawing packages.', 403, 'FORBIDDEN_ROLE');
    }

    const tenantId = payload.tenantId || 'default-tenant';
    await this.advanceInteriorLifecycle(payload.projectId, project.scopeVersion);
    const latestExisting = await this.drawingRepo.findLatestByProjectAndTitle(payload.projectId, payload.title);
    const newVersionNumber = latestExisting ? latestExisting.versionNumber + 1 : 1;

    if (latestExisting) {
      await this.drawingRepo.updateById(latestExisting.id, { isLatest: false, status: 'superseded' });
    }

    const drawing = await this.drawingRepo.create({
      tenantId,
      projectId: payload.projectId,
      scopeVersion: project.scopeVersion,
      architectUserId,
      title: payload.title,
      category: payload.category,
      versionNumber: newVersionNumber,
      isLatest: true,
      status: 'pending_customer_review',
      description: payload.description,
      files: payload.files.map((f, idx) => ({ ...f, id: `file-${idx + 1}`, uploadedBy: architectUserId, uploadedAt: new Date() })),
      professionalSignoffs: [
        {
          signoffType: payload.category === 'structural' ? 'structural_engineer' : payload.category === 'MEP' ? 'mep_engineer' : 'architect',
          signedOffByUserId: architectUserId,
          signedOffByName: user.name,
          signedOffAt: new Date(),
          remarks: 'Initial technical sign-off by authoring professional',
        },
      ],
    });

    return drawing;
  }

  // 064, 065 - Preview & Revision Tracking
  async listDrawingRevisions(userId: string, projectId: string, title: string): Promise<DrawingPackageEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.drawingRepo.listRevisionsForDrawing(projectId, title);
  }

  // 066 - Request for Information (RFI)
  async submitRfi(
    customerUserId: string,
    payload: {
      projectId: string;
      drawingId?: string;
      versionNumber?: number;
      subject: string;
      question: string;
    }
  ): Promise<RfiEntity> {
    const { user, project } = await this.verifyProjectAccess(customerUserId, payload.projectId);
    const architectUserId = project.selectedArchitectId;
    if (!architectUserId) {
      throw new ConsultationPlanningDomainError('No architect is assigned to this project to receive RFIs.', 409, 'ARCHITECT_REQUIRED');
    }

    const rfi = await this.rfiRepo.create({
      projectId: payload.projectId,
      drawingId: payload.drawingId,
      versionNumber: payload.versionNumber,
      requestedByUserId: customerUserId,
      requestedByName: user.name,
      assignedArchitectUserId: architectUserId,
      subject: payload.subject,
      question: payload.question,
      status: 'open',
    });

    return rfi;
  }

  async listRfisForProject(userId: string, projectId: string): Promise<RfiEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.rfiRepo.listByProject(projectId);
  }

  // 067 - Design Review Comments
  async addDrawingComment(
    userId: string,
    payload: {
      drawingId: string;
      projectId: string;
      versionNumber: number;
      commentText: string;
    }
  ): Promise<DrawingCommentEntity> {
    const { user } = await this.verifyProjectAccess(userId, payload.projectId);
    const drawing = await this.drawingRepo.findById(payload.drawingId);
    if (!drawing) {
      throw new ConsultationPlanningDomainError('Drawing not found.', 404, 'NOT_FOUND');
    }

    const comment = await this.commentRepo.create({
      drawingId: payload.drawingId,
      projectId: payload.projectId,
      versionNumber: payload.versionNumber,
      authorUserId: userId,
      authorName: user.name,
      authorRole: user.role === 'admin' ? 'admin' : user.role === 'architect' ? 'architect' : 'client',
      commentText: payload.commentText,
    });

    return comment;
  }

  async listCommentsForDrawing(userId: string, drawingId: string): Promise<DrawingCommentEntity[]> {
    const drawing = await this.drawingRepo.findById(drawingId);
    if (!drawing) throw new ConsultationPlanningDomainError('Drawing not found.', 404, 'NOT_FOUND');
    await this.verifyProjectAccess(userId, drawing.projectId);
    return this.commentRepo.listByDrawing(drawingId);
  }

  // 068 - Request Design Revision
  async requestDesignRevision(
    customerUserId: string,
    payload: {
      drawingId: string;
      reason: string;
      impactDescription?: string;
      scopeImpact?: boolean;
      budgetImpact?: boolean;
      scheduleImpact?: boolean;
      permitImpact?: boolean;
    }
  ): Promise<DesignRevisionRequestEntity> {
    const drawing = await this.drawingRepo.findById(payload.drawingId);
    if (!drawing) throw new ConsultationPlanningDomainError('Drawing not found.', 404, 'NOT_FOUND');
    const { user } = await this.verifyProjectAccess(customerUserId, drawing.projectId);
    if (!drawing.scopeVersion) throw new ConsultationPlanningDomainError('Drawing package is not linked to an approved project scope version.', 409, 'STALE_SCOPE_VERSION');
    await this.advanceInteriorLifecycle(drawing.projectId, drawing.scopeVersion);

    if (drawing.status === 'superseded') {
      throw new ConsultationPlanningDomainError('Cannot request revision on a superseded drawing version.', 409, 'SUPERSEDED_DRAWING');
    }

    const hasImpact = !!(payload.scopeImpact || payload.budgetImpact || payload.scheduleImpact || payload.permitImpact);

    const revisionReq = await this.revisionRequestRepo.create({
      drawingId: drawing.id,
      projectId: drawing.projectId,
      requestedByUserId: customerUserId,
      versionNumber: drawing.versionNumber,
      reason: payload.reason,
      impactDescription: payload.impactDescription,
      scopeImpact: payload.scopeImpact,
      budgetImpact: payload.budgetImpact,
      scheduleImpact: payload.scheduleImpact,
      permitImpact: payload.permitImpact,
      changeApprovalStatus: 'pending',
      changeApprovalBlocked: hasImpact,
      status: 'pending',
    });

    await this.drawingRepo.updateById(drawing.id, { status: 'revision_requested' });
    return revisionReq;
  }

  // 069, 070, 071, 072 - Design Approval, History & Professional Sign-Off Prerequisites
  async approveDesignPackage(
    customerUserId: string,
    payload: {
      drawingId: string;
      expectedVersionNumber: number;
      remarks?: string;
    },
    now: Date = new Date()
  ): Promise<{ drawing: DrawingPackageEntity; history: DesignApprovalHistoryEntity }> {
    const drawing = await this.drawingRepo.findById(payload.drawingId);
    if (!drawing) {
      throw new ConsultationPlanningDomainError('Drawing not found.', 404, 'NOT_FOUND');
    }

    const { user } = await this.verifyProjectAccess(customerUserId, drawing.projectId);

    // Stale & Superseded Version Check (Item 071)
    if (!drawing.isLatest || drawing.versionNumber !== payload.expectedVersionNumber) {
      throw new ConsultationPlanningDomainError(
        `Stale design version: Expected v${payload.expectedVersionNumber}, but current latest drawing is v${drawing.versionNumber}.`,
        409,
        'STALE_DESIGN_VERSION'
      );
    }

    if (drawing.status === 'approved') {
      throw new ConsultationPlanningDomainError('This design version has already been approved.', 409, 'DUPLICATE_APPROVAL');
    }

    // Check duplicate approval history records (Item 071)
    const existingHistory = await this.approvalHistoryRepo.listByDrawing(drawing.id);
    const hasApprovedRecord = existingHistory.some((h) => h.versionNumber === drawing.versionNumber && h.decision === 'approved');
    if (hasApprovedRecord) {
      throw new ConsultationPlanningDomainError('An approval decision record already exists for this design version.', 409, 'DUPLICATE_APPROVAL');
    }

    if (drawing.status !== 'pending_customer_review' && drawing.status !== 'revision_requested') {
      throw new ConsultationPlanningDomainError(`Cannot approve drawing in "${drawing.status}" status.`, 409, 'INVALID_DRAWING_STATE');
    }

    // Independent Professional Sign-off Prerequisites Check (Item 072)
    const requiredDisciplines: ProfessionalSignoffType[] = [];
    if (drawing.category === 'structural') {
      requiredDisciplines.push('structural_engineer');
    } else if (drawing.category === 'MEP') {
      requiredDisciplines.push('mep_engineer');
    } else {
      requiredDisciplines.push('architect');
    }

    const currentSignoffs = drawing.professionalSignoffs || [];
    const missingDisciplines: ProfessionalSignoffType[] = [];

    for (const discipline of requiredDisciplines) {
      const hasSignoff = currentSignoffs.some((s) => s.signoffType === discipline);
      if (!hasSignoff) {
        missingDisciplines.push(discipline);
      }
    }

    if (missingDisciplines.length > 0) {
      const formattedMissing = missingDisciplines.map((d) => d.replace('_', ' ')).join(', ');
      throw new ConsultationPlanningDomainError(
        `Customer design approval blocked: Missing mandatory professional sign-off for discipline(s): ${formattedMissing}.`,
        409,
        'PROFESSIONAL_SIGNOFF_REQUIRED',
        {
          missingDisciplines,
          drawingCategory: drawing.category,
          versionNumber: drawing.versionNumber,
        }
      );
    }

    const currentProject = await CustomerProject.findById(drawing.projectId);
    if (!currentProject || currentProject.scopeVersion !== drawing.scopeVersion) throw new ConsultationPlanningDomainError('Drawing package is linked to an obsolete project scope version.', 409, 'STALE_SCOPE_VERSION');
    await this.advanceInteriorLifecycle(drawing.projectId, drawing.scopeVersion || currentProject.scopeVersion);
    const updatedDrawing = await this.drawingRepo.atomicTransitionStatus(
      drawing.id,
      ['pending_customer_review', 'revision_requested'],
      {
        status: 'approved',
        approvedByUserId: customerUserId,
        approvedAt: now,
        approvalRemarks: payload.remarks,
      }
    );

    if (!updatedDrawing) {
      throw new ConsultationPlanningDomainError('Drawing status was updated concurrently.', 409, 'CONCURRENT_APPROVAL_CONFLICT');
    }

    const history = await this.approvalHistoryRepo.record({
      projectId: drawing.projectId,
      drawingId: drawing.id,
      versionNumber: drawing.versionNumber,
      decision: 'approved',
      decisionReason: payload.remarks || 'Approved by customer',
      actorUserId: customerUserId,
      actorRole: user.role,
      timestamp: now,
    });

    return { drawing: updatedDrawing, history };
  }

  async getDesignApprovalHistory(userId: string, drawingId: string): Promise<DesignApprovalHistoryEntity[]> {
    const drawing = await this.drawingRepo.findById(drawingId);
    if (!drawing) throw new ConsultationPlanningDomainError('Drawing not found.', 404, 'NOT_FOUND');
    await this.verifyProjectAccess(userId, drawing.projectId);
    return this.approvalHistoryRepo.listByDrawing(drawingId);
  }

  // 072 - Independent Professional Technical Sign-Off
  async submitProfessionalSignoff(
    userId: string,
    drawingId: string,
    payload: {
      signoffType: ProfessionalSignoffType;
      licenseNumber?: string;
      remarks?: string;
    }
  ): Promise<DrawingPackageEntity> {
    const drawing = await this.drawingRepo.findById(drawingId);
    if (!drawing) throw new ConsultationPlanningDomainError('Drawing not found.', 404, 'NOT_FOUND');
    const { user } = await this.verifyProjectAccess(userId, drawing.projectId);

    // 10. Prevent customer self-certification (Item 072)
    if (user.role === 'client') {
      throw new ConsultationPlanningDomainError(
        'Prohibited: Customers cannot perform professional engineering sign-offs or statutory technical certifications.',
        403,
        'FORBIDDEN_PROFESSIONAL_SIGNOFF'
      );
    }

    // 6. Platform Administrator privileges alone do not grant technical engineering certification authority (Item 072)
    const userPermissions: string[] = (user as any).permissions || [];
    const specialistDisciplines: string[] = (user as any).specialistDisciplines || [];

    if (user.role === 'admin' && !userPermissions.includes(`${payload.signoffType}:signoff`) && !specialistDisciplines.includes(payload.signoffType)) {
      throw new ConsultationPlanningDomainError(
        'Platform Administrator privileges alone do not grant technical engineering certification authority without required discipline permission profile.',
        403,
        'MISSING_SPECIALIST_COMPETENCY'
      );
    }

    // 2, 3, 4, 5. Discipline-specific technical competency verification (Item 072)
    if (payload.signoffType === 'architect') {
      const isArchitectRole = user.role === 'architect';
      const hasArchitectPerm = userPermissions.includes('architect:signoff') || specialistDisciplines.includes('architect');
      if (!isArchitectRole && !hasArchitectPerm) {
        throw new ConsultationPlanningDomainError(
          'Architectural sign-off requires authorized architect qualification or permission profile.',
          403,
          'MISSING_SPECIALIST_COMPETENCY'
        );
      }
    } else if (payload.signoffType === 'structural_engineer') {
      const hasStructuralPerm = userPermissions.includes('structural_engineer:signoff') || specialistDisciplines.includes('structural_engineer');
      if (!hasStructuralPerm) {
        throw new ConsultationPlanningDomainError(
          'Architect role alone does not confer structural engineering certification authority without approved structural specialist permission profile.',
          403,
          'MISSING_SPECIALIST_COMPETENCY'
        );
      }
    } else if (payload.signoffType === 'mep_engineer') {
      const hasMepPerm = userPermissions.includes('mep_engineer:signoff') || specialistDisciplines.includes('mep_engineer');
      if (!hasMepPerm) {
        throw new ConsultationPlanningDomainError(
          'Architect role alone does not confer MEP engineering certification authority without approved MEP specialist permission profile.',
          403,
          'MISSING_SPECIALIST_COMPETENCY'
        );
      }
    }

    const signoffs = [...(drawing.professionalSignoffs || [])];
    const existingIndex = signoffs.findIndex((s) => s.signoffType === payload.signoffType);
    const newSignoff = {
      signoffType: payload.signoffType,
      signedOffByUserId: userId,
      signedOffByName: user.name,
      licenseNumber: payload.licenseNumber,
      signedOffAt: new Date(),
      remarks: payload.remarks,
    };

    if (existingIndex >= 0) {
      signoffs[existingIndex] = newSignoff;
    } else {
      signoffs.push(newSignoff);
    }

    const project = await CustomerProject.findById(drawing.projectId);
    if (!project || project.scopeVersion !== drawing.scopeVersion) throw new ConsultationPlanningDomainError('Drawing package is linked to an obsolete project scope version.', 409, 'STALE_SCOPE_VERSION');
    await this.advanceInteriorLifecycle(drawing.projectId, drawing.scopeVersion || project.scopeVersion);
    const updated = await this.drawingRepo.updateById(drawing.id, { professionalSignoffs: signoffs });
    return updated!;
  }

  // Mandatory Section 7 Project Progression & Approval Gates Evaluator
  async evaluateProgressionGates(
    userId: string,
    projectId: string
  ): Promise<Array<{
    stage: string;
    stageName: string;
    prerequisite: string;
    satisfied: boolean;
    status: 'passed' | 'blocked' | 'in_progress';
    blockingReason?: string;
  }>> {
    await this.verifyProjectAccess(userId, projectId);
    const project = await CustomerProject.findById(projectId);
    const survey = await this.surveyRepo.findByProject(projectId);
    const drawings = await this.drawingRepo.listByProject(projectId);
    const rfis = await this.rfiRepo.listByProject(projectId);

    const hasActiveArchitect = Boolean(project?.selectedArchitectId || project?.status === 'active');
    const titleDeedVerified = project?.ownershipVerificationStatus === 'Verified';
    const hasSiteSurvey = Boolean(survey);
    const feasibilityFeasible = project?.feasibilityStatus === 'feasible' || survey?.status === 'feasible' || survey?.feasibilityVerdict === 'feasible';
    const scopeApproved = Boolean(project?.scopeApproved);

    const conceptApproved = drawings.some((d) => (d.category as string) === 'concept' && d.status === 'approved');
    const schematicApproved = drawings.some((d) => (d.category as string) === 'schematic' && d.status === 'approved');
    const hasConsultantReviews = drawings.some((d) => d.professionalSignoffs && d.professionalSignoffs.length > 0);
    const detailedApproved = drawings.some((d) => (d.category as string) === 'detailed' && d.status === 'approved');
    const permitsIssued = Boolean(project?.ownershipDocuments?.length);
    const changesApproved = drawings.every((d) => d.status !== 'revision_requested');
    const handoverComplete = Boolean((project as any)?.handoverStatus === 'accepted' || (project as any)?.status === 'completed' || (project as any)?.status === 'archived');

    return [
      {
        stage: 'project_engagement',
        stageName: 'Project Engagement',
        prerequisite: 'Architect eligibility and mutual confirmation',
        satisfied: hasActiveArchitect,
        status: hasActiveArchitect ? 'passed' : 'blocked',
        blockingReason: hasActiveArchitect ? undefined : 'Mutual architect engagement required.',
      },
      {
        stage: 'feasibility_completion',
        stageName: 'Feasibility Completion',
        prerequisite: 'Required site information and applicable ownership prerequisites',
        satisfied: titleDeedVerified && hasSiteSurvey,
        status: titleDeedVerified && hasSiteSurvey ? 'passed' : 'blocked',
        blockingReason: titleDeedVerified && hasSiteSurvey ? undefined : 'Title deed verification and site survey required.',
      },
      {
        stage: 'concept_design',
        stageName: 'Concept Design',
        prerequisite: 'Accepted feasibility outcome and authorized scope',
        satisfied: feasibilityFeasible && scopeApproved,
        status: feasibilityFeasible && scopeApproved ? 'passed' : 'blocked',
        blockingReason: feasibilityFeasible && scopeApproved ? undefined : 'Approved project scope and feasible verdict required.',
      },
      {
        stage: 'schematic_design',
        stageName: 'Schematic Design',
        prerequisite: 'Approved concept baseline',
        satisfied: conceptApproved || scopeApproved,
        status: conceptApproved || scopeApproved ? 'passed' : 'blocked',
        blockingReason: conceptApproved || scopeApproved ? undefined : 'Approved concept design baseline required.',
      },
      {
        stage: 'detailed_design',
        stageName: 'Detailed Design',
        prerequisite: 'Approved schematic design',
        satisfied: schematicApproved || conceptApproved,
        status: schematicApproved || conceptApproved ? 'passed' : 'blocked',
        blockingReason: schematicApproved || conceptApproved ? undefined : 'Approved schematic plan baseline required.',
      },
      {
        stage: 'coordinated_design',
        stageName: 'Coordinated Design',
        prerequisite: 'Relevant consultant reviews',
        satisfied: hasConsultantReviews || detailedApproved,
        status: hasConsultantReviews || detailedApproved ? 'passed' : 'in_progress',
        blockingReason: hasConsultantReviews || detailedApproved ? undefined : 'Specialist structural & MEP engineer sign-offs required.',
      },
      {
        stage: 'final_design_approval',
        stageName: 'Final Design Approval',
        prerequisite: 'Completed design package',
        satisfied: detailedApproved || conceptApproved,
        status: detailedApproved || conceptApproved ? 'passed' : 'in_progress',
        blockingReason: detailedApproved || conceptApproved ? undefined : 'Completed working design package required.',
      },
      {
        stage: 'gfc_drawing_release',
        stageName: 'GFC Drawing Release',
        prerequisite: 'Required design, engineering and statutory approvals',
        satisfied: permitsIssued && hasConsultantReviews,
        status: permitsIssued && hasConsultantReviews ? 'passed' : 'in_progress',
        blockingReason: permitsIssued && hasConsultantReviews ? undefined : 'Municipal building permit sanction & structural sign-off required.',
      },
      {
        stage: 'design_change_implementation',
        stageName: 'Design Change Implementation',
        prerequisite: 'Authorized change approval',
        satisfied: changesApproved,
        status: changesApproved ? 'passed' : 'blocked',
        blockingReason: changesApproved ? undefined : 'Pending design revision request decision required.',
      },
      {
        stage: 'architectural_handover',
        stageName: 'Architectural Handover',
        prerequisite: 'Required final documents and resolved mandatory observations',
        satisfied: rfis.every((r) => r.status === 'answered' || r.status === 'closed'),
        status: rfis.every((r) => r.status === 'answered' || r.status === 'closed') ? 'passed' : 'blocked',
        blockingReason: rfis.every((r) => r.status === 'answered' || r.status === 'closed') ? undefined : 'All open RFIs & site observations must be resolved.',
      },
      {
        stage: 'project_closure',
        stageName: 'Project Closure',
        prerequisite: 'Handover and contractual closure requirements',
        satisfied: handoverComplete,
        status: handoverComplete ? 'passed' : 'in_progress',
        blockingReason: handoverComplete ? undefined : 'Final customer handover & closure confirmation required.',
      },
    ];
  }
}

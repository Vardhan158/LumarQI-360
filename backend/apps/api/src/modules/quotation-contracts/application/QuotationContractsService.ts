import type {
  ChangeOrderRepositoryPort,
  ContractDocumentRepositoryPort,
  QuotationPackageRepositoryPort,
} from '../domain/ports.js';
import type {
  BoqItem,
  ChangeOrderEntity,
  ContractDocumentEntity,
  FinancialSummaryReport,
  PaymentMilestoneItem,
  QuotationPackageEntity,
} from '../domain/types.js';
import { QuotationContractsDomainError } from '../domain/errors.js';
import { UserModel as User } from '../../auth/index.js';
import { CustomerProject } from '../../customer/index.js';
import type { InteriorAcceptanceModel, InteriorProposalModel } from '../../interior-design/index.js';
import { membershipStore } from '../../../shared/persistence/membership.js';
import { approvedTaxRatePercent } from '../../../config.js';

export interface QuotationAuditModelPort {
  create(doc: Record<string, unknown>): Promise<unknown>;
}

export interface QuotationContractsServiceDeps {
  readonly QuotationAuditModel: QuotationAuditModelPort;
  readonly InteriorProposalModel: typeof InteriorProposalModel;
  readonly InteriorAcceptanceModel: typeof InteriorAcceptanceModel;
}

export function roundMonetaryAmount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function buildReferenceCode(prefix: string): string {
  const timestampPart = Date.now().toString(36).toUpperCase();
  const randomPart = Math.floor(Math.random() * 36)
    .toString(36)
    .toUpperCase();
  return `${prefix}-${timestampPart}-${randomPart}`;
}

export class QuotationContractsService {
  constructor(
    private readonly quotationRepo: QuotationPackageRepositoryPort,
    private readonly contractRepo: ContractDocumentRepositoryPort,
    private readonly changeOrderRepo: ChangeOrderRepositoryPort,
    private readonly deps: QuotationContractsServiceDeps
  ) {}

  private async advanceInteriorLifecycle(projectId: string, scopeVersion: string): Promise<void> {
    if (await this.deps.InteriorAcceptanceModel.findOne({ tenantId: 'default-tenant', projectId, scopeVersion, decision: 'accepted' })) throw new QuotationContractsDomainError('Commercial terms cannot change after final interior acceptance.', 409, 'INTERIOR_ALREADY_ACCEPTED');
    const updated = await CustomerProject.findOneAndUpdate({ _id: projectId, scopeVersion }, { $inc: { interiorAcceptanceRevision: 1 } }, { new: true });
    if (!updated) throw new QuotationContractsDomainError('Project scope changed while updating quotation or contract approvals.', 409, 'STALE_SCOPE_VERSION');
    await this.deps.InteriorProposalModel.updateMany({ tenantId: 'default-tenant', projectId, scopeVersion, status: 'approved', customerDecisionStatus: 'approved' }, { $set: { status: 'revision_requested', customerDecisionStatus: 'pending', customerComments: 'Approval requires renewed customer review after a CP7 commercial or contract change.' } });
  }

  private async verifyProjectAccess(userId: string, projectId: string) {
    const user = await User.findById(userId);
    if (!user || user.status === 'suspended') {
      throw new QuotationContractsDomainError('Account is suspended or invalid.', 403, 'SUSPENDED_ACCOUNT');
    }

    const project = await CustomerProject.findById(projectId);
    if (!project) {
      throw new QuotationContractsDomainError('Project not found.', 404, 'PROJECT_NOT_FOUND');
    }

    const isOwner = project.ownerId === userId;
    const isContractor = project.selectedContractorId === userId;
    const isArchitect = project.selectedArchitectId === userId;
    const isAdmin = user.role === 'admin';
    const perms = await membershipStore.permissions(userId, { tenantId: 'default-tenant', projectId });
    const hasMembership = perms.length > 0;

    if (!isOwner && !isContractor && !isArchitect && !isAdmin && !hasMembership) {
      throw new QuotationContractsDomainError('Access denied: You do not have permission for this project.', 403, 'FORBIDDEN_PROJECT_ACCESS');
    }

    return { user, project };
  }

  // 073, 074, 075, 076, 077 - Quotation Submission & Backend Integer Minor Units Calculation
  async submitQuotationPackage(
    providerUserId: string,
    payload: {
      tenantId?: string;
      projectId: string;
      boqItems: Array<{ id?: string; description: string; category: string; quantity: number; unit: string; unitRate: number }>;
      taxRatePercent?: number;
      discountAmount?: number;
      currency?: string;
      validUntil: Date;
      inclusions?: string[];
      exclusions?: string[];
      paymentMilestones?: Array<{ title: string; description: string; amount: number; paymentCondition: string }>;
    },
    now: Date = new Date()
  ): Promise<QuotationPackageEntity> {
    const { user, project } = await this.verifyProjectAccess(providerUserId, payload.projectId);
    if (user.role !== 'contractor' && user.role !== 'architect' && user.role !== 'admin') {
      throw new QuotationContractsDomainError('Only contractors, architects, or admins can submit quotations.', 403, 'FORBIDDEN_ROLE');
    }
    await this.advanceInteriorLifecycle(payload.projectId, project.scopeVersion);

    // Verify Approved Tax Policy Configuration (075)
    if (approvedTaxRatePercent === null || approvedTaxRatePercent === undefined) {
      throw new QuotationContractsDomainError(
        'Approved tax policy configuration is unavailable. Quotation processing is blocked.',
        409,
        'TAX_POLICY_UNAVAILABLE'
      );
    }

    // Currency Isolation Validation (075)
    if (payload.currency && project.currency && payload.currency.toUpperCase() !== project.currency.toUpperCase()) {
      throw new QuotationContractsDomainError(
        `Quotation currency (${payload.currency}) must match project currency (${project.currency}). Multi-currency mixing is prohibited.`,
        400,
        'CURRENCY_MISMATCH'
      );
    }

    // Input Validation (075)
    for (const item of payload.boqItems || []) {
      if (item.quantity < 0 || item.unitRate < 0) {
        throw new QuotationContractsDomainError('BOQ item quantities and unit rates must be non-negative.', 400, 'INVALID_QUOTATION_INPUT');
      }
    }
    if (payload.discountAmount !== undefined && payload.discountAmount < 0) {
      throw new QuotationContractsDomainError('Discount amount cannot be negative.', 400, 'INVALID_QUOTATION_INPUT');
    }

    if (payload.validUntil.getTime() <= now.getTime()) {
      throw new QuotationContractsDomainError('Quotation validUntil date must be in the future.', 400, 'INVALID_VALIDITY_DATE');
    }

    // Integer Minor Currency Units Calculation for Precision (075)
    let materialMinor = 0;
    let labourMinor = 0;
    let equipmentMinor = 0;
    let otherMinor = 0;

    const computedBoqItems: BoqItem[] = payload.boqItems.map((item, idx) => {
      const qtyMinor = Math.round(item.quantity * 100);
      const rateMinor = Math.round(item.unitRate * 100);
      const itemMinor = Math.round((qtyMinor * rateMinor) / 100);
      const amount = Number((itemMinor / 100).toFixed(2));
      const categoryLower = item.category.toLowerCase();

      if (categoryLower.includes('material')) materialMinor += itemMinor;
      else if (categoryLower.includes('labour') || categoryLower.includes('labor')) labourMinor += itemMinor;
      else if (categoryLower.includes('equipment') || categoryLower.includes('machinery')) equipmentMinor += itemMinor;
      else otherMinor += itemMinor;

      return {
        id: item.id || `boq-${idx + 1}`,
        description: item.description,
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        unitRate: item.unitRate,
        amount,
      };
    });

    const subtotalMinor = materialMinor + labourMinor + equipmentMinor + otherMinor;
    const taxRatePercent = approvedTaxRatePercent;
    const taxAmountMinor = Math.round((subtotalMinor * taxRatePercent) / 100);
    const discountAmountMinor = Math.round(Math.max(0, payload.discountAmount || 0) * 100);
    const finalAmountMinor = subtotalMinor + taxAmountMinor - discountAmountMinor;

    if (finalAmountMinor < 0) {
      throw new QuotationContractsDomainError('Final quotation amount cannot be negative.', 400, 'INVALID_QUOTATION_INPUT');
    }

    const subtotal = Number((subtotalMinor / 100).toFixed(2));
    const taxAmount = Number((taxAmountMinor / 100).toFixed(2));
    const discountAmount = Number((discountAmountMinor / 100).toFixed(2));
    const finalAmount = Number((finalAmountMinor / 100).toFixed(2));

    // Milestone total validation using minor units (077)
    const milestones: PaymentMilestoneItem[] = (payload.paymentMilestones || []).map((m, idx) => ({
      id: `ms-${idx + 1}`,
      title: m.title,
      description: m.description,
      amount: Number((Math.round(m.amount * 100) / 100).toFixed(2)),
      paymentCondition: m.paymentCondition,
      isPaid: false,
    }));

    if (milestones.length > 0) {
      const milestoneSumMinor = milestones.reduce((sum, m) => sum + Math.round(m.amount * 100), 0);
      if (Math.abs(milestoneSumMinor - finalAmountMinor) > 5) {
        throw new QuotationContractsDomainError(
          `Payment milestone total (${payload.currency || project.currency || 'INR'} ${(milestoneSumMinor / 100).toFixed(2)}) must match final quotation amount (${payload.currency || project.currency || 'INR'} ${finalAmount}).`,
          400,
          'INCONSISTENT_MILESTONE_TOTAL'
        );
      }
    }

    const tenantId = payload.tenantId || 'default-tenant';
    const latestExisting = await this.quotationRepo.findLatestByProject(payload.projectId);
    const newVersionNumber = latestExisting ? latestExisting.versionNumber + 1 : 1;

    if (latestExisting) {
      await this.quotationRepo.updateById(latestExisting.id, { isLatest: false, status: 'superseded' });
    }

    const quotation = await this.quotationRepo.create({
      tenantId,
      projectId: payload.projectId,
      scopeVersion: project.scopeVersion,
      providerUserId,
      versionNumber: newVersionNumber,
      isLatest: true,
      isApprovedBaseline: false,
      boqItems: computedBoqItems,
      materialSubtotal: Number((materialMinor / 100).toFixed(2)),
      labourSubtotal: Number((labourMinor / 100).toFixed(2)),
      equipmentSubtotal: Number((equipmentMinor / 100).toFixed(2)),
      otherSubtotal: Number((otherMinor / 100).toFixed(2)),
      subtotal,
      taxRatePercent,
      taxAmount,
      discountAmount,
      finalAmount,
      currency: payload.currency || project.currency || 'INR',
      validUntil: payload.validUntil,
      inclusions: payload.inclusions || ['Standard site safety', 'Raw materials as listed'],
      exclusions: payload.exclusions || ['Municipal permit fees', 'Unforeseen excavation obstacles'],
      paymentMilestones: milestones,
      status: 'pending_customer_review',
      submittedAt: now,
    });

    await this.deps.QuotationAuditModel.create({
      tenantId,
      projectId: payload.projectId,
      quotationId: quotation.id,
      action: 'quotation_submitted',
      actorUserId: providerUserId,
      actorRole: user.role,
      notes: `Submitted quotation package v${newVersionNumber}`,
      occurredAt: now,
    });

    return quotation;
  }

  // 078 - Quotation Correction & Rejection
  async requestQuotationCorrection(
    customerUserId: string,
    quotationId: string,
    feedback: string
  ): Promise<QuotationPackageEntity> {
    const quotation = await this.quotationRepo.findById(quotationId);
    if (!quotation) throw new QuotationContractsDomainError('Quotation not found.', 404, 'NOT_FOUND');
    const { project } = await this.verifyProjectAccess(customerUserId, quotation.projectId);

    if (quotation.status !== 'pending_customer_review') {
      throw new QuotationContractsDomainError(`Cannot request correction for quotation in "${quotation.status}" status.`, 409, 'INVALID_STATUS');
    }
    await this.advanceInteriorLifecycle(quotation.projectId, project.scopeVersion);

    const updated = await this.quotationRepo.updateById(quotation.id, {
      status: 'correction_requested',
      customerFeedback: feedback,
    });

    return updated!;
  }

  async rejectQuotation(
    customerUserId: string,
    quotationId: string,
    reason: string
  ): Promise<QuotationPackageEntity> {
    const quotation = await this.quotationRepo.findById(quotationId);
    if (!quotation) throw new QuotationContractsDomainError('Quotation not found.', 404, 'NOT_FOUND');
    const { project } = await this.verifyProjectAccess(customerUserId, quotation.projectId);
    await this.advanceInteriorLifecycle(quotation.projectId, project.scopeVersion);

    const updated = await this.quotationRepo.updateById(quotation.id, {
      status: 'rejected',
      customerFeedback: reason,
    });

    return updated!;
  }

  // 079 & 086 - Quotation Approval & Anti-Price Tampering / Duplicate Prevention
  async approveQuotation(
    customerUserId: string,
    payload: {
      quotationId: string;
      expectedVersionNumber: number;
      remarks?: string;
    },
    now: Date = new Date()
  ): Promise<{ quotation: QuotationPackageEntity; contract: ContractDocumentEntity }> {
    const quotation = await this.quotationRepo.findById(payload.quotationId);
    if (!quotation) throw new QuotationContractsDomainError('Quotation not found.', 404, 'NOT_FOUND');

    const { project } = await this.verifyProjectAccess(customerUserId, quotation.projectId);
    await this.advanceInteriorLifecycle(quotation.projectId, project.scopeVersion);

    if (!project.scopeApproved) {
      throw new QuotationContractsDomainError('Project design scope must be approved before approving quotation.', 409, 'SCOPE_APPROVAL_REQUIRED');
    }

    // Check Checkpoint 6 approved design baseline (079)
    try {
      const { DrawingPackageModel } = await import('../../consultation-planning/infrastructure/models/DrawingPackageModel.js');
      const approvedDrawing = await DrawingPackageModel.findOne({ projectId: quotation.projectId, status: 'approved' });
      if (!approvedDrawing) {
        throw new QuotationContractsDomainError('Design package must have an approved drawing baseline before approving quotation.', 409, 'DESIGN_APPROVAL_REQUIRED');
      }
    } catch (err: unknown) {
      if (err instanceof QuotationContractsDomainError) throw err;
    }

    // Stale & Superseded check (086)
    if (!quotation.isLatest || quotation.versionNumber !== payload.expectedVersionNumber) {
      throw new QuotationContractsDomainError(
        `Stale quotation version: Expected v${payload.expectedVersionNumber}, but current latest is v${quotation.versionNumber}.`,
        409,
        'STALE_QUOTATION_VERSION'
      );
    }

    if (quotation.status === 'approved' || quotation.isApprovedBaseline) {
      throw new QuotationContractsDomainError('This quotation version has already been approved as commercial baseline.', 409, 'DUPLICATE_APPROVAL');
    }

    if (quotation.validUntil.getTime() < now.getTime()) {
      await this.quotationRepo.updateById(quotation.id, { status: 'expired' });
      throw new QuotationContractsDomainError('Quotation has expired and cannot be approved.', 409, 'QUOTATION_EXPIRED');
    }

    // Unset previous approved baselines
    const previousBaseline = await this.quotationRepo.findApprovedBaseline(quotation.projectId);
    if (previousBaseline) {
      await this.quotationRepo.updateById(previousBaseline.id, { isApprovedBaseline: false });
    }

    const updatedQuotation = await this.quotationRepo.atomicTransitionStatus(
      quotation.id,
      ['pending_customer_review', 'correction_requested'],
      {
        status: 'approved',
        isApprovedBaseline: true,
        approvedByUserId: customerUserId,
        approvedAt: now,
      }
    );

    if (!updatedQuotation) {
      throw new QuotationContractsDomainError('Quotation status was updated concurrently.', 409, 'CONCURRENT_APPROVAL_CONFLICT');
    }

    // Update CustomerProject BOQ WITHOUT overwriting totalBudget (Item 079 & 084)
    await CustomerProject.findByIdAndUpdate(quotation.projectId, {
      $set: {
        currency: updatedQuotation.currency,
        boq: updatedQuotation.boqItems,
      },
    });

    // Automatically generate Contract Document for signing (080)
    const existingContract = await this.contractRepo.findByProject(quotation.projectId);
    const contractVersion = existingContract ? existingContract.contractVersion + 1 : 1;

    const contract = await this.contractRepo.create({
      tenantId: quotation.tenantId,
      projectId: quotation.projectId,
      scopeVersion: quotation.scopeVersion,
      quotationId: updatedQuotation.id,
      quotationVersion: updatedQuotation.versionNumber,
      contractVersion,
      title: `Master Construction Agreement v${contractVersion}`,
      scopeOfWork: `Turnkey execution as per approved BOQ v${updatedQuotation.versionNumber}`,
      commercialTerms: `Total Agreed Amount: ${updatedQuotation.currency} ${updatedQuotation.finalAmount.toLocaleString()}`,
      paymentConditions: `Payment via ${updatedQuotation.paymentMilestones.length} verified milestone installments`,
      contractSigned: false,
      status: 'pending_signature',
    });

    return { quotation: updatedQuotation, contract };
  }

  // 080 & 081 - Contract Signing & Preview/Download Access Control
  async signContract(
    userId: string,
    contractId: string,
    now: Date = new Date()
  ): Promise<ContractDocumentEntity> {
    const contract = await this.contractRepo.findById(contractId);
    if (!contract) throw new QuotationContractsDomainError('Contract not found.', 404, 'NOT_FOUND');

    const { user, project } = await this.verifyProjectAccess(userId, contract.projectId);
    await this.advanceInteriorLifecycle(contract.projectId, project.scopeVersion);
    const isOwner = project.ownerId === userId;
    const isContractor = project.selectedContractorId === userId || user.role === 'contractor';

    // Verify contract version is not revised/terminated (080)
    if (contract.status === 'revised' || contract.status === 'terminated') {
      throw new QuotationContractsDomainError('Cannot accept a revised or terminated contract version.', 409, 'SUPERSEDED_CONTRACT');
    }

    // Verify active contractor engagement (080)
    try {
      const { ContractorProjectEngagementModel } = await import('../../contractor-selection/infrastructure/models/ContractorProjectEngagementModel.js');
      const activeEngagement = await ContractorProjectEngagementModel.findOne({
        projectId: contract.projectId,
        status: 'active',
      });
      if (!activeEngagement) {
        throw new QuotationContractsDomainError('Active contractor engagement is required before contract execution.', 409, 'ACTIVE_ENGAGEMENT_REQUIRED');
      }
    } catch (err: unknown) {
      if (err instanceof QuotationContractsDomainError) throw err;
    }

    const updates: Partial<ContractDocumentEntity> = {};
    if (isOwner) updates.clientSignedAt = now;
    if (isContractor) updates.contractorSignedAt = now;
    if (user.role === 'admin') updates.adminSignedAt = now;

    const clientDone = contract.clientSignedAt || updates.clientSignedAt;
    const contractorDone = contract.contractorSignedAt || updates.contractorSignedAt;

    if (clientDone && contractorDone) {
      updates.contractSigned = true;
      updates.status = 'signed';

      await CustomerProject.findByIdAndUpdate(contract.projectId, {
        $set: {
          contractSigned: true,
          contractSignedAt: now.toISOString(),
          contractApprovalStatus: 'approved',
        },
      });
    }

    const updated = await this.contractRepo.updateById(contract.id, updates);
    return updated!;
  }

  async getContractDetail(userId: string, contractId: string): Promise<ContractDocumentEntity> {
    const contract = await this.contractRepo.findById(contractId);
    if (!contract) throw new QuotationContractsDomainError('Contract not found.', 404, 'NOT_FOUND');
    await this.verifyProjectAccess(userId, contract.projectId);
    return contract;
  }

  // 082 - Revision History
  async listQuotationRevisions(userId: string, projectId: string): Promise<QuotationPackageEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.quotationRepo.listVersionsByProject(projectId);
  }

  async listContractRevisions(userId: string, projectId: string): Promise<ContractDocumentEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.contractRepo.listVersionsByProject(projectId);
  }

  // 083, 084, 085 - Change Order Management, Impact Calculation & Approval Enforcement
  async createChangeOrder(
    userId: string,
    payload: {
      tenantId?: string;
      projectId: string;
      designRevisionRequestId?: string;
      designVersionNumber?: number;
      title: string;
      description: string;
      reason: string;
      materialCostImpact?: number;
      labourCostImpact?: number;
      taxImpact?: number;
      scheduleImpactDays?: number;
      revisedCompletionDate?: Date;
      scopeImpact?: boolean;
      permitImpact?: boolean;
    },
    now: Date = new Date()
  ): Promise<ChangeOrderEntity> {
    await this.verifyProjectAccess(userId, payload.projectId);
    const tenantId = payload.tenantId || 'default-tenant';

    let scopeImpact = !!payload.scopeImpact;
    let permitImpact = !!payload.permitImpact;
    if (payload.designRevisionRequestId) {
      try {
        const { DesignRevisionRequestModel } = await import('../../consultation-planning/infrastructure/models/DesignRevisionRequestModel.js');
        const revReq = await DesignRevisionRequestModel.findById(payload.designRevisionRequestId);
        if (revReq) {
          scopeImpact = scopeImpact || !!revReq.scopeImpact;
          permitImpact = permitImpact || !!revReq.permitImpact;
        }
      } catch {
        // Fallback
      }
    }

    const materialImpact = payload.materialCostImpact || 0;
    const labourImpact = payload.labourCostImpact || 0;
    const taxImpact = payload.taxImpact || 0;
    const costImpactAmount = Number((materialImpact + labourImpact + taxImpact).toFixed(2));

    const requiresProfessionalReview = scopeImpact || costImpactAmount !== 0;
    const requiresStatutoryReview = permitImpact;

    const changeOrder = await this.changeOrderRepo.create({
      changeOrderCode: buildReferenceCode('CO'),
      tenantId,
      projectId: payload.projectId,
      designRevisionRequestId: payload.designRevisionRequestId,
      designVersionNumber: payload.designVersionNumber,
      title: payload.title,
      description: payload.description,
      reason: payload.reason,
      costImpactAmount,
      materialCostImpact: materialImpact,
      labourCostImpact: labourImpact,
      taxImpact,
      scheduleImpactDays: payload.scheduleImpactDays || 0,
      revisedCompletionDate: payload.revisedCompletionDate,
      scopeImpact,
      permitImpact,
      customerApprovalStatus: 'pending',
      professionalApprovalStatus: requiresProfessionalReview ? 'pending' : 'not_required',
      statutoryApprovalStatus: requiresStatutoryReview ? 'pending' : 'not_required',
      status: 'pending_customer_review',
      changeApprovalBlocked: true,
    });

    // Create entry in CustomerProject.variationOrders
    try {
      await CustomerProject.findByIdAndUpdate(payload.projectId, {
        $push: {
          variationOrders: {
            id: changeOrder.id,
            title: payload.title,
            description: payload.description,
            amount: costImpactAmount,
            status: 'pending',
            requestedAt: now.toISOString(),
          },
        },
      });
    } catch {
      // Fallback
    }

    return changeOrder;
  }

  async approveChangeOrder(
    customerUserId: string,
    changeOrderId: string,
    now: Date = new Date()
  ): Promise<ChangeOrderEntity> {
    const co = await this.changeOrderRepo.findById(changeOrderId);
    if (!co) throw new QuotationContractsDomainError('Change order not found.', 404, 'NOT_FOUND');

    const { project } = await this.verifyProjectAccess(customerUserId, co.projectId);

    if (co.status === 'approved') {
      throw new QuotationContractsDomainError('Change order has already been approved.', 409, 'DUPLICATE_APPROVAL');
    }

    // Customer approval alone MUST NOT bypass mandatory professional or statutory review requirements (085)
    const pendingProfessional = co.professionalApprovalStatus === 'pending';
    const pendingStatutory = co.statutoryApprovalStatus === 'pending';
    const requiresAdditionalReview = pendingProfessional || pendingStatutory;

    const newStatus = requiresAdditionalReview ? 'pending_customer_review' : 'approved';
    const newBlocked = requiresAdditionalReview;

    const updated = await this.changeOrderRepo.atomicTransitionStatus(
      co.id,
      ['pending_customer_review'],
      {
        customerApprovalStatus: 'approved',
        status: newStatus,
        changeApprovalBlocked: newBlocked,
        approvedByUserId: customerUserId,
        approvedAt: requiresAdditionalReview ? undefined : now,
      }
    );

    if (!updated) {
      throw new QuotationContractsDomainError('Change order status updated concurrently.', 409, 'CONCURRENT_CONFLICT');
    }

    // Update CustomerProject.variationOrders without overwriting totalBudget (Item 084 & 085)
    try {
      const voList = Array.isArray(project.variationOrders) ? [...project.variationOrders] : [];
      const matchIndex = voList.findIndex((vo) => (vo as { id?: string }).id === co.id);
      if (matchIndex >= 0) {
        voList[matchIndex].status = newStatus === 'approved' ? 'approved' : 'pending';
        await CustomerProject.findByIdAndUpdate(co.projectId, {
          $set: { variationOrders: voList },
        });
      }
    } catch {
      // Fallback
    }

    return updated;
  }

  async rejectChangeOrder(
    customerUserId: string,
    changeOrderId: string,
    reason: string
  ): Promise<ChangeOrderEntity> {
    const co = await this.changeOrderRepo.findById(changeOrderId);
    if (!co) throw new QuotationContractsDomainError('Change order not found.', 404, 'NOT_FOUND');
    await this.verifyProjectAccess(customerUserId, co.projectId);

    const updated = await this.changeOrderRepo.atomicTransitionStatus(
      co.id,
      ['pending_customer_review'],
      {
        customerApprovalStatus: 'rejected',
        status: 'rejected',
        rejectionReason: reason,
        changeApprovalBlocked: false,
      }
    );

    return updated!;
  }

  async listChangeOrders(userId: string, projectId: string): Promise<ChangeOrderEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.changeOrderRepo.listByProject(projectId);
  }

  // Financial Summary Report (Item 084 Canonical Checkpoint 2 Item 015 Alignment)
  async getFinancialSummary(userId: string, projectId: string): Promise<FinancialSummaryReport> {
    const { project } = await this.verifyProjectAccess(userId, projectId);
    const approvedQuotation = await this.quotationRepo.findApprovedBaseline(projectId);
    const allChangeOrders = await this.changeOrderRepo.listByProject(projectId);

    // Only include change orders that are fully approved AND unblocked (084 & 085)
    const fullyApprovedChangeOrders = allChangeOrders.filter(
      (co) => co.status === 'approved' && !co.changeApprovalBlocked
    );

    const approvedChangeOrdersTotalMinor = fullyApprovedChangeOrders.reduce(
      (sum, co) => sum + Math.round(co.costImpactAmount * 100),
      0
    );
    const approvedChangeOrdersTotal = Number((approvedChangeOrdersTotalMinor / 100).toFixed(2));

    const approvedQuotationAmountMinor = approvedQuotation ? Math.round(approvedQuotation.finalAmount * 100) : 0;
    const approvedQuotationAmount = Number((approvedQuotationAmountMinor / 100).toFixed(2));

    const estimatedBudgetMinor = Math.round(project.totalBudget * 100);
    const estimatedBudget = Number((estimatedBudgetMinor / 100).toFixed(2));

    const currentApprovedProjectCostMinor = approvedQuotation
      ? approvedQuotationAmountMinor + approvedChangeOrdersTotalMinor
      : estimatedBudgetMinor;
    const currentApprovedProjectCost = Number((currentApprovedProjectCostMinor / 100).toFixed(2));

    // Checkpoint 2 Item 015 Reconciled Payments, Refunds & Credits Calculation
    type ReconcileRecord = { id?: string; status?: string; confirmedAt?: unknown; reconciledAt?: unknown; amount?: unknown };
    const reconciledAmount = (records: Array<ReconcileRecord> = []) => {
      const seen = new Set<string>();
      return records.reduce((sum, record) => {
        if (!['confirmed', 'reconciled'].includes(String(record.status || '').toLowerCase()) || !record.confirmedAt || !record.reconciledAt) return sum;
        if (record.id && seen.has(record.id)) return sum;
        if (record.id) seen.add(record.id);
        const amount = Number(record.amount);
        return sum + (Number.isFinite(amount) && amount > 0 ? amount : 0);
      }, 0);
    };

    let confirmedPaymentsMinor = 0;
    let outstandingPayableMinor = 0;

    for (const invoice of project.paymentMilestones || []) {
      if (['cancelled', 'void'].includes(String(invoice.status || '').toLowerCase())) continue;
      const invoiceAmt = Number(invoice.amount);
      if (!Number.isFinite(invoiceAmt) || invoiceAmt < 0) continue;

      const invoiceAmtMinor = Math.round(invoiceAmt * 100);
      const paymentsMinor = Math.round(reconciledAmount(invoice.payments || []) * 100);
      const refundsMinor = Math.round(reconciledAmount(invoice.refunds || []) * 100);
      const creditsMinor = Math.round(reconciledAmount(invoice.credits || []) * 100);

      const netPaidMinor = Math.max(0, paymentsMinor - refundsMinor);
      const netOutstandingMinor = Math.max(0, invoiceAmtMinor - paymentsMinor + refundsMinor - creditsMinor);

      confirmedPaymentsMinor += netPaidMinor;
      outstandingPayableMinor += netOutstandingMinor;
    }

    const confirmedPayments = Number((confirmedPaymentsMinor / 100).toFixed(2));
    const outstandingPayableAmount = Number((outstandingPayableMinor / 100).toFixed(2));
    const remainingContractualValue = Math.max(0, Number(((currentApprovedProjectCostMinor - confirmedPaymentsMinor) / 100).toFixed(2)));

    // Do NOT assign confirmed payments to actualExpenditure! (Item 084)
    // If site expenditure records source is not implemented, set actualExpenditure to null.
    const actualExpenditure = null;

    return {
      estimatedBudget, // Original estimated budget (PRESERVED & UNCHANGED)
      approvedQuotationAmount,
      approvedChangeOrdersTotal,
      currentApprovedProjectCost,
      actualExpenditure, // null when expenditure records source is unavailable
      confirmedPayments,
      outstandingPayableAmount,
      remainingContractualValue,
      currency: project.currency || 'INR',
    };
  }
}

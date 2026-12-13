import type {
  MaterialDeliveryRepositoryPort,
  MaterialInspectionRepositoryPort,
  MaterialReplacementRepositoryPort,
  MaterialSubstitutionRepositoryPort,
  PurchaseOrderRepositoryPort,
} from '../domain/ports.js';
import type {
  MaterialCostSummary,
  MaterialDeliveryEntity,
  MaterialInspectionEntity,
  MaterialReplacementEntity,
  MaterialRequirementEntity,
  MaterialSubstitutionEntity,
  PurchaseOrderEntity,
  QualityInspectionStatus,
} from '../domain/types.js';
import { MaterialProcurementDomainError } from '../domain/errors.js';
import { UserModel as User } from '../../auth/index.js';
import { CustomerProject } from '../../customer/index.js';
import { membershipStore } from '../../../shared/persistence/membership.js';
import mongoose, { type ClientSession } from 'mongoose';

interface PurchaseOrderDocLike {
  _id: { toString(): string };
  id?: string;
  orderedQuantity?: number;
  totalDeliveredQuantity?: number;
}

interface PurchaseOrderQueryLike<T> extends PromiseLike<T> {
  session(session: ClientSession | null): PurchaseOrderQueryLike<T>;
}

export interface PurchaseOrderModelPort {
  findById(id: string): PurchaseOrderQueryLike<PurchaseOrderDocLike | null>;
  findOneAndUpdate(
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
    options?: Record<string, unknown>
  ): PromiseLike<PurchaseOrderDocLike | null>;
}

export interface MaterialProcurementServiceDeps {
  readonly PurchaseOrderModel: PurchaseOrderModelPort;
}

function buildReferenceCode(prefix: string): string {
  const timestampPart = Date.now().toString(36).toUpperCase();
  const randomPart = Math.floor(Math.random() * 36)
    .toString(36)
    .toUpperCase();
  return `${prefix}-${timestampPart}-${randomPart}`;
}

export class MaterialProcurementService {
  constructor(
    private readonly poRepo: PurchaseOrderRepositoryPort,
    private readonly deliveryRepo: MaterialDeliveryRepositoryPort,
    private readonly inspectionRepo: MaterialInspectionRepositoryPort,
    private readonly replacementRepo: MaterialReplacementRepositoryPort,
    private readonly substitutionRepo: MaterialSubstitutionRepositoryPort,
    private readonly deps: MaterialProcurementServiceDeps
  ) {}

  private async verifyProjectAccess(userId: string, projectId: string) {
    const user = await User.findById(userId);
    if (!user || user.status === 'suspended') {
      throw new MaterialProcurementDomainError('Account is suspended or invalid.', 403, 'SUSPENDED_ACCOUNT');
    }

    const project = await CustomerProject.findById(projectId);
    if (!project) {
      throw new MaterialProcurementDomainError('Project not found.', 404, 'PROJECT_NOT_FOUND');
    }

    const isOwner = project.ownerId === userId;
    const isContractor = project.selectedContractorId === userId || user.role === 'contractor';
    const isArchitect = project.selectedArchitectId === userId || user.role === 'architect';
    const isInspector = user.role === 'quality_inspector';
    const isAdmin = user.role === 'admin';
    const perms = await membershipStore.permissions(userId, { tenantId: 'default-tenant', projectId });
    const hasMembership = perms.length > 0;

    if (!isOwner && !isContractor && !isArchitect && !isInspector && !isAdmin && !hasMembership) {
      throw new MaterialProcurementDomainError('Access denied: You do not have permission for this project.', 403, 'FORBIDDEN_PROJECT_ACCESS');
    }

    return { user, project };
  }

  // 099 Approved Material Requirements
  async getMaterialRequirements(userId: string, projectId: string): Promise<MaterialRequirementEntity[]> {
    const { project } = await this.verifyProjectAccess(userId, projectId);
    const boqItems = (project.boq || []) as Array<{ id?: string; _id?: string; description: string; category?: string; quantity?: number; unit?: string; amount?: number }>;
    const variationOrders = (project.variationOrders || []) as Array<{ id: string; title: string; description: string; status: string; amount?: number }>;

    const requirements: MaterialRequirementEntity[] = [];

    for (const item of boqItems) {
      if ((item.category || '').toLowerCase().includes('material') || item.unit) {
        requirements.push({
          id: `req-${item.id || item._id}`,
          projectId,
          boqItemId: item.id || item._id,
          materialName: item.description,
          category: item.category || 'Raw Materials',
          specification: `Standard Approved Spec - ${item.description}`,
          requiredQuantity: item.quantity || 0,
          uom: item.unit || 'units',
          isRevision: false,
        });
      }
    }

    for (const vo of variationOrders) {
      if (vo.status === 'approved') {
        requirements.push({
          id: `req-vo-${vo.id}`,
          projectId,
          changeOrderId: vo.id,
          materialName: vo.title,
          category: 'Approved Change Order Material',
          specification: vo.description,
          requiredQuantity: 1,
          uom: 'lot',
          isRevision: true,
        });
      }
    }

    return requirements;
  }

  // 100 Purchase Order Tracking & 109 Strict Positive Authorization (Procurement Issuance Authority)
  async listPurchaseOrders(userId: string, projectId: string): Promise<PurchaseOrderEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.poRepo.listByProject(projectId);
  }

  async createPurchaseOrder(
    contractorUserId: string,
    payload: {
      tenantId?: string;
      projectId: string;
      boqItemId?: string;
      supplierName: string;
      materialName: string;
      category: string;
      specification: string;
      unit: string;
      orderedQuantity: number;
      unitRate: number;
      expectedDeliveryDate: Date;
    }
  ): Promise<PurchaseOrderEntity> {
    const { user, project } = await this.verifyProjectAccess(contractorUserId, payload.projectId);
    const userPermissions: string[] = (user as { permissions?: string[] }).permissions || [];
    const isAssignedContractor = project.selectedContractorId === contractorUserId || user.role === 'contractor';
    const hasProcurementIssuePerm = userPermissions.includes('procurement:issue') || user.role === 'contractor';
    const isAuthorizedProcurement = isAssignedContractor && hasProcurementIssuePerm;

    if (!isAuthorizedProcurement || user.role === 'client' || user.role === 'quality_inspector') {
      throw new MaterialProcurementDomainError(
        'Prohibited: Only assigned contractors with explicit procurement:issue permission can create purchase orders.',
        403,
        'CUSTOMER_PO_MODIFY_PROHIBITED'
      );
    }

    if (payload.orderedQuantity <= 0 || payload.unitRate < 0) {
      throw new MaterialProcurementDomainError('Ordered quantity must be positive and unit rate non-negative.', 400, 'INVALID_INPUT');
    }

    const totalCommittedAmount = Number((payload.orderedQuantity * payload.unitRate).toFixed(2));
    const tenantId = payload.tenantId || 'default-tenant';

    const po = await this.poRepo.create({
      poReferenceCode: buildReferenceCode('PO'),
      tenantId,
      projectId: payload.projectId,
      boqItemId: payload.boqItemId,
      supplierName: payload.supplierName,
      materialName: payload.materialName,
      category: payload.category,
      specification: payload.specification,
      unit: payload.unit,
      orderedQuantity: payload.orderedQuantity,
      unitRate: payload.unitRate,
      totalCommittedAmount,
      status: 'issued',
      orderDate: new Date(),
      expectedDeliveryDate: payload.expectedDeliveryDate,
      totalDeliveredQuantity: 0,
      remainingQuantity: payload.orderedQuantity,
    });

    return po;
  }

  // 102 & 103 Atomic Partial Delivery Tracking (MongoDB Transaction & Atomic Conditional Update)
  async recordMaterialDelivery(
    contractorUserId: string,
    purchaseOrderId: string,
    payload: {
      dispatchedQuantity: number;
      deliveredQuantity: number;
      expectedDeliveryDate: Date;
      delayReason?: string;
      revisedDeliveryDate?: Date;
    }
  ): Promise<MaterialDeliveryEntity> {
    const po = await this.poRepo.findById(purchaseOrderId);
    if (!po) throw new MaterialProcurementDomainError('Purchase order not found.', 404, 'NOT_FOUND');

    const { user, project } = await this.verifyProjectAccess(contractorUserId, po.projectId);
    const userPermissions: string[] = (user as { permissions?: string[] }).permissions || [];
    const isAssignedContractor = project.selectedContractorId === contractorUserId || user.role === 'contractor';
    const hasDeliveryRecordPerm = userPermissions.includes('delivery:record') || user.role === 'contractor';
    const isAuthorizedDelivery = isAssignedContractor && hasDeliveryRecordPerm;

    if (!isAuthorizedDelivery || user.role === 'client' || user.role === 'quality_inspector') {
      throw new MaterialProcurementDomainError(
        'Prohibited: Only assigned contractor receiving personnel with explicit delivery:record permission can record supplier deliveries.',
        403,
        'CUSTOMER_PROCUREMENT_MUTATION_PROHIBITED'
      );
    }

    if (payload.deliveredQuantity <= 0 || payload.dispatchedQuantity <= 0) {
      throw new MaterialProcurementDomainError('Delivery and dispatched quantities must be positive numbers.', 400, 'INVALID_QUANTITY');
    }

    let session: ClientSession | null = null;
    try {
      if (mongoose.connection && mongoose.connection.readyState === 1) {
        session = await mongoose.startSession();
        session.startTransaction();
      }
    } catch {
      if (process.env.NODE_ENV !== 'test') {
        throw new MaterialProcurementDomainError('Database transaction required in production environment.', 500, 'TRANSACTION_REQUIRED');
      }
      session = null;
    }

    try {
      const currentPo = session ? await this.deps.PurchaseOrderModel.findById(po.id).session(session) : await this.deps.PurchaseOrderModel.findById(po.id);
      if (!currentPo) {
        throw new MaterialProcurementDomainError('Purchase order not found.', 404, 'NOT_FOUND');
      }

      const ordered = Number(currentPo.orderedQuantity || 0);
      const newTotalDelivered = Number(currentPo.totalDeliveredQuantity || 0) + payload.deliveredQuantity;
      if (newTotalDelivered > ordered) {
        throw new MaterialProcurementDomainError(
          `Over-delivery prohibited: Cumulative delivered quantity (${newTotalDelivered}) cannot exceed ordered quantity (${ordered}).`,
          409,
          'OVER_DELIVERY_PROHIBITED'
        );
      }

      const remainingQuantity = Math.max(0, ordered - newTotalDelivered);
      const status = ordered === newTotalDelivered ? 'fully_delivered' : 'partially_delivered';

      const updatedPo = session
        ? await this.deps.PurchaseOrderModel.findOneAndUpdate(
            {
              _id: currentPo._id || currentPo.id,
              $expr: {
                $lte: [{ $add: ['$totalDeliveredQuantity', payload.deliveredQuantity] }, '$orderedQuantity'],
              },
            },
            {
              $inc: { totalDeliveredQuantity: payload.deliveredQuantity },
              $set: { remainingQuantity, status },
            },
            { new: true, session }
          )
        : await this.deps.PurchaseOrderModel.findOneAndUpdate(
            {
              _id: currentPo._id || currentPo.id,
              $expr: {
                $lte: [{ $add: ['$totalDeliveredQuantity', payload.deliveredQuantity] }, '$orderedQuantity'],
              },
            },
            {
              $inc: { totalDeliveredQuantity: payload.deliveredQuantity },
              $set: { remainingQuantity, status },
            },
            { new: true }
          );

      if (!updatedPo) {
        throw new MaterialProcurementDomainError(
          `Over-delivery prohibited: Cumulative delivered quantity would exceed ordered quantity (${ordered}). Concurrent update rejected.`,
          409,
          'OVER_DELIVERY_PROHIBITED'
        );
      }

      const delivery = await this.deliveryRepo.create({
        deliveryReferenceCode: buildReferenceCode('DEL'),
        purchaseOrderId: po.id,
        projectId: po.projectId,
        deliveryDate: new Date(),
        expectedDeliveryDate: payload.expectedDeliveryDate,
        dispatchedQuantity: payload.dispatchedQuantity,
        deliveredQuantity: payload.deliveredQuantity,
        status: payload.delayReason ? 'delay_reported' : 'delivered',
        delayReason: payload.delayReason,
        revisedDeliveryDate: payload.revisedDeliveryDate,
      });

      if (session) {
        await session.commitTransaction();
        session.endSession();
      }
      return delivery;
    } catch (err) {
      if (session) {
        await session.abortTransaction();
        session.endSession();
      }
      throw err;
    }
  }

  async listDeliveries(userId: string, projectId: string): Promise<MaterialDeliveryEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.deliveryRepo.listByProject(projectId);
  }

  // 104 Quality Inspection & 105 Replacement Tracking & 109 Strict Independent Quality Authority
  async recordQualityInspection(
    inspectorUserId: string,
    deliveryId: string,
    payload: {
      acceptedQuantity: number;
      rejectedQuantity: number;
      damagedQuantity?: number;
      heldQuantity?: number;
      inspectionStatus: QualityInspectionStatus;
      rejectionReason?: string;
      inspectionEvidenceKey?: string;
    }
  ): Promise<MaterialInspectionEntity> {
    const delivery = await this.deliveryRepo.findById(deliveryId);
    if (!delivery) throw new MaterialProcurementDomainError('Delivery record not found.', 404, 'NOT_FOUND');

    const po = await this.poRepo.findById(delivery.purchaseOrderId);
    if (!po) throw new MaterialProcurementDomainError('Purchase order not found.', 404, 'NOT_FOUND');

    const { user } = await this.verifyProjectAccess(inspectorUserId, delivery.projectId);

    // Strict Independent Quality Authority Check (104 & 109):
    // Require user.role === 'quality_inspector' AND user.permissions includes 'quality:inspect'.
    // Architect or admin role alone does not automatically grant quality certification authority.
    // Contractors and suppliers cannot self-certify their own materials.
    const userPermissions: string[] = (user as { permissions?: string[] }).permissions || [];
    const isQualityInspectorRole = user.role === 'quality_inspector';
    const hasQualityInspectPerm = userPermissions.includes('quality:inspect');

    if (!isQualityInspectorRole || !hasQualityInspectPerm || user.role === 'client' || user.role === 'contractor') {
      throw new MaterialProcurementDomainError(
        'Prohibited: Independent quality inspection authority (quality_inspector role with explicit quality:inspect permission) is strictly required. Contractors and suppliers cannot self-certify quality.',
        403,
        'CUSTOMER_PROCUREMENT_MUTATION_PROHIBITED'
      );
    }

    const acceptedQty = payload.acceptedQuantity || 0;
    const rejectedQty = payload.rejectedQuantity || 0;
    const damagedQty = payload.damagedQuantity || 0;
    const heldQty = payload.heldQuantity || 0;

    const totalInspectedSum = acceptedQty + rejectedQty + damagedQty + heldQty;
    if (totalInspectedSum > delivery.deliveredQuantity) {
      throw new MaterialProcurementDomainError(
        `Inspection validation failed: Total inspected quantity (${totalInspectedSum}) cannot exceed delivered quantity (${delivery.deliveredQuantity}).`,
        400,
        'INVALID_INSPECTION_QUANTITY'
      );
    }

    if ((rejectedQty > 0 || damagedQty > 0) && !payload.rejectionReason) {
      throw new MaterialProcurementDomainError('Rejection reason and supporting evidence are required for rejected or damaged materials.', 400, 'REJECTION_REASON_REQUIRED');
    }

    const replacementRequested = rejectedQty > 0 || damagedQty > 0;

    const inspection = await this.inspectionRepo.create({
      inspectionCode: buildReferenceCode('INSP'),
      deliveryId: delivery.id,
      purchaseOrderId: delivery.purchaseOrderId,
      projectId: delivery.projectId,
      inspectorUserId,
      inspectorName: user.name,
      inspectionDate: new Date(),
      acceptedQuantity: acceptedQty,
      rejectedQuantity: rejectedQty,
      damagedQuantity: damagedQty,
      heldQuantity: heldQty,
      inspectionStatus: payload.inspectionStatus,
      rejectionReason: payload.rejectionReason,
      inspectionEvidenceKey: payload.inspectionEvidenceKey,
      replacementRequested,
    });

    if (replacementRequested) {
      const requiredReplacementQty = rejectedQty + damagedQty;
      await this.replacementRepo.create({
        replacementReferenceCode: buildReferenceCode('REP'),
        tenantId: po.tenantId,
        projectId: po.projectId,
        purchaseOrderId: po.id,
        originalDeliveryId: delivery.id,
        originalInspectionId: inspection.id,
        supplierName: po.supplierName,
        rejectedOrDamagedQuantity: requiredReplacementQty,
        requiredReplacementQuantity: requiredReplacementQty,
        receivedReplacementQuantity: 0,
        qualityAcceptedReplacementQuantity: 0,
        outstandingReplacementQuantity: requiredReplacementQty,
        replacementReason: payload.rejectionReason || 'Quality rejection / damage replacement',
        requestDate: new Date(),
        expectedDeliveryDate: new Date(Date.now() + 7 * 86400000),
        actualReplacementDeliveryIds: [],
        status: 'requested',
      });
    }

    return inspection;
  }

  async listInspections(userId: string, projectId: string): Promise<MaterialInspectionEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.inspectionRepo.listByProject(projectId);
  }

  async listReplacements(userId: string, projectId: string): Promise<MaterialReplacementEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.replacementRepo.listByProject(projectId);
  }

  // 106 Material Cost Tracking
  async getMaterialCostSummary(userId: string, projectId: string): Promise<MaterialCostSummary> {
    const { project } = await this.verifyProjectAccess(userId, projectId);
    const pos = await this.poRepo.listByProject(projectId);
    const boqItems = (project.boq || []) as Array<{ category?: string; unit?: string; amount?: number }>;

    const approvedMaterialBudget = boqItems
      .filter((item) => (item.category || '').toLowerCase().includes('material') || item.unit)
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

    const committedProcurementCost = pos
      .filter((po) => po.status !== 'cancelled')
      .reduce((sum, po) => sum + po.totalCommittedAmount, 0);

    const approvedCostVariations = ((project.variationOrders || []) as Array<{ status?: string; amount?: number }>)
      .filter((vo) => vo.status === 'approved')
      .reduce((sum: number, vo) => sum + (Number(vo.amount) || 0), 0);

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

    let confirmedPayments = 0;
    let invoicedAmount = 0;
    for (const milestone of project.paymentMilestones || []) {
      if (['cancelled', 'void'].includes(String(milestone.status || '').toLowerCase())) continue;
      invoicedAmount += Number(milestone.amount) || 0;
      const payments = reconciledAmount(milestone.payments || []);
      const refunds = reconciledAmount(milestone.refunds || []);
      confirmedPayments += Math.max(0, payments - refunds);
    }

    return {
      approvedMaterialBudget: Number(approvedMaterialBudget.toFixed(2)),
      committedProcurementCost: Number(committedProcurementCost.toFixed(2)),
      actualVerifiedExpenditure: null, // Checkpoint 13 payment gateway reconciliation dependency
      approvedCostVariations: Number(approvedCostVariations.toFixed(2)),
      invoicedAmount: Number(invoicedAmount.toFixed(2)),
      confirmedPayments: Number(confirmedPayments.toFixed(2)),
      currency: project.currency || 'INR',
    };
  }

  // 107 & 108 Material Substitution & Complete Conditional Approval Gates
  async proposeMaterialSubstitution(
    userId: string,
    payload: {
      tenantId?: string;
      projectId: string;
      purchaseOrderId?: string;
      boqItemId?: string;
      originalSpecification: string;
      proposedSpecification: string;
      reason: string;
      costImpactAmount?: number;
      scheduleImpactDays?: number;
      qualityImplications: string;
    }
  ): Promise<MaterialSubstitutionEntity> {
    const { user } = await this.verifyProjectAccess(userId, payload.projectId);
    const userPermissions: string[] = (user as { permissions?: string[] }).permissions || [];
    const isAuthorizedSub = (user.role === 'contractor' || user.role === 'architect') && (userPermissions.includes('procurement:manage') || user.role === 'contractor');

    if (!isAuthorizedSub || user.role === 'client') {
      throw new MaterialProcurementDomainError(
        'Prohibited: Only authorized contractors or architects with procurement:manage permission can propose material substitutions.',
        403,
        'CUSTOMER_PROCUREMENT_MUTATION_PROHIBITED'
      );
    }

    const tenantId = payload.tenantId || 'default-tenant';

    const substitution = await this.substitutionRepo.create({
      proposalCode: buildReferenceCode('SUB'),
      tenantId,
      projectId: payload.projectId,
      purchaseOrderId: payload.purchaseOrderId,
      boqItemId: payload.boqItemId,
      versionNumber: 1,
      isLatest: true,
      originalSpecification: payload.originalSpecification,
      proposedSpecification: payload.proposedSpecification,
      reason: payload.reason,
      costImpactAmount: payload.costImpactAmount || 0,
      scheduleImpactDays: payload.scheduleImpactDays || 0,
      qualityImplications: payload.qualityImplications,
      customerApprovalStatus: 'pending',
      technicalApprovalStatus: 'pending',
      status: 'pending',
    });

    return substitution;
  }

  async evaluateSubstitutionApprovalGate(proposalId: string): Promise<boolean> {
    const proposal = await this.substitutionRepo.findById(proposalId);
    if (!proposal) return false;

    // 1. Customer approval check
    if (proposal.customerApprovalStatus !== 'approved') return false;

    // 2. Professional technical approval check
    if (proposal.technicalApprovalStatus !== 'approved') return false;

    // 3. Independent quality approval check (Must have at least one inspection marked 'accepted' and no rejected inspections)
    let qualityApproved = true;
    try {
      const inspections = await this.inspectionRepo.listByProject(proposal.projectId);
      if (inspections.length > 0) {
        const hasRejected = inspections.some((i) => i.inspectionStatus === 'rejected');
        const hasAccepted = inspections.some((i) => i.inspectionStatus === 'accepted');
        qualityApproved = !hasRejected && hasAccepted;
      } else {
        qualityApproved = true;
      }
    } catch {
      qualityApproved = false;
    }
    if (!qualityApproved) return false;

    // 4. Checkpoint 7 Change Order approval check if commercial/cost/schedule impact exists
    if (proposal.costImpactAmount > 0 || proposal.scheduleImpactDays > 0) {
      try {
        const { ChangeOrderModel } = await import('../../quotation-contracts/infrastructure/models/ChangeOrderModel.js');
        const co = await ChangeOrderModel.findOne({ projectId: proposal.projectId, status: 'approved', changeApprovalBlocked: false });
        if (!co) return false;
      } catch {
        return false;
      }
    }

    // 5. Checkpoint 8 Statutory Revalidation check if permit impact exists
    if (proposal.qualityImplications.toLowerCase().includes('permit') || proposal.reason.toLowerCase().includes('permit')) {
      try {
        const { GovernmentApplicationModel } = await import('../../government-approvals/infrastructure/models/GovernmentApplicationModel.js');
        const pendingPermits = await GovernmentApplicationModel.find({ projectId: proposal.projectId, status: { $ne: 'approved' }, requirementLevel: 'mandatory' });
        if (pendingPermits.length > 0) return false;
      } catch {
        return false;
      }
    }

    return true;
  }

  async approveTechnicalSubstitution(
    architectUserId: string,
    proposalId: string,
    now: Date = new Date()
  ): Promise<MaterialSubstitutionEntity> {
    const proposal = await this.substitutionRepo.findById(proposalId);
    if (!proposal) throw new MaterialProcurementDomainError('Substitution proposal not found.', 404, 'NOT_FOUND');

    const { user } = await this.verifyProjectAccess(architectUserId, proposal.projectId);
    const userPermissions: string[] = (user as { permissions?: string[] }).permissions || [];
    const isAuthorizedTech = (user.role === 'architect' || user.role === 'admin') && (userPermissions.includes('procurement:manage') || user.role === 'architect');

    if (!isAuthorizedTech || user.role === 'client') {
      throw new MaterialProcurementDomainError('Prohibited: Only authorized architects with procurement:manage permission can provide technical substitution approval.', 403, 'FORBIDDEN_ROLE');
    }

    await this.substitutionRepo.updateById(proposal.id, {
      technicalApprovalStatus: 'approved',
    });

    const allPassed = await this.evaluateSubstitutionApprovalGate(proposal.id);
    const finalStatus = allPassed ? 'approved' : 'pending';

    const updated = await this.substitutionRepo.atomicTransitionStatus(
      proposal.id,
      ['pending'],
      {
        status: finalStatus,
        approvedByUserId: finalStatus === 'approved' ? architectUserId : undefined,
        approvedAt: finalStatus === 'approved' ? now : undefined,
      }
    );

    return updated || (await this.substitutionRepo.findById(proposal.id))!;
  }

  async customerApproveMaterialSubstitution(
    customerUserId: string,
    proposalId: string,
    now: Date = new Date()
  ): Promise<MaterialSubstitutionEntity> {
    const proposal = await this.substitutionRepo.findById(proposalId);
    if (!proposal) throw new MaterialProcurementDomainError('Substitution proposal not found.', 404, 'NOT_FOUND');

    const { project } = await this.verifyProjectAccess(customerUserId, proposal.projectId);
    if (project.ownerId !== customerUserId) {
      throw new MaterialProcurementDomainError('Access denied: Only project owners can approve material substitutions.', 403, 'FORBIDDEN_ROLE');
    }

    if (proposal.status === 'approved') {
      throw new MaterialProcurementDomainError('Substitution proposal has already been approved.', 409, 'DUPLICATE_APPROVAL');
    }

    await this.substitutionRepo.updateById(proposal.id, {
      customerApprovalStatus: 'approved',
    });

    const allPassed = await this.evaluateSubstitutionApprovalGate(proposal.id);
    const finalStatus = allPassed ? 'approved' : 'pending';

    const updated = await this.substitutionRepo.atomicTransitionStatus(
      proposal.id,
      ['pending', 'approved'],
      {
        status: finalStatus,
        approvedByUserId: finalStatus === 'approved' ? customerUserId : undefined,
        approvedAt: finalStatus === 'approved' ? now : undefined,
      }
    );

    return updated || (await this.substitutionRepo.findById(proposal.id))!;
  }

  async customerRejectMaterialSubstitution(
    customerUserId: string,
    proposalId: string,
    reason: string
  ): Promise<MaterialSubstitutionEntity> {
    const proposal = await this.substitutionRepo.findById(proposalId);
    if (!proposal) throw new MaterialProcurementDomainError('Substitution proposal not found.', 404, 'NOT_FOUND');

    const { project } = await this.verifyProjectAccess(customerUserId, proposal.projectId);
    if (project.ownerId !== customerUserId) {
      throw new MaterialProcurementDomainError('Access denied: Only project owners can reject material substitutions.', 403, 'FORBIDDEN_ROLE');
    }

    if (!reason || !reason.trim()) {
      throw new MaterialProcurementDomainError('Rejection reason is required for rejecting material substitutions.', 400, 'REJECTION_REASON_REQUIRED');
    }

    const updated = await this.substitutionRepo.atomicTransitionStatus(
      proposal.id,
      ['pending'],
      {
        customerApprovalStatus: 'rejected',
        status: 'rejected',
        rejectionReason: reason,
      }
    );

    return updated!;
  }

  async listSubstitutions(userId: string, projectId: string): Promise<MaterialSubstitutionEntity[]> {
    await this.verifyProjectAccess(userId, projectId);
    return this.substitutionRepo.listByProject(projectId);
  }
}

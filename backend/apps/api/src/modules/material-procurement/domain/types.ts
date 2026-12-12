export type PurchaseOrderStatus = 'draft' | 'issued' | 'partially_delivered' | 'fully_delivered' | 'cancelled';

export type DeliveryStatus = 'dispatched' | 'delivered' | 'delay_reported';

export type QualityInspectionStatus = 'accepted' | 'rejected' | 'damaged' | 'held';

export type SubstitutionApprovalStatus = 'pending' | 'approved' | 'rejected';

export type ReplacementStatus =
  | 'requested'
  | 'acknowledged'
  | 'dispatched'
  | 'partially_received'
  | 'received'
  | 'quality_accepted'
  | 'closed';

export interface MaterialRequirementEntity {
  id: string;
  projectId: string;
  boqItemId?: string;
  changeOrderId?: string;
  materialName: string;
  category: string;
  specification: string;
  requiredQuantity: number;
  uom: string;
  requiredDate?: Date;
  isRevision: boolean;
}

export interface PurchaseOrderEntity {
  id: string;
  poReferenceCode: string;
  tenantId: string;
  projectId: string;
  boqItemId?: string;
  supplierName: string;
  materialName: string;
  category: string;
  specification: string;
  unit: string;
  orderedQuantity: number;
  unitRate: number;
  totalCommittedAmount: number;
  status: PurchaseOrderStatus;
  orderDate: Date;
  expectedDeliveryDate: Date;
  totalDeliveredQuantity: number;
  remainingQuantity: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface MaterialDeliveryEntity {
  id: string;
  deliveryReferenceCode: string;
  purchaseOrderId: string;
  projectId: string;
  deliveryDate: Date;
  expectedDeliveryDate: Date;
  dispatchedQuantity: number;
  deliveredQuantity: number;
  status: DeliveryStatus;
  delayReason?: string;
  revisedDeliveryDate?: Date;
  createdAt: Date;
}

export interface MaterialInspectionEntity {
  id: string;
  inspectionCode: string;
  deliveryId: string;
  purchaseOrderId: string;
  projectId: string;
  inspectorUserId: string;
  inspectorName: string;
  inspectionDate: Date;
  acceptedQuantity: number;
  rejectedQuantity: number;
  damagedQuantity: number;
  heldQuantity: number;
  inspectionStatus: QualityInspectionStatus;
  rejectionReason?: string;
  inspectionEvidenceKey?: string;
  replacementRequested: boolean;
  createdAt: Date;
}

export interface MaterialReplacementEntity {
  id: string;
  replacementReferenceCode: string;
  tenantId: string;
  projectId: string;
  purchaseOrderId: string;
  originalDeliveryId: string;
  originalInspectionId: string;
  supplierName: string;
  rejectedOrDamagedQuantity: number;
  requiredReplacementQuantity: number;
  receivedReplacementQuantity: number;
  qualityAcceptedReplacementQuantity: number;
  outstandingReplacementQuantity: number;
  replacementReason: string;
  requestDate: Date;
  expectedDeliveryDate: Date;
  actualReplacementDeliveryIds: string[];
  status: ReplacementStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface MaterialSubstitutionEntity {
  id: string;
  proposalCode: string;
  tenantId: string;
  projectId: string;
  purchaseOrderId?: string;
  boqItemId?: string;
  versionNumber: number;
  isLatest: boolean;
  originalSpecification: string;
  proposedSpecification: string;
  reason: string;
  costImpactAmount: number;
  scheduleImpactDays: number;
  qualityImplications: string;
  changeOrderId?: string;
  customerApprovalStatus: SubstitutionApprovalStatus;
  technicalApprovalStatus: SubstitutionApprovalStatus;
  status: SubstitutionApprovalStatus;
  rejectionReason?: string;
  approvedByUserId?: string;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface MaterialCostSummary {
  approvedMaterialBudget: number;
  committedProcurementCost: number;
  actualVerifiedExpenditure: number | null;
  approvedCostVariations: number;
  invoicedAmount: number;
  confirmedPayments: number;
  currency: string;
}

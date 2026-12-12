export type QuotationStatus =
  | 'draft'
  | 'pending_customer_review'
  | 'correction_requested'
  | 'approved'
  | 'rejected'
  | 'superseded'
  | 'expired';

export type ContractStatus = 'draft' | 'pending_signature' | 'signed' | 'revised' | 'terminated';

export type ChangeOrderStatus = 'draft' | 'pending_customer_review' | 'approved' | 'rejected' | 'cancelled';

export interface BoqItem {
  id: string;
  description: string;
  category: string;
  quantity: number;
  unit: string;
  unitRate: number;
  amount: number;
}

export interface PaymentMilestoneItem {
  id: string;
  title: string;
  description: string;
  percentage?: number;
  amount: number;
  paymentCondition: string;
  isPaid?: boolean;
}

export interface QuotationPackageEntity {
  id: string;
  tenantId: string;
  projectId: string;
  scopeVersion?: string;
  providerUserId: string;
  versionNumber: number;
  isLatest: boolean;
  isApprovedBaseline: boolean;
  boqItems: BoqItem[];
  materialSubtotal: number;
  labourSubtotal: number;
  equipmentSubtotal: number;
  otherSubtotal: number;
  subtotal: number;
  taxRatePercent: number;
  taxAmount: number;
  discountAmount: number;
  finalAmount: number;
  currency: string;
  validUntil: Date;
  inclusions: string[];
  exclusions: string[];
  paymentMilestones: PaymentMilestoneItem[];
  status: QuotationStatus;
  customerFeedback?: string;
  approvedByUserId?: string;
  approvedAt?: Date;
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ContractDocumentEntity {
  id: string;
  tenantId: string;
  projectId: string;
  scopeVersion?: string;
  quotationId: string;
  quotationVersion: number;
  contractVersion: number;
  title: string;
  scopeOfWork: string;
  commercialTerms: string;
  paymentConditions: string;
  contractSigned: boolean;
  clientSignedAt?: Date;
  contractorSignedAt?: Date;
  adminSignedAt?: Date;
  status: ContractStatus;
  storageKey?: string;
  originalFileName?: string;
  mimeType?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChangeOrderEntity {
  id: string;
  changeOrderCode: string;
  tenantId: string;
  projectId: string;
  designRevisionRequestId?: string;
  designVersionNumber?: number;
  title: string;
  description: string;
  reason: string;
  costImpactAmount: number;
  materialCostImpact: number;
  labourCostImpact: number;
  taxImpact: number;
  scheduleImpactDays: number;
  revisedCompletionDate?: Date;
  scopeImpact?: boolean;
  permitImpact?: boolean;
  customerApprovalStatus: 'pending' | 'approved' | 'rejected';
  professionalApprovalStatus: 'pending' | 'approved' | 'rejected' | 'not_required';
  statutoryApprovalStatus: 'pending' | 'approved' | 'rejected' | 'not_required';
  status: ChangeOrderStatus;
  changeApprovalBlocked: boolean;
  approvedByUserId?: string;
  approvedAt?: Date;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface FinancialSummaryReport {
  estimatedBudget: number;
  approvedQuotationAmount: number;
  approvedChangeOrdersTotal: number;
  currentApprovedProjectCost: number;
  actualExpenditure: number | null;
  confirmedPayments: number;
  outstandingPayableAmount: number;
  remainingContractualValue: number;
  currency: string;
}

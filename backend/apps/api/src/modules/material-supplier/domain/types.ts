export type SupplierVerificationStatus = 'draft' | 'pending' | 'verified' | 'rejected';

export type CatalogueStockStatus = 'in_stock' | 'out_of_stock' | 'made_to_order';

export type RfqStatus = 'open' | 'quoted' | 'closed' | 'cancelled';

export type SupplierInternalRole =
  | 'supplier_admin'
  | 'sales_manager'
  | 'sales_executive'
  | 'order_manager'
  | 'inventory_coordinator'
  | 'quality_coordinator'
  | 'dispatch_coordinator'
  | 'logistics_coordinator'
  | 'accounts_executive'
  | 'finance_manager'
  | 'warranty_coordinator';

export type QuotationStatus =
  | 'draft'
  | 'submitted'
  | 'under_negotiation'
  | 'revised'
  | 'accepted'
  | 'partially_accepted'
  | 'rejected'
  | 'withdrawn';

export type InvoiceStatus = 'draft' | 'submitted' | 'approved' | 'partially_paid' | 'paid' | 'overdue' | 'rejected';

export interface SupplierProfileEntity {
  id: string;
  userId: string;
  profilePhotoUrl?: string;
  companyLogoUrl?: string;
  companyName: string;
  businessRegistrationType?: string;
  tradeLicenseNumber: string;
  panNumber?: string;
  gstin: string;
  contactPerson: string;
  email: string;
  phone: string;
  status?: 'pending' | 'active' | 'suspended';
  yearsOfExperience?: number;
  supplierClassification?: 'Manufacturer' | 'Authorized Distributor' | 'Dealer' | 'Trader';
  businessAddress: {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    stateProvince: string;
    postalCode: string;
    country: string;
  };
  warehouseAddresses?: Array<{
    addressLine1: string;
    city: string;
    stateProvince: string;
    postalCode: string;
  }>;
  bankDetails: {
    accountHolderName: string;
    accountNumber: string;
    ifscCode: string;
    bankName: string;
    branchName: string;
  };
  categoriesServed: string[];
  brandAuthorizations: string[];
  serviceableLocations?: string[];
  monthlyCapacityTonsOrUnits?: number;
  transportationCapabilities?: string;
  creditTermsDays: number;
  verificationStatus: SupplierVerificationStatus;
  rejectionReason?: string;
  credentialExpiryDate?: Date;
  verificationDocuments: Array<{
    documentType: string;
    documentUrl: string;
    uploadedAt: Date;
  }>;
  ratingAverage: number;
  totalRatingsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CatalogueItemEntity {
  id: string;
  supplierUserId: string;
  supplierMaterialCode: string;
  materialMasterId?: string;
  materialName: string;
  category: string;
  subcategory?: string;
  specification: string;
  manufacturerName?: string;
  brandName?: string;
  productGradeModel?: string;
  description?: string;
  dimensions?: string;
  uom: string;
  packagingDetails?: string;
  unitRate: number;
  currency: string;
  hsnCode?: string;
  gstTaxRatePercent?: number;
  isTaxInclusive?: boolean;
  tierPricing?: Array<{ minQty: number; maxQty: number; unitRate: number }>;
  bulkDiscountPercent?: number;
  freightChargePerUom?: number;
  loadingCharges?: number;
  packagingCharges?: number;
  minimumOrderQuantity: number;
  minimumOrderValue?: number;
  maximumSupplyCapacity?: number;
  leadTimeDays: number;
  validityDays?: number;
  priceEffectiveDate?: Date;
  priceExpiryDate?: Date;
  creditPeriodDays?: number;
  stockStatus: CatalogueStockStatus;
  productImages?: string[];
  technicalDatasheetUrl?: string;
  applicableStandards?: string[];
  certificationDocuments?: Array<{ docName: string; docUrl: string }>;
  warrantyInfo?: string;
  storageRequirements?: string;
  shelfLifeInfo?: string;
  versionNumber: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RfqItem {
  materialName: string;
  category: string;
  specification: string;
  requiredQuantity: number;
  uom: string;
  approvedBrands?: string[];
}

export interface SupplierRfqEntity {
  id: string;
  rfqCode: string;
  requesterUserId: string;
  requesterRole: 'client' | 'contractor';
  projectId: string;
  title: string;
  items: RfqItem[];
  deliveryLocation: string;
  requiredDeliveryDate: Date;
  allowPartialDelivery?: boolean;
  submissionDeadline?: Date;
  rfqDocuments?: Array<{ docName: string; docUrl: string }>;
  commercialTerms?: string;
  invitedSupplierUserIds?: string[];
  participationStatus?: 'pending' | 'interested' | 'declined' | 'quoted';
  clarifications?: Array<{ question: string; answer?: string; askedByUserId: string; askedAt: Date }>;
  notes?: string;
  status: RfqStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface QuotationItem {
  catalogueItemId?: string;
  materialName: string;
  category: string;
  specification: string;
  quantity: number;
  uom: string;
  unitRate: number;
  itemDiscountAmount?: number;
  itemTaxAmount?: number;
  totalPrice: number;
  leadTimeDays: number;
  alternateSpecNote?: string;
}

export interface SupplierQuotationEntity {
  id: string;
  quotationCode: string;
  rfqId: string;
  supplierUserId: string;
  projectId: string;
  items: QuotationItem[];
  subtotal: number;
  totalDiscount?: number;
  taxAmount: number;
  freightCharges: number;
  additionalCharges?: number;
  totalAmount: number;
  availabilityConfirmed?: boolean;
  proposedDeliveryDate?: Date;
  partialDeliverySchedule?: string;
  validityDate: Date;
  paymentTerms: string;
  warrantyTerms?: string;
  technicalDeviations?: string;
  attachedCertificates?: Array<{ docName: string; docUrl: string }>;
  technicalClarifications?: Array<{ question: string; answer?: string; askedAt: Date }>;
  negotiationRequests?: Array<{ requestNote: string; requestedAt: Date }>;
  negotiationHistory?: Array<{ note: string; timestamp: Date }>;
  alternativeMaterialApproval?: 'pending' | 'approved' | 'rejected';
  revisionNumber: number;
  status: QuotationStatus;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitRate: number;
  total: number;
}

export interface SupplierInvoiceEntity {
  id: string;
  invoiceCode: string;
  poId: string;
  poReferenceCode: string;
  deliveryChallanCode?: string;
  grnReferenceCode?: string;
  inspectionCode?: string;
  supplierUserId: string;
  supplierGstin?: string;
  supplierPan?: string;
  customerOrContractorUserId: string;
  buyerGstin?: string;
  buyerName?: string;
  projectId: string;
  lineItems: InvoiceLineItem[];
  subtotal: number;
  discountAmount?: number;
  freightCharges: number;
  additionalCharges?: number;
  taxableValue?: number;
  taxAmount: number;
  totalAmount: number;
  creditNoteDeduction?: number;
  advancePaymentDeduction?: number;
  netInvoiceAmount?: number;
  amountPaid: number;
  balanceDue: number;
  threeWayMatchingStatus?: 'matched' | 'mismatch_quantity' | 'mismatch_rate' | 'mismatch_quality' | 'pending';
  invoiceDate: Date;
  dueDate: Date;
  creditPeriodDays?: number;
  status: InvoiceStatus;
  rejectionReason?: string;
  paymentMethod?: string;
  paymentReference?: string;
  tdsWithholdingAmount?: number;
  paymentDiscrepancyNotes?: string;
  invoiceDocuments?: string[];
  invoicePdfUrl?: string;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface SupplierPerformanceEntity {
  id: string;
  supplierUserId: string;
  projectId: string;
  evaluatorUserId: string;
  evaluatorRole: string;
  onTimeDeliveryScore: number; // 1-5
  qualityAcceptanceScore: number; // 1-5
  pricingCompetitivenessScore: number; // 1-5
  overallRating: number; // 1-5
  reviewComments?: string;
  createdAt: Date;
}

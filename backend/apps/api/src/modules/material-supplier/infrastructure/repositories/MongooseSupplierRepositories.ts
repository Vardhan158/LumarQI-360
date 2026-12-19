import { SupplierProfileModel, ISupplierProfileDocument } from '../models/SupplierProfileModel.js';
import { SupplierCatalogueModel, ISupplierCatalogueDocument } from '../models/SupplierCatalogueModel.js';
import { SupplierRfqModel, ISupplierRfqDocument } from '../models/SupplierRfqModel.js';
import { SupplierQuotationModel, ISupplierQuotationDocument } from '../models/SupplierQuotationModel.js';
import { SupplierInvoiceModel, ISupplierInvoiceDocument } from '../models/SupplierInvoiceModel.js';
import { SupplierPerformanceModel, ISupplierPerformanceDocument } from '../models/SupplierPerformanceModel.js';
import { User } from '../../../auth/domain/User.js';
import {
  SupplierProfileEntity,
  CatalogueItemEntity,
  SupplierRfqEntity,
  SupplierQuotationEntity,
  SupplierInvoiceEntity,
  SupplierPerformanceEntity,
} from '../../domain/types.js';

export function mapProfileDocToEntity(doc: ISupplierProfileDocument): SupplierProfileEntity {
  const idStr = doc._id ? doc._id.toString() : String((doc as any).id || '');
  return {
    id: idStr,
    userId: doc.userId,
    profilePhotoUrl: doc.profilePhotoUrl,
    companyLogoUrl: doc.companyLogoUrl,
    companyName: doc.companyName,
    businessRegistrationType: doc.businessRegistrationType,
    tradeLicenseNumber: doc.tradeLicenseNumber,
    panNumber: doc.panNumber,
    gstin: doc.gstin,
    contactPerson: doc.contactPerson,
    email: doc.email,
    phone: doc.phone,
    status: (doc as any).status || 'active',
    yearsOfExperience: doc.yearsOfExperience,
    supplierClassification: doc.supplierClassification,
    businessAddress: doc.businessAddress,
    warehouseAddresses: doc.warehouseAddresses || [],
    bankDetails: doc.bankDetails,
    categoriesServed: doc.categoriesServed || [],
    brandAuthorizations: doc.brandAuthorizations || [],
    serviceableLocations: doc.serviceableLocations || [],
    monthlyCapacityTonsOrUnits: doc.monthlyCapacityTonsOrUnits,
    transportationCapabilities: doc.transportationCapabilities,
    creditTermsDays: doc.creditTermsDays,
    verificationStatus: doc.verificationStatus,
    rejectionReason: doc.rejectionReason,
    credentialExpiryDate: doc.credentialExpiryDate,
    verificationDocuments: (doc.verificationDocuments || []).map((d) => ({
      documentType: d.documentType,
      documentUrl: d.documentUrl,
      uploadedAt: d.uploadedAt,
    })),
    ratingAverage: doc.ratingAverage,
    totalRatingsCount: doc.totalRatingsCount,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function mapCatalogueDocToEntity(doc: ISupplierCatalogueDocument): CatalogueItemEntity {
  const idStr = doc._id ? doc._id.toString() : String((doc as any).id || '');
  return {
    id: idStr,
    supplierUserId: doc.supplierUserId,
    supplierMaterialCode: doc.supplierMaterialCode || `MAT-${idStr.slice(-6).toUpperCase()}`,
    materialMasterId: doc.materialMasterId,
    materialName: doc.materialName,
    category: doc.category,
    subcategory: doc.subcategory,
    specification: doc.specification,
    manufacturerName: doc.manufacturerName || doc.brandName || 'Generic',
    brandName: doc.brandName || 'Generic',
    productGradeModel: doc.productGradeModel,
    description: doc.description,
    dimensions: doc.dimensions,
    uom: doc.uom,
    packagingDetails: doc.packagingDetails,
    unitRate: doc.unitRate,
    currency: doc.currency || 'INR',
    minimumOrderQuantity: doc.minimumOrderQuantity || 1,
    maximumSupplyCapacity: doc.maximumSupplyCapacity || 10000,
    leadTimeDays: doc.leadTimeDays || 3,
    stockStatus: doc.stockStatus,
    productImages: doc.productImages || [],
    technicalDatasheetUrl: doc.technicalDatasheetUrl,
    applicableStandards: doc.applicableStandards || [],
    certificationDocuments: (doc.certificationDocuments || []).map((c) => ({ docName: c.docName || '', docUrl: c.docUrl || '' })),
    warrantyInfo: doc.warrantyInfo,
    storageRequirements: doc.storageRequirements,
    shelfLifeInfo: doc.shelfLifeInfo,
    versionNumber: doc.versionNumber || 1,
    isActive: doc.isActive,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function mapRfqDocToEntity(doc: ISupplierRfqDocument): SupplierRfqEntity {
  const idStr = doc._id ? doc._id.toString() : String((doc as any).id || '');
  return {
    id: idStr,
    rfqCode: doc.rfqCode,
    requesterUserId: doc.requesterUserId,
    requesterRole: doc.requesterRole,
    projectId: doc.projectId,
    title: doc.title,
    items: doc.items || [],
    deliveryLocation: doc.deliveryLocation,
    requiredDeliveryDate: doc.requiredDeliveryDate,
    allowPartialDelivery: doc.allowPartialDelivery,
    submissionDeadline: doc.submissionDeadline,
    rfqDocuments: doc.rfqDocuments || [],
    commercialTerms: doc.commercialTerms,
    invitedSupplierUserIds: doc.invitedSupplierUserIds || [],
    participationStatus: doc.participationStatus || 'pending',
    clarifications: doc.clarifications || [],
    notes: doc.notes,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function mapQuotationDocToEntity(doc: ISupplierQuotationDocument): SupplierQuotationEntity {
  const idStr = doc._id ? doc._id.toString() : String((doc as any).id || '');
  return {
    id: idStr,
    quotationCode: doc.quotationCode,
    rfqId: doc.rfqId,
    supplierUserId: doc.supplierUserId,
    projectId: doc.projectId,
    items: doc.items || [],
    subtotal: doc.subtotal,
    totalDiscount: doc.totalDiscount || 0,
    taxAmount: doc.taxAmount,
    freightCharges: doc.freightCharges,
    additionalCharges: doc.additionalCharges || 0,
    totalAmount: doc.totalAmount,
    availabilityConfirmed: doc.availabilityConfirmed ?? true,
    proposedDeliveryDate: doc.proposedDeliveryDate,
    partialDeliverySchedule: doc.partialDeliverySchedule,
    validityDate: doc.validityDate,
    paymentTerms: doc.paymentTerms,
    warrantyTerms: doc.warrantyTerms,
    technicalDeviations: doc.technicalDeviations,
    attachedCertificates: doc.attachedCertificates || [],
    technicalClarifications: doc.technicalClarifications || [],
    negotiationRequests: doc.negotiationRequests || [],
    negotiationHistory: doc.negotiationHistory || [],
    alternativeMaterialApproval: doc.alternativeMaterialApproval || 'pending',
    revisionNumber: doc.revisionNumber,
    status: doc.status,
    rejectionReason: doc.rejectionReason,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function mapInvoiceDocToEntity(doc: ISupplierInvoiceDocument): SupplierInvoiceEntity {
  const idStr = doc._id ? doc._id.toString() : String((doc as any).id || '');
  return {
    id: idStr,
    invoiceCode: doc.invoiceCode,
    poId: doc.poId,
    poReferenceCode: doc.poReferenceCode,
    deliveryChallanCode: doc.deliveryChallanCode,
    grnReferenceCode: doc.grnReferenceCode,
    inspectionCode: doc.inspectionCode,
    supplierUserId: doc.supplierUserId,
    supplierGstin: doc.supplierGstin,
    supplierPan: doc.supplierPan,
    customerOrContractorUserId: doc.customerOrContractorUserId,
    buyerGstin: doc.buyerGstin,
    buyerName: doc.buyerName,
    projectId: doc.projectId,
    lineItems: doc.lineItems || [],
    subtotal: doc.subtotal,
    discountAmount: doc.discountAmount || 0,
    freightCharges: doc.freightCharges,
    additionalCharges: doc.additionalCharges || 0,
    taxableValue: doc.taxableValue || doc.subtotal,
    taxAmount: doc.taxAmount,
    totalAmount: doc.totalAmount,
    creditNoteDeduction: doc.creditNoteDeduction || 0,
    advancePaymentDeduction: doc.advancePaymentDeduction || 0,
    netInvoiceAmount: doc.netInvoiceAmount || doc.totalAmount,
    amountPaid: doc.amountPaid,
    balanceDue: doc.balanceDue,
    threeWayMatchingStatus: doc.threeWayMatchingStatus || 'matched',
    invoiceDate: doc.invoiceDate,
    dueDate: doc.dueDate,
    creditPeriodDays: doc.creditPeriodDays || 30,
    status: doc.status,
    rejectionReason: doc.rejectionReason,
    paymentMethod: doc.paymentMethod,
    paymentReference: doc.paymentReference,
    tdsWithholdingAmount: doc.tdsWithholdingAmount || 0,
    paymentDiscrepancyNotes: doc.paymentDiscrepancyNotes,
    invoiceDocuments: doc.invoiceDocuments || [],
    invoicePdfUrl: doc.invoicePdfUrl,
    paidAt: doc.paidAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function mapPerformanceDocToEntity(doc: ISupplierPerformanceDocument): SupplierPerformanceEntity {
  const idStr = doc._id ? doc._id.toString() : String((doc as any).id || '');
  return {
    id: idStr,
    supplierUserId: doc.supplierUserId,
    projectId: doc.projectId,
    evaluatorUserId: doc.evaluatorUserId,
    evaluatorRole: doc.evaluatorRole,
    onTimeDeliveryScore: doc.onTimeDeliveryScore,
    qualityAcceptanceScore: doc.qualityAcceptanceScore,
    pricingCompetitivenessScore: doc.pricingCompetitivenessScore,
    overallRating: doc.overallRating,
    reviewComments: doc.reviewComments,
    createdAt: doc.createdAt,
  };
}

export class MongooseSupplierRepositories {
  // Profile
  async findProfileByUserId(userId: string): Promise<SupplierProfileEntity | null> {
    const doc = await SupplierProfileModel.findOne({ userId });
    return doc ? mapProfileDocToEntity(doc) : null;
  }

  async upsertProfile(userId: string, data: Partial<SupplierProfileEntity>): Promise<SupplierProfileEntity> {
    const doc = await SupplierProfileModel.findOneAndUpdate(
      { userId },
      { $set: { ...data, userId } },
      { returnDocument: 'after', upsert: true }
    );
    return mapProfileDocToEntity(doc);
  }

  async listProfilesForAdmin(): Promise<SupplierProfileEntity[]> {
    const docs = await SupplierProfileModel.find().sort({ updatedAt: -1 }).lean();
    const { User } = await import('../../../auth/domain/User.js');
    const users = await User.find({ _id: { $in: docs.map((doc) => doc.userId) } }).select('status').lean();
    const statusByUserId = new Map(users.map((user) => [String(user._id), user.status]));
    return docs.map((doc) => ({ ...mapProfileDocToEntity(doc as any), status: statusByUserId.get(doc.userId) || 'active' }));
  }

  async updateVerificationStatus(
    userId: string,
    status: 'verified' | 'rejected',
    reason?: string
  ): Promise<SupplierProfileEntity | null> {
    const doc = await SupplierProfileModel.findOneAndUpdate(
      { userId },
      { $set: { verificationStatus: status, rejectionReason: reason || '' } },
      { returnDocument: 'after' }
    );
    return doc ? mapProfileDocToEntity(doc) : null;
  }

  // Catalogue
  async listCatalogueItems(supplierUserId: string, category?: string): Promise<CatalogueItemEntity[]> {
    const query: Record<string, any> = { supplierUserId, isActive: true };
    if (category) query.category = category;
    const docs = await SupplierCatalogueModel.find(query).sort({ materialName: 1 });
    return docs.map(mapCatalogueDocToEntity);
  }

  async listPublicCatalogue(category?: string): Promise<CatalogueItemEntity[]> {
    const approvedProfiles = await SupplierProfileModel.find({ verificationStatus: 'verified' }).select('userId').lean();
    if (!approvedProfiles.length) return [];
    const activeProviders = await User.find({ _id: { $in: approvedProfiles.map((profile) => profile.userId) }, status: 'active', isVerified: true }).select('_id').lean();
    if (!activeProviders.length) return [];
    const query: Record<string, any> = { isActive: true, supplierUserId: { $in: activeProviders.map((provider) => String(provider._id)) } };
    if (category) query.category = category;
    const docs = await SupplierCatalogueModel.find(query).sort({ materialName: 1 });
    return docs.map(mapCatalogueDocToEntity);
  }

  async createCatalogueItem(data: Omit<CatalogueItemEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<CatalogueItemEntity> {
    const doc = await SupplierCatalogueModel.create(data);
    return mapCatalogueDocToEntity(doc);
  }

  async updateCatalogueItem(id: string, supplierUserId: string, data: Partial<CatalogueItemEntity>): Promise<CatalogueItemEntity | null> {
    const doc = await SupplierCatalogueModel.findOneAndUpdate(
      { _id: id, supplierUserId },
      { $set: data },
      { returnDocument: 'after' }
    );
    return doc ? mapCatalogueDocToEntity(doc) : null;
  }

  async deleteCatalogueItem(id: string, supplierUserId: string): Promise<boolean> {
    const res = await SupplierCatalogueModel.updateOne({ _id: id, supplierUserId }, { $set: { isActive: false } });
    return res.modifiedCount > 0;
  }

  // RFQ
  async createRfq(data: Omit<SupplierRfqEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<SupplierRfqEntity> {
    const doc = await SupplierRfqModel.create(data);
    return mapRfqDocToEntity(doc);
  }

  async listRfqs(projectId?: string, requesterUserId?: string): Promise<SupplierRfqEntity[]> {
    const query: Record<string, any> = {};
    if (projectId) query.projectId = projectId;
    if (requesterUserId) query.requesterUserId = requesterUserId;
    const docs = await SupplierRfqModel.find(query).sort({ createdAt: -1 });
    return docs.map(mapRfqDocToEntity);
  }

  async findRfqById(id: string): Promise<SupplierRfqEntity | null> {
    const doc = await SupplierRfqModel.findById(id);
    return doc ? mapRfqDocToEntity(doc) : null;
  }

  async updateRfqStatus(id: string, status: SupplierRfqEntity['status']): Promise<SupplierRfqEntity | null> {
    const doc = await SupplierRfqModel.findByIdAndUpdate(id, { $set: { status } }, { returnDocument: 'after' });
    return doc ? mapRfqDocToEntity(doc) : null;
  }

  // Quotations
  async createQuotation(data: Omit<SupplierQuotationEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<SupplierQuotationEntity> {
    const doc = await SupplierQuotationModel.create(data);
    return mapQuotationDocToEntity(doc);
  }

  async listQuotations(rfqId?: string, supplierUserId?: string, projectId?: string): Promise<SupplierQuotationEntity[]> {
    const query: Record<string, any> = {};
    if (rfqId) query.rfqId = rfqId;
    if (supplierUserId) query.supplierUserId = supplierUserId;
    if (projectId) query.projectId = projectId;
    const docs = await SupplierQuotationModel.find(query).sort({ createdAt: -1 });
    return docs.map(mapQuotationDocToEntity);
  }

  async findQuotationById(id: string): Promise<SupplierQuotationEntity | null> {
    const doc = await SupplierQuotationModel.findById(id);
    return doc ? mapQuotationDocToEntity(doc) : null;
  }

  async updateQuotationStatus(
    id: string,
    status: SupplierQuotationEntity['status'],
    rejectionReason?: string
  ): Promise<SupplierQuotationEntity | null> {
    const doc = await SupplierQuotationModel.findByIdAndUpdate(
      id,
      { $set: { status, rejectionReason } },
      { returnDocument: 'after' }
    );
    return doc ? mapQuotationDocToEntity(doc) : null;
  }

  // Invoices
  async createInvoice(data: Omit<SupplierInvoiceEntity, 'id' | 'createdAt' | 'updatedAt'>): Promise<SupplierInvoiceEntity> {
    const doc = await SupplierInvoiceModel.create(data);
    return mapInvoiceDocToEntity(doc);
  }

  async listInvoices(supplierUserId?: string, projectId?: string, poId?: string): Promise<SupplierInvoiceEntity[]> {
    const query: Record<string, any> = {};
    if (supplierUserId) query.supplierUserId = supplierUserId;
    if (projectId) query.projectId = projectId;
    if (poId) query.poId = poId;
    const docs = await SupplierInvoiceModel.find(query).sort({ createdAt: -1 });
    return docs.map(mapInvoiceDocToEntity);
  }

  async findInvoiceById(id: string): Promise<SupplierInvoiceEntity | null> {
    const doc = await SupplierInvoiceModel.findById(id);
    return doc ? mapInvoiceDocToEntity(doc) : null;
  }

  async recordInvoicePayment(
    id: string,
    amountPaid: number,
    paymentReference: string
  ): Promise<SupplierInvoiceEntity | null> {
    const invoice = await SupplierInvoiceModel.findById(id);
    if (!invoice) return null;
    const newAmountPaid = invoice.amountPaid + amountPaid;
    const newBalance = Math.max(0, invoice.totalAmount - newAmountPaid);
    const newStatus = newBalance === 0 ? 'paid' : 'partially_paid';

    const doc = await SupplierInvoiceModel.findByIdAndUpdate(
      id,
      {
        $set: {
          amountPaid: newAmountPaid,
          balanceDue: newBalance,
          status: newStatus,
          paymentReference,
          paidAt: newBalance === 0 ? new Date() : invoice.paidAt,
        },
      },
      { returnDocument: 'after' }
    );
    return doc ? mapInvoiceDocToEntity(doc) : null;
  }

  // Performance
  async recordPerformance(data: Omit<SupplierPerformanceEntity, 'id' | 'createdAt'>): Promise<SupplierPerformanceEntity> {
    const doc = await SupplierPerformanceModel.create(data);
    const ratings = await SupplierPerformanceModel.find({ supplierUserId: data.supplierUserId });
    const avg = ratings.reduce((acc, curr) => acc + curr.overallRating, 0) / (ratings.length || 1);

    await SupplierProfileModel.findOneAndUpdate(
      { userId: data.supplierUserId },
      { $set: { ratingAverage: Math.round(avg * 10) / 10, totalRatingsCount: ratings.length } }
    );

    return mapPerformanceDocToEntity(doc);
  }

  async listPerformanceRecords(supplierUserId: string): Promise<SupplierPerformanceEntity[]> {
    const docs = await SupplierPerformanceModel.find({ supplierUserId }).sort({ createdAt: -1 });
    return docs.map(mapPerformanceDocToEntity);
  }
}

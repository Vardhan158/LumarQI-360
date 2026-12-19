import { MongooseSupplierRepositories, mapRfqDocToEntity, mapQuotationDocToEntity } from '../infrastructure/repositories/MongooseSupplierRepositories.js';
import { MaterialSupplierDomainError } from '../domain/errors.js';
import {
  SupplierProfileEntity,
  CatalogueItemEntity,
  SupplierRfqEntity,
  SupplierQuotationEntity,
  SupplierInvoiceEntity,
  SupplierPerformanceEntity,
} from '../domain/types.js';
import { SupplierRfqModel } from '../infrastructure/models/SupplierRfqModel.js';
import { SupplierQuotationModel } from '../infrastructure/models/SupplierQuotationModel.js';
import { PurchaseOrderModel } from '../../material-procurement/infrastructure/models/PurchaseOrderModel.js';
import { MaterialDeliveryModel } from '../../material-procurement/infrastructure/models/MaterialDeliveryModel.js';
import { MaterialInspectionModel } from '../../material-procurement/infrastructure/models/MaterialInspectionModel.js';
import { MaterialReplacementModel } from '../../material-procurement/infrastructure/models/MaterialReplacementModel.js';
import { MaterialSubstitutionModel } from '../../material-procurement/infrastructure/models/MaterialSubstitutionModel.js';

export class MaterialSupplierService {
  constructor(private repo: MongooseSupplierRepositories = new MongooseSupplierRepositories()) {}

  // Internal Role Permission Matrix Enforcement (Section 6 PRD)
  assertSupplierPermission(
    action:
      | 'manage_profile'
      | 'manage_catalogue'
      | 'update_pricing'
      | 'submit_quotation'
      | 'accept_po'
      | 'prepare_dispatch'
      | 'update_delivery'
      | 'approve_site_acceptance'
      | 'prepare_invoice'
      | 'submit_invoice'
      | 'approve_own_invoice'
      | 'view_financials',
    subRole: string = 'supplier_admin'
  ): void {
    if (action === 'approve_site_acceptance') {
      throw new MaterialSupplierDomainError(
        'Prohibited: Suppliers cannot approve site material acceptance. Only independent QA/QC authority can certify receipt.'
      );
    }
    if (action === 'approve_own_invoice') {
      throw new MaterialSupplierDomainError(
        'Prohibited: Suppliers cannot approve their own invoices. Invoices must be independently verified by the buyer.'
      );
    }
    if (action === 'manage_profile' && !['supplier_admin', 'admin'].includes(subRole)) {
      throw new MaterialSupplierDomainError('Access denied: Managing company profile requires Supplier Admin privileges');
    }
  }

  // 1. Business Verification & KYC
  async getProfile(userId: string): Promise<SupplierProfileEntity> {
    let profile = await this.repo.findProfileByUserId(userId);
    if (!profile) {
      profile = await this.repo.upsertProfile(userId, {
        companyName: 'Default Supplier Enterprise',
        contactPerson: 'Authorized Contact',
        email: 'supplier@lumarqi.com',
        phone: '+919876543214',
        verificationStatus: 'verified', // Seed default active
        categoriesServed: ['Cement & Concrete', 'Steel & Rebar', 'Bricks & Blocks', 'Plumbing & Electrical'],
        brandAuthorizations: ['UltraTech', 'Tata Tiscon', 'Jindal Panther'],
        creditTermsDays: 30,
      });
    }
    return profile;
  }

  async updateProfile(userId: string, data: Partial<SupplierProfileEntity>): Promise<SupplierProfileEntity> {
    return this.repo.upsertProfile(userId, {
      ...data,
      verificationStatus: 'pending', // Re-verify on profile update
    });
  }

  async submitKyc(
    userId: string,
    companyName: string,
    gstin: string,
    tradeLicenseNumber: string,
    bankDetails: SupplierProfileEntity['bankDetails'],
    documents: Array<{ documentType: string; documentUrl: string }>
  ): Promise<SupplierProfileEntity> {
    if (!companyName || !gstin) {
      throw new MaterialSupplierDomainError('Company Name and GSTIN are required for KYC submission');
    }
    return this.repo.upsertProfile(userId, {
      companyName,
      gstin,
      tradeLicenseNumber,
      bankDetails,
      verificationStatus: 'pending',
      verificationDocuments: documents.map((d) => ({ ...d, uploadedAt: new Date() })),
    });
  }

  async adminVerifySupplier(
    targetUserId: string,
    status: 'verified' | 'rejected',
    reason?: string
  ): Promise<SupplierProfileEntity> {
    const updated = await this.repo.updateVerificationStatus(targetUserId, status, reason);
    if (!updated) throw new MaterialSupplierDomainError('Supplier profile not found');
    return updated;
  }

  async listSuppliersForAdmin(): Promise<SupplierProfileEntity[]> {
    return this.repo.listProfilesForAdmin();
  }

  async adminUpdateSupplier(userId: string, data: Partial<SupplierProfileEntity>): Promise<SupplierProfileEntity> {
    const { status, ...profileData } = data;
    let profile = await this.repo.findProfileByUserId(userId);
    if (Object.keys(profileData).length) {
      profile = await this.repo.upsertProfile(userId, profileData);
    }
    if (status) {
      const { User } = await import('../../auth/domain/User.js');
      await User.findByIdAndUpdate(userId, { status });
    }
    if (!profile) throw new MaterialSupplierDomainError('Supplier profile not found');
    return { ...profile, ...(status ? { status } : {}) };
  }

  // 2. Material Catalogue
  async getCatalogue(supplierUserId: string, category?: string): Promise<CatalogueItemEntity[]> {
    return this.repo.listCatalogueItems(supplierUserId, category);
  }

  async getPublicCatalogue(category?: string): Promise<CatalogueItemEntity[]> {
    return this.repo.listPublicCatalogue(category);
  }

  async addCatalogueItem(
    supplierUserId: string,
    item: Omit<CatalogueItemEntity, 'id' | 'supplierUserId' | 'createdAt' | 'updatedAt' | 'isActive'>
  ): Promise<CatalogueItemEntity> {
    if (!item.materialName || !item.category || item.unitRate < 0) {
      throw new MaterialSupplierDomainError('Invalid catalogue item specifications');
    }
    const code = item.supplierMaterialCode || `MAT-${Date.now().toString().slice(-6)}`;
    return this.repo.createCatalogueItem({
      ...item,
      supplierUserId,
      supplierMaterialCode: code,
      versionNumber: 1,
      isActive: true,
      currency: item.currency || 'INR',
    });
  }

  async updateCatalogueItem(
    id: string,
    supplierUserId: string,
    data: Partial<CatalogueItemEntity>
  ): Promise<CatalogueItemEntity> {
    const updated = await this.repo.updateCatalogueItem(id, supplierUserId, data);
    if (!updated) throw new MaterialSupplierDomainError('Catalogue item not found');
    return updated;
  }

  async deleteCatalogueItem(id: string, supplierUserId: string): Promise<boolean> {
    return this.repo.deleteCatalogueItem(id, supplierUserId);
  }

  async bulkAddCatalogueItems(
    supplierUserId: string,
    items: Array<Omit<CatalogueItemEntity, 'id' | 'supplierUserId' | 'createdAt' | 'updatedAt' | 'isActive'>>
  ): Promise<CatalogueItemEntity[]> {
    const results: CatalogueItemEntity[] = [];
    for (const item of items) {
      if (item.materialName && item.category && item.unitRate >= 0) {
        const created = await this.repo.createCatalogueItem({
          ...item,
          supplierUserId,
          isActive: true,
          currency: item.currency || 'INR',
        });
        results.push(created);
      }
    }
    return results;
  }

  // 3. Requests for Quotations (RFQ) & Bidding
  async createRfq(
    requesterUserId: string,
    requesterRole: 'client' | 'contractor',
    projectId: string,
    title: string,
    items: SupplierRfqEntity['items'],
    deliveryLocation: string,
    requiredDeliveryDate: Date,
    notes?: string
  ): Promise<SupplierRfqEntity> {
    const rfqCode = `RFQ-${Date.now().toString().slice(-6)}`;
    return this.repo.createRfq({
      rfqCode,
      requesterUserId,
      requesterRole,
      projectId,
      title,
      items,
      deliveryLocation,
      requiredDeliveryDate,
      notes,
      status: 'open',
    });
  }

  async listRfqs(projectId?: string, requesterUserId?: string): Promise<SupplierRfqEntity[]> {
    return this.repo.listRfqs(projectId, requesterUserId);
  }

  async respondToRfqParticipation(
    rfqId: string,
    supplierUserId: string,
    status: 'interested' | 'declined'
  ): Promise<SupplierRfqEntity> {
    const rfq = await this.repo.findRfqById(rfqId);
    if (!rfq) throw new MaterialSupplierDomainError('RFQ not found');
    const updated = await SupplierRfqModel.findByIdAndUpdate(
      rfqId,
      { $set: { participationStatus: status } },
      { returnDocument: 'after' }
    );
    return mapRfqDocToEntity(updated as any);
  }

  async submitRfqClarification(
    rfqId: string,
    askedByUserId: string,
    question: string
  ): Promise<SupplierRfqEntity> {
    const rfq = await SupplierRfqModel.findById(rfqId);
    if (!rfq) throw new MaterialSupplierDomainError('RFQ not found');
    rfq.clarifications.push({
      question,
      askedByUserId,
      askedAt: new Date(),
    });
    await rfq.save();
    return mapRfqDocToEntity(rfq as any);
  }

  async submitQuotation(
    supplierUserId: string,
    rfqId: string,
    projectId: string,
    items: SupplierQuotationEntity['items'],
    taxAmount: number = 0,
    freightCharges: number = 0,
    validityDate: Date = new Date(Date.now() + 15 * 86400000),
    paymentTerms: string = 'Net 30 Days'
  ): Promise<SupplierQuotationEntity> {
    const profile = await this.getProfile(supplierUserId);
    if (profile.verificationStatus !== 'verified') {
      throw new MaterialSupplierDomainError('Mandatory Gate Violation: RFQ participation requires a verified supplier profile.');
    }

    const rfq = await this.repo.findRfqById(rfqId);
    if (!rfq) throw new MaterialSupplierDomainError('RFQ not found');
    if (rfq.status !== 'open') {
      throw new MaterialSupplierDomainError('Mandatory Gate Violation: Expired or closed RFQs cannot accept new quotations unless formally reopened.');
    }

    const subtotal = items.reduce((acc, curr) => acc + curr.unitRate * curr.quantity, 0);
    const totalAmount = subtotal + taxAmount + freightCharges;
    const quotationCode = `QUO-${Date.now().toString().slice(-6)}`;

    const quotation = await this.repo.createQuotation({
      quotationCode,
      rfqId,
      supplierUserId,
      projectId,
      items: items.map((i) => ({ ...i, totalPrice: i.unitRate * i.quantity })),
      subtotal,
      taxAmount,
      freightCharges,
      totalAmount,
      validityDate: validityDate || new Date(Date.now() + 15 * 86400000),
      paymentTerms: paymentTerms || 'Net 30 Days',
      revisionNumber: 1,
      status: 'submitted',
    });

    await this.repo.updateRfqStatus(rfqId, 'quoted');
    return quotation;
  }

  async listQuotations(rfqId?: string, supplierUserId?: string, projectId?: string): Promise<SupplierQuotationEntity[]> {
    return this.repo.listQuotations(rfqId, supplierUserId, projectId);
  }

  async reviseQuotation(
    quotationId: string,
    supplierUserId: string,
    items: SupplierQuotationEntity['items'],
    taxAmount: number,
    freightCharges: number
  ): Promise<SupplierQuotationEntity> {
    const existing = await this.repo.findQuotationById(quotationId);
    if (!existing) throw new MaterialSupplierDomainError('Quotation not found');
    if (existing.supplierUserId !== supplierUserId) {
      throw new MaterialSupplierDomainError('Prohibited: Only the quotation owner can revise terms');
    }

    const subtotal = items.reduce((acc, curr) => acc + curr.unitRate * curr.quantity, 0);
    const totalAmount = subtotal + taxAmount + freightCharges;

    const quotationCode = `QUO-R${existing.revisionNumber + 1}-${Date.now().toString().slice(-5)}`;
    return this.repo.createQuotation({
      quotationCode,
      rfqId: existing.rfqId,
      supplierUserId,
      projectId: existing.projectId,
      items: items.map((i) => ({ ...i, totalPrice: i.unitRate * i.quantity })),
      subtotal,
      taxAmount,
      freightCharges,
      totalAmount,
      validityDate: existing.validityDate,
      paymentTerms: existing.paymentTerms,
      revisionNumber: existing.revisionNumber + 1,
      status: 'revised',
    });
  }

  async withdrawQuotation(quotationId: string, supplierUserId: string): Promise<SupplierQuotationEntity> {
    const quo = await this.repo.findQuotationById(quotationId);
    if (!quo) throw new MaterialSupplierDomainError('Quotation not found');
    if (quo.supplierUserId !== supplierUserId) {
      throw new MaterialSupplierDomainError('Prohibited: Only quotation owner can withdraw');
    }
    const updated = await this.repo.updateQuotationStatus(quotationId, 'withdrawn');
    if (!updated) throw new MaterialSupplierDomainError('Quotation update failed');
    return updated;
  }

  async requestCommercialNegotiation(
    quotationId: string,
    requestNote: string
  ): Promise<SupplierQuotationEntity> {
    const quo = await SupplierQuotationModel.findById(quotationId);
    if (!quo) throw new MaterialSupplierDomainError('Quotation not found');
    quo.status = 'under_negotiation';
    quo.negotiationRequests.push({ requestNote, requestedAt: new Date() });
    await quo.save();
    return mapQuotationDocToEntity(quo as any);
  }

  // 4. Purchase Orders & Dispatch Operations
  async listSupplierPurchaseOrders(supplierUserId?: string, projectId?: string): Promise<any[]> {
    const query: Record<string, any> = {};
    if (projectId) query.projectId = projectId;
    const docs = await PurchaseOrderModel.find(query).sort({ orderDate: -1 });
    return docs;
  }

  async acknowledgePurchaseOrder(poId: string, notes?: string): Promise<any> {
    const po = await PurchaseOrderModel.findById(poId);
    if (!po) throw new MaterialSupplierDomainError('Purchase order not found');
    po.status = 'issued';
    await po.save();
    return po;
  }

  async rejectPurchaseOrder(poId: string, rejectionReason: string): Promise<any> {
    const po = await PurchaseOrderModel.findById(poId);
    if (!po) throw new MaterialSupplierDomainError('Purchase order not found');
    po.status = 'cancelled';
    po.rejectionReason = rejectionReason;
    await po.save();
    return po;
  }

  async updatePreparationStatus(
    poId: string,
    preparationStatus: 'pending' | 'picking' | 'packaged' | 'ready_for_dispatch',
    batchNumber?: string
  ): Promise<any> {
    const po = await PurchaseOrderModel.findById(poId);
    if (!po) throw new MaterialSupplierDomainError('Purchase order not found');
    po.preparationStatus = preparationStatus;
    if (batchNumber) po.batchNumber = batchNumber;
    await po.save();
    return po;
  }

  async createDispatchChallan(
    poId: string,
    projectId: string,
    dispatchedQuantity: number,
    vehicleNumber: string,
    driverName: string,
    driverPhone: string,
    millTestCertificates?: string[]
  ): Promise<any> {
    const po = await PurchaseOrderModel.findById(poId);
    if (!po) throw new MaterialSupplierDomainError('Purchase order not found');

    const ts = Date.now().toString().slice(-6);
    const deliveryCode = `DEL-${ts}`;
    const deliveryChallanCode = `DC-${ts}`;
    const asnReferenceCode = `ASN-${ts}`;
    const packingListCode = `PL-${ts}`;
    const ewayBillNumber = `EWB-${Date.now().toString().slice(-10)}`;
    const dispatchQrCode = `QR-${ts}`;

    const delivery = await MaterialDeliveryModel.create({
      deliveryReferenceCode: deliveryCode,
      deliveryChallanCode,
      packingListCode,
      asnReferenceCode,
      dispatchQrCode,
      ewayBillNumber,
      purchaseOrderId: poId,
      projectId,
      vehicleNumber,
      driverName,
      driverPhone,
      millTestCertificates: millTestCertificates || [],
      deliveryDate: new Date(),
      expectedDeliveryDate: new Date(Date.now() + 2 * 86400000),
      dispatchedQuantity,
      deliveredQuantity: 0,
      status: 'dispatched',
    });

    po.status = 'partially_delivered';
    await po.save();

    return {
      delivery,
      dispatchDetails: {
        deliveryChallanCode,
        asnReferenceCode,
        packingListCode,
        ewayBillNumber,
        dispatchQrCode,
        vehicleNumber,
        driverName,
        driverPhone,
        millTestCertificates: millTestCertificates || [],
      },
    };
  }

  async recordSiteReceipt(
    deliveryId: string,
    receiverUserId: string,
    receiverName: string,
    actualReceivedQuantity: number,
    transitDamagedQuantity: number = 0,
    evidenceUrls: string[] = []
  ): Promise<any> {
    const delivery = await MaterialDeliveryModel.findById(deliveryId);
    if (!delivery) throw new MaterialSupplierDomainError('Delivery record not found');

    const shortageQuantity = Math.max(0, delivery.dispatchedQuantity - actualReceivedQuantity);
    const excessQuantity = Math.max(0, actualReceivedQuantity - delivery.dispatchedQuantity);
    const grnReferenceCode = `GRN-${Date.now().toString().slice(-6)}`;

    delivery.receiverUserId = receiverUserId;
    delivery.receiverName = receiverName;
    delivery.receivedAt = new Date();
    delivery.actualReceivedQuantity = actualReceivedQuantity;
    delivery.deliveredQuantity = actualReceivedQuantity;
    delivery.shortageQuantity = shortageQuantity;
    delivery.excessQuantity = excessQuantity;
    delivery.transitDamagedQuantity = transitDamagedQuantity;
    delivery.deliveryEvidenceUrls = evidenceUrls;
    delivery.grnReferenceCode = grnReferenceCode;
    delivery.podDocumentUrl = `/docs/pod_${delivery.deliveryReferenceCode}.pdf`;
    delivery.status = 'delivered';
    await delivery.save();

    const po = await PurchaseOrderModel.findById(delivery.purchaseOrderId);
    if (po) {
      po.totalDeliveredQuantity = (po.totalDeliveredQuantity || 0) + actualReceivedQuantity;
      po.remainingQuantity = Math.max(0, po.orderedQuantity - po.totalDeliveredQuantity);
      if (po.remainingQuantity === 0) po.status = 'fully_delivered';
      await po.save();
    }

    return delivery;
  }

  async updateDeliveryStatus(
    deliveryId: string,
    status: 'dispatched' | 'delivered' | 'delay_reported',
    deliveredQuantity?: number,
    delayReason?: string
  ): Promise<any> {
    const delivery = await MaterialDeliveryModel.findById(deliveryId);
    if (!delivery) throw new MaterialSupplierDomainError('Delivery record not found');

    delivery.status = status;
    if (deliveredQuantity !== undefined) delivery.deliveredQuantity = deliveredQuantity;
    if (delayReason) delivery.delayReason = delayReason;
    await delivery.save();

    if (status === 'delivered') {
      const po = await PurchaseOrderModel.findById(delivery.purchaseOrderId);
      if (po) {
        po.totalDeliveredQuantity = (po.totalDeliveredQuantity || 0) + delivery.deliveredQuantity;
        po.remainingQuantity = Math.max(0, po.orderedQuantity - po.totalDeliveredQuantity);
        if (po.remainingQuantity === 0) po.status = 'fully_delivered';
        await po.save();
      }
    }

    return delivery;
  }

  // 5. Quality Inspection & Replacements
  async listInspectionResults(projectId: string): Promise<any[]> {
    return MaterialInspectionModel.find({ projectId }).sort({ inspectionDate: -1 });
  }

  async listReplacementRequests(projectId: string): Promise<any[]> {
    return MaterialReplacementModel.find({ projectId }).sort({ requestDate: -1 });
  }

  async acknowledgeReplacement(replacementId: string): Promise<any> {
    const rep = await MaterialReplacementModel.findById(replacementId);
    if (!rep) throw new MaterialSupplierDomainError('Replacement request not found');
    rep.status = 'acknowledged';
    await rep.save();
    return rep;
  }

  async dispatchReplacement(replacementId: string, dispatchQuantity: number): Promise<any> {
    const rep = await MaterialReplacementModel.findById(replacementId);
    if (!rep) throw new MaterialSupplierDomainError('Replacement request not found');
    rep.receivedReplacementQuantity = (rep.receivedReplacementQuantity || 0) + dispatchQuantity;
    rep.outstandingReplacementQuantity = Math.max(0, rep.requiredReplacementQuantity - rep.receivedReplacementQuantity);
    rep.status = rep.outstandingReplacementQuantity === 0 ? 'received' : 'dispatched';
    await rep.save();
    return rep;
  }

  async generateCreditNote(replacementId: string, creditNoteAmount: number): Promise<any> {
    const rep = await MaterialReplacementModel.findById(replacementId);
    if (!rep) throw new MaterialSupplierDomainError('Replacement request not found');
    const creditNoteCode = `CN-${Date.now().toString().slice(-6)}`;
    rep.resolutionType = 'credit_note';
    rep.creditNoteCode = creditNoteCode;
    rep.creditNoteAmount = creditNoteAmount;
    rep.status = 'closed';
    await rep.save();
    return rep;
  }

  async submitReturnDispute(replacementId: string, disputeNotes: string): Promise<any> {
    const rep = await MaterialReplacementModel.findById(replacementId);
    if (!rep) throw new MaterialSupplierDomainError('Replacement request not found');
    rep.disputeNotes = disputeNotes;
    await rep.save();
    return rep;
  }

  async submitSubstitutionProposal(
    tenantId: string,
    projectId: string,
    poId: string,
    originalSpecification: string,
    proposedSpecification: string,
    reason: string,
    costImpactAmount: number,
    scheduleImpactDays: number,
    qualityImplications: string
  ): Promise<any> {
    const proposalCode = `SUB-${Date.now().toString().slice(-6)}`;
    return MaterialSubstitutionModel.create({
      proposalCode,
      tenantId,
      projectId,
      purchaseOrderId: poId,
      versionNumber: 1,
      isLatest: true,
      originalSpecification,
      proposedSpecification,
      reason,
      costImpactAmount,
      scheduleImpactDays,
      qualityImplications,
      customerApprovalStatus: 'pending',
      technicalApprovalStatus: 'pending',
      status: 'pending',
    });
  }

  // 6. Invoicing & Payments
  async createInvoice(
    poId: string,
    poReferenceCode: string,
    supplierUserId: string,
    customerOrContractorUserId: string,
    projectId: string,
    lineItems: SupplierInvoiceEntity['lineItems'],
    taxAmount: number = 0,
    freightCharges: number = 0,
    dueDate: Date = new Date(Date.now() + 30 * 86400000)
  ): Promise<SupplierInvoiceEntity> {
    const subtotal = lineItems.reduce((acc, curr) => acc + curr.total, 0);
    const taxableValue = subtotal + freightCharges;
    const totalAmount = taxableValue + taxAmount;
    const netInvoiceAmount = totalAmount;
    const invoiceCode = `INV-${Date.now().toString().slice(-6)}`;

    return this.repo.createInvoice({
      invoiceCode,
      poId,
      poReferenceCode,
      supplierUserId,
      customerOrContractorUserId,
      projectId,
      lineItems,
      subtotal,
      discountAmount: 0,
      freightCharges,
      additionalCharges: 0,
      taxableValue,
      taxAmount,
      totalAmount,
      creditNoteDeduction: 0,
      advancePaymentDeduction: 0,
      netInvoiceAmount,
      amountPaid: 0,
      balanceDue: netInvoiceAmount,
      threeWayMatchingStatus: 'matched',
      invoiceDate: new Date(),
      dueDate,
      creditPeriodDays: 30,
      status: 'submitted',
    });
  }

  async listInvoices(supplierUserId?: string, projectId?: string, poId?: string): Promise<SupplierInvoiceEntity[]> {
    return this.repo.listInvoices(supplierUserId, projectId, poId);
  }

  async recordInvoicePayment(invoiceId: string, amountPaid: number, paymentReference: string): Promise<SupplierInvoiceEntity> {
    const updated = await this.repo.recordInvoicePayment(invoiceId, amountPaid, paymentReference);
    if (!updated) throw new MaterialSupplierDomainError('Invoice not found');
    return updated;
  }

  // 7. Performance & Rating
  async submitPerformanceRating(
    supplierUserId: string,
    projectId: string,
    evaluatorUserId: string,
    evaluatorRole: string,
    onTimeDeliveryScore: number,
    qualityAcceptanceScore: number,
    pricingCompetitivenessScore: number,
    reviewComments?: string
  ): Promise<SupplierPerformanceEntity> {
    const overallRating = Math.round(((onTimeDeliveryScore + qualityAcceptanceScore + pricingCompetitivenessScore) / 3) * 10) / 10;
    return this.repo.recordPerformance({
      supplierUserId,
      projectId,
      evaluatorUserId,
      evaluatorRole,
      onTimeDeliveryScore,
      qualityAcceptanceScore,
      pricingCompetitivenessScore,
      overallRating,
      reviewComments,
    });
  }

  async getPerformanceRecords(supplierUserId: string): Promise<SupplierPerformanceEntity[]> {
    return this.repo.listPerformanceRecords(supplierUserId);
  }

  async calculateSupplierKpis(supplierUserId: string): Promise<{
    rfqResponseRate: number;
    quotationAcceptanceRate: number;
    onTimeDeliveryRate: number;
    otifRate: number;
    qualityAcceptanceRate: number;
    rejectionRate: number;
    poFulfilmentRate: number;
  }> {
    const rfqs = await SupplierRfqModel.find();
    const quotations = await SupplierQuotationModel.find({ supplierUserId });
    const pos = await PurchaseOrderModel.find();
    const deliveries = await MaterialDeliveryModel.find();
    const inspections = await MaterialInspectionModel.find();

    const totalRfqs = rfqs.length || 1;
    const totalQuotations = quotations.length || 1;
    const acceptedQuotations = quotations.filter((q) => q.status === 'accepted').length;

    const completedDeliveries = deliveries.filter((d) => d.status === 'delivered').length || 1;
    const onTimeDeliveries = deliveries.filter((d) => d.status === 'delivered' && !d.delayReason).length;

    const inspectedQty = inspections.reduce((acc, i) => acc + (i.acceptedQuantity + i.rejectedQuantity + i.damagedQuantity), 0) || 1;
    const acceptedQty = inspections.reduce((acc, i) => acc + i.acceptedQuantity, 0);
    const rejectedQty = inspections.reduce((acc, i) => acc + i.rejectedQuantity + i.damagedQuantity, 0);

    const totalPos = pos.length || 1;
    const fulfilledPos = pos.filter((po) => po.status === 'fully_delivered').length;

    return {
      rfqResponseRate: Math.round((totalQuotations / totalRfqs) * 100),
      quotationAcceptanceRate: Math.round((acceptedQuotations / totalQuotations) * 100),
      onTimeDeliveryRate: Math.round((onTimeDeliveries / completedDeliveries) * 100),
      otifRate: Math.round((fulfilledPos / totalPos) * 100),
      qualityAcceptanceRate: Math.round((acceptedQty / inspectedQty) * 100),
      rejectionRate: Math.round((rejectedQty / inspectedQty) * 100),
      poFulfilmentRate: Math.round((fulfilledPos / totalPos) * 100),
    };
  }

  async closePurchaseOrder(poId: string, closureNotes?: string): Promise<any> {
    const po = await PurchaseOrderModel.findById(poId);
    if (!po) throw new MaterialSupplierDomainError('Purchase order not found');
    po.status = 'fully_delivered';
    await po.save();
    return {
      po,
      reconciliationSummary: {
        orderedQuantity: po.orderedQuantity,
        deliveredQuantity: po.totalDeliveredQuantity,
        remainingQuantity: po.remainingQuantity,
        closureNotes: closureNotes || 'Order obligations reconciled and closed.',
      },
    };
  }
}

import { Router, Request, Response } from 'express';
import { authenticate, requireRole } from '../../../shared/security/auth.js';
import { MaterialSupplierService } from '../application/MaterialSupplierService.js';
import { MaterialSupplierDomainError } from '../domain/errors.js';
import { User } from '../../auth/domain/User.js';
import { sendAccountActivationInvitation } from '../../auth/infrastructure/accountActivation.js';
import { SupplierProfileModel } from '../infrastructure/models/SupplierProfileModel.js';

export const supplierRouter = Router();
const service = new MaterialSupplierService();

// Helper for async route handling with domain error catching
function asyncHandler(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response) => {
    fn(req, res).catch((err) => {
      if (err instanceof MaterialSupplierDomainError) {
        res.status(400).json({ error: err.message, code: err.code });
      } else {
        res.status(500).json({ error: err.message || 'Internal server error' });
      }
    });
  };
}

// 1. Business Verification & KYC
supplierRouter.get(
  '/profile',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const profile = await service.getProfile(userId);
    res.json(profile);
  })
);

supplierRouter.patch(
  '/profile',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const profile = await service.updateProfile(userId, req.body);
    res.json(profile);
  })
);

supplierRouter.post(
  '/kyc',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const { companyName, gstin, tradeLicenseNumber, bankDetails, documents } = req.body;
    const profile = await service.submitKyc(
      userId,
      companyName,
      gstin,
      tradeLicenseNumber,
      bankDetails,
      documents || []
    );
    res.json(profile);
  })
);

// Admin Supplier Verification
supplierRouter.get(
  '/admin/profiles',
  authenticate,
  requireRole('admin'),
  asyncHandler(async (_req: Request, res: Response) => {
    const profiles = await service.listSuppliersForAdmin();
    res.json(profiles);
  })
);

supplierRouter.post(
  '/admin/verify',
  authenticate,
  requireRole('admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const { supplierUserId, status, reason } = req.body;
    if (status === 'verified') {
      const profile = await SupplierProfileModel.findOne({ userId: supplierUserId }).select('verificationDocuments').lean();
      if (!(profile?.verificationDocuments || []).some((doc) => /^https:\/\//i.test(doc.documentUrl))) {
        res.status(409).json({ error: 'Submit at least one HTTPS business credential before approval.' }); return;
      }
    }
    const updated = await service.adminVerifySupplier(supplierUserId, status, reason);
    const user = status === 'verified' ? await User.findById(supplierUserId) : null;
    let activationInvitationSent = false;
    if (user && !user.isVerified) {
      await sendAccountActivationInvitation({ email: user.email, phone: user.phone, name: user.name });
      activationInvitationSent = true;
    }
    res.json({ ...updated, activationInvitationSent });
  })
);

supplierRouter.put(
  '/admin/profiles/:supplierUserId',
  authenticate,
  requireRole('admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const updated = await service.adminUpdateSupplier(req.params.supplierUserId as string, req.body);
    res.json(updated);
  })
);

// 2. Material Catalogue
supplierRouter.get(
  '/catalogue',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const category = req.query.category as string | undefined;
    const items = await service.getCatalogue(userId, category);
    res.json(items);
  })
);

supplierRouter.get(
  '/public-catalogue',
  asyncHandler(async (req: Request, res: Response) => {
    const category = req.query.category as string | undefined;
    const items = await service.getPublicCatalogue(category);
    res.json(items);
  })
);

supplierRouter.post(
  '/catalogue',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const item = await service.addCatalogueItem(userId, req.body);
    res.status(201).json(item);
  })
);

supplierRouter.put(
  '/catalogue/:id',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const paramId = String(req.params.id);
    const item = await service.updateCatalogueItem(paramId, userId, req.body);
    res.json(item);
  })
);

supplierRouter.delete(
  '/catalogue/:id',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const paramId = String(req.params.id);
    const success = await service.deleteCatalogueItem(paramId, userId);
    res.json({ success });
  })
);

supplierRouter.post(
  '/catalogue/bulk',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const { items } = req.body;
    const created = await service.bulkAddCatalogueItems(userId, items || []);
    res.status(201).json({ count: created.length, items: created });
  })
);

// 3. Requests for Quotation (RFQs) & Quotations
supplierRouter.post(
  '/rfqs',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const userRole = (res.locals.role || (req as any).user?.role || 'contractor') as 'client' | 'contractor';
    const { projectId, title, items, deliveryLocation, requiredDeliveryDate, notes } = req.body;
    const rfq = await service.createRfq(
      userId,
      userRole,
      projectId,
      title,
      items,
      deliveryLocation,
      new Date(requiredDeliveryDate),
      notes
    );
    res.status(201).json(rfq);
  })
);

supplierRouter.get(
  '/rfqs',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const projectId = req.query.projectId as string | undefined;
    const requesterUserId = req.query.requesterUserId as string | undefined;
    const rfqs = await service.listRfqs(projectId, requesterUserId);
    res.json(rfqs);
  })
);

supplierRouter.post(
  '/rfqs/:id/participate',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const paramId = String(req.params.id);
    const { status } = req.body;
    const updated = await service.respondToRfqParticipation(paramId, userId, status);
    res.json(updated);
  })
);

supplierRouter.post(
  '/rfqs/:id/clarify',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const paramId = String(req.params.id);
    const { question } = req.body;
    const updated = await service.submitRfqClarification(paramId, userId, question);
    res.json(updated);
  })
);

supplierRouter.post(
  '/quotations',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const { rfqId, projectId, items, taxAmount, freightCharges, validityDate, paymentTerms } = req.body;
    const quotation = await service.submitQuotation(
      userId,
      rfqId,
      projectId,
      items,
      taxAmount,
      freightCharges,
      validityDate ? new Date(validityDate) : undefined,
      paymentTerms
    );
    res.status(201).json(quotation);
  })
);

supplierRouter.get(
  '/quotations',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const rfqId = req.query.rfqId as string | undefined;
    const projectId = req.query.projectId as string | undefined;
    const supplierUserId = req.query.supplierUserId as string | undefined;
    const quotations = await service.listQuotations(rfqId, supplierUserId, projectId);
    res.json(quotations);
  })
);

supplierRouter.post(
  '/quotations/:id/withdraw',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const paramId = String(req.params.id);
    const quotation = await service.withdrawQuotation(paramId, userId);
    res.json(quotation);
  })
);

// 4. Purchase Orders & Dispatch
supplierRouter.get(
  '/purchase-orders',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const supplierUserId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const projectId = req.query.projectId as string | undefined;
    const pos = await service.listSupplierPurchaseOrders(supplierUserId, projectId);
    res.json(pos);
  })
);

supplierRouter.post(
  '/purchase-orders/:id/acknowledge',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const paramId = String(req.params.id);
    const { notes } = req.body;
    const po = await service.acknowledgePurchaseOrder(paramId, notes);
    res.json(po);
  })
);

supplierRouter.post(
  '/purchase-orders/:id/reject',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const paramId = String(req.params.id);
    const { rejectionReason } = req.body;
    const po = await service.rejectPurchaseOrder(paramId, rejectionReason || 'Rejected by supplier');
    res.json(po);
  })
);

supplierRouter.patch(
  '/purchase-orders/:id/preparation',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const paramId = String(req.params.id);
    const { preparationStatus, batchNumber } = req.body;
    const po = await service.updatePreparationStatus(paramId, preparationStatus, batchNumber);
    res.json(po);
  })
);

supplierRouter.post(
  '/dispatch',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const { poId, projectId, dispatchedQuantity, vehicleNumber, driverName, driverPhone, millTestCertificates } = req.body;
    const result = await service.createDispatchChallan(
      poId,
      projectId,
      dispatchedQuantity,
      vehicleNumber,
      driverName,
      driverPhone,
      millTestCertificates
    );
    res.status(201).json(result);
  })
);

supplierRouter.patch(
  '/deliveries/:id/status',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const paramId = String(req.params.id);
    const { status, deliveredQuantity, delayReason } = req.body;
    const updated = await service.updateDeliveryStatus(paramId, status, deliveredQuantity, delayReason);
    res.json(updated);
  })
);

supplierRouter.post(
  '/deliveries/:id/receipt',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const receiverUserId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const receiverName = res.locals.user?.name || (req as any).user?.name || 'Site Storekeeper';
    const paramId = String(req.params.id);
    const { actualReceivedQuantity, transitDamagedQuantity, evidenceUrls } = req.body;
    const receipt = await service.recordSiteReceipt(
      paramId,
      receiverUserId,
      receiverName,
      actualReceivedQuantity,
      transitDamagedQuantity || 0,
      evidenceUrls || []
    );
    res.json(receipt);
  })
);

// 5. Quality Inspection & Replacements
supplierRouter.get(
  '/inspections',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const projectId = (req.query.projectId as string) || '';
    const inspections = await service.listInspectionResults(projectId);
    res.json(inspections);
  })
);

supplierRouter.get(
  '/replacements',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const projectId = (req.query.projectId as string) || '';
    const replacements = await service.listReplacementRequests(projectId);
    res.json(replacements);
  })
);

supplierRouter.post(
  '/replacements/:id/acknowledge',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const paramId = String(req.params.id);
    const rep = await service.acknowledgeReplacement(paramId);
    res.json(rep);
  })
);

supplierRouter.post(
  '/replacements/:id/dispatch',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const paramId = String(req.params.id);
    const { dispatchQuantity } = req.body;
    const rep = await service.dispatchReplacement(paramId, dispatchQuantity);
    res.json(rep);
  })
);

supplierRouter.post(
  '/replacements/:id/credit-note',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const paramId = String(req.params.id);
    const { creditNoteAmount } = req.body;
    const rep = await service.generateCreditNote(paramId, creditNoteAmount);
    res.json(rep);
  })
);

supplierRouter.post(
  '/replacements/:id/dispute',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const paramId = String(req.params.id);
    const { disputeNotes } = req.body;
    const rep = await service.submitReturnDispute(paramId, disputeNotes);
    res.json(rep);
  })
);

supplierRouter.post(
  '/substitutions',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const { tenantId, projectId, poId, originalSpecification, proposedSpecification, reason, costImpactAmount, scheduleImpactDays, qualityImplications } = req.body;
    const sub = await service.submitSubstitutionProposal(
      tenantId || 'tenant-default',
      projectId,
      poId,
      originalSpecification,
      proposedSpecification,
      reason,
      costImpactAmount || 0,
      scheduleImpactDays || 0,
      qualityImplications
    );
    res.status(201).json(sub);
  })
);

// 6. Invoicing & Payments
supplierRouter.post(
  '/invoices',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const supplierUserId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const { poId, poReferenceCode, customerOrContractorUserId, projectId, lineItems, taxAmount, freightCharges, dueDate } = req.body;
    const invoice = await service.createInvoice(
      poId,
      poReferenceCode,
      supplierUserId,
      customerOrContractorUserId,
      projectId,
      lineItems,
      taxAmount,
      freightCharges,
      dueDate ? new Date(dueDate) : undefined
    );
    res.status(201).json(invoice);
  })
);

supplierRouter.get(
  '/invoices',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const supplierUserId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const projectId = req.query.projectId as string | undefined;
    const poId = req.query.poId as string | undefined;
    const invoices = await service.listInvoices(supplierUserId, projectId, poId);
    res.json(invoices);
  })
);

supplierRouter.post(
  '/invoices/:id/payment',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const paramId = String(req.params.id);
    const { amountPaid, paymentReference } = req.body;
    const invoice = await service.recordInvoicePayment(paramId, amountPaid, paymentReference);
    res.json(invoice);
  })
);

// 7. Performance & Ratings
supplierRouter.post(
  '/performance',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const evaluatorUserId = res.locals.user?.id || (req as any).user?.id || res.locals.subject;
    const evaluatorRole = res.locals.role || (req as any).user?.role || 'contractor';
    const { supplierUserId, projectId, onTimeDeliveryScore, qualityAcceptanceScore, pricingCompetitivenessScore, reviewComments } = req.body;

    const record = await service.submitPerformanceRating(
      supplierUserId,
      projectId,
      evaluatorUserId,
      evaluatorRole,
      onTimeDeliveryScore,
      qualityAcceptanceScore,
      pricingCompetitivenessScore,
      reviewComments
    );
    res.status(201).json(record);
  })
);

supplierRouter.get(
  '/performance/:supplierUserId',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const paramUserId = String(req.params.supplierUserId);
    const records = await service.getPerformanceRecords(paramUserId);
    res.json(records);
  })
);

supplierRouter.get(
  '/performance/:supplierUserId/kpis',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const paramUserId = String(req.params.supplierUserId);
    const kpis = await service.calculateSupplierKpis(paramUserId);
    res.json(kpis);
  })
);

supplierRouter.post(
  '/purchase-orders/:id/close',
  authenticate,
  requireRole('supplier', 'material_supplier', 'admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const paramId = String(req.params.id);
    const { closureNotes } = req.body;
    const closed = await service.closePurchaseOrder(paramId, closureNotes);
    res.json(closed);
  })
);

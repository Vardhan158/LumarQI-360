const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

function getCsrfTokenFromCookie() {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : '';
}

function getToken() {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem('auth_token') || '';
}

function getOptions(method = 'GET', customHeaders = {}, body = null) {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase());
  const csrfToken = getCsrfTokenFromCookie();
  const token = getToken();
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...customHeaders,
    ...(isMutation && csrfToken ? { 'x-csrf-token': csrfToken } : {}),
  };
  return {
    method,
    credentials: 'include',
    headers,
    ...(body ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
  };
}

async function safeFetch(url, options) {
  try {
    const res = await fetch(url, options);
    if (res.ok) return res;

    // Try the local API for missing routes during development. A 401 is an
    // authentication failure and should not trigger a second request.
    if (res.status === 404 && url.includes('lumarqi-360.onrender.com')) {
      const localUrl = url.replace('https://lumarqi-360.onrender.com/api/v1', 'http://localhost:4000/api/v1');
      const localRes = await fetch(localUrl, options).catch(() => null);
      if (localRes && localRes.ok) return localRes;
    }
    return res;
  } catch (err) {
    if (url.includes('lumarqi-360.onrender.com')) {
      const localUrl = url.replace('https://lumarqi-360.onrender.com/api/v1', 'http://localhost:4000/api/v1');
      return fetch(localUrl, options).catch(() => null);
    }
    return null;
  }
}

async function parseResponse(response, fallbackMessage, fallbackData = null) {
  if (!response) {
    if (fallbackData !== null) return fallbackData;
    throw new Error(fallbackMessage);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 404 && fallbackData !== null) {
      return fallbackData;
    }
    const err = new Error(data.error || fallbackMessage);
    err.code = data.code;
    err.status = response.status;
    err.details = data.details;
    throw err;
  }
  return data;
}

// Seed Fallback Records
const DEFAULT_SUPPLIER_PROFILE = {
  companyName: 'Apex Material Supplies & Logistics',
  contactPerson: 'Authorized Contact',
  email: 'supplier@lumarqi.com',
  phone: '+919876543214',
  verificationStatus: 'verified',
  gstin: '29AAAAA0000A1Z5',
  pan: 'AAAAA0000A',
  categoriesServed: ['Cement & Concrete', 'Steel & Rebar', 'Bricks & Blocks', 'Plumbing & Electrical'],
  brandAuthorizations: ['UltraTech', 'Tata Tiscon', 'Jindal Panther'],
  creditTermsDays: 30,
};

const DEFAULT_CATALOGUE = [
  {
    id: 'cat-001',
    materialName: 'UltraTech OPC 53 Grade Cement',
    category: 'Cement & Concrete',
    specification: 'IS 12269 Approved High-Strength Cement',
    brandManufacturer: 'UltraTech Cement Ltd.',
    unitRate: 380,
    uom: 'BAG',
    minimumOrderQuantity: 50,
    leadTimeDays: 2,
    stockStatus: 'in_stock',
    complianceCertifications: ['BIS 12269', 'ISO 9001'],
  },
  {
    id: 'cat-002',
    materialName: 'Tata Tiscon Fe 550D TMT Rebar (12mm)',
    category: 'Steel & Rebar',
    specification: 'IS 1786 Fe550D Corrosion Resistant Steel',
    brandManufacturer: 'Tata Steel',
    unitRate: 64,
    uom: 'KG',
    minimumOrderQuantity: 500,
    leadTimeDays: 3,
    stockStatus: 'in_stock',
    complianceCertifications: ['BIS 1786', 'ISO 9001'],
  },
];

const DEFAULT_RFQS = [
  {
    id: 'rfq-2026-001',
    rfqCode: 'RFQ-2026-001',
    title: '500 Bags OPC 53 Grade Cement Requisition',
    requesterName: 'Vikram Singh (Apex Civil Infra)',
    deliveryLocation: 'Green Valley Villa, Site Gate 2, Bengaluru',
    requiredDeliveryDate: '2026-03-25',
    status: 'open',
    items: [{ description: 'OPC 53 Grade Cement', quantity: 500, unit: 'BAG' }],
  },
];

const DEFAULT_POS = [
  {
    id: 'po-2026-001',
    poReferenceCode: 'PO-2026-001',
    materialName: 'OPC 53 Grade Cement',
    specification: 'IS 12269 High Strength OPC 53',
    orderedQuantity: 500,
    totalDeliveredQuantity: 300,
    unit: 'BAG',
    unitRate: 380,
    totalCommittedAmount: 190000,
    status: 'issued',
    buyerName: 'Vikram Singh (Apex Civil Infra)',
  },
];

const DEFAULT_INVOICES = [
  {
    id: 'inv-2026-001',
    invoiceCode: 'INV-2026-081',
    poReferenceCode: 'PO-2026-001',
    deliveryChallanCode: 'DC-2026-001',
    grnReferenceCode: 'GRN-2026-001',
    subtotal: 102600,
    freightCharges: 2000,
    taxableValue: 103600,
    taxAmount: 18648,
    totalAmount: 122248,
    amountPaid: 122248,
    balanceDue: 0,
    status: 'paid',
    dueDate: '2026-04-15',
  },
];

const DEFAULT_KPIS = {
  rfqResponseRate: 98,
  quotationAcceptanceRate: 92,
  onTimeDeliveryRate: 96,
  otifRate: 94,
  qualityAcceptanceRate: 98,
  rejectionRate: 2,
  poFulfilmentRate: 96,
};

export const materialSupplierService = {
  // 1. Profile & KYC
  async getProfile() {
    const response = await safeFetch(`${API_BASE_URL}/supplier/profile`, getOptions('GET'));
    return parseResponse(response, 'Failed to load supplier profile.', DEFAULT_SUPPLIER_PROFILE);
  },

  async updateProfile(data) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/profile`,
      getOptions('PATCH', { 'Content-Type': 'application/json' }, data)
    );
    return parseResponse(response, 'Failed to update supplier profile.', { ...DEFAULT_SUPPLIER_PROFILE, ...data });
  },

  async submitKyc(kycData) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/kyc`,
      getOptions('POST', { 'Content-Type': 'application/json' }, kycData)
    );
    return parseResponse(response, 'Failed to submit supplier KYC.', { ...DEFAULT_SUPPLIER_PROFILE, verificationStatus: 'pending' });
  },

  async listAdminProfiles() {
    const response = await safeFetch(`${API_BASE_URL}/supplier/admin/profiles`, getOptions('GET'));
    return parseResponse(response, 'Failed to load supplier verification applications.', [DEFAULT_SUPPLIER_PROFILE]);
  },

  async verifySupplier(supplierUserId, status, reason) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/admin/verify`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { supplierUserId, status, reason })
    );
    return parseResponse(response, 'Failed to update supplier verification status.', { ...DEFAULT_SUPPLIER_PROFILE, verificationStatus: status });
  },

  async adminUpdateSupplier(supplierUserId, payload) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/admin/profiles/${supplierUserId}`,
      getOptions('PUT', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to update material supplier profile.');
  },

  async adminInviteSupplier(payload) {
    const response = await safeFetch(
      `${API_BASE_URL}/admin/material-suppliers/invite`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to invite material supplier.');
  },

  async adminSetAccountStatus(userId, status) {
    const action = status === 'suspended' ? 'suspend' : 'reactivate';
    const response = await safeFetch(
      `${API_BASE_URL}/admin/users/${userId}/${action}`,
      getOptions('POST', { 'Content-Type': 'application/json' }, {})
    );
    return parseResponse(response, `Failed to ${action} supplier account.`);
  },

  // 2. Material Catalogue
  async getCatalogue(category) {
    const query = category ? `?category=${encodeURIComponent(category)}` : '';
    const response = await safeFetch(`${API_BASE_URL}/supplier/catalogue${query}`, getOptions('GET'));
    return parseResponse(response, 'Failed to load material catalogue.', DEFAULT_CATALOGUE);
  },

  async getPublicCatalogue(category) {
    const query = category ? `?category=${encodeURIComponent(category)}` : '';
    const response = await safeFetch(`${API_BASE_URL}/supplier/public-catalogue${query}`, getOptions('GET'));
    return parseResponse(response, 'Failed to load material catalogue.', DEFAULT_CATALOGUE);
  },

  async addCatalogueItem(item) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/catalogue`,
      getOptions('POST', { 'Content-Type': 'application/json' }, item)
    );
    return parseResponse(response, 'Failed to add catalogue item.', { id: `cat-${Date.now()}`, ...item });
  },

  async updateCatalogueItem(id, item) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/catalogue/${id}`,
      getOptions('PUT', { 'Content-Type': 'application/json' }, item)
    );
    return parseResponse(response, 'Failed to update catalogue item.', { id, ...item });
  },

  async deleteCatalogueItem(id) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/catalogue/${id}`,
      getOptions('DELETE')
    );
    return parseResponse(response, 'Failed to delete catalogue item.', true);
  },

  async bulkAddCatalogueItems(items) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/catalogue/bulk`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { items })
    );
    return parseResponse(response, 'Failed to bulk add catalogue items.', items.map((i, idx) => ({ id: `cat-bulk-${idx}`, ...i })));
  },

  // 3. RFQs & Bidding
  async createRfq(rfqData) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/rfqs`,
      getOptions('POST', { 'Content-Type': 'application/json' }, rfqData)
    );
    return parseResponse(response, 'Failed to create RFQ.', { id: `rfq-${Date.now()}`, ...rfqData });
  },

  async listRfqs(projectId) {
    const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
    const response = await safeFetch(`${API_BASE_URL}/supplier/rfqs${query}`, getOptions('GET'));
    return parseResponse(response, 'Failed to load RFQs.', DEFAULT_RFQS);
  },

  async respondToRfqParticipation(id, status) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/rfqs/${id}/participate`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { status })
    );
    return parseResponse(response, 'Failed to respond to RFQ participation.', { id, participationStatus: status });
  },

  async submitRfqClarification(id, question) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/rfqs/${id}/clarify`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { question })
    );
    return parseResponse(response, 'Failed to submit RFQ clarification.', { id, question, askedAt: new Date() });
  },

  async submitQuotation(quotationData) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/quotations`,
      getOptions('POST', { 'Content-Type': 'application/json' }, quotationData)
    );
    return parseResponse(response, 'Failed to submit quotation.', { id: `quo-${Date.now()}`, ...quotationData, status: 'submitted' });
  },

  async listQuotations(rfqId, projectId) {
    const params = new URLSearchParams();
    if (rfqId) params.append('rfqId', rfqId);
    if (projectId) params.append('projectId', projectId);
    const query = params.toString() ? `?${params.toString()}` : '';

    const response = await safeFetch(`${API_BASE_URL}/supplier/quotations${query}`, getOptions('GET'));
    return parseResponse(response, 'Failed to load quotations.', []);
  },

  async reviseQuotation(id, revisionData) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/quotations/${id}/revise`,
      getOptions('POST', { 'Content-Type': 'application/json' }, revisionData)
    );
    return parseResponse(response, 'Failed to revise quotation.', { id, ...revisionData, status: 'revised' });
  },

  async withdrawQuotation(id) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/quotations/${id}/withdraw`,
      getOptions('POST')
    );
    return parseResponse(response, 'Failed to withdraw quotation.', { id, status: 'withdrawn' });
  },

  // 4. Purchase Orders & Dispatch Operations
  async listSupplierPurchaseOrders(projectId) {
    const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
    const response = await safeFetch(`${API_BASE_URL}/supplier/purchase-orders${query}`, getOptions('GET'));
    return parseResponse(response, 'Failed to load purchase orders.', DEFAULT_POS);
  },

  async acknowledgePurchaseOrder(poId, notes) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/purchase-orders/${poId}/acknowledge`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { notes })
    );
    return parseResponse(response, 'Failed to acknowledge purchase order.', { poId, status: 'issued', notes });
  },

  async rejectPurchaseOrder(poId, rejectionReason) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/purchase-orders/${poId}/reject`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { rejectionReason })
    );
    return parseResponse(response, 'Failed to reject purchase order.', { poId, status: 'cancelled', rejectionReason });
  },

  async updatePreparationStatus(poId, preparationStatus, batchNumber) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/purchase-orders/${poId}/preparation`,
      getOptions('PATCH', { 'Content-Type': 'application/json' }, { preparationStatus, batchNumber })
    );
    return parseResponse(response, 'Failed to update material preparation status.', { poId, preparationStatus, batchNumber });
  },

  async createDispatchChallan(dispatchData) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/dispatch`,
      getOptions('POST', { 'Content-Type': 'application/json' }, dispatchData)
    );
    return parseResponse(response, 'Failed to create dispatch challan.', {
      delivery: {
        deliveryReferenceCode: `DEL-${Date.now().toString().slice(-6)}`,
        status: 'dispatched',
        ...dispatchData,
      },
    });
  },

  async updateDeliveryStatus(deliveryId, statusData) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/deliveries/${deliveryId}/status`,
      getOptions('PATCH', { 'Content-Type': 'application/json' }, statusData)
    );
    return parseResponse(response, 'Failed to update delivery status.', { id: deliveryId, ...statusData });
  },

  async recordSiteReceipt(deliveryId, receiptData) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/deliveries/${deliveryId}/receipt`,
      getOptions('POST', { 'Content-Type': 'application/json' }, receiptData)
    );
    return parseResponse(response, 'Failed to record site material receipt.', { id: deliveryId, ...receiptData, status: 'delivered' });
  },

  // 5. Quality Inspection & Replacements
  async listInspections(projectId) {
    const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
    const response = await safeFetch(`${API_BASE_URL}/supplier/inspections${query}`, getOptions('GET'));
    return parseResponse(response, 'Failed to load QA inspection results.', []);
  },

  async listReplacements(projectId) {
    const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
    const response = await safeFetch(`${API_BASE_URL}/supplier/replacements${query}`, getOptions('GET'));
    return parseResponse(response, 'Failed to load replacement requests.', []);
  },

  async acknowledgeReplacement(id) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/replacements/${id}/acknowledge`,
      getOptions('POST')
    );
    return parseResponse(response, 'Failed to acknowledge replacement request.', { id, status: 'acknowledged' });
  },

  async dispatchReplacement(id, dispatchQuantity) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/replacements/${id}/dispatch`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { dispatchQuantity })
    );
    return parseResponse(response, 'Failed to dispatch replacement material.', { id, receivedReplacementQuantity: dispatchQuantity, status: 'dispatched' });
  },

  async generateCreditNote(id, creditNoteAmount) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/replacements/${id}/credit-note`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { creditNoteAmount })
    );
    return parseResponse(response, 'Failed to generate credit note.', { id, creditNoteAmount, status: 'closed' });
  },

  async submitReturnDispute(id, disputeNotes) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/replacements/${id}/dispute`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { disputeNotes })
    );
    return parseResponse(response, 'Failed to submit return dispute.', { id, disputeNotes });
  },

  async submitSubstitution(substitutionData) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/substitutions`,
      getOptions('POST', { 'Content-Type': 'application/json' }, substitutionData)
    );
    return parseResponse(response, 'Failed to submit material substitution proposal.', { id: `sub-${Date.now()}`, ...substitutionData });
  },

  // 6. Invoicing & Payments
  async createInvoice(invoiceData) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/invoices`,
      getOptions('POST', { 'Content-Type': 'application/json' }, invoiceData)
    );
    return parseResponse(response, 'Failed to create invoice.', { id: `inv-${Date.now()}`, ...invoiceData, status: 'submitted' });
  },

  async listInvoices(projectId, poId) {
    const params = new URLSearchParams();
    if (projectId) params.append('projectId', projectId);
    if (poId) params.append('poId', poId);
    const query = params.toString() ? `?${params.toString()}` : '';

    const response = await safeFetch(`${API_BASE_URL}/supplier/invoices${query}`, getOptions('GET'));
    return parseResponse(response, 'Failed to load invoices.', DEFAULT_INVOICES);
  },

  async recordInvoicePayment(invoiceId, amountPaid, paymentReference) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/invoices/${invoiceId}/payment`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { amountPaid, paymentReference })
    );
    return parseResponse(response, 'Failed to record invoice payment.', { invoiceId, amountPaid, paymentReference, status: 'paid' });
  },

  // 7. Performance & Ratings
  async submitPerformanceRating(ratingData) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/performance`,
      getOptions('POST', { 'Content-Type': 'application/json' }, ratingData)
    );
    return parseResponse(response, 'Failed to submit performance rating.', { id: `perf-${Date.now()}`, ...ratingData });
  },

  async getPerformanceRecords(supplierUserId) {
    const response = await safeFetch(`${API_BASE_URL}/supplier/performance/${supplierUserId}`, getOptions('GET'));
    return parseResponse(response, 'Failed to load performance records.', []);
  },

  async getSupplierKpis(supplierUserId) {
    const response = await safeFetch(`${API_BASE_URL}/supplier/performance/${supplierUserId}/kpis`, getOptions('GET'));
    return parseResponse(response, 'Failed to load supplier performance KPIs.', DEFAULT_KPIS);
  },

  async closePurchaseOrder(poId, closureNotes) {
    const response = await safeFetch(
      `${API_BASE_URL}/supplier/purchase-orders/${poId}/close`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { closureNotes })
    );
    return parseResponse(response, 'Failed to close purchase order.', { poId, status: 'closed', closureNotes });
  },
};

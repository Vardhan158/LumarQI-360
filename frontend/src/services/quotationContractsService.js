const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

function getCsrfTokenFromCookie() {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : '';
}

function getOptions(method = 'GET', customHeaders = {}, body = null) {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase());
  const csrfToken = getCsrfTokenFromCookie();
  const headers = {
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

async function parseResponse(response, fallbackMessage) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || fallbackMessage);
    err.code = data.code;
    err.status = response.status;
    err.details = data.details;
    throw err;
  }
  return data;
}

export const quotationContractsService = {
  // Quotation Submission
  async submitQuotationPackage(projectId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/projects/${projectId}/quotations`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to submit quotation package.');
  },

  // 078 Request Correction / Rejection
  async requestQuotationCorrection(quotationId, feedback) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/quotations/${quotationId}/request-correction`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { feedback })
    );
    return parseResponse(response, 'Failed to request quotation correction.');
  },

  async rejectQuotation(quotationId, reason) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/quotations/${quotationId}/reject`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { reason })
    );
    return parseResponse(response, 'Failed to reject quotation.');
  },

  // 079 Quotation Approval
  async approveQuotation(quotationId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/quotations/${quotationId}/approve`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to approve quotation.');
  },

  // 080 & 081 Contract Signing & Preview
  async signContract(contractId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/contracts/${contractId}/sign`,
      getOptions('POST', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to sign contract.');
  },

  async getContractDetail(contractId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/contracts/${contractId}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load contract detail.');
  },

  // 082 Revision History
  async listQuotationRevisions(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/projects/${projectId}/quotations/revisions`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load quotation revisions.');
  },

  async listContractRevisions(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/projects/${projectId}/contracts/revisions`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load contract revisions.');
  },

  // 083, 084, 085 Change Orders
  async createChangeOrder(projectId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/projects/${projectId}/change-orders`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to create change order.');
  },

  async listChangeOrders(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/projects/${projectId}/change-orders`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load change orders.');
  },

  async approveChangeOrder(changeOrderId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/change-orders/${changeOrderId}/approve`,
      getOptions('POST', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to approve change order.');
  },

  async rejectChangeOrder(changeOrderId, reason) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/change-orders/${changeOrderId}/reject`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { reason })
    );
    return parseResponse(response, 'Failed to reject change order.');
  },

  // Financial Summary
  async getFinancialSummary(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quotation-contracts/projects/${projectId}/financial-summary`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load financial summary.');
  },
};

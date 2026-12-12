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

export const materialProcurementService = {
  // 099 Material Requirements
  async getMaterialRequirements(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/material-procurement/projects/${projectId}/requirements`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load material requirements.');
  },

  // 100 Purchase Orders
  async listPurchaseOrders(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/material-procurement/projects/${projectId}/purchase-orders`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load purchase orders.');
  },

  // 102 & 103 Delivery Tracking
  async listDeliveries(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/material-procurement/projects/${projectId}/deliveries`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load delivery records.');
  },

  // 104 & 105 Quality Inspection & Replacements
  async listInspections(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/material-procurement/projects/${projectId}/inspections`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load quality inspections.');
  },

  async listReplacements(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/material-procurement/projects/${projectId}/replacements`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load material replacements.');
  },

  // 106 Material Cost Summary
  async getMaterialCostSummary(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/material-procurement/projects/${projectId}/cost-summary`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load material cost summary.');
  },

  // 107 & 108 Material Substitution
  async listSubstitutions(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/material-procurement/projects/${projectId}/substitutions`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load material substitutions.');
  },

  async approveSubstitution(proposalId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/material-procurement/substitutions/${proposalId}/approve`,
      getOptions('POST', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to approve material substitution.');
  },

  async rejectSubstitution(proposalId, reason) {
    const response = await fetch(
      `${API_BASE_URL}/customer/material-procurement/substitutions/${proposalId}/reject`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { reason })
    );
    return parseResponse(response, 'Failed to reject material substitution.');
  },
};

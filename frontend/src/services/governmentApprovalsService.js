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

export const governmentApprovalsService = {
  // 087 Statutory Checklist & Applications
  async getStatutoryChecklist(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/government-approvals/projects/${projectId}/checklist`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load statutory checklist.');
  },

  // 088 Upload Document
  async uploadApplicationDocument(applicationId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/government-approvals/applications/${applicationId}/documents`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to upload document.');
  },

  // 090 Pay Fee
  async recordFeePayment(applicationId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/government-approvals/applications/${applicationId}/pay-fee`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to record fee payment.');
  },

  // 096 Work Hold Status
  async getWorkHoldStatus(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/government-approvals/projects/${projectId}/work-hold-status`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load work hold status.');
  },

  // 097 Revalidate Approvals
  async revalidateApprovals(projectId, designRevisionRequestId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/government-approvals/projects/${projectId}/revalidate`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { designRevisionRequestId })
    );
    return parseResponse(response, 'Failed to revalidate statutory approvals.');
  },
};

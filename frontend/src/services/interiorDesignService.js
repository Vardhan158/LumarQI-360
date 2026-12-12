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

export const interiorDesignService = {
  async getInteriorWorkspaceSummary(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/summary`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load interior design workspace.');
  },

  async approveProposal(proposalId, versionNumber) {
    const response = await fetch(
      `${API_BASE_URL}/customer/interior-design/proposals/${proposalId}/approve`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { versionNumber })
    );
    return parseResponse(response, 'Failed to approve interior design proposal.');
  },

  async rejectProposal(proposalId, versionNumber, reason) {
    const response = await fetch(
      `${API_BASE_URL}/customer/interior-design/proposals/${proposalId}/reject`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { versionNumber, reason })
    );
    return parseResponse(response, 'Failed to reject interior design proposal.');
  },

  async acceptInteriorDesign(projectId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/interior-design/projects/${projectId}/acceptance`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to record customer interior acceptance.');
  },
};

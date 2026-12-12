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

export const qualityInspectionService = {
  // 123 Inspections
  async listInspections(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quality-inspection/projects/${projectId}/inspections`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load quality inspections.');
  },

  // 127 Defects
  async listDefects(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quality-inspection/projects/${projectId}/defects`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load defects and NCRs.');
  },

  // 128 Rectifications
  async listRectifications(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quality-inspection/projects/${projectId}/rectifications`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load rectification records.');
  },

  // 131 Certificates
  async listCertificates(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/quality-inspection/projects/${projectId}/certificates`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load quality certificates.');
  },
};

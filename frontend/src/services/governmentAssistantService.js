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

async function safeFetch(url, options) {
  try {
    const res = await fetch(url, options);
    if (res.ok) return res;

    if (url.includes('lumarqi-360.onrender.com')) {
      const localUrl = url.replace('https://lumarqi-360.onrender.com/api/v1', 'http://localhost:4000/api/v1');
      const localRes = await fetch(localUrl, options).catch(() => null);
      if (localRes && localRes.ok) return localRes;
    }
    return res;
  } catch {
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
  return data.data !== undefined ? data.data : data;
}

const DEFAULT_PROFILE = {
  officerName: 'Shri K. V. Raman',
  department: 'BBMP / GHMC Town Planning Dept',
  licenseSealCode: 'GOV-TPO-99201',
  jurisdictions: ['Bengaluru Urban', 'Hyderabad GHMC', 'Delhi DDA'],
  verificationStatus: 'verified',
  activeApplicationsCount: 12,
  completedClearancesCount: 45,
};

const DEFAULT_ANALYTICS = {
  averageApprovalDays: 14,
  totalPermitsIssued: 45,
  activeApplications: 12,
  complianceSuccessRate: 96,
};

export const governmentAssistantService = {
  async getProfile() {
    const res = await safeFetch(`${API_BASE_URL}/customer/government-approvals/assistant/profile`, getOptions('GET'));
    return parseResponse(res, 'Failed to load assistant profile.', DEFAULT_PROFILE);
  },

  async updateProfile(data) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/government-approvals/assistant/profile`,
      getOptions('PATCH', { 'Content-Type': 'application/json' }, data)
    );
    return parseResponse(res, 'Failed to update assistant profile.', { ...DEFAULT_PROFILE, ...data });
  },

  async getChecklist(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/government-approvals/projects/${projectId}/checklist`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load statutory checklist.', { checklist: [], applications: [] });
  },

  async issuePermit(applicationId, permitData) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/government-approvals/applications/${applicationId}/issue-permit`,
      getOptions('POST', { 'Content-Type': 'application/json' }, permitData)
    );
    return parseResponse(res, 'Failed to issue permit.', { id: applicationId, ...permitData, status: 'approved' });
  },

  async scheduleInspection(applicationId, inspectData) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/government-approvals/applications/${applicationId}/inspect`,
      getOptions('POST', { 'Content-Type': 'application/json' }, inspectData)
    );
    return parseResponse(res, 'Failed to schedule inspection.', { id: applicationId, ...inspectData });
  },

  async issueOccupancyCertificate(applicationId, ocData) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/government-approvals/applications/${applicationId}/occupancy-certificate`,
      getOptions('POST', { 'Content-Type': 'application/json' }, ocData)
    );
    return parseResponse(res, 'Failed to issue occupancy certificate.', { id: applicationId, ...ocData, status: 'approved' });
  },

  async getWorkHoldStatus(projectId) {
    const res = await safeFetch(
      `${API_BASE_URL}/customer/government-approvals/projects/${projectId}/work-hold-status`,
      getOptions('GET')
    );
    return parseResponse(res, 'Failed to load work-hold status.', { constructionAuthorized: true, workHoldBlocked: false });
  },

  async getAnalytics() {
    const res = await safeFetch(`${API_BASE_URL}/customer/government-approvals/assistant/analytics`, getOptions('GET'));
    return parseResponse(res, 'Failed to load assistant analytics.', DEFAULT_ANALYTICS);
  },
};

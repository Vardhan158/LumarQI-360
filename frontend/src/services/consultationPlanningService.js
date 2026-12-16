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

export const consultationPlanningService = {
  // 060 Site Survey
  async getSiteSurveyReport(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/projects/${projectId}/site-survey`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load site survey report.');
  },

  // 061 Consultation Scheduling
  async scheduleConsultation(payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/consultations`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to schedule consultation.');
  },

  async listConsultations() {
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/consultations`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to list consultations.');
  },

  // 062, 063 Drawings & Structural/MEP Packages
  async listProjectDrawings(projectId, category = '') {
    const qs = category ? `?category=${encodeURIComponent(category)}` : '';
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/projects/${projectId}/drawings${qs}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load project drawings.');
  },

  // 065 Revisions
  async listDrawingRevisions(projectId, title) {
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/projects/${projectId}/drawings/revisions?title=${encodeURIComponent(title)}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load drawing revisions.');
  },

  // 066 RFIs
  async submitRfi(projectId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/projects/${projectId}/rfis`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to submit RFI.');
  },

  async listRfis(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/projects/${projectId}/rfis`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load RFIs.');
  },

  // 067 Comments
  async addDrawingComment(drawingId, commentText) {
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/drawings/${drawingId}/comments`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { commentText })
    );
    return parseResponse(response, 'Failed to add comment.');
  },

  async listComments(drawingId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/drawings/${drawingId}/comments`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load comments.');
  },

  // 068 Request Revision
  async requestDesignRevision(drawingId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/drawings/${drawingId}/request-revision`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to request design revision.');
  },

  // 069, 070, 071 Design Approval
  async approveDesignPackage(drawingId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/drawings/${drawingId}/approve`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to approve design package.');
  },

  async getDesignApprovalHistory(drawingId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/drawings/${drawingId}/approval-history`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load approval history.');
  },

  async getProgressionGates(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/consultation-planning/projects/${projectId}/progression-gates`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to evaluate project progression gates.');
  },
};

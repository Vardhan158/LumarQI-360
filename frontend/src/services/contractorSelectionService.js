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

export const contractorSelectionService = {
  // Discovery
  async listEligibleContractors() {
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-discovery/contractors`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load eligible verified contractors.');
  },

  async compareContractors(candidateUserIds = []) {
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-discovery/contractors/compare`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { candidateUserIds })
    );
    return parseResponse(response, 'Failed to compare contractor candidates.');
  },

  // Customer Operations
  async customerListRequests({ status = '', search = '' } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-selection/project-requests${qs}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load contractor project requests.');
  },

  async customerCreateRequest(payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-selection/project-requests`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Could not create contractor project request.');
  },

  async customerGetRequestDetail(requestId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-selection/project-requests/${requestId}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load project request detail.');
  },

  async customerWithdrawRequest(requestId, reason) {
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-selection/project-requests/${requestId}/withdraw`,
      getOptions('POST', { 'Content-Type': 'application/json' }, reason ? { reason } : {})
    );
    return parseResponse(response, 'Could not withdraw contractor project request.');
  },

  async customerAcceptOffer(requestId, offerId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-selection/project-requests/${requestId}/offers/${offerId}/accept`,
      getOptions('POST', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Could not accept contractor engagement offer.');
  },

  async customerRejectOffer(requestId, offerId, feedback) {
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-selection/project-requests/${requestId}/offers/${offerId}/reject`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { feedback })
    );
    return parseResponse(response, 'Could not reject contractor proposal.');
  },

  async customerListEngagements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-selection/engagements${qs}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load contractor project engagements.');
  },

  async customerGetEngagementDetail(engagementId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-selection/engagements/${engagementId}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load engagement detail.');
  },

  async customerRequestReplacement(engagementId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-selection/engagements/${engagementId}/replacement-requests`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Could not submit contractor replacement request.');
  },

  async customerListNotifications() {
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-selection/notifications`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load notifications.');
  },

  async customerMarkNotificationRead(notificationId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/contractor-selection/notifications/${notificationId}/read`,
      getOptions('PATCH', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to mark notification as read.');
  },

  // Contractor Operations
  async contractorListRequests({ status = '', search = '' } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(
      `${API_BASE_URL}/contractor/selection/project-requests${qs}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load contractor project requests.');
  },

  async contractorGetRequestDetail(requestId) {
    const response = await fetch(
      `${API_BASE_URL}/contractor/selection/project-requests/${requestId}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load request detail.');
  },

  async contractorSubmitOffer(requestId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/contractor/selection/project-requests/${requestId}/offers`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Could not submit contractor proposal.');
  },

  async contractorListEngagements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await fetch(
      `${API_BASE_URL}/contractor/selection/engagements${qs}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load contractor engagements.');
  },

  async contractorListNotifications() {
    const response = await fetch(
      `${API_BASE_URL}/contractor/selection/notifications`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load contractor notifications.');
  },

  async contractorMarkNotificationRead(notificationId) {
    const response = await fetch(
      `${API_BASE_URL}/contractor/selection/notifications/${notificationId}/read`,
      getOptions('PATCH', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to mark notification as read.');
  },
};

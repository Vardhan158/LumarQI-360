const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

function getCsrfTokenFromCookie() {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : '';
}

function getOptions(method = 'GET', customHeaders = {}, body = null) {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase());
  const csrfToken = getCsrfTokenFromCookie();
  const token = typeof localStorage !== 'undefined' ? (localStorage.getItem('auth_token') || localStorage.getItem('token')) : null;
  const headers = {
    ...customHeaders,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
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

export const onboardingService = {
  async getArchitectDashboard() {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/architect/dashboard`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    if (response.status === 401) {
      throw new Error('Your session is no longer valid. Sign out and sign in again.');
    }
    return parseResponse(response, 'Failed to load architect dashboard.');
  },

  async getMyProfile() {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/architect/profile`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load professional profile.');
  },

  async updateMyProfile(payload) {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/architect/profile`,
      getOptions('PUT', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to save professional profile.');
  },

  async submitForVerification() {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/architect/profile/submit`,
      getOptions('POST', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to submit profile for verification.');
  },

  async uploadDocument({ file, category, title, issueDate, expiryDate }) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);
    formData.append('title', title);
    if (issueDate) formData.append('issueDate', issueDate);
    if (expiryDate) formData.append('expiryDate', expiryDate);

    const response = await fetch(
      `${API_BASE_URL}/onboarding/architect/documents`,
      getOptions('POST', {}, formData)
    );
    return parseResponse(response, 'Failed to upload credential document.');
  },

  async deleteDocument(documentId) {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/architect/documents/${documentId}`,
      getOptions('DELETE', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to delete credential document.');
  },

  async fetchDocumentBlob(documentId, { inline = false } = {}) {
    const query = inline ? '?inline=1' : '';
    const response = await fetch(
      `${API_BASE_URL}/onboarding/architect/documents/${documentId}/download${query}`,
      getOptions('GET')
    );
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const err = new Error(data.error || 'Failed to retrieve credential document.');
      err.code = data.code;
      err.status = response.status;
      throw err;
    }
    const blob = await response.blob();
    const contentType = response.headers.get('Content-Type') || blob.type || 'application/octet-stream';
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = /filename="([^"]+)"/.exec(disposition);
    return {
      blob,
      contentType,
      fileName: match?.[1] || 'credential-document',
    };
  },

  async checkEligibility() {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/architect/eligibility`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to evaluate eligibility.');
  },

  async acceptEngagement(payload) {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/architect/engagements/accept`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Cannot accept project engagement.');
  },

  async listNotifications() {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/architect/notifications`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load notifications.');
  },

  async markNotificationRead(notificationId) {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/architect/notifications/${notificationId}/read`,
      getOptions('PATCH', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to mark notification as read.');
  },

  // Admin APIs
  async adminListCredentialQueue({ provider = '', status = '', search = '' } = {}) {
    const params = new URLSearchParams();
    if (provider) params.set('provider', provider);
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${API_BASE_URL}/admin/credential-verifications${qs}`, getOptions('GET', { 'Content-Type': 'application/json' }));
    return parseResponse(response, 'Failed to load centralized credential queue.');
  },

  async adminDecideProviderCredential(provider, userId, payload) {
    const response = await fetch(`${API_BASE_URL}/admin/credential-verifications/${provider}/${userId}/decision`, getOptions('POST', { 'Content-Type': 'application/json' }, payload));
    return parseResponse(response, 'Failed to record provider credential decision.');
  },

  async adminRequestProviderDocuments(provider, userId, message) {
    const response = await fetch(`${API_BASE_URL}/admin/credential-verifications/${provider}/${userId}/request-documents`, getOptions('POST', { 'Content-Type': 'application/json' }, { message }));
    return parseResponse(response, 'Failed to request additional credentials.');
  },

  async adminActivateProvider(provider, userId) {
    const response = await fetch(`${API_BASE_URL}/admin/credential-verifications/${provider}/${userId}/activate`, getOptions('POST', { 'Content-Type': 'application/json' }, {}));
    return parseResponse(response, 'Failed to activate provider account.');
  },

  async adminListVerifications({ status = '', search = '' } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(
      `${API_BASE_URL}/onboarding/admin/architect-verifications${qs}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to list architect verification requests.');
  },

  async adminGetVerificationDetail(architectUserId) {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/admin/architect-verifications/${architectUserId}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load architect verification detail.');
  },

  async adminStartReview(architectUserId) {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/admin/architect-verifications/${architectUserId}/start-review`,
      getOptions('POST', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to start verification review.');
  },

  async adminDecideVerification(architectUserId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/admin/architect-verifications/${architectUserId}/decision`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to record verification decision.');
  },

  async adminGetEligibilityPolicy() {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/admin/eligibility-policy`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load eligibility policy.');
  },

  async adminUpdateEligibilityPolicy(payload) {
    const response = await fetch(
      `${API_BASE_URL}/onboarding/admin/eligibility-policy`,
      getOptions('PUT', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to update eligibility policy.');
  },
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';
const TOKEN_KEY = 'build360_auth_token';

function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function jsonHeaders() {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function authOnlyHeaders() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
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
    const response = await fetch(`${API_BASE_URL}/architect/dashboard`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load architect dashboard.');
  },

  async getMyProfile() {
    const response = await fetch(`${API_BASE_URL}/architect/profile`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load professional profile.');
  },

  async updateMyProfile(payload) {
    const response = await fetch(`${API_BASE_URL}/architect/profile`, {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse(response, 'Failed to save professional profile.');
  },

  async submitForVerification() {
    const response = await fetch(`${API_BASE_URL}/architect/profile/submit`, {
      method: 'POST',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to submit profile for verification.');
  },

  async uploadDocument({ file, category, title, issueDate, expiryDate }) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);
    formData.append('title', title);
    if (issueDate) formData.append('issueDate', issueDate);
    if (expiryDate) formData.append('expiryDate', expiryDate);

    const response = await fetch(`${API_BASE_URL}/architect/documents`, {
      method: 'POST',
      headers: authOnlyHeaders(),
      body: formData,
    });
    return parseResponse(response, 'Failed to upload credential document.');
  },

  async deleteDocument(documentId) {
    const response = await fetch(`${API_BASE_URL}/architect/documents/${documentId}`, {
      method: 'DELETE',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to delete credential document.');
  },

  async fetchDocumentBlob(documentId, { inline = false } = {}) {
    const query = inline ? '?inline=1' : '';
    const response = await fetch(
      `${API_BASE_URL}/architect/documents/${documentId}/download${query}`,
      {
        method: 'GET',
        headers: authOnlyHeaders(),
      }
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
    const response = await fetch(`${API_BASE_URL}/architect/eligibility`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to evaluate eligibility.');
  },

  async acceptEngagement(payload) {
    const response = await fetch(`${API_BASE_URL}/architect/engagements/accept`, {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse(response, 'Cannot accept project engagement.');
  },

  async listNotifications() {
    const response = await fetch(`${API_BASE_URL}/architect/notifications`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load notifications.');
  },

  async markNotificationRead(notificationId) {
    const response = await fetch(`${API_BASE_URL}/architect/notifications/${notificationId}/read`, {
      method: 'PATCH',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to mark notification as read.');
  },

  // Admin APIs
  async adminListVerifications({ status = '', search = '' } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${API_BASE_URL}/admin/architect-verifications${qs}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to list architect verification requests.');
  },

  async adminGetVerificationDetail(architectUserId) {
    const response = await fetch(
      `${API_BASE_URL}/admin/architect-verifications/${architectUserId}`,
      {
        method: 'GET',
        headers: jsonHeaders(),
      }
    );
    return parseResponse(response, 'Failed to load architect verification detail.');
  },

  async adminStartReview(architectUserId) {
    const response = await fetch(
      `${API_BASE_URL}/admin/architect-verifications/${architectUserId}/start-review`,
      {
        method: 'POST',
        headers: jsonHeaders(),
      }
    );
    return parseResponse(response, 'Failed to start verification review.');
  },

  async adminDecideVerification(architectUserId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/admin/architect-verifications/${architectUserId}/decision`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      }
    );
    return parseResponse(response, 'Failed to record verification decision.');
  },

  async adminGetEligibilityPolicy() {
    const response = await fetch(`${API_BASE_URL}/admin/eligibility-policy`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load eligibility policy.');
  },

  async adminUpdateEligibilityPolicy(payload) {
    const response = await fetch(`${API_BASE_URL}/admin/eligibility-policy`, {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse(response, 'Failed to update eligibility policy.');
  },
};

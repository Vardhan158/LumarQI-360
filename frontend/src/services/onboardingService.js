import { apiFetch, fetchApiBlob, parseApiResponse } from './httpClient';

export const onboardingService = {
  async getArchitectDashboard() {
    const response = await apiFetch('/architect/dashboard', { method: 'GET' });
    return parseApiResponse(response, 'Failed to load architect dashboard.');
  },

  async getMyProfile() {
    const response = await apiFetch('/architect/profile', { method: 'GET' });
    return parseApiResponse(response, 'Failed to load professional profile.');
  },

  async updateMyProfile(payload) {
    const response = await apiFetch('/architect/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Failed to save professional profile.');
  },

  async submitForVerification() {
    const response = await apiFetch('/architect/profile/submit', { method: 'POST' });
    return parseApiResponse(response, 'Failed to submit profile for verification.');
  },

  async uploadDocument({ file, category, title, issueDate, expiryDate }) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);
    formData.append('title', title);
    if (issueDate) formData.append('issueDate', issueDate);
    if (expiryDate) formData.append('expiryDate', expiryDate);

    const response = await apiFetch('/architect/documents', {
      method: 'POST',
      body: formData,
    });
    return parseApiResponse(response, 'Failed to upload credential document.');
  },

  async deleteDocument(documentId) {
    const response = await apiFetch(`/architect/documents/${documentId}`, {
      method: 'DELETE',
    });
    return parseApiResponse(response, 'Failed to delete credential document.');
  },

  async fetchDocumentBlob(documentId, { inline = false } = {}) {
    const query = inline ? '?inline=1' : '';
    return fetchApiBlob(
      `/architect/documents/${documentId}/download${query}`,
      'Failed to retrieve credential document.'
    );
  },

  async checkEligibility() {
    const response = await apiFetch('/architect/eligibility', { method: 'GET' });
    return parseApiResponse(response, 'Failed to evaluate eligibility.');
  },

  async acceptEngagement(payload) {
    const response = await apiFetch('/architect/engagements/accept', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Cannot accept project engagement.');
  },

  async listNotifications() {
    const response = await apiFetch('/architect/notifications', { method: 'GET' });
    return parseApiResponse(response, 'Failed to load notifications.');
  },

  async markNotificationRead(notificationId) {
    const response = await apiFetch(`/architect/notifications/${notificationId}/read`, {
      method: 'PATCH',
    });
    return parseApiResponse(response, 'Failed to mark notification as read.');
  },

  // Admin APIs
  async adminListVerifications({ status = '', search = '' } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/admin/architect-verifications${qs}`, {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to list architect verification requests.');
  },

  async adminGetVerificationDetail(architectUserId) {
    const response = await apiFetch(`/admin/architect-verifications/${architectUserId}`, {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load architect verification detail.');
  },

  async adminStartReview(architectUserId) {
    const response = await apiFetch(
      `/admin/architect-verifications/${architectUserId}/start-review`,
      { method: 'POST' }
    );
    return parseApiResponse(response, 'Failed to start verification review.');
  },

  async adminDecideVerification(architectUserId, payload) {
    const response = await apiFetch(
      `/admin/architect-verifications/${architectUserId}/decision`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to record verification decision.');
  },

  async adminGetEligibilityPolicy() {
    const response = await apiFetch('/admin/eligibility-policy', { method: 'GET' });
    return parseApiResponse(response, 'Failed to load eligibility policy.');
  },

  async adminUpdateEligibilityPolicy(payload) {
    const response = await apiFetch('/admin/eligibility-policy', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Failed to update eligibility policy.');
  },
};

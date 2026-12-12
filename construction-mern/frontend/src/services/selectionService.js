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

export const selectionService = {
  // Discovery & Attachments
  async listEligibleArchitects() {
    const response = await fetch(`${API_BASE_URL}/architect-selection/eligible-architects`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load eligible verified architects.');
  },

  async fetchRequestAttachmentBlob(requestId, attachmentId, { inline = false } = {}) {
    const query = inline ? '?inline=1' : '';
    const response = await fetch(
      `${API_BASE_URL}/architect-selection/requests/${requestId}/attachments/${attachmentId}/download${query}`,
      {
        method: 'GET',
        headers: authOnlyHeaders(),
      }
    );
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const err = new Error(data.error || 'Failed to retrieve attachment.');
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
      fileName: match?.[1] || 'request-attachment',
    };
  },

  // Architect Endpoints
  async architectListRequests({ status = '', search = '' } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${API_BASE_URL}/architect/project-requests${qs}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load architect project requests.');
  },

  async architectGetRequestDetail(requestId) {
    const response = await fetch(`${API_BASE_URL}/architect/project-requests/${requestId}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load project request detail.');
  },

  async architectAcceptRequest(requestId, note) {
    const response = await fetch(`${API_BASE_URL}/architect/project-requests/${requestId}/accept`, {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify(note ? { note } : {}),
    });
    return parseResponse(response, 'Could not accept project request.');
  },

  async architectDeclineRequest(requestId, reason) {
    const response = await fetch(`${API_BASE_URL}/architect/project-requests/${requestId}/decline`, {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ reason }),
    });
    return parseResponse(response, 'Could not decline project request.');
  },

  async architectSubmitOffer(requestId, payload) {
    const response = await fetch(`${API_BASE_URL}/architect/project-requests/${requestId}/offers`, {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse(response, 'Could not submit engagement offer.');
  },

  async architectWithdrawOffer(requestId, offerId, reason) {
    const response = await fetch(
      `${API_BASE_URL}/architect/project-requests/${requestId}/offers/${offerId}/withdraw`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(reason ? { reason } : {}),
      }
    );
    return parseResponse(response, 'Could not withdraw engagement offer.');
  },

  async architectListEngagements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await fetch(`${API_BASE_URL}/architect/engagements${qs}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load architect project engagements.');
  },

  async architectGetEngagementDetail(engagementId) {
    const response = await fetch(`${API_BASE_URL}/architect/engagements/${engagementId}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load project engagement detail.');
  },

  async architectListReplacementAssignments(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await fetch(`${API_BASE_URL}/architect/replacement-assignments${qs}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load replacement assignment invitations.');
  },

  async architectAcceptReplacementAssignment(replacementRequestId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/architect/replacement-assignments/${replacementRequestId}/accept`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      }
    );
    return parseResponse(response, 'Failed to accept replacement engagement terms.');
  },

  async architectDeclineReplacementAssignment(replacementRequestId, reason) {
    const response = await fetch(
      `${API_BASE_URL}/architect/replacement-assignments/${replacementRequestId}/decline`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ reason }),
      }
    );
    return parseResponse(response, 'Failed to decline replacement assignment.');
  },

  async architectListSelectionNotifications() {
    const response = await fetch(`${API_BASE_URL}/architect/selection-notifications`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load selection notifications.');
  },

  async architectMarkSelectionNotificationRead(notificationId) {
    const response = await fetch(
      `${API_BASE_URL}/architect/selection-notifications/${notificationId}/read`,
      {
        method: 'PATCH',
        headers: jsonHeaders(),
      }
    );
    return parseResponse(response, 'Failed to mark notification as read.');
  },

  // Checkpoint 5: Canonical Project Requirements Review (via ProjectBriefReadPort)
  async architectGetRequirementsReview(tenantId, projectId) {
    const response = await fetch(
      `${API_BASE_URL}/architect/tenants/${encodeURIComponent(tenantId)}/projects/${encodeURIComponent(projectId)}/requirements-review`,
      {
        method: 'GET',
        headers: jsonHeaders(),
      }
    );
    return parseResponse(response, 'Failed to load canonical project requirements review.');
  },

  async architectCreateRequirementsObservation(tenantId, projectId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/architect/tenants/${encodeURIComponent(tenantId)}/projects/${encodeURIComponent(projectId)}/requirements-review/observations`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      }
    );
    return parseResponse(response, 'Failed to record requirements review observation.');
  },

  async architectFetchBriefSupportingDocumentBlob(
    tenantId,
    projectId,
    documentId,
    { inline = false } = {}
  ) {
    const query = inline ? '?inline=1' : '';
    const response = await fetch(
      `${API_BASE_URL}/architect/tenants/${encodeURIComponent(tenantId)}/projects/${encodeURIComponent(projectId)}/requirements-review/documents/${encodeURIComponent(documentId)}/download${query}`,
      {
        method: 'GET',
        headers: authOnlyHeaders(),
      }
    );
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const err = new Error(data.error || 'Failed to retrieve supporting document.');
      err.code = data.code;
      err.status = response.status;
      throw err;
    }
    const blob = await response.blob();
    const contentType =
      response.headers.get('Content-Type') || blob.type || 'application/octet-stream';
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = /filename="([^"]+)"/.exec(disposition);
    return {
      blob,
      contentType,
      fileName: match?.[1] || 'supporting-document',
    };
  },

  // Customer Endpoints
  async customerListRequests({ status = '', search = '' } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(`${API_BASE_URL}/customer/project-requests${qs}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load your project requests.');
  },

  async customerCreateRequest(payload) {
    const response = await fetch(`${API_BASE_URL}/customer/project-requests`, {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse(response, 'Could not create project request.');
  },

  async customerGetRequestDetail(requestId) {
    const response = await fetch(`${API_BASE_URL}/customer/project-requests/${requestId}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load project request detail.');
  },

  async customerUploadAttachment(requestId, { file, title }) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    const response = await fetch(
      `${API_BASE_URL}/customer/project-requests/${requestId}/attachments`,
      {
        method: 'POST',
        headers: authOnlyHeaders(),
        body: formData,
      }
    );
    return parseResponse(response, 'Failed to upload project request attachment.');
  },

  async customerWithdrawRequest(requestId, reason) {
    const response = await fetch(
      `${API_BASE_URL}/customer/project-requests/${requestId}/withdraw`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(reason ? { reason } : {}),
      }
    );
    return parseResponse(response, 'Could not withdraw project request.');
  },

  async customerAcceptOffer(requestId, offerId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/project-requests/${requestId}/offers/${offerId}/accept`,
      {
        method: 'POST',
        headers: jsonHeaders(),
      }
    );
    return parseResponse(response, 'Could not accept engagement offer.');
  },

  async customerRejectOffer(requestId, offerId, feedback) {
    const response = await fetch(
      `${API_BASE_URL}/customer/project-requests/${requestId}/offers/${offerId}/reject`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ feedback }),
      }
    );
    return parseResponse(response, 'Could not reject engagement offer.');
  },

  async customerRequestOfferRevision(requestId, offerId, feedback) {
    const response = await fetch(
      `${API_BASE_URL}/customer/project-requests/${requestId}/offers/${offerId}/request-revision`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ feedback }),
      }
    );
    return parseResponse(response, 'Could not request offer revision.');
  },

  async customerListEngagements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await fetch(`${API_BASE_URL}/customer/engagements${qs}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load your project engagements.');
  },

  async customerGetEngagementDetail(engagementId) {
    const response = await fetch(`${API_BASE_URL}/customer/engagements/${engagementId}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load engagement detail.');
  },

  async customerRequestReplacement(engagementId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/engagements/${engagementId}/replacement-requests`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      }
    );
    return parseResponse(response, 'Could not submit replacement or termination request.');
  },

  async customerReconcileBrief(requestId, customerProjectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/project-requests/${encodeURIComponent(requestId)}/reconcile-brief`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ customerProjectId }),
      }
    );
    return parseResponse(response, 'Could not reconcile project request with canonical R01 brief.');
  },

  async customerListEngagementObservations(engagementId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/engagements/${encodeURIComponent(engagementId)}/requirements-observations`,
      {
        method: 'GET',
        headers: jsonHeaders(),
      }
    );
    return parseResponse(response, 'Failed to load requirements review observations.');
  },

  async customerRespondToClarification(engagementId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/engagements/${encodeURIComponent(engagementId)}/requirements-clarifications`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      }
    );
    return parseResponse(response, 'Could not submit clarification response and revision.');
  },

  async customerListNotifications() {
    const response = await fetch(`${API_BASE_URL}/customer/notifications`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load notifications.');
  },

  async customerMarkNotificationRead(notificationId) {
    const response = await fetch(`${API_BASE_URL}/customer/notifications/${notificationId}/read`, {
      method: 'PATCH',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to mark notification as read.');
  },

  // Admin Endpoints
  async adminListEngagements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await fetch(`${API_BASE_URL}/admin/engagements${qs}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to list engagements.');
  },

  async adminListReplacements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await fetch(`${API_BASE_URL}/admin/engagement-replacements${qs}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to list replacement requests.');
  },

  async adminRequestReplacement(engagementId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/admin/engagements/${engagementId}/replacement-requests`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      }
    );
    return parseResponse(response, 'Failed to create replacement request.');
  },

  async adminDecideReplacement(replacementRequestId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/admin/engagement-replacements/${replacementRequestId}/decision`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      }
    );
    return parseResponse(response, 'Failed to process replacement decision.');
  },
};

import { apiFetch, fetchApiBlob, parseApiResponse } from './httpClient';

export const selectionService = {
  // Discovery & Attachments
  async listEligibleArchitects() {
    const response = await apiFetch('/architect-selection/eligible-architects', {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load eligible verified architects.');
  },

  async compareArchitects(candidateUserIds = []) {
    const response = await apiFetch('/customer/architect-discovery/architects/compare', {
      method: 'POST',
      body: JSON.stringify({ candidateUserIds }),
    });
    return parseApiResponse(response, 'Failed to compare architect candidates.');
  },

  async fetchRequestAttachmentBlob(requestId, attachmentId, { inline = false } = {}) {
    const query = inline ? '?inline=1' : '';
    return fetchApiBlob(
      `/architect-selection/requests/${requestId}/attachments/${attachmentId}/download${query}`,
      'Failed to retrieve attachment.'
    );
  },

  // Architect Endpoints
  async architectListRequests({ status = '', search = '' } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/architect/project-requests${qs}`, { method: 'GET' });
    return parseApiResponse(response, 'Failed to load architect project requests.');
  },

  async architectGetRequestDetail(requestId) {
    const response = await apiFetch(`/architect/project-requests/${requestId}`, {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load project request detail.');
  },

  async architectAcceptRequest(requestId, note) {
    const response = await apiFetch(`/architect/project-requests/${requestId}/accept`, {
      method: 'POST',
      body: JSON.stringify(note ? { note } : {}),
    });
    return parseApiResponse(response, 'Could not accept project request.');
  },

  async architectDeclineRequest(requestId, reason) {
    const response = await apiFetch(`/architect/project-requests/${requestId}/decline`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    return parseApiResponse(response, 'Could not decline project request.');
  },

  async architectSubmitOffer(requestId, payload) {
    const response = await apiFetch(`/architect/project-requests/${requestId}/offers`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Could not submit engagement offer.');
  },

  async architectWithdrawOffer(requestId, offerId, reason) {
    const response = await apiFetch(
      `/architect/project-requests/${requestId}/offers/${offerId}/withdraw`,
      {
        method: 'POST',
        body: JSON.stringify(reason ? { reason } : {}),
      }
    );
    return parseApiResponse(response, 'Could not withdraw engagement offer.');
  },

  async architectListEngagements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await apiFetch(`/architect/engagements${qs}`, { method: 'GET' });
    return parseApiResponse(response, 'Failed to load architect project engagements.');
  },

  async architectGetEngagementDetail(engagementId) {
    const response = await apiFetch(`/architect/engagements/${engagementId}`, {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load project engagement detail.');
  },

  async architectListReplacementAssignments(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await apiFetch(`/architect/replacement-assignments${qs}`, {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load replacement assignment invitations.');
  },

  async architectAcceptReplacementAssignment(replacementRequestId, payload) {
    const response = await apiFetch(
      `/architect/replacement-assignments/${replacementRequestId}/accept`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to accept replacement engagement terms.');
  },

  async architectDeclineReplacementAssignment(replacementRequestId, reason) {
    const response = await apiFetch(
      `/architect/replacement-assignments/${replacementRequestId}/decline`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
    return parseApiResponse(response, 'Failed to decline replacement assignment.');
  },

  async architectListSelectionNotifications() {
    const response = await apiFetch('/architect/selection-notifications', { method: 'GET' });
    return parseApiResponse(response, 'Failed to load selection notifications.');
  },

  async architectMarkSelectionNotificationRead(notificationId) {
    const response = await apiFetch(
      `/architect/selection-notifications/${notificationId}/read`,
      { method: 'PATCH' }
    );
    return parseApiResponse(response, 'Failed to mark notification as read.');
  },

  // Checkpoint 5: Canonical Project Requirements Review (via ProjectBriefReadPort)
  async architectGetRequirementsReview(tenantId, projectId) {
    const response = await apiFetch(
      `/architect/tenants/${encodeURIComponent(tenantId)}/projects/${encodeURIComponent(projectId)}/requirements-review`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load canonical project requirements review.');
  },

  async architectCreateRequirementsObservation(tenantId, projectId, payload) {
    const response = await apiFetch(
      `/architect/tenants/${encodeURIComponent(tenantId)}/projects/${encodeURIComponent(projectId)}/requirements-review/observations`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to record requirements review observation.');
  },

  async architectFetchBriefSupportingDocumentBlob(
    tenantId,
    projectId,
    documentId,
    { inline = false } = {}
  ) {
    const query = inline ? '?inline=1' : '';
    return fetchApiBlob(
      `/architect/tenants/${encodeURIComponent(tenantId)}/projects/${encodeURIComponent(projectId)}/requirements-review/documents/${encodeURIComponent(documentId)}/download${query}`,
      'Failed to retrieve supporting document.'
    );
  },

  // Customer Endpoints
  async customerListRequests({ status = '', search = '' } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/customer/project-requests${qs}`, { method: 'GET' });
    return parseApiResponse(response, 'Failed to load your project requests.');
  },

  async customerCreateRequest(payload) {
    const response = await apiFetch('/customer/project-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Could not create project request.');
  },

  async customerGetRequestDetail(requestId) {
    const response = await apiFetch(`/customer/project-requests/${requestId}`, {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load project request detail.');
  },

  async customerUploadAttachment(requestId, { file, title }) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    const response = await apiFetch(`/customer/project-requests/${requestId}/attachments`, {
      method: 'POST',
      body: formData,
    });
    return parseApiResponse(response, 'Failed to upload project request attachment.');
  },

  async customerWithdrawRequest(requestId, reason) {
    const response = await apiFetch(`/customer/project-requests/${requestId}/withdraw`, {
      method: 'POST',
      body: JSON.stringify(reason ? { reason } : {}),
    });
    return parseApiResponse(response, 'Could not withdraw project request.');
  },

  async customerAcceptOffer(requestId, offerId) {
    const response = await apiFetch(
      `/customer/project-requests/${requestId}/offers/${offerId}/accept`,
      { method: 'POST' }
    );
    return parseApiResponse(response, 'Could not accept engagement offer.');
  },

  async customerRejectOffer(requestId, offerId, feedback) {
    const response = await apiFetch(
      `/customer/project-requests/${requestId}/offers/${offerId}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ feedback }),
      }
    );
    return parseApiResponse(response, 'Could not reject engagement offer.');
  },

  async customerRequestOfferRevision(requestId, offerId, feedback) {
    const response = await apiFetch(
      `/customer/project-requests/${requestId}/offers/${offerId}/request-revision`,
      {
        method: 'POST',
        body: JSON.stringify({ feedback }),
      }
    );
    return parseApiResponse(response, 'Could not request offer revision.');
  },

  async customerListEngagements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await apiFetch(`/customer/engagements${qs}`, { method: 'GET' });
    return parseApiResponse(response, 'Failed to load your project engagements.');
  },

  async customerGetEngagementDetail(engagementId) {
    const response = await apiFetch(`/customer/engagements/${engagementId}`, {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load engagement detail.');
  },

  async customerRequestReplacement(engagementId, payload) {
    const response = await apiFetch(
      `/customer/engagements/${engagementId}/replacement-requests`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Could not submit replacement or termination request.');
  },

  async customerReconcileBrief(requestId, customerProjectId) {
    const response = await apiFetch(
      `/customer/project-requests/${encodeURIComponent(requestId)}/reconcile-brief`,
      {
        method: 'POST',
        body: JSON.stringify({ customerProjectId }),
      }
    );
    return parseApiResponse(
      response,
      'Could not reconcile project request with canonical R01 brief.'
    );
  },

  async customerListEngagementObservations(engagementId) {
    const response = await apiFetch(
      `/customer/engagements/${encodeURIComponent(engagementId)}/requirements-observations`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load requirements review observations.');
  },

  async customerRespondToClarification(engagementId, payload) {
    const response = await apiFetch(
      `/customer/engagements/${encodeURIComponent(engagementId)}/requirements-clarifications`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Could not submit clarification response and revision.');
  },

  async customerListNotifications() {
    const response = await apiFetch('/customer/notifications', { method: 'GET' });
    return parseApiResponse(response, 'Failed to load notifications.');
  },

  async customerMarkNotificationRead(notificationId) {
    const response = await apiFetch(`/customer/notifications/${notificationId}/read`, {
      method: 'PATCH',
    });
    return parseApiResponse(response, 'Failed to mark notification as read.');
  },

  // Admin Endpoints
  async adminListEngagements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await apiFetch(`/admin/engagements${qs}`, { method: 'GET' });
    return parseApiResponse(response, 'Failed to list engagements.');
  },

  async adminListReplacements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await apiFetch(`/admin/engagement-replacements${qs}`, { method: 'GET' });
    return parseApiResponse(response, 'Failed to list replacement requests.');
  },

  async adminRequestReplacement(engagementId, payload) {
    const response = await apiFetch(`/admin/engagements/${engagementId}/replacement-requests`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Failed to create replacement request.');
  },

  async adminDecideReplacement(replacementRequestId, payload) {
    const response = await apiFetch(
      `/admin/engagement-replacements/${replacementRequestId}/decision`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to process replacement decision.');
  },
};

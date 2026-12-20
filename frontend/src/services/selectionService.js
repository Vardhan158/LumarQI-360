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

export const selectionService = {
  // Discovery & Attachments
  async listEligibleArchitects() {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-discovery/eligible-architects`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load eligible verified architects.');
  },

  async compareArchitects(candidateUserIds = []) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-discovery/architects/compare`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { candidateUserIds })
    );
    return parseResponse(response, 'Failed to compare architect candidates.');
  },

  async fetchRequestAttachmentBlob(requestId, attachmentId, { inline = false } = {}) {
    const query = inline ? '?inline=1' : '';
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/requests/${requestId}/attachments/${attachmentId}/download${query}`,
      getOptions('GET')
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
    const response = await fetch(
      `${API_BASE_URL}/architect/selection/project-requests${qs}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load architect project requests.');
  },

  async architectGetRequestDetail(requestId) {
    const response = await fetch(
      `${API_BASE_URL}/architect/selection/project-requests/${requestId}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load project request detail.');
  },

  async architectAcceptRequest(requestId, note) {
    const response = await fetch(
      `${API_BASE_URL}/architect/selection/project-requests/${requestId}/accept`,
      getOptions('POST', { 'Content-Type': 'application/json' }, note ? { note } : {})
    );
    return parseResponse(response, 'Could not accept project request.');
  },

  async architectDeclineRequest(requestId, reason) {
    const response = await fetch(
      `${API_BASE_URL}/architect/selection/project-requests/${requestId}/decline`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { reason })
    );
    return parseResponse(response, 'Could not decline project request.');
  },

  async architectSubmitOffer(requestId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/architect/selection/project-requests/${requestId}/offers`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Could not submit engagement offer.');
  },

  async architectWithdrawOffer(requestId, offerId, reason) {
    const response = await fetch(
      `${API_BASE_URL}/architect/selection/project-requests/${requestId}/offers/${offerId}/withdraw`,
      getOptions('POST', { 'Content-Type': 'application/json' }, reason ? { reason } : {})
    );
    return parseResponse(response, 'Could not withdraw engagement offer.');
  },

  async architectListEngagements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await fetch(
      `${API_BASE_URL}/architect/selection/engagements${qs}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load architect project engagements.');
  },

  async architectGetEngagementDetail(engagementId) {
    const response = await fetch(
      `${API_BASE_URL}/architect/selection/engagements/${engagementId}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load project engagement detail.');
  },

  async architectListSelectionNotifications() {
    const response = await fetch(
      `${API_BASE_URL}/architect/selection/selection-notifications`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load selection notifications.');
  },

  async architectMarkSelectionNotificationRead(notificationId) {
    const response = await fetch(
      `${API_BASE_URL}/architect/selection/selection-notifications/${notificationId}/read`,
      getOptions('PATCH', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to mark notification as read.');
  },

  async architectListReplacementAssignments() {
    return { items: [] };
  },

  // Customer Endpoints
  async customerListRequests({ status = '', search = '' } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/project-requests${qs}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load your project requests.');
  },

  async customerCreateRequest(payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/project-requests`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Could not create project request.');
  },

  async customerGetRequestDetail(requestId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/project-requests/${requestId}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load project request detail.');
  },

  async customerUploadAttachment(requestId, { file, title }) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/project-requests/${requestId}/attachments`,
      getOptions('POST', {}, formData)
    );
    return parseResponse(response, 'Failed to upload project request attachment.');
  },

  async customerWithdrawRequest(requestId, reason) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/project-requests/${requestId}/withdraw`,
      getOptions('POST', { 'Content-Type': 'application/json' }, reason ? { reason } : {})
    );
    return parseResponse(response, 'Could not withdraw project request.');
  },

  async customerAcceptOffer(requestId, offerId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/project-requests/${requestId}/offers/${offerId}/accept`,
      getOptions('POST', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Could not accept engagement offer.');
  },

  async customerRejectOffer(requestId, offerId, feedback) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/project-requests/${requestId}/offers/${offerId}/reject`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { feedback })
    );
    return parseResponse(response, 'Could not reject engagement offer.');
  },

  async customerRequestOfferRevision(requestId, offerId, feedback) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/project-requests/${requestId}/offers/${offerId}/request-revision`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { feedback })
    );
    return parseResponse(response, 'Could not request offer revision.');
  },

  async customerListEngagements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/engagements${qs}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load your project engagements.');
  },

  async customerGetEngagementDetail(engagementId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/engagements/${engagementId}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load engagement detail.');
  },

  async customerRequestReplacement(engagementId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/engagements/${engagementId}/replacement-requests`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Could not submit replacement or termination request.');
  },

  async customerListNotifications() {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/notifications`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to load notifications.');
  },

  async customerMarkNotificationRead(notificationId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/notifications/${notificationId}/read`,
      getOptions('PATCH', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to mark notification as read.');
  },

  // Admin Endpoints
  async adminListEngagements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await fetch(
      `${API_BASE_URL}/admin/selection/engagements${qs}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to list engagements.');
  },

  async adminListReplacements(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await fetch(
      `${API_BASE_URL}/admin/selection/engagement-replacements${qs}`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to list replacement requests.');
  },

  async adminRequestReplacement(engagementId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/admin/selection/engagements/${engagementId}/replacement-requests`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to create replacement request.');
  },

  async adminDecideReplacement(replacementRequestId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/admin/selection/engagement-replacements/${replacementRequestId}/decision`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to process replacement decision.');
  },

  // Checkpoint 19 & 20: Project Closure, Records, Fee Milestones & Warranty Queries
  async architectSubmitServiceCompletion(engagementId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/architect/selection/engagements/${engagementId}/submit-completion`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to submit service completion.');
  },

  async architectRespondWarrantyQuery(engagementId, queryId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/architect/selection/engagements/${engagementId}/warranty-queries/${queryId}/respond`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to respond to warranty query.');
  },

  async getClosureReadiness(engagementId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/engagements/${engagementId}/closure-readiness`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to fetch engagement closure readiness.');
  },

  async confirmClosure(engagementId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/engagements/${engagementId}/confirm-closure`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to confirm engagement closure.');
  },

  async updateFeeMilestone(engagementId, milestoneId, status) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/engagements/${engagementId}/fee-milestones/${milestoneId}`,
      getOptions('PATCH', { 'Content-Type': 'application/json' }, { status })
    );
    return parseResponse(response, 'Failed to update fee milestone status.');
  },

  async submitWarrantyQuery(engagementId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/engagements/${engagementId}/warranty-queries`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to submit warranty query.');
  },

  async listWarrantyQueries(engagementId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/engagements/${engagementId}/warranty-queries`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to list warranty queries.');
  },

  async getArchivedRecords(engagementId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/architect-selection/engagements/${engagementId}/archived-records`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to fetch archived project records.');
  },

  async adminVerifyBackupRecovery() {
    const response = await fetch(
      `${API_BASE_URL}/admin/selection/backup-recovery/verify`,
      getOptions('POST', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to verify backup recovery status.');
  },

  async adminListCustomers() {
    const response = await fetch(
      `${API_BASE_URL}/admin/customers`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to list registered customers.');
  },

  async adminListArchitects() {
    const response = await fetch(
      `${API_BASE_URL}/admin/architects`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to list architects.');
  },

  async adminInviteArchitect(payload) {
    const response = await fetch(
      `${API_BASE_URL}/admin/architects/invite`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to invite architect.');
  },

  async adminVerifyArchitect(architectUserId, status) {
    const response = await fetch(
      `${API_BASE_URL}/admin/architects/${architectUserId}/verify`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { status })
    );
    return parseResponse(response, 'Failed to update architect verification status.');
  },

  async adminUpdateArchitect(architectUserId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/admin/architects/${architectUserId}`,
      getOptions('PUT', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to update architect profile.');
  },

  async adminDownloadArchitectDocument(architectUserId, documentId) {
    const response = await fetch(
      `${API_BASE_URL}/admin/architects/${architectUserId}/documents/${documentId}/download`,
      getOptions('GET')
    );
    return parseResponse(response, 'Failed to download credential document.');
  },

  async adminListContractors() {
    const response = await fetch(
      `${API_BASE_URL}/admin/contractors`,
      getOptions('GET', { 'Content-Type': 'application/json' })
    );
    return parseResponse(response, 'Failed to list contractors.');
  },

  async adminInviteContractor(payload) {
    const response = await fetch(
      `${API_BASE_URL}/admin/contractors/invite`,
      getOptions('POST', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to invite contractor.');
  },

  async adminVerifyContractor(contractorUserId, status, reason = '') {
    const response = await fetch(
      `${API_BASE_URL}/admin/contractors/${contractorUserId}/verify`,
      getOptions('POST', { 'Content-Type': 'application/json' }, { status, reason, rejectionReason: reason })
    );
    return parseResponse(response, 'Failed to update contractor verification status.');
  },

  async adminUpdateContractor(contractorUserId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/admin/contractors/${contractorUserId}`,
      getOptions('PUT', { 'Content-Type': 'application/json' }, payload)
    );
    return parseResponse(response, 'Failed to update contractor profile.');
  },
};

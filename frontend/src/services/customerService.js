import { apiFetch, fetchApiBlob, parseApiResponse } from './httpClient';

function normalizeProject(proj) {
  if (!proj || typeof proj !== 'object') return proj;
  const resolvedId = proj.id || (proj._id ? String(proj._id) : undefined);
  return resolvedId ? { ...proj, id: resolvedId } : proj;
}

function normalizeProjectResponse(res) {
  if (!res || !res.data) return res;
  if (Array.isArray(res.data)) {
    return { ...res, data: res.data.map(normalizeProject) };
  }
  return { ...res, data: normalizeProject(res.data) };
}

function makeIdempotencyKey(prefix = 'r01-ui') {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}-${raw}`;
}

async function requestCustomer(endpoint, options = {}, fallback = 'Customer API request failed.') {
  const response = await apiFetch(`/customer${endpoint}`, options);
  return parseApiResponse(response, fallback);
}

export const customerService = {
  async getProjectConfig() {
    return requestCustomer('/project-config', { method: 'GET' }, 'Failed to load project configuration.');
  },

  async getOwnershipDocumentConfig() {
    return requestCustomer(
      '/ownership-document-config',
      { method: 'GET' },
      'Failed to load ownership document configuration.'
    );
  },

  async getProjects() {
    const parsed = await requestCustomer('/projects', { method: 'GET' }, 'Failed to load customer projects.');
    return normalizeProjectResponse(parsed);
  },

  async listProjects() {
    return this.getProjects();
  },

  async getPendingApprovals() {
    return requestCustomer('/approvals', { method: 'GET' }, 'Failed to load pending approvals.');
  },

  async getFinancialSummary() {
    return requestCustomer('/financial-summary', { method: 'GET' }, 'Failed to load financial summary.');
  },

  async getProject(projectId) {
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}`,
      { method: 'GET' },
      'Failed to load customer project.'
    );
    return normalizeProjectResponse(parsed);
  },

  async createProject(projectData, idempotencyKey) {
    const parsed = await requestCustomer(
      '/projects',
      {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey || makeIdempotencyKey('create-proj') },
        body: JSON.stringify(projectData),
      },
      'Failed to create project brief.'
    );
    return normalizeProjectResponse(parsed);
  },

  async saveProjectDraft(projectData, idempotencyKey) {
    const parsed = await requestCustomer(
      '/projects/drafts',
      {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey || makeIdempotencyKey('draft-proj') },
        body: JSON.stringify(projectData),
      },
      'Failed to save project draft.'
    );
    return normalizeProjectResponse(parsed);
  },

  async updateProjectDraft(projectId, projectData) {
    const parsed = await requestCustomer(
      `/projects/drafts/${encodeURIComponent(projectId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(projectData),
      },
      'Failed to update project draft.'
    );
    return normalizeProjectResponse(parsed);
  },

  async updateProjectDetails(projectId, projectData) {
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/details`,
      {
        method: 'PATCH',
        body: JSON.stringify(projectData),
      },
      'Failed to update project brief.'
    );
    return normalizeProjectResponse(parsed);
  },

  async requestProjectDetailsRevision(projectId, payload) {
    return requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/details/revision-requests`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Failed to submit project details revision request.'
    );
  },

  async reviewProjectRevision(projectId, revisionId, status, remarks) {
    return requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/details/revision-requests/${encodeURIComponent(revisionId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, remarks }),
      },
      'Failed to record revision review decision.'
    );
  },

  async getProjectRevisionQueue() {
    return requestCustomer(
      '/project-detail-revision-requests',
      { method: 'GET' },
      'Failed to load project revision queue.'
    );
  },

  async submitProjectForFeasibility(projectId) {
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/submit-feasibility`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
      'Failed to submit project for feasibility review.'
    );
    return normalizeProjectResponse(parsed);
  },

  async submitFeasibility(projectId) {
    return this.submitProjectForFeasibility(projectId);
  },

  async getFeasibilityReviews() {
    const parsed = await requestCustomer(
      '/feasibility-reviews',
      { method: 'GET' },
      'Failed to load feasibility review queue.'
    );
    return normalizeProjectResponse(parsed);
  },

  async listFeasibilityReviews() {
    return this.getFeasibilityReviews();
  },

  async getFeasibilityReviewers() {
    return requestCustomer(
      '/feasibility-reviewers',
      { method: 'GET' },
      'Failed to load eligible feasibility reviewers.'
    );
  },

  async adminListFeasibilityReviewers() {
    return this.getFeasibilityReviewers();
  },

  async getEligibleArchitects(search = '') {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return requestCustomer(
      `/eligible-architects${query}`,
      { method: 'GET' },
      'Failed to load eligible architects.'
    );
  },

  async getEligibleContractors(search = '') {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return requestCustomer(
      `/eligible-contractors${query}`,
      { method: 'GET' },
      'Failed to load eligible contractors.'
    );
  },

  async assignFeasibilityReviewer(projectId, architectId) {
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/feasibility-review/assign`,
      {
        method: 'POST',
        body: JSON.stringify({ architectId }),
      },
      'Failed to assign feasibility reviewer.'
    );
    return normalizeProjectResponse(parsed);
  },

  async reviewFeasibility(projectId, decision) {
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/feasibility-review`,
      {
        method: 'POST',
        body: JSON.stringify(decision),
      },
      'Failed to submit feasibility review decision.'
    );
    return normalizeProjectResponse(parsed);
  },

  async submitFeasibilityDecision(projectId, { outcome, remarks, conditions }) {
    return this.reviewFeasibility(projectId, {
      outcome,
      remarks,
      ...(conditions?.length ? { conditions } : {}),
    });
  },

  async submitFeasibilityCondition(projectId, conditionId, evidence) {
    return requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/feasibility-conditions/${encodeURIComponent(conditionId)}/submit`,
      {
        method: 'POST',
        body: JSON.stringify({ evidence }),
      },
      'Failed to submit feasibility condition response.'
    );
  },

  async reviewFeasibilityCondition(projectId, conditionId, decision, remarks) {
    return requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/feasibility-conditions/${encodeURIComponent(conditionId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, remarks }),
      },
      'Failed to review feasibility condition.'
    );
  },

  async getOwnershipDocuments(projectId) {
    return requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/ownership-documents`,
      { method: 'GET' },
      'Failed to load ownership documents.'
    );
  },

  async uploadOwnershipDocuments(projectId, { files, documentType, coOwnerId, replaceDocumentId }) {
    const formData = new FormData();
    if (documentType) formData.append('documentType', documentType);
    if (coOwnerId) formData.append('coOwnerId', coOwnerId);
    if (replaceDocumentId) formData.append('replaceDocumentId', replaceDocumentId);
    for (const file of files) {
      formData.append('files', file);
    }
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/ownership-documents`,
      {
        method: 'POST',
        body: formData,
      },
      'Failed to upload ownership documents.'
    );
    return normalizeProjectResponse(parsed);
  },

  async getOwnershipReviewQueue() {
    return requestCustomer(
      '/ownership-reviews',
      { method: 'GET' },
      'Failed to load ownership verification queue.'
    );
  },

  async adminListOwnershipReviews() {
    return this.getOwnershipReviewQueue();
  },

  async reviewOwnershipDocument(projectId, documentId, decision, remarks) {
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/ownership-documents/${encodeURIComponent(documentId)}/review`,
      {
        method: 'PATCH',
        body: JSON.stringify({ decision, remarks }),
      },
      'Failed to record ownership verification decision.'
    );
    return normalizeProjectResponse(parsed);
  },

  async adminReviewOwnershipDocument(projectId, documentId, { decision, remarks }) {
    return this.reviewOwnershipDocument(projectId, documentId, decision, remarks);
  },

  async addCoOwner(projectId, payload) {
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/co-owners`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'Failed to add co-owner.'
    );
    return normalizeProjectResponse(parsed);
  },

  async updateCoOwner(projectId, coOwnerId, payload) {
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/co-owners/${encodeURIComponent(coOwnerId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      'Failed to update co-owner.'
    );
    return normalizeProjectResponse(parsed);
  },

  async uploadRequirementDocuments(projectId, { files, category }) {
    const formData = new FormData();
    if (category) formData.append('category', category);
    for (const file of files) {
      formData.append('files', file);
    }
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/requirement-documents`,
      {
        method: 'POST',
        body: formData,
      },
      'Failed to upload supporting requirement document.'
    );
    return normalizeProjectResponse(parsed);
  },

  async downloadRequirementDocument(projectId, documentId, { view = false } = {}) {
    const query = view ? '?view=true' : '';
    const { blob, fileName } = await fetchApiBlob(
      `/customer/projects/${encodeURIComponent(projectId)}/requirement-documents/${encodeURIComponent(documentId)}/content${query}`,
      'Could not download supporting document.'
    );
    const url = window.URL.createObjectURL(blob);
    if (view) {
      window.open(url, '_blank');
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName || `document-${documentId}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async downloadOwnershipDocument(projectId, documentId, { view = false } = {}) {
    const query = view ? '?view=true' : '';
    const { blob, fileName } = await fetchApiBlob(
      `/customer/projects/${encodeURIComponent(projectId)}/ownership-documents/${encodeURIComponent(documentId)}/content${query}`,
      'Could not download ownership document.'
    );
    const url = window.URL.createObjectURL(blob);
    if (view) {
      window.open(url, '_blank');
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName || `ownership-${documentId}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async approveScope(projectId, scopeVersion) {
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/scope-approve`,
      {
        method: 'POST',
        body: JSON.stringify(scopeVersion ? { scopeVersion } : {}),
      },
      'Failed to approve project scope.'
    );
    return normalizeProjectResponse(parsed);
  },

  async selectArchitect(projectId, architectId) {
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/select-architect`,
      {
        method: 'POST',
        body: JSON.stringify({ architectId }),
      },
      'Failed to select architect.'
    );
    return normalizeProjectResponse(parsed);
  },

  async selectContractor(projectId, contractorId) {
    const parsed = await requestCustomer(
      `/projects/${encodeURIComponent(projectId)}/select-contractor`,
      {
        method: 'POST',
        body: JSON.stringify({ contractorId }),
      },
      'Failed to select contractor.'
    );
    return normalizeProjectResponse(parsed);
  },

  async getAuditTrail() {
    return requestCustomer('/audit-trail', { method: 'GET' }, 'Failed to load audit trail.');
  },

  async getNotifications() {
    return requestCustomer(
      '/project-notifications',
      { method: 'GET' },
      'Failed to load project notifications.'
    );
  },

  async listProjectNotifications() {
    return this.getNotifications();
  },
};

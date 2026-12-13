import { apiFetch, parseApiResponse } from './httpClient';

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

export const customerService = {
  async getProjectConfig() {
    const response = await apiFetch('/customer/project-config', { method: 'GET' });
    return parseApiResponse(response, 'Failed to load project configuration.');
  },

  async getOwnershipDocumentConfig() {
    const response = await apiFetch('/customer/ownership-document-config', { method: 'GET' });
    return parseApiResponse(response, 'Failed to load ownership document configuration.');
  },

  async listProjects() {
    const response = await apiFetch('/customer/projects', { method: 'GET' });
    const parsed = await parseApiResponse(response, 'Failed to load customer projects.');
    return normalizeProjectResponse(parsed);
  },

  async getProject(projectId) {
    const response = await apiFetch(`/customer/projects/${encodeURIComponent(projectId)}`, {
      method: 'GET',
    });
    const parsed = await parseApiResponse(response, 'Failed to load customer project.');
    return normalizeProjectResponse(parsed);
  },

  async createProject(payload) {
    const response = await apiFetch('/customer/projects', {
      method: 'POST',
      headers: { 'Idempotency-Key': makeIdempotencyKey('create-proj') },
      body: JSON.stringify(payload),
    });
    const parsed = await parseApiResponse(response, 'Failed to create project brief.');
    return normalizeProjectResponse(parsed);
  },

  async updateProjectDetails(projectId, payload) {
    const response = await apiFetch(
      `/customer/projects/${encodeURIComponent(projectId)}/details`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    const parsed = await parseApiResponse(response, 'Failed to update project brief.');
    return normalizeProjectResponse(parsed);
  },

  async addCoOwner(projectId, payload) {
    const response = await apiFetch(
      `/customer/projects/${encodeURIComponent(projectId)}/co-owners`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    const parsed = await parseApiResponse(response, 'Failed to add co-owner.');
    return normalizeProjectResponse(parsed);
  },

  async uploadOwnershipDocuments(projectId, { documentType, coOwnerId, files }) {
    const formData = new FormData();
    formData.append('documentType', documentType);
    if (coOwnerId) {
      formData.append('coOwnerId', coOwnerId);
    }
    for (const file of files) {
      formData.append('files', file);
    }
    const response = await apiFetch(
      `/customer/projects/${encodeURIComponent(projectId)}/ownership-documents`,
      {
        method: 'POST',
        body: formData,
      }
    );
    const parsed = await parseApiResponse(response, 'Failed to upload ownership evidence.');
    return normalizeProjectResponse(parsed);
  },

  async uploadRequirementDocuments(projectId, { category, files }) {
    const formData = new FormData();
    formData.append('category', category);
    for (const file of files) {
      formData.append('files', file);
    }
    const response = await apiFetch(
      `/customer/projects/${encodeURIComponent(projectId)}/requirement-documents`,
      {
        method: 'POST',
        body: formData,
      }
    );
    const parsed = await parseApiResponse(
      response,
      'Failed to upload supporting requirement document.'
    );
    return normalizeProjectResponse(parsed);
  },

  async submitFeasibility(projectId) {
    const response = await apiFetch(
      `/customer/projects/${encodeURIComponent(projectId)}/submit-feasibility`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
    const parsed = await parseApiResponse(
      response,
      'Failed to submit project for feasibility review.'
    );
    return normalizeProjectResponse(parsed);
  },

  async approveScope(projectId, scopeVersion) {
    const response = await apiFetch(
      `/customer/projects/${encodeURIComponent(projectId)}/scope-approve`,
      {
        method: 'POST',
        body: JSON.stringify({ scopeVersion }),
      }
    );
    const parsed = await parseApiResponse(response, 'Failed to approve project scope.');
    return normalizeProjectResponse(parsed);
  },

  async listProjectNotifications() {
    const response = await apiFetch('/customer/project-notifications', { method: 'GET' });
    return parseApiResponse(response, 'Failed to load project notifications.');
  },

  // Admin & Feasibility Reviewer Endpoints
  async adminListOwnershipReviews() {
    const response = await apiFetch('/customer/ownership-reviews', { method: 'GET' });
    return parseApiResponse(response, 'Failed to load ownership verification queue.');
  },

  async adminReviewOwnershipDocument(projectId, documentId, { decision, remarks }) {
    const response = await apiFetch(
      `/customer/projects/${encodeURIComponent(projectId)}/ownership-documents/${encodeURIComponent(documentId)}/review`,
      {
        method: 'PATCH',
        body: JSON.stringify({ decision, remarks }),
      }
    );
    const parsed = await parseApiResponse(
      response,
      'Failed to record ownership verification decision.'
    );
    return normalizeProjectResponse(parsed);
  },

  async adminListFeasibilityReviewers() {
    const response = await apiFetch('/customer/feasibility-reviewers', { method: 'GET' });
    return parseApiResponse(response, 'Failed to load eligible feasibility reviewers.');
  },

  async assignFeasibilityReviewer(projectId, architectId) {
    const response = await apiFetch(
      `/customer/projects/${encodeURIComponent(projectId)}/feasibility-review/assign`,
      {
        method: 'POST',
        body: JSON.stringify({ architectId }),
      }
    );
    const parsed = await parseApiResponse(response, 'Failed to assign feasibility reviewer.');
    return normalizeProjectResponse(parsed);
  },

  async listFeasibilityReviews() {
    const response = await apiFetch('/customer/feasibility-reviews', { method: 'GET' });
    const parsed = await parseApiResponse(response, 'Failed to load feasibility review queue.');
    return normalizeProjectResponse(parsed);
  },

  async submitFeasibilityDecision(projectId, { outcome, remarks, conditions }) {
    const response = await apiFetch(
      `/customer/projects/${encodeURIComponent(projectId)}/feasibility-review`,
      {
        method: 'POST',
        body: JSON.stringify({
          outcome,
          remarks,
          ...(conditions?.length ? { conditions } : {}),
        }),
      }
    );
    const parsed = await parseApiResponse(
      response,
      'Failed to submit feasibility review decision.'
    );
    return normalizeProjectResponse(parsed);
  },
};

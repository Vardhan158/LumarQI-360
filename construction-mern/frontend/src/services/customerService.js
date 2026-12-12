const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';
const TOKEN_KEY = 'build360_auth_token';

function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function jsonHeaders(extra = {}) {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

function authOnlyHeaders() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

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

async function parseResponse(response, fallbackMessage) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || fallbackMessage);
    err.code = data.code;
    err.status = response.status;
    err.fields = data.fields;
    err.holds = data.holds;
    throw err;
  }
  return data;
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
    const response = await fetch(`${API_BASE_URL}/customer/project-config`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load project configuration.');
  },

  async getOwnershipDocumentConfig() {
    const response = await fetch(`${API_BASE_URL}/customer/ownership-document-config`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load ownership document configuration.');
  },

  async listProjects() {
    const response = await fetch(`${API_BASE_URL}/customer/projects`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    const parsed = await parseResponse(response, 'Failed to load customer projects.');
    return normalizeProjectResponse(parsed);
  },

  async getProject(projectId) {
    const response = await fetch(`${API_BASE_URL}/customer/projects/${encodeURIComponent(projectId)}`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    const parsed = await parseResponse(response, 'Failed to load customer project.');
    return normalizeProjectResponse(parsed);
  },

  async createProject(payload) {
    const response = await fetch(`${API_BASE_URL}/customer/projects`, {
      method: 'POST',
      headers: jsonHeaders({ 'Idempotency-Key': makeIdempotencyKey('create-proj') }),
      body: JSON.stringify(payload),
    });
    const parsed = await parseResponse(response, 'Failed to create project brief.');
    return normalizeProjectResponse(parsed);
  },

  async updateProjectDetails(projectId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/projects/${encodeURIComponent(projectId)}/details`,
      {
        method: 'PATCH',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      }
    );
    const parsed = await parseResponse(response, 'Failed to update project brief.');
    return normalizeProjectResponse(parsed);
  },

  async addCoOwner(projectId, payload) {
    const response = await fetch(
      `${API_BASE_URL}/customer/projects/${encodeURIComponent(projectId)}/co-owners`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(payload),
      }
    );
    const parsed = await parseResponse(response, 'Failed to add co-owner.');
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
    const response = await fetch(
      `${API_BASE_URL}/customer/projects/${encodeURIComponent(projectId)}/ownership-documents`,
      {
        method: 'POST',
        headers: authOnlyHeaders(),
        body: formData,
      }
    );
    const parsed = await parseResponse(response, 'Failed to upload ownership evidence.');
    return normalizeProjectResponse(parsed);
  },

  async uploadRequirementDocuments(projectId, { category, files }) {
    const formData = new FormData();
    formData.append('category', category);
    for (const file of files) {
      formData.append('files', file);
    }
    const response = await fetch(
      `${API_BASE_URL}/customer/projects/${encodeURIComponent(projectId)}/requirement-documents`,
      {
        method: 'POST',
        headers: authOnlyHeaders(),
        body: formData,
      }
    );
    const parsed = await parseResponse(response, 'Failed to upload supporting requirement document.');
    return normalizeProjectResponse(parsed);
  },

  async submitFeasibility(projectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/projects/${encodeURIComponent(projectId)}/submit-feasibility`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({}),
      }
    );
    const parsed = await parseResponse(response, 'Failed to submit project for feasibility review.');
    return normalizeProjectResponse(parsed);
  },

  async approveScope(projectId, scopeVersion) {
    const response = await fetch(
      `${API_BASE_URL}/customer/projects/${encodeURIComponent(projectId)}/scope-approve`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ scopeVersion }),
      }
    );
    const parsed = await parseResponse(response, 'Failed to approve project scope.');
    return normalizeProjectResponse(parsed);
  },

  async listProjectNotifications() {
    const response = await fetch(`${API_BASE_URL}/customer/project-notifications`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load project notifications.');
  },

  // Admin & Feasibility Reviewer Endpoints
  async adminListOwnershipReviews() {
    const response = await fetch(`${API_BASE_URL}/customer/ownership-reviews`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load ownership verification queue.');
  },

  async adminReviewOwnershipDocument(projectId, documentId, { decision, remarks }) {
    const response = await fetch(
      `${API_BASE_URL}/customer/projects/${encodeURIComponent(projectId)}/ownership-documents/${encodeURIComponent(documentId)}/review`,
      {
        method: 'PATCH',
        headers: jsonHeaders(),
        body: JSON.stringify({ decision, remarks }),
      }
    );
    const parsed = await parseResponse(response, 'Failed to record ownership verification decision.');
    return normalizeProjectResponse(parsed);
  },

  async adminListFeasibilityReviewers() {
    const response = await fetch(`${API_BASE_URL}/customer/feasibility-reviewers`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    return parseResponse(response, 'Failed to load eligible feasibility reviewers.');
  },

  async assignFeasibilityReviewer(projectId, architectId) {
    const response = await fetch(
      `${API_BASE_URL}/customer/projects/${encodeURIComponent(projectId)}/feasibility-review/assign`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ architectId }),
      }
    );
    const parsed = await parseResponse(response, 'Failed to assign feasibility reviewer.');
    return normalizeProjectResponse(parsed);
  },

  async listFeasibilityReviews() {
    const response = await fetch(`${API_BASE_URL}/customer/feasibility-reviews`, {
      method: 'GET',
      headers: jsonHeaders(),
    });
    const parsed = await parseResponse(response, 'Failed to load feasibility review queue.');
    return normalizeProjectResponse(parsed);
  },

  async submitFeasibilityDecision(projectId, { outcome, remarks, conditions }) {
    const response = await fetch(
      `${API_BASE_URL}/customer/projects/${encodeURIComponent(projectId)}/feasibility-review`,
      {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({
          outcome,
          remarks,
          ...(conditions?.length ? { conditions } : {}),
        }),
      }
    );
    const parsed = await parseResponse(response, 'Failed to submit feasibility review decision.');
    return normalizeProjectResponse(parsed);
  },
};

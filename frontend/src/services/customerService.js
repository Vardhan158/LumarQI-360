const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

let memoryCsrfToken = null;

function getCsrfTokenFromCookie() {
  if (typeof document === 'undefined') return memoryCsrfToken || '';
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : memoryCsrfToken || '';
}

function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('auth_token');
}

function getDownloadFilename(contentDisposition, persistedFilename, fallbackPrefix, documentId) {
  const disposition = contentDisposition || '';
  const encodedFilenameMatch = disposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  const standardFilenameMatch = disposition.match(/filename\s*=\s*"([^"]+)"/i)
    || disposition.match(/filename\s*=\s*([^;]+)/i);
  let filename = persistedFilename || `${fallbackPrefix}-${documentId}`;
  if (encodedFilenameMatch) {
    try {
      filename = decodeURIComponent(encodedFilenameMatch[1]);
    } catch {
      if (standardFilenameMatch) filename = standardFilenameMatch[1].trim();
    }
  } else if (standardFilenameMatch) {
    filename = standardFilenameMatch[1].trim();
  }
  return filename.replace(/[\\/\r\n\u0000-\u001f]/g, '_');
}

async function request(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
  const csrfToken = getCsrfTokenFromCookie();
  const token = getToken();

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(isMutation && csrfToken ? { 'x-csrf-token': csrfToken } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}/customer${endpoint}`, {
    credentials: 'include',
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.error || 'Customer API request failed');
    error.fields = data.fields || {};
    throw error;
  }

  return data;
}

export const customerService = {
  async getProjectConfig() { return request('/project-config'); },
  async getOwnershipDocumentConfig() { return request('/ownership-document-config'); },
  async getOwnershipDocuments(projectId) { return request(`/projects/${projectId}/ownership-documents`); },
  async getOwnershipReviewQueue() { return request('/ownership-reviews'); },
  async getNotifications() { return request('/notifications'); },

  async getProjects() {
    return request('/projects');
  },

  async getPendingApprovals() {
    return request('/approvals');
  },

  async getFinancialSummary() {
    return request('/financial-summary');
  },

  async getProject(id) {
    return request(`/projects/${id}`);
  },

  async createProject(projectData, idempotencyKey) {
    return request('/projects', {
      method: 'POST',
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(projectData),
    });
  },

  async saveProjectDraft(projectData, idempotencyKey) {
    return request('/projects/drafts', {
      method: 'POST',
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(projectData),
    });
  },

  async updateProjectDraft(projectId, projectData) {
    return request(`/projects/drafts/${projectId}`, {
      method: 'PUT',
      body: JSON.stringify(projectData),
    });
  },

  async updateProjectDetails(projectId, projectData) {
    return request(`/projects/${projectId}/details`, {
      method: 'PATCH',
      body: JSON.stringify(projectData),
    });
  },

  async requestProjectDetailsRevision(projectId, payload) {
    return request(`/projects/${projectId}/details/revision-requests`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async submitProjectForFeasibility(projectId) {
    return request(`/projects/${projectId}/submit-feasibility`, { method: 'POST' });
  },

  async getFeasibilityReviews() { return request('/feasibility-reviews'); },
  async getFeasibilityReviewers() { return request('/feasibility-reviewers'); },
  async getEligibleArchitects(search = '') {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return request(`/eligible-architects${query}`);
  },
  async getProjectRevisionQueue() { return request('/project-detail-revision-requests'); },

  async assignFeasibilityReviewer(projectId, architectId) {
    return request(`/projects/${projectId}/feasibility-review/assign`, { method: 'POST', body: JSON.stringify({ architectId }) });
  },

  async reviewFeasibility(projectId, decision) {
    return request(`/projects/${projectId}/feasibility-review`, { method: 'POST', body: JSON.stringify(decision) });
  },

  async submitFeasibilityCondition(projectId, conditionId, evidence) {
    return request(`/projects/${projectId}/feasibility-conditions/${conditionId}/submit`, { method: 'POST', body: JSON.stringify({ evidence }) });
  },

  async reviewFeasibilityCondition(projectId, conditionId, decision, remarks) {
    return request(`/projects/${projectId}/feasibility-conditions/${conditionId}/review`, { method: 'POST', body: JSON.stringify({ decision, remarks }) });
  },

  async uploadOwnershipDocuments(projectId, { files, documentType, coOwnerId, replaceDocumentId, idempotencyKey }) {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    if (documentType) formData.append('documentType', documentType);
    if (coOwnerId) formData.append('coOwnerId', coOwnerId);
    if (replaceDocumentId) formData.append('replaceDocumentId', replaceDocumentId);

    const keyToUse = idempotencyKey || `ownership-upload-${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
    const csrfToken = getCsrfTokenFromCookie();
    const token = getToken();
    const response = await fetch(`${API_BASE_URL}/customer/projects/${projectId}/ownership-documents`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        'Idempotency-Key': keyToUse,
      },
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to upload ownership documents');
    return data;
  },

  async addCoOwner(projectId, payload) {
    return request(`/projects/${projectId}/co-owners`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateCoOwner(projectId, coOwnerId, payload) {
    return request(`/projects/${projectId}/co-owners/${coOwnerId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async reviewCoOwnerAuthorization(projectId, coOwnerId, decision, remarks) {
    return request(`/projects/${projectId}/co-owners/${coOwnerId}/review-authorization`, {
      method: 'POST',
      body: JSON.stringify({ decision, remarks }),
    });
  },

  async reviewOwnershipDocument(projectId, documentId, decision, remarks) {
    return request(`/projects/${projectId}/ownership-documents/${documentId}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, remarks }),
    });
  },

  async uploadRequirementDocuments(projectId, { files, category }) {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    if (category) formData.append('category', category);

    const csrfToken = getCsrfTokenFromCookie();
    const token = getToken();
    const response = await fetch(`${API_BASE_URL}/customer/projects/${projectId}/requirement-documents`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
      },
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to upload requirement documents');
    return data;
  },

  async downloadRequirementDocument(projectId, documentId, { view = false, filename: persistedFilename } = {}) {
    const query = view ? '?view=true' : '';
    const token = getToken();
    const response = await fetch(`${API_BASE_URL}/customer/projects/${projectId}/requirement-documents/${documentId}/content${query}`, {
      credentials: 'include',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || 'Could not download supporting document');
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    if (view) {
      window.open(url, '_blank');
      return;
    }
    const filename = getDownloadFilename(response.headers.get('content-disposition'), persistedFilename, 'document', documentId);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async downloadOwnershipDocument(projectId, documentId, { view = false, filename: persistedFilename } = {}) {
    const query = view ? '?view=true' : '';
    const token = getToken();
    const response = await fetch(`${API_BASE_URL}/customer/projects/${projectId}/ownership-documents/${documentId}/content${query}`, {
      credentials: 'include',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || 'Could not download ownership document');
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    if (view) {
      window.open(url, '_blank');
      return;
    }
    const filename = getDownloadFilename(response.headers.get('content-disposition'), persistedFilename, 'ownership', documentId);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async approveScope(projectId, scopeVersion) {
    return request(`/projects/${projectId}/scope-approve`, {
      method: 'POST',
      body: JSON.stringify({ scopeVersion }),
    });
  },

  async selectArchitect(projectId, architectId) {
    return request(`/projects/${projectId}/select-architect`, {
      method: 'POST',
      body: JSON.stringify({ architectId }),
    });
  },

  async selectContractor(projectId, contractorId) {
    return request(`/projects/${projectId}/select-contractor`, {
      method: 'POST',
      body: JSON.stringify({ contractorId }),
    });
  },

  async getAuditTrail() {
    return request('/audit-trail');
  },

  async getAdminDashboardStats() {
    return request('/admin-dashboard-stats');
  },
};

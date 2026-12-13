import { apiFetch, fetchApiBlob, parseApiResponse } from './httpClient';

// M05 Structural & MEP Coordination (Checkpoint 9). Shared R01/R02 API contract:
//   R02 architect & assigned specialists: /architect/coordination/*
//   R01 customer (read-only):             /customer/consultation-planning/coordination/*
//   Admin oversight & specialist RBAC:     /admin/coordination/*

const ARCH = '/architect/coordination';
const CUST = '/customer/consultation-planning/coordination';

const enc = encodeURIComponent;

function jsonPost(path, body, fallback, method = 'POST') {
  return apiFetch(path, { method, body: JSON.stringify(body || {}) }).then((r) =>
    parseApiResponse(r, fallback)
  );
}

function multipartPost(path, fields, files, fallback) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields || {})) {
    if (value === undefined || value === null || value === '') continue;
    form.append(key, Array.isArray(value) ? JSON.stringify(value) : String(value));
  }
  for (const [key, file] of Object.entries(files || {})) {
    if (file) form.append(key, file);
  }
  return apiFetch(path, { method: 'POST', body: form }).then((r) => parseApiResponse(r, fallback));
}

export const coordinationService = {
  // ---- Context (architect/specialist or customer) ----
  async listArchitectProjects() {
    const r = await apiFetch(`${ARCH}/projects`);
    return parseApiResponse(r, 'Failed to load coordination projects.');
  },

  async getContext(mode, projectId) {
    const base = mode === 'customer' ? CUST : ARCH;
    const r = await apiFetch(`${base}/projects/${enc(projectId)}/context`);
    return parseApiResponse(r, 'Failed to load structural & MEP coordination.');
  },

  async getDetail(mode, coordinationId) {
    const base = mode === 'customer' ? CUST : ARCH;
    const r = await apiFetch(`${base}/${enc(coordinationId)}`);
    return parseApiResponse(r, 'Failed to load coordination workspace.');
  },

  // Server returns absolute download paths (/api/v1/...); the HTTP client adds the base URL.
  async fetchFile(downloadPath) {
    return fetchApiBlob(
      String(downloadPath).replace(/^\/api\/v1/, ''),
      'Failed to retrieve coordination document.'
    );
  },

  // ---- Architect: initiation & specialists ----
  initiate(payload) {
    return jsonPost(ARCH, payload, 'Failed to initiate coordination.');
  },
  requestSpecialist(coordinationId, payload) {
    return jsonPost(`${ARCH}/${enc(coordinationId)}/specialists/requests`, payload, 'Failed to request specialist coordination.');
  },
  assignSpecialist(coordinationId, payload) {
    return jsonPost(`${ARCH}/${enc(coordinationId)}/specialists/assignments`, payload, 'Failed to assign specialist.');
  },
  updateAssignmentStatus(coordinationId, assignmentId, payload) {
    return jsonPost(
      `${ARCH}/${enc(coordinationId)}/specialists/assignments/${enc(assignmentId)}/status`,
      payload,
      'Failed to update assignment status.'
    );
  },
  revokeAssignment(coordinationId, assignmentId, payload) {
    return jsonPost(
      `${ARCH}/${enc(coordinationId)}/specialists/assignments/${enc(assignmentId)}/revoke`,
      payload,
      'Failed to revoke specialist assignment.'
    );
  },

  // ---- Technical deliverables ----
  uploadDocument(coordinationId, fields, file) {
    return multipartPost(`${ARCH}/${enc(coordinationId)}/documents`, fields, { file }, 'Failed to upload technical document.');
  },
  uploadDocumentRevision(coordinationId, documentId, fields, file) {
    return multipartPost(
      `${ARCH}/${enc(coordinationId)}/documents/${enc(documentId)}/revisions`,
      fields,
      { file },
      'Failed to upload document revision.'
    );
  },
  updateDocument(coordinationId, documentId, payload) {
    return jsonPost(
      `${ARCH}/${enc(coordinationId)}/documents/${enc(documentId)}`,
      payload,
      'Failed to update technical document.',
      'PATCH'
    );
  },

  // ---- Coordination issues ----
  createIssue(coordinationId, payload) {
    return jsonPost(`${ARCH}/${enc(coordinationId)}/issues`, payload, 'Failed to create coordination issue.');
  },
  transitionIssue(coordinationId, issueId, payload) {
    return jsonPost(`${ARCH}/${enc(coordinationId)}/issues/${enc(issueId)}/transition`, payload, 'Failed to update coordination issue.');
  },
  commentIssue(coordinationId, issueId, payload) {
    return jsonPost(`${ARCH}/${enc(coordinationId)}/issues/${enc(issueId)}/comments`, payload, 'Failed to add comment.');
  },
  uploadIssueAttachment(coordinationId, issueId, fields, file) {
    return multipartPost(
      `${ARCH}/${enc(coordinationId)}/issues/${enc(issueId)}/attachments`,
      fields,
      { file },
      'Failed to upload supporting document.'
    );
  },

  routeToDesign(coordinationId, issueId, payload) {
    return jsonPost(`${ARCH}/${enc(coordinationId)}/issues/${enc(issueId)}/route-to-design`, payload, 'Failed to route issue to architectural design.');
  },
  routeToRequirements(coordinationId, issueId, payload) {
    return jsonPost(`${ARCH}/${enc(coordinationId)}/issues/${enc(issueId)}/route-to-requirements`, payload, 'Failed to refer issue to customer requirements.');
  },

  // ---- Professional reviews & readiness ----
  recordSignOff(coordinationId, fields, certificationFile) {
    return multipartPost(
      `${ARCH}/${enc(coordinationId)}/sign-offs`,
      fields,
      { certificationFile },
      'Failed to record professional sign-off.'
    );
  },
  progressionCheck(coordinationId) {
    return jsonPost(`${ARCH}/${enc(coordinationId)}/progression-check`, {}, 'Coordination is not ready for design review.');
  },
};

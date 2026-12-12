import { apiFetch, fetchApiBlob, parseApiResponse } from './httpClient';

export const consultationService = {
  // Architect Consultation Endpoints (R02)
  async architectListProjects() {
    const response = await apiFetch('/architect/consultations/projects', { method: 'GET' });
    return parseApiResponse(response, 'Failed to load consultation-eligible projects.');
  },

  async architectListConsultations({ projectId = '', status = '' } = {}) {
    const params = new URLSearchParams();
    if (projectId) params.set('projectId', projectId);
    if (status) params.set('status', status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/architect/consultations${qs}`, { method: 'GET' });
    return parseApiResponse(response, 'Failed to load architect consultation schedule.');
  },

  async architectScheduleConsultation(payload) {
    const response = await apiFetch('/architect/consultations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Failed to schedule consultation.');
  },

  async architectGetConsultationDetail(consultationId) {
    const response = await apiFetch(
      `/architect/consultations/${encodeURIComponent(consultationId)}`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load consultation details.');
  },

  async architectConfirmConsultation(consultationId, remarks) {
    const response = await apiFetch(
      `/architect/consultations/${encodeURIComponent(consultationId)}/confirm`,
      {
        method: 'POST',
        body: JSON.stringify(remarks ? { remarks } : {}),
      }
    );
    return parseApiResponse(response, 'Failed to confirm consultation.');
  },

  async architectDeclineConsultation(consultationId, reason) {
    const response = await apiFetch(
      `/architect/consultations/${encodeURIComponent(consultationId)}/decline`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
    return parseApiResponse(response, 'Failed to decline consultation.');
  },

  async architectProposeReschedule(consultationId, payload) {
    const response = await apiFetch(
      `/architect/consultations/${encodeURIComponent(consultationId)}/reschedule`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to propose consultation reschedule.');
  },

  async architectRespondToReschedule(consultationId, payload) {
    const response = await apiFetch(
      `/architect/consultations/${encodeURIComponent(consultationId)}/reschedule/respond`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to respond to reschedule proposal.');
  },

  async architectCancelConsultation(consultationId, reason) {
    const response = await apiFetch(
      `/architect/consultations/${encodeURIComponent(consultationId)}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
    return parseApiResponse(response, 'Failed to cancel consultation.');
  },

  async architectRecordNotes(consultationId, payload) {
    const response = await apiFetch(
      `/architect/consultations/${encodeURIComponent(consultationId)}/notes`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to save consultation notes.');
  },

  async architectCreateActionItem(consultationId, payload) {
    const response = await apiFetch(
      `/architect/consultations/${encodeURIComponent(consultationId)}/action-items`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to create follow-up action item.');
  },

  async architectUpdateActionItem(consultationId, actionItemId, payload) {
    const response = await apiFetch(
      `/architect/consultations/${encodeURIComponent(consultationId)}/action-items/${encodeURIComponent(actionItemId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to update action item.');
  },

  async architectUploadDocument(consultationId, { file, title, customerVisible = true }) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    formData.append('customerVisible', String(customerVisible));
    const response = await apiFetch(
      `/architect/consultations/${encodeURIComponent(consultationId)}/documents`,
      {
        method: 'POST',
        body: formData,
      }
    );
    return parseApiResponse(response, 'Failed to upload consultation document.');
  },

  async architectFetchDocumentBlob(consultationId, documentId, { inline = false } = {}) {
    const qs = inline ? '?inline=1' : '';
    return fetchApiBlob(
      `/architect/consultations/${encodeURIComponent(consultationId)}/documents/${encodeURIComponent(documentId)}/download${qs}`,
      'Failed to retrieve consultation document.'
    );
  },

  async architectCompleteConsultation(consultationId, payload = {}) {
    const response = await apiFetch(
      `/architect/consultations/${encodeURIComponent(consultationId)}/complete`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to complete consultation.');
  },

  // Customer Consultation Endpoints (R01 shared M05)
  async customerListProjects() {
    const response = await apiFetch('/customer/consultation-planning/projects', {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load consultation-eligible projects.');
  },

  async customerListConsultations({ projectId = '', status = '' } = {}) {
    const params = new URLSearchParams();
    if (projectId) params.set('projectId', projectId);
    if (status) params.set('status', status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/customer/consultation-planning/consultations${qs}`, {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load customer consultations.');
  },

  async customerRequestConsultation(payload) {
    const response = await apiFetch('/customer/consultation-planning/consultations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Failed to submit consultation request.');
  },

  async customerGetConsultationDetail(consultationId) {
    const response = await apiFetch(
      `/customer/consultation-planning/consultations/${encodeURIComponent(consultationId)}`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load consultation detail.');
  },

  async customerProposeReschedule(consultationId, payload) {
    const response = await apiFetch(
      `/customer/consultation-planning/consultations/${encodeURIComponent(consultationId)}/reschedule`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to propose consultation reschedule.');
  },

  async customerRespondToReschedule(consultationId, payload) {
    const response = await apiFetch(
      `/customer/consultation-planning/consultations/${encodeURIComponent(consultationId)}/reschedule/respond`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to respond to reschedule proposal.');
  },

  async customerCancelConsultation(consultationId, reason) {
    const response = await apiFetch(
      `/customer/consultation-planning/consultations/${encodeURIComponent(consultationId)}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
    return parseApiResponse(response, 'Failed to cancel consultation.');
  },

  async customerUpdateActionItem(consultationId, actionItemId, payload) {
    const response = await apiFetch(
      `/customer/consultation-planning/consultations/${encodeURIComponent(consultationId)}/action-items/${encodeURIComponent(actionItemId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to update action item.');
  },

  async customerUploadDocument(consultationId, { file, title }) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    const response = await apiFetch(
      `/customer/consultation-planning/consultations/${encodeURIComponent(consultationId)}/documents`,
      {
        method: 'POST',
        body: formData,
      }
    );
    return parseApiResponse(response, 'Failed to upload consultation document.');
  },

  async customerFetchDocumentBlob(consultationId, documentId, { inline = false } = {}) {
    const qs = inline ? '?inline=1' : '';
    return fetchApiBlob(
      `/customer/consultation-planning/consultations/${encodeURIComponent(consultationId)}/documents/${encodeURIComponent(documentId)}/download${qs}`,
      'Failed to retrieve consultation document.'
    );
  },
};

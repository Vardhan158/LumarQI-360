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

  // =========================================================================
  // Checkpoint 7: Site Visits & Site Assessment Reports (Shared M05 + R01)
  // =========================================================================

  // Architect Site Visits & Assessments (R02)
  async architectListSiteVisits({ projectId = '', status = '' } = {}) {
    const params = new URLSearchParams();
    if (projectId) params.set('projectId', projectId);
    if (status) params.set('status', status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/architect/site-visits${qs}`, { method: 'GET' });
    return parseApiResponse(response, 'Failed to load site assessment visits.');
  },

  async architectScheduleSiteVisit(payload) {
    const response = await apiFetch('/architect/site-visits', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Failed to schedule site assessment visit.');
  },

  async architectGetSiteAssessmentContext(projectId) {
    const response = await apiFetch(
      `/architect/site-assessments/projects/${encodeURIComponent(projectId)}/context`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load canonical project site context.');
  },

  async architectGetProjectReadiness(projectId) {
    const response = await apiFetch(
      `/architect/site-assessments/projects/${encodeURIComponent(projectId)}/readiness`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load project progression readiness.');
  },

  async architectCheckDesignProgression(projectId) {
    const response = await apiFetch(
      `/architect/site-assessments/projects/${encodeURIComponent(projectId)}/progression-check`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
    return parseApiResponse(response, 'Design progression blocked.');
  },

  async architectListAssessments({ projectId = '', status = '' } = {}) {
    const params = new URLSearchParams();
    if (projectId) params.set('projectId', projectId);
    if (status) params.set('status', status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/architect/site-assessments${qs}`, { method: 'GET' });
    return parseApiResponse(response, 'Failed to load site assessment reports.');
  },

  async architectListReviewerAssessments({ status = '' } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/architect/site-assessments/review-queue${qs}`, {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load reviewer assessment queue.');
  },

  async architectCreateAssessmentDraft(payload) {
    const response = await apiFetch('/architect/site-assessments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Failed to create site assessment draft.');
  },

  async architectGetAssessmentDetail(assessmentId) {
    const response = await apiFetch(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load site assessment report details.');
  },

  async architectUpdateAssessmentDraft(assessmentId, payload) {
    const response = await apiFetch(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to save draft site assessment report.');
  },

  async architectSubmitAssessment(assessmentId) {
    const response = await apiFetch(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}/submit`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
    return parseApiResponse(response, 'Failed to submit site assessment report.');
  },

  async architectCreateAssessmentRevision(assessmentId) {
    const response = await apiFetch(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}/revisions`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
    return parseApiResponse(response, 'Failed to create site assessment revision.');
  },

  async architectRequestMissingInfo(assessmentId, payload) {
    const response = await apiFetch(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}/missing-info`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to request missing site information.');
  },

  async architectUpdateMissingInfo(assessmentId, missingInfoId, payload) {
    const response = await apiFetch(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}/missing-info/${encodeURIComponent(missingInfoId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to update missing information request.');
  },

  async architectRequestInvestigation(assessmentId, payload) {
    const response = await apiFetch(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}/investigations`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to request specialist investigation.');
  },

  async architectResolveInvestigation(assessmentId, investigationId, payload) {
    const response = await apiFetch(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}/investigations/${encodeURIComponent(investigationId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to update specialist investigation.');
  },

  async architectUploadAssessmentDocument(
    assessmentId,
    { file, title, category = 'supporting_document', customerVisible = true }
  ) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    formData.append('category', category);
    formData.append('customerVisible', String(customerVisible));
    const response = await apiFetch(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}/documents`,
      {
        method: 'POST',
        body: formData,
      }
    );
    return parseApiResponse(response, 'Failed to upload site assessment document.');
  },

  async architectDownloadAssessmentDocument(assessmentId, documentId, { inline = false } = {}) {
    const qs = inline ? '?inline=1' : '';
    return fetchApiBlob(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}/documents/${encodeURIComponent(documentId)}/download${qs}`,
      'Failed to download site assessment document.'
    );
  },

  async architectDownloadAssessmentReport(assessmentId, format = 'pdf') {
    return fetchApiBlob(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}/report?format=${encodeURIComponent(format)}`,
      'Failed to generate downloadable site assessment report.'
    );
  },

  async architectRouteAssessmentRevision(assessmentId, payload) {
    const response = await apiFetch(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}/route-revision`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to route measurement/scope revision to R01.');
  },

  async architectReviewAssessment(assessmentId, payload) {
    const response = await apiFetch(
      `/architect/site-assessments/${encodeURIComponent(assessmentId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to record site assessment review decision.');
  },

  // Customer Site Visits & Assessments (R01 shared M05)
  async customerListSiteVisits({ projectId = '', status = '' } = {}) {
    const params = new URLSearchParams();
    if (projectId) params.set('projectId', projectId);
    if (status) params.set('status', status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/customer/consultation-planning/site-visits${qs}`, {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load customer site visits.');
  },

  async customerGetSiteAssessmentContext(projectId) {
    const response = await apiFetch(
      `/customer/consultation-planning/site-assessments/projects/${encodeURIComponent(projectId)}/context`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load project site assessment overview.');
  },

  async customerListAssessments({ projectId = '', status = '' } = {}) {
    const params = new URLSearchParams();
    if (projectId) params.set('projectId', projectId);
    if (status) params.set('status', status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/customer/consultation-planning/site-assessments${qs}`, {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load site assessment reports.');
  },

  async customerGetAssessmentDetail(assessmentId) {
    const response = await apiFetch(
      `/customer/consultation-planning/site-assessments/${encodeURIComponent(assessmentId)}`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load site assessment report.');
  },

  async customerRespondMissingInfo(assessmentId, missingInfoId, payload) {
    const response = await apiFetch(
      `/customer/consultation-planning/site-assessments/${encodeURIComponent(assessmentId)}/missing-info/${encodeURIComponent(missingInfoId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to respond to missing information request.');
  },

  async customerDownloadAssessmentDocument(assessmentId, documentId, { inline = false } = {}) {
    const qs = inline ? '?inline=1' : '';
    return fetchApiBlob(
      `/customer/consultation-planning/site-assessments/${encodeURIComponent(assessmentId)}/documents/${encodeURIComponent(documentId)}/download${qs}`,
      'Failed to download site assessment document.'
    );
  },

  async customerDownloadAssessmentReport(assessmentId, format = 'pdf') {
    return fetchApiBlob(
      `/customer/consultation-planning/site-assessments/${encodeURIComponent(assessmentId)}/report?format=${encodeURIComponent(format)}`,
      'Failed to download site assessment report.'
    );
  },

  // Admin Site Assessments Review & Certification
  async adminListAssessments({ status = '' } = {}) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/admin/site-assessments${qs}`, { method: 'GET' });
    return parseApiResponse(response, 'Failed to load site assessments for review.');
  },

  async adminGetAssessmentDetail(assessmentId) {
    const response = await apiFetch(
      `/admin/site-assessments/${encodeURIComponent(assessmentId)}`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load site assessment detail.');
  },

  async adminReviewAssessment(assessmentId, payload) {
    const response = await apiFetch(
      `/admin/site-assessments/${encodeURIComponent(assessmentId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to review site assessment report.');
  },

  async adminResolveInvestigation(assessmentId, investigationId, payload) {
    const response = await apiFetch(
      `/admin/site-assessments/${encodeURIComponent(assessmentId)}/investigations/${encodeURIComponent(investigationId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to update specialist investigation status.');
  },

  async adminDownloadAssessmentDocument(assessmentId, documentId, { inline = false } = {}) {
    const qs = inline ? '?inline=1' : '';
    return fetchApiBlob(
      `/admin/site-assessments/${encodeURIComponent(assessmentId)}/documents/${encodeURIComponent(documentId)}/download${qs}`,
      'Failed to download site assessment document.'
    );
  },

  async adminDownloadAssessmentReport(assessmentId, format = 'pdf') {
    return fetchApiBlob(
      `/admin/site-assessments/${encodeURIComponent(assessmentId)}/report?format=${encodeURIComponent(format)}`,
      'Failed to generate site assessment report.'
    );
  },

  // =========================================================================
  // Checkpoint 8: Architectural Design Packages & Drawings (Shared M05 + R01)
  // =========================================================================

  // Architect Architectural Design Endpoints (R02)
  async architectListDesignProjects() {
    const response = await apiFetch('/architect/architectural-designs/projects', {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load assigned architectural projects.');
  },

  async architectGetDesignContext(projectId) {
    const response = await apiFetch(
      `/architect/architectural-designs/projects/${encodeURIComponent(projectId)}/context`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load architectural design project context.');
  },

  async architectGetDesignReadiness(projectId) {
    const response = await apiFetch(
      `/architect/architectural-designs/projects/${encodeURIComponent(projectId)}/readiness`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to evaluate architectural design readiness.');
  },

  async architectCheckDesignPackageProgression(projectId) {
    const response = await apiFetch(
      `/architect/architectural-designs/projects/${encodeURIComponent(projectId)}/progression-check`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
    return parseApiResponse(response, 'Architectural design progression is blocked.');
  },

  async architectListDesignPackages({ projectId = '', status = '', designStage = '' } = {}) {
    const params = new URLSearchParams();
    if (projectId) params.set('projectId', projectId);
    if (status) params.set('status', status);
    if (designStage) params.set('designStage', designStage);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/architect/architectural-designs${qs}`, {
      method: 'GET',
    });
    return parseApiResponse(response, 'Failed to load architectural design packages.');
  },

  async architectCreateDesignPackage(payload) {
    const response = await apiFetch('/architect/architectural-designs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseApiResponse(response, 'Failed to create architectural design package.');
  },

  async architectGetDesignPackageDetail(packageId) {
    const response = await apiFetch(
      `/architect/architectural-designs/${encodeURIComponent(packageId)}`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load architectural design package detail.');
  },

  async architectUpdateDesignPackage(packageId, payload) {
    const response = await apiFetch(
      `/architect/architectural-designs/${encodeURIComponent(packageId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to update draft architectural design package.');
  },

  async architectCreateDesignPackageRevision(packageId) {
    const response = await apiFetch(
      `/architect/architectural-designs/${encodeURIComponent(packageId)}/revisions`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
    return parseApiResponse(response, 'Failed to create architectural design package revision.');
  },

  async architectCheckDesignCompleteness(packageId) {
    const response = await apiFetch(
      `/architect/architectural-designs/${encodeURIComponent(packageId)}/completeness`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to check design package completeness.');
  },

  async architectSubmitDesignPackage(packageId, expectedConcurrencyVersion) {
    const response = await apiFetch(
      `/architect/architectural-designs/${encodeURIComponent(packageId)}/submit`,
      {
        method: 'POST',
        body: JSON.stringify(
          expectedConcurrencyVersion ? { expectedConcurrencyVersion } : {}
        ),
      }
    );
    return parseApiResponse(response, 'Failed to submit architectural design package.');
  },

  async architectCheckDesignApproval(packageId) {
    const response = await apiFetch(
      `/architect/architectural-designs/${encodeURIComponent(packageId)}/approval-check`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
    return parseApiResponse(response, 'Design package is not eligible for approval.');
  },

  async architectRouteDesignRevision(packageId, payload) {
    const response = await apiFetch(
      `/architect/architectural-designs/${encodeURIComponent(packageId)}/route-revision`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to route scope/requirements revision to R01.');
  },

  async architectAddDrawing(
    packageId,
    {
      file,
      title,
      category,
      description = '',
      sheetNumber = '',
      scale = '',
      revisionRemarks = '',
      expectedConcurrencyVersion,
    }
  ) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    formData.append('category', category);
    if (description) formData.append('description', description);
    if (sheetNumber) formData.append('sheetNumber', sheetNumber);
    if (scale) formData.append('scale', scale);
    if (revisionRemarks) formData.append('revisionRemarks', revisionRemarks);
    if (expectedConcurrencyVersion) {
      formData.append('expectedConcurrencyVersion', String(expectedConcurrencyVersion));
    }
    const response = await apiFetch(
      `/architect/architectural-designs/${encodeURIComponent(packageId)}/drawings`,
      {
        method: 'POST',
        body: formData,
      }
    );
    return parseApiResponse(response, 'Failed to upload architectural drawing.');
  },

  async architectUpdateDrawingMetadata(packageId, drawingId, payload) {
    const response = await apiFetch(
      `/architect/architectural-designs/${encodeURIComponent(packageId)}/drawings/${encodeURIComponent(drawingId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return parseApiResponse(response, 'Failed to update drawing metadata.');
  },

  async architectUploadDrawingRevision(
    packageId,
    drawingId,
    { file, revisionRemarks, expectedConcurrencyVersion }
  ) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('revisionRemarks', revisionRemarks);
    if (expectedConcurrencyVersion) {
      formData.append('expectedConcurrencyVersion', String(expectedConcurrencyVersion));
    }
    const response = await apiFetch(
      `/architect/architectural-designs/${encodeURIComponent(packageId)}/drawings/${encodeURIComponent(drawingId)}/revisions`,
      {
        method: 'POST',
        body: formData,
      }
    );
    return parseApiResponse(response, 'Failed to upload architectural drawing revision.');
  },

  async architectDeleteDraftDrawing(packageId, drawingId) {
    const response = await apiFetch(
      `/architect/architectural-designs/${encodeURIComponent(packageId)}/drawings/${encodeURIComponent(drawingId)}`,
      {
        method: 'DELETE',
      }
    );
    return parseApiResponse(response, 'Failed to remove draft drawing.');
  },

  async architectFetchDrawingBlob(
    packageId,
    drawingId,
    { revisionNumber, inline = false } = {}
  ) {
    const qs = inline ? '?inline=1' : '';
    const revSegment = revisionNumber ? `/revisions/${revisionNumber}` : '';
    return fetchApiBlob(
      `/architect/architectural-designs/${encodeURIComponent(packageId)}/drawings/${encodeURIComponent(drawingId)}${revSegment}/download${qs}`,
      'Failed to retrieve architectural drawing file.'
    );
  },

  // Customer Architectural Design Endpoints (R01 shared M05)
  async customerGetDesignContext(projectId) {
    const response = await apiFetch(
      `/customer/consultation-planning/architectural-designs/projects/${encodeURIComponent(projectId)}/context`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load architectural design context.');
  },

  async customerListDesignPackages({ projectId = '', status = '', designStage = '' } = {}) {
    const params = new URLSearchParams();
    if (projectId) params.set('projectId', projectId);
    if (status) params.set('status', status);
    if (designStage) params.set('designStage', designStage);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(
      `/customer/consultation-planning/architectural-designs${qs}`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load submitted architectural design packages.');
  },

  async customerGetDesignPackageDetail(packageId) {
    const response = await apiFetch(
      `/customer/consultation-planning/architectural-designs/${encodeURIComponent(packageId)}`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load design package detail.');
  },

  async customerFetchDrawingBlob(
    packageId,
    drawingId,
    { revisionNumber, inline = false } = {}
  ) {
    const qs = inline ? '?inline=1' : '';
    const revSegment = revisionNumber ? `/revisions/${revisionNumber}` : '';
    return fetchApiBlob(
      `/customer/consultation-planning/architectural-designs/${encodeURIComponent(packageId)}/drawings/${encodeURIComponent(drawingId)}${revSegment}/download${qs}`,
      'Failed to retrieve architectural drawing file.'
    );
  },

  // Admin Architectural Design Endpoints
  async adminListDesignPackages({ projectId = '', status = '' } = {}) {
    const params = new URLSearchParams();
    if (projectId) params.set('projectId', projectId);
    if (status) params.set('status', status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/admin/architectural-designs${qs}`, { method: 'GET' });
    return parseApiResponse(response, 'Failed to load architectural design packages.');
  },

  async adminGetDesignPackageDetail(packageId) {
    const response = await apiFetch(
      `/admin/architectural-designs/${encodeURIComponent(packageId)}`,
      { method: 'GET' }
    );
    return parseApiResponse(response, 'Failed to load architectural design package detail.');
  },

  async adminCheckDesignApproval(packageId) {
    const response = await apiFetch(
      `/admin/architectural-designs/${encodeURIComponent(packageId)}/approval-check`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    );
    return parseApiResponse(response, 'Design package approval readiness check failed.');
  },

  async adminFetchDrawingBlob(
    packageId,
    drawingId,
    { revisionNumber, inline = false } = {}
  ) {
    const qs = inline ? '?inline=1' : '';
    const revSegment = revisionNumber ? `/revisions/${revisionNumber}` : '';
    return fetchApiBlob(
      `/admin/architectural-designs/${encodeURIComponent(packageId)}/drawings/${encodeURIComponent(drawingId)}${revSegment}/download${qs}`,
      'Failed to retrieve architectural drawing file.'
    );
  },
};

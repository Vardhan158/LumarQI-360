import { useCallback, useEffect, useState } from 'react';
import { selectionService } from '../services/selectionService';
import { Button } from './Button';
import { Card } from './Card';
import { DocumentPreviewModal } from './DocumentPreviewModal';

const OBSERVATION_TYPES = [
  { value: 'observation', label: 'Review Observation' },
  { value: 'missing_requirement', label: 'Missing Requirement' },
  { value: 'incomplete_requirement', label: 'Incomplete Requirement' },
  { value: 'clarification_request', label: 'Clarification Request' },
  { value: 'correction_request', label: 'Customer Correction Request' },
];

const REVIEW_SECTIONS = [
  { value: 'general', label: 'General Brief' },
  { value: 'address', label: 'Property Address' },
  { value: 'plot', label: 'Plot Shape, Dimensions & Area' },
  { value: 'ownership_readiness', label: 'Ownership & Co-Owner Readiness' },
  { value: 'construction_requirements', label: 'Construction Requirements' },
  { value: 'architectural_preferences', label: 'Architectural Preferences & Amenities' },
  { value: 'budget_timeline', label: 'Estimated Budget & Timeline' },
  { value: 'supporting_documents', label: 'Supporting Documents' },
];

function formatDate(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function approvalBadgeClass(status) {
  switch (status) {
    case 'approved':
    case 'verified':
      return 'pill-green';
    case 'revision_requested':
    case 'pending':
    case 'partially_verified':
      return 'pill-amber';
    case 'rejected':
      return 'pill-red';
    default:
      return 'pill-slate';
  }
}

export function ArchitectRequirementsReviewPanel({ engagement }) {
  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState(null);
  const [errorState, setErrorState] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);

  const [form, setForm] = useState({
    observationType: 'observation',
    targetSection: 'general',
    missingFieldsText: '',
    summary: '',
    details: '',
    requestedCorrection: '',
  });

  const tenantId = engagement?.tenantId;
  const projectId = engagement?.projectId;
  const engagementStatus = engagement?.status;

  const loadReview = useCallback(async () => {
    if (!tenantId || !projectId || engagementStatus !== 'active') return;
    setLoading(true);
    setErrorState(null);
    try {
      const data = await selectionService.architectGetRequirementsReview(tenantId, projectId);
      setWorkspace(data);
    } catch (err) {
      setWorkspace(null);
      setErrorState({
        message: err.message || 'Unable to load project requirements review.',
        code: err.code || 'REVIEW_LOAD_FAILED',
        status: err.status,
        details: err.details,
      });
    } finally {
      setLoading(false);
    }
  }, [tenantId, projectId, engagementStatus]);

  useEffect(() => {
    if (!tenantId || !projectId || engagementStatus !== 'active') return undefined;
    let active = true;
    selectionService
      .architectGetRequirementsReview(tenantId, projectId)
      .then((data) => {
        if (!active) return;
        setErrorState(null);
        setWorkspace(data);
      })
      .catch((err) => {
        if (!active) return;
        setWorkspace(null);
        setErrorState({
          message: err.message || 'Unable to load project requirements review.',
          code: err.code || 'REVIEW_LOAD_FAILED',
          status: err.status,
          details: err.details,
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tenantId, projectId, engagementStatus]);

  useEffect(() => {
    return () => {
      if (previewDoc?.objectUrl) {
        URL.revokeObjectURL(previewDoc.objectUrl);
      }
    };
  }, [previewDoc]);

  const handleOpenDocument = async (doc, inline) => {
    setSubmitError('');
    try {
      const result = await selectionService.architectFetchBriefSupportingDocumentBlob(
        engagement.tenantId,
        engagement.projectId,
        doc.documentId,
        { inline }
      );
      const objectUrl = URL.createObjectURL(result.blob);
      if (inline) {
        if (previewDoc?.objectUrl) URL.revokeObjectURL(previewDoc.objectUrl);
        setPreviewDoc({
          title: doc.title,
          fileName: result.fileName,
          mimeType: result.contentType,
          objectUrl,
          doc,
        });
      } else {
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = result.fileName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      }
    } catch (err) {
      setSubmitError(err.message || 'Could not retrieve supporting document.');
    }
  };

  const handleSubmitObservation = async (e) => {
    e.preventDefault();
    if (!workspace?.brief) return;
    setSubmitting(true);
    setSubmitError('');
    setFeedback('');

    const missingFields = form.missingFieldsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      await selectionService.architectCreateRequirementsObservation(
        engagement.tenantId,
        engagement.projectId,
        {
          reviewedBriefVersion: workspace.brief.currentVersion,
          observationType: form.observationType,
          targetSection: form.targetSection,
          missingFields: missingFields.length > 0 ? missingFields : undefined,
          summary: form.summary,
          details: form.details,
          requestedCorrection: form.requestedCorrection.trim() || undefined,
        }
      );
      setFeedback(
        `Recorded ${form.observationType.replaceAll('_', ' ')} against canonical brief v${workspace.brief.currentVersion}.`
      );
      setForm((prev) => ({
        ...prev,
        missingFieldsText: '',
        summary: '',
        details: '',
        requestedCorrection: '',
      }));
      await loadReview();
    } catch (err) {
      setSubmitError(err.message || 'Could not record review observation.');
    } finally {
      setSubmitting(false);
    }
  };

  if (engagement?.status !== 'active') {
    return (
      <Card
        className="dashboard-card"
        title="Checkpoint 5 · Canonical Project Requirements Review"
        subtitle="Strict active engagement and RBAC project membership enforcement"
      >
        <div className="alert alert-danger" data-testid="cp5-inactive-engagement-state">
          <span>
            <strong>Requirements Review Unavailable ({engagement?.status}):</strong> Project
            requirements review is accessible only while the engagement is active and project
            membership permissions remain valid.
          </span>
        </div>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card
        className="dashboard-card"
        title="Checkpoint 5 · Canonical Project Requirements Review"
      >
        <div className="loading-inline" data-testid="cp5-loading-state">
          <div className="loader-spinner small"></div>
          <span>Retrieving canonical R01 project requirements via ProjectBriefReadPort...</span>
        </div>
      </Card>
    );
  }

  if (errorState) {
    const isNotMapped = errorState.code === 'PROJECT_BRIEF_NOT_FOUND';
    const isUnavailable = errorState.code === 'R01_PROJECT_REQUIREMENTS_UNAVAILABLE';
    return (
      <Card
        className="dashboard-card"
        title="Checkpoint 5 · Canonical Project Requirements Review"
        subtitle={`Scope: tenant ${engagement.tenantId} · project ${engagement.projectId}`}
      >
        <div
          className={`alert ${isNotMapped || isUnavailable ? 'alert-warning' : 'alert-danger'}`}
          role="alert"
          data-testid={isNotMapped || isUnavailable ? 'cp5-r01-blocker-state' : 'cp5-error-state'}
        >
          <div>
            <strong>
              {isNotMapped
                ? 'Canonical R01 Brief Not Yet Linked:'
                : isUnavailable
                  ? 'Canonical R01 Requirements Port Unavailable:'
                  : 'Requirements Review Access Error:'}
            </strong>{' '}
            <span>{errorState.message}</span>
            {(isNotMapped || isUnavailable) && (
              <p className="muted-note" style={{ marginTop: '8px', marginBottom: 0 }}>
                Project requirements are read strictly from the canonical R01{' '}
                <code>modules/project-requirements</code> facade via{' '}
                <code>ProjectBriefReadPort</code>. Temporary Checkpoint 4 brief fields are never
                substituted or fabricated if the customer has not yet linked this scope to a
                canonical R01 project.
              </p>
            )}
          </div>
        </div>
        <div className="doc-actions" style={{ marginTop: '10px' }}>
          <Button type="button" variant="outline" size="small" onClick={loadReview}>
            Retry Canonical Read
          </Button>
        </div>
      </Card>
    );
  }

  if (!workspace?.brief) {
    return (
      <Card
        className="dashboard-card"
        title="Checkpoint 5 · Canonical Project Requirements Review"
      >
        <div className="empty-state" data-testid="cp5-empty-state">
          No canonical R01 project requirements brief is available for this project yet.
        </div>
      </Card>
    );
  }

  const { brief, observations = [], activityLogs = [] } = workspace;

  return (
    <div className="workspace-stack" data-testid="cp5-requirements-review-panel">
      <Card
        className="dashboard-card"
        title={`Canonical Project Requirements · ${brief.projectName}`}
        subtitle={`Brief ${brief.briefId} · Version v${brief.currentVersion} · Last Updated ${formatDate(brief.lastUpdatedAt)}`}
      >
        <div className="doc-actions" style={{ marginBottom: '12px' }}>
          <span className={`status-pill ${approvalBadgeClass(brief.customerApprovalStatus)}`}>
            Customer Approval: {brief.customerApprovalStatus} (Read-Only)
          </span>
          <span className={`status-pill ${approvalBadgeClass(brief.ownershipReadiness?.verificationStatus)}`}>
            Ownership Verification: {brief.ownershipReadiness?.verificationStatus} (Read-Only)
          </span>
          <span className="status-pill pill-blue">
            Reviewed Scope: {brief.tenantId.slice(0, 8)}… / {brief.projectId.slice(0, 8)}…
          </span>
        </div>

        <div className="review-detail-grid">
          <div>
            <strong>Structured Property Address</strong>
            <p>
              {brief.propertyAddress.addressLine1}
              {brief.propertyAddress.addressLine2 ? `, ${brief.propertyAddress.addressLine2}` : ''}
              {brief.propertyAddress.landmark ? ` (Near ${brief.propertyAddress.landmark})` : ''}
              <br />
              {brief.propertyAddress.city}
              {brief.propertyAddress.district ? `, ${brief.propertyAddress.district}` : ''},{' '}
              {brief.propertyAddress.state} — {brief.propertyAddress.postalCode},{' '}
              {brief.propertyAddress.country}
            </p>
          </div>

          <div>
            <strong>Plot Shape, Dimensions &amp; Area</strong>
            <p>
              Shape: {brief.plot.shape}
              <br />
              Dimensions:{' '}
              {brief.plot.dimensions?.length && brief.plot.dimensions?.width
                ? `${brief.plot.dimensions.length} × ${brief.plot.dimensions.width} ${brief.plot.dimensions.unit}`
                : brief.plot.dimensions?.sidesDescription || 'Not specified'}
              <br />
              Area: {brief.plot.area?.value} {brief.plot.area?.unit}
              {brief.plot.roadFacing ? ` · Road Facing: ${brief.plot.roadFacing}` : ''}
            </p>
          </div>

          <div>
            <strong>Property Type &amp; Intended Use</strong>
            <p>
              Type: {brief.propertyType}
              <br />
              Intended Use: {brief.intendedUse}
            </p>
          </div>

          <div>
            <strong>Ownership &amp; Co-Owner Verification Readiness</strong>
            <p>
              Type: {brief.ownershipReadiness.ownershipType} · Status:{' '}
              {brief.ownershipReadiness.verificationStatus}
              <br />
              Co-owners:{' '}
              {brief.ownershipReadiness.coOwnersApplicable
                ? `${brief.ownershipReadiness.coOwnerCount ?? 'Applicable'} (${brief.ownershipReadiness.coOwnerVerificationStatus || 'pending'})`
                : 'Not applicable'}
              <br />
              {brief.ownershipReadiness.readinessSummary}
            </p>
          </div>

          <div>
            <strong>Customer Construction Requirements</strong>
            <p>
              {brief.constructionRequirements.summary}
              {brief.constructionRequirements.floorsPlanned !== undefined
                ? ` · Floors: ${brief.constructionRequirements.floorsPlanned}`
                : ''}
              {brief.constructionRequirements.builtUpAreaTarget
                ? ` · Built-up target: ${brief.constructionRequirements.builtUpAreaTarget.value} ${brief.constructionRequirements.builtUpAreaTarget.unit}`
                : ''}
            </p>
          </div>

          <div>
            <strong>Architectural Preferences, Amenities &amp; Functions</strong>
            <p>
              Styles: {(brief.architecturalPreferences.stylePreferences || []).join(', ') || '—'}
              <br />
              Amenities: {(brief.architecturalPreferences.amenities || []).join(', ') || '—'}
              <br />
              Functional:{' '}
              {(brief.architecturalPreferences.functionalRequirements || []).join(', ') || '—'}
            </p>
          </div>

          <div>
            <strong>Estimated Budget &amp; Expected Timeline</strong>
            <p>
              Budget: {brief.estimatedBudget?.currency || 'INR'}{' '}
              {brief.estimatedBudget?.minAmount !== undefined
                ? Number(brief.estimatedBudget.minAmount).toLocaleString()
                : '—'}{' '}
              –{' '}
              {brief.estimatedBudget?.maxAmount !== undefined
                ? Number(brief.estimatedBudget.maxAmount).toLocaleString()
                : '—'}
              <br />
              Timeline: {brief.expectedTimeline?.expectedDuration}
              {brief.expectedTimeline?.targetStartWindow
                ? ` (Start: ${brief.expectedTimeline.targetStartWindow})`
                : ''}
            </p>
          </div>
        </div>

        <h4 className="subsection-heading">Supporting Documents (RBAC Filtered)</h4>
        {(brief.supportingDocuments || []).length === 0 ? (
          <div className="empty-state">No supporting brief documents attached.</div>
        ) : (
          <div className="doc-list">
            {brief.supportingDocuments.map((doc) => (
              <div key={doc.documentId} className="doc-row">
                <div>
                  <strong>{doc.title}</strong> · <span className="muted-inline">{doc.category}</span>
                  <div className="admin-user-meta">
                    {doc.mimeType} · Required permission: <code>{doc.requiredPermission}</code>
                  </div>
                </div>
                <div className="doc-actions">
                  {doc.accessibleToArchitect ? (
                    <>
                      <Button
                        type="button"
                        size="small"
                        variant="outline"
                        onClick={() => handleOpenDocument(doc, true)}
                      >
                        Preview
                      </Button>
                      <Button
                        type="button"
                        size="small"
                        variant="primary"
                        onClick={() => handleOpenDocument(doc, false)}
                      >
                        Download
                      </Button>
                    </>
                  ) : (
                    <span className="status-pill pill-red">Restricted by RBAC</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <h4 className="subsection-heading">Requirements Version History</h4>
        {(brief.versionHistory || []).length === 0 ? (
          <div className="empty-state">No version history entries reported.</div>
        ) : (
          <div className="admin-users-list">
            {brief.versionHistory.map((ver, idx) => (
              <div key={`${ver.version}-${ver.updatedAt}-${idx}`} className="admin-user-row">
                <div className="doc-title-row">
                  <strong>
                    Version v{ver.version} · {ver.customerApprovalStatus}
                  </strong>
                  <span className="admin-user-meta">{formatDate(ver.updatedAt)}</span>
                </div>
                <div className="admin-user-meta">{ver.changeSummary}</div>
              </div>
            ))}
          </div>
        )}

        <h4 className="subsection-heading">Customer Responses &amp; Revisions</h4>
        {(brief.customerResponses || []).length === 0 ? (
          <div className="empty-state">No customer clarification responses recorded yet.</div>
        ) : (
          <div className="admin-users-list" data-testid="cp5-customer-responses-list">
            {brief.customerResponses.map((resp) => (
              <div key={resp.responseId} className="admin-user-row">
                <div className="doc-title-row">
                  <strong>
                    Response on Brief v{resp.briefVersionAtResponse}
                    {resp.resultingBriefVersion
                      ? ` → Revised to v${resp.resultingBriefVersion}`
                      : ''}
                  </strong>
                  <span className="admin-user-meta">{formatDate(resp.respondedAt)}</span>
                </div>
                <p style={{ margin: '6px 0 0' }}>{resp.message}</p>
                {(resp.revisedFields || []).length > 0 && (
                  <div className="admin-user-meta">
                    Revised fields: <code>{resp.revisedFields.join(', ')}</code>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card
        className="dashboard-card"
        title={`Record Review Observation / Clarification / Correction Request (Pinned to v${brief.currentVersion})`}
        subtitle="Customer-approved requirements, ownership verification, and customer approval status are strictly read-only. Submit structured review feedback to notify the customer."
      >
        {feedback && (
          <div className="alert alert-success" role="status">
            <span>✅ {feedback}</span>
          </div>
        )}
        {submitError && (
          <div className="alert alert-danger" role="alert">
            <span>⚠️ {submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmitObservation} className="auth-form">
          <div className="two-col-grid">
            <div className="input-group">
              <label className="input-label" htmlFor="cp5-obs-type">
                Review Action Type
              </label>
              <select
                id="cp5-obs-type"
                className="input-control select-control"
                value={form.observationType}
                onChange={(e) => setForm((p) => ({ ...p, observationType: e.target.value }))}
              >
                {OBSERVATION_TYPES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label" htmlFor="cp5-obs-section">
                Target Brief Section
              </label>
              <select
                id="cp5-obs-section"
                className="input-control select-control"
                value={form.targetSection}
                onChange={(e) => setForm((p) => ({ ...p, targetSection: e.target.value }))}
              >
                {REVIEW_SECTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="input-group">
            <label className="input-label" htmlFor="cp5-missing-fields">
              Missing or Incomplete Fields (comma-separated, required when flagging missing/incomplete)
            </label>
            <input
              id="cp5-missing-fields"
              type="text"
              className="input-control"
              placeholder="e.g., plot.setbacks, plot.roadFacing"
              value={form.missingFieldsText}
              onChange={(e) => setForm((p) => ({ ...p, missingFieldsText: e.target.value }))}
            />
          </div>

          <div className="input-group">
            <label className="input-label" htmlFor="cp5-summary">
              Observation Summary
            </label>
            <input
              id="cp5-summary"
              type="text"
              className="input-control"
              placeholder="Concise summary of finding or clarification..."
              value={form.summary}
              onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
              required
              minLength={5}
            />
          </div>

          <div className="input-group">
            <label className="input-label" htmlFor="cp5-details">
              Detailed Technical Review Notes
            </label>
            <textarea
              id="cp5-details"
              rows={3}
              className="input-control"
              placeholder="Detailed architectural observation, impact on design feasibility, or clarification questions..."
              value={form.details}
              onChange={(e) => setForm((p) => ({ ...p, details: e.target.value }))}
              required
              minLength={10}
            />
          </div>

          {form.observationType === 'correction_request' && (
            <div className="input-group">
              <label className="input-label" htmlFor="cp5-requested-correction">
                Requested Customer Correction
              </label>
              <textarea
                id="cp5-requested-correction"
                rows={2}
                className="input-control"
                placeholder="Specify the exact correction requested from the customer in R01..."
                value={form.requestedCorrection}
                onChange={(e) => setForm((p) => ({ ...p, requestedCorrection: e.target.value }))}
                required
                minLength={5}
              />
            </div>
          )}

          <Button type="submit" variant="primary" loading={submitting}>
            Submit Review Observation (v{brief.currentVersion})
          </Button>
        </form>

        <h4 className="subsection-heading" style={{ marginTop: '20px' }}>
          Recorded Architect Observations ({observations.length})
        </h4>
        {observations.length === 0 ? (
          <div className="empty-state">No review observations recorded yet for this project.</div>
        ) : (
          <div className="admin-users-list" data-testid="cp5-observations-list">
            {observations.map((obs) => (
              <div key={obs.id} className="admin-user-row">
                <div className="doc-title-row">
                  <strong>
                    {obs.summary}{' '}
                    <span className="muted-inline">
                      (Brief v{obs.reviewedBriefVersion} · {obs.targetSection})
                    </span>
                  </strong>
                  <div className="doc-actions">
                    <span className="status-pill pill-blue">{obs.observationType}</span>
                    <span
                      className={`status-pill ${
                        obs.status === 'customer_responded' ? 'pill-green' : 'pill-amber'
                      }`}
                    >
                      {obs.status === 'customer_responded' ? 'Customer Responded' : 'Open'}
                    </span>
                  </div>
                </div>
                <p style={{ margin: '6px 0 0' }}>{obs.details}</p>
                {(obs.missingFields || []).length > 0 && (
                  <p className="muted-note" style={{ margin: '4px 0 0' }}>
                    <strong>Missing/Incomplete Fields:</strong>{' '}
                    <code>{obs.missingFields.join(', ')}</code>
                  </p>
                )}
                {obs.requestedCorrection && (
                  <p className="muted-note" style={{ margin: '4px 0 0' }}>
                    <strong>Requested Correction:</strong> {obs.requestedCorrection}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        <h4 className="subsection-heading" style={{ marginTop: '20px' }}>
          Persisted Requirements Review Activity Logs ({activityLogs.length})
        </h4>
        {activityLogs.length === 0 ? (
          <div className="empty-state">No persisted review activity logs found.</div>
        ) : (
          <div className="admin-users-list">
            {activityLogs.slice(0, 12).map((entry) => (
              <div key={entry.id} className="admin-user-row">
                <div className="doc-title-row">
                  <strong className="text-capitalize">{entry.action.replaceAll('_', ' ')}</strong>
                  <span className="admin-user-meta">
                    {formatDate(entry.occurredAt)} · {entry.actorRole}
                  </span>
                </div>
                {(entry.notes || entry.reason) && (
                  <div className="admin-user-meta">{entry.notes || entry.reason}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <DocumentPreviewModal
        preview={previewDoc}
        onClose={() => {
          if (previewDoc?.objectUrl) URL.revokeObjectURL(previewDoc.objectUrl);
          setPreviewDoc(null);
        }}
        onDownload={() => {
          if (previewDoc?.doc) handleOpenDocument(previewDoc.doc, false);
        }}
      />
    </div>
  );
}

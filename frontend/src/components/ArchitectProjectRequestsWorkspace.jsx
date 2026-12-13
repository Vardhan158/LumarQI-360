import { useCallback, useEffect, useState } from 'react';
import { selectionService } from '../services/selectionService';
import { Button } from './Button';
import { Card } from './Card';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { InputField } from './InputField';

const STATUS_OPTIONS = [
  { value: '', label: 'All Requests' },
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'declined', label: 'Declined' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'expired', label: 'Expired' },
];

function statusPillClass(status) {
  switch (status) {
    case 'accepted':
    case 'active':
      return 'pill-green';
    case 'pending':
    case 'pending_customer_review':
    case 'revision_requested':
      return 'pill-amber';
    case 'declined':
    case 'rejected':
    case 'expired':
      return 'pill-red';
    case 'withdrawn':
    case 'superseded':
    default:
      return 'pill-slate';
  }
}

function formatDate(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function formatBudget(budget) {
  if (!budget) return '—';
  const cur = budget.currency || 'INR';
  if (budget.minAmount !== undefined && budget.maxAmount !== undefined) {
    return `${cur} ${Number(budget.minAmount).toLocaleString()} – ${Number(budget.maxAmount).toLocaleString()}`;
  }
  if (budget.maxAmount !== undefined) return `Up to ${cur} ${Number(budget.maxAmount).toLocaleString()}`;
  if (budget.minAmount !== undefined) return `From ${cur} ${Number(budget.minAmount).toLocaleString()}`;
  return budget.notes || 'Budget flexible';
}

function defaultValidUntilDate() {
  return new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function ArchitectProjectRequestsWorkspace({ onNavigateToMyProjects, onBackToDashboard }) {
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [items, setItems] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [pendingReplacements, setPendingReplacements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [acceptNote, setAcceptNote] = useState('');
  const [declineReason, setDeclineReason] = useState('');
  const [showDeclineBox, setShowDeclineBox] = useState(false);

  const [offerForm, setOfferForm] = useState({
    projectReference: '',
    proposedServiceScope: '',
    feeApplicable: true,
    feeAmount: '',
    feeCurrency: 'INR',
    feeStructure: 'milestone_based',
    feeNotes: '',
    estimatedDuration: '',
    deliverables: ['Concept Design & Massing', 'Good For Construction (GFC) Drawings'],
    newDeliverable: '',
    engagementTerms: '',
    validUntil: defaultValidUntilDate(),
    additionalRemarks: '',
  });

  const [previewDoc, setPreviewDoc] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadList = useCallback(async () => {
    setErrorMsg('');
    try {
      const [reqRes, notifRes, repRes] = await Promise.all([
        selectionService.architectListRequests({ status: statusFilter, search: searchQuery }),
        selectionService.architectListSelectionNotifications(),
        selectionService.architectListReplacementAssignments('awaiting_architect_acceptance'),
      ]);
      setItems(reqRes.items || []);
      setNotifications(notifRes.notifications || []);
      setPendingReplacements(repRes.items || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load project requests.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    let active = true;
    Promise.all([
      selectionService.architectListRequests({ status: statusFilter, search: searchQuery }),
      selectionService.architectListSelectionNotifications(),
      selectionService.architectListReplacementAssignments('awaiting_architect_acceptance'),
    ])
      .then(([reqRes, notifRes, repRes]) => {
        if (!active) return;
        setItems(reqRes.items || []);
        setNotifications(notifRes.notifications || []);
        setPendingReplacements(repRes.items || []);
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message || 'Failed to load project requests.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    return () => {
      if (previewDoc?.objectUrl) URL.revokeObjectURL(previewDoc.objectUrl);
    };
  }, [previewDoc]);

  const openDetail = async (requestId) => {
    setDetailLoading(true);
    setErrorMsg('');
    setFeedback('');
    setShowDeclineBox(false);
    setDeclineReason('');
    try {
      const detail = await selectionService.architectGetRequestDetail(requestId);
      setSelectedDetail(detail);
      setOfferForm((prev) => ({
        ...prev,
        projectReference: prev.projectReference || detail.request.referenceCode,
      }));
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load project request details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAcceptRequest = async () => {
    if (!selectedDetail) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const updated = await selectionService.architectAcceptRequest(
        selectedDetail.request.id,
        acceptNote.trim() || undefined
      );
      setSelectedDetail(updated);
      setAcceptNote('');
      setFeedback('Project request accepted. You can now submit a versioned engagement offer.');
      await loadList();
    } catch (err) {
      setErrorMsg(err.message || 'Could not accept project request.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeclineRequest = async (e) => {
    e.preventDefault();
    if (!selectedDetail) return;
    if (declineReason.trim().length < 5) {
      setErrorMsg('Please enter a decline reason of at least 5 characters.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const updated = await selectionService.architectDeclineRequest(
        selectedDetail.request.id,
        declineReason.trim()
      );
      setSelectedDetail(updated);
      setShowDeclineBox(false);
      setDeclineReason('');
      setFeedback('Project request declined and customer notified.');
      await loadList();
    } catch (err) {
      setErrorMsg(err.message || 'Could not decline project request.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddDeliverable = () => {
    const val = offerForm.newDeliverable.trim();
    if (!val) return;
    setOfferForm((prev) => ({
      ...prev,
      deliverables: [...prev.deliverables, val],
      newDeliverable: '',
    }));
  };

  const handleRemoveDeliverable = (idx) => {
    setOfferForm((prev) => ({
      ...prev,
      deliverables: prev.deliverables.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmitOffer = async (e) => {
    e.preventDefault();
    if (!selectedDetail) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const payload = {
        projectReference: offerForm.projectReference.trim() || selectedDetail.request.referenceCode,
        proposedServiceScope: offerForm.proposedServiceScope.trim(),
        professionalFee: {
          applicable: offerForm.feeApplicable,
          amount: offerForm.feeApplicable && offerForm.feeAmount !== '' ? Number(offerForm.feeAmount) : undefined,
          currency: offerForm.feeApplicable ? offerForm.feeCurrency.trim() || 'INR' : undefined,
          feeStructure: offerForm.feeApplicable ? offerForm.feeStructure : undefined,
          feeNotes: offerForm.feeNotes.trim() || undefined,
        },
        estimatedDuration: offerForm.estimatedDuration.trim(),
        deliverables: offerForm.deliverables,
        engagementTerms: offerForm.engagementTerms.trim(),
        validUntil: new Date(`${offerForm.validUntil}T23:59:59Z`).toISOString(),
        additionalRemarks: offerForm.additionalRemarks.trim() || undefined,
      };
      const res = await selectionService.architectSubmitOffer(selectedDetail.request.id, payload);
      setSelectedDetail(res.detail);
      setFeedback(`Engagement offer v${res.offer.versionNumber} submitted to customer.`);
      await loadList();
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit engagement offer.');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawOffer = async (offerId) => {
    if (!selectedDetail) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const updated = await selectionService.architectWithdrawOffer(
        selectedDetail.request.id,
        offerId,
        'Withdrawn by architect for revision'
      );
      setSelectedDetail(updated);
      setFeedback('Engagement offer withdrawn.');
      await loadList();
    } catch (err) {
      setErrorMsg(err.message || 'Could not withdraw engagement offer.');
    } finally {
      setBusy(false);
    }
  };

  const handlePreviewAttachment = async (att) => {
    if (!selectedDetail) return;
    setErrorMsg('');
    try {
      const { blob, contentType, fileName } = await selectionService.fetchRequestAttachmentBlob(
        selectedDetail.request.id,
        att.id,
        { inline: true }
      );
      const objectUrl = URL.createObjectURL(blob);
      setPreviewDoc({
        id: att.id,
        title: att.title,
        fileName: att.originalFileName || fileName,
        mimeType: contentType,
        objectUrl,
      });
    } catch (err) {
      setErrorMsg(err.message || 'Could not preview attachment.');
    }
  };

  const handleDownloadAttachment = async (att) => {
    if (!selectedDetail) return;
    setErrorMsg('');
    try {
      const { blob, fileName } = await selectionService.fetchRequestAttachmentBlob(
        selectedDetail.request.id,
        att.id,
        { inline: false }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.originalFileName || fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err.message || 'Could not download attachment.');
    }
  };

  const handleMarkNotifRead = async (notifId) => {
    try {
      await selectionService.architectMarkSelectionNotificationRead(notifId);
      await loadList();
    } catch {
      // ignore
    }
  };

  const unreadNotifs = notifications.filter((n) => !n.isRead);

  return (
    <div className="workspace-stack" data-testid="architect-requests-workspace">
      <div className="overview-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="eyebrow-label">Checkpoint 4 · Architect Engagement Workflow</div>
          <h1 className="section-heading">Project Requests &amp; Engagement Offers</h1>
          <p className="muted-subtitle">
            Review incoming customer project briefs, inspect authorized documents, accept or decline
            with reasons, and submit versioned engagement offers.
          </p>
        </div>
        <div className="doc-actions">
          {onBackToDashboard && (
            <Button type="button" variant="outline" onClick={onBackToDashboard}>
              &larr; Dashboard
            </Button>
          )}
          {onNavigateToMyProjects && (
            <Button type="button" variant="outline" onClick={onNavigateToMyProjects}>
              Open My Projects
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="alert alert-success" role="status">
          <span>✅ {feedback}</span>
        </div>
      )}
      {errorMsg && (
        <div className="alert alert-danger" role="alert">
          <span>⚠️ {errorMsg}</span>
        </div>
      )}

      {pendingReplacements.length > 0 && (
        <div className="alert alert-info" role="status">
          <div className="banner-alert-row" style={{ width: '100%' }}>
            <span>
              <strong>Replacement Engagement Invitation:</strong> You have{' '}
              {pendingReplacements.length} admin-approved replacement assignment(s) awaiting your
              explicit acceptance of engagement terms.
            </span>
            {onNavigateToMyProjects && (
              <Button type="button" size="small" variant="primary" onClick={onNavigateToMyProjects}>
                Review &amp; Accept in My Projects
              </Button>
            )}
          </div>
        </div>
      )}

      {unreadNotifs.length > 0 && (
        <Card className="dashboard-card" title={`Selection Updates (${unreadNotifs.length} unread)`}>
          <div className="section-list">
            {unreadNotifs.slice(0, 4).map((n) => (
              <div key={n.id} className="repeater-item notif-unread">
                <div className="doc-title-row">
                  <strong>{n.title}</strong>
                  <Button
                    type="button"
                    size="small"
                    variant="outline"
                    onClick={() => handleMarkNotifRead(n.id)}
                  >
                    Mark as Read
                  </Button>
                </div>
                <p className="muted-note">{n.message}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="dashboard-card" title="Incoming Project Requests">
        <div className="filter-bar">
          <select
            aria-label="Filter project requests by status"
            className="input-control select-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            aria-label="Search project requests"
            className="input-control"
            placeholder="Search by project name, reference code, location, property type..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Button type="button" variant="outline" onClick={loadList}>
            Refresh
          </Button>
        </div>

        {loading ? (
          <div className="loading-inline">
            <div className="loader-spinner small"></div>
            <span>Loading project requests...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state" data-testid="architect-requests-empty">
            No project requests match your current filter. Customers only see verified, eligible,
            available architects when sending requests.
          </div>
        ) : (
          <div className="admin-users-list" data-testid="architect-requests-list">
            {items.map((item) => {
              const req = item.request || item;
              return (
                <div
                  key={req.id}
                  className={`admin-user-row ${selectedDetail?.request.id === req.id ? 'selected-row' : ''}`}
                  data-testid={`arch-request-row-${req.referenceCode}`}
                >
                  <div className="doc-title-row">
                    <div>
                      <strong>{req.projectName}</strong>{' '}
                      <span className="muted-inline">({req.referenceCode})</span>
                      <div className="admin-user-meta">
                        {item.customerSummary?.displayName
                          ? `Customer: ${item.customerSummary.displayName} · `
                          : ''}
                        {req.location} · {req.propertyType} · Timeline: {req.expectedTimeline} ·{' '}
                        Budget: {formatBudget(req.budget)} · Offers: v{req.latestOfferVersion}
                      </div>
                    </div>
                    <div className="doc-actions">
                      <span className={`status-pill ${statusPillClass(req.status)}`}>
                        {req.status}
                      </span>
                      <Button
                        type="button"
                        size="small"
                        variant="primary"
                        onClick={() => openDetail(req.id)}
                      >
                        Inspect &amp; Respond
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {detailLoading && (
        <Card className="dashboard-card">
          <div className="loading-inline">
            <div className="loader-spinner small"></div>
            <span>Loading project request details...</span>
          </div>
        </Card>
      )}

      {selectedDetail && !detailLoading && (
        <Card
          className="dashboard-card"
          title={`${selectedDetail.request.projectName} (${selectedDetail.request.referenceCode})`}
          subtitle={`Status: ${selectedDetail.request.status} · Received: ${formatDate(selectedDetail.request.createdAt)}${selectedDetail.request.expiresAt ? ` · Expires: ${formatDate(selectedDetail.request.expiresAt)}` : ''}`}
        >
          <div className="review-detail-grid" data-testid="architect-request-detail">
            <div>
              <strong>Customer Disclosure</strong>
              <p>
                {selectedDetail.customerSummary?.displayName || 'Customer'}
                {selectedDetail.customerSummary?.companyOrHousehold
                  ? ` (${selectedDetail.customerSummary.companyOrHousehold})`
                  : ''}
              </p>
              <p className="muted-note">
                {selectedDetail.customerSummary?.contactEmail ||
                selectedDetail.customerSummary?.contactPhone
                  ? `${selectedDetail.customerSummary.contactEmail || ''} ${selectedDetail.customerSummary.contactPhone || ''}`
                  : 'Contact details masked until customer authorizes disclosure or engagement acceptance.'}
              </p>
            </div>
            <div>
              <strong>Location &amp; Property Type</strong>
              <p>
                {selectedDetail.request.location} · {selectedDetail.request.propertyType}
              </p>
            </div>
            <div>
              <strong>Budget &amp; Expected Timeline</strong>
              <p>
                {formatBudget(selectedDetail.request.budget)} ·{' '}
                {selectedDetail.request.expectedTimeline}
              </p>
            </div>
            <div>
              <strong>Project Scope</strong>
              <p>{selectedDetail.request.scope}</p>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>Requirements &amp; Brief</strong>
              <p>{selectedDetail.request.requirements}</p>
            </div>
          </div>

          {selectedDetail.request.declineReason && (
            <div className="alert alert-danger" style={{ marginBottom: '14px' }}>
              <span>
                <strong>Declined Reason:</strong> {selectedDetail.request.declineReason}
              </span>
            </div>
          )}

          {selectedDetail.request.withdrawnReason && (
            <div className="alert alert-warning" style={{ marginBottom: '14px' }}>
              <span>
                <strong>Withdrawn by Customer:</strong> {selectedDetail.request.withdrawnReason}
              </span>
            </div>
          )}

          <h4 className="subsection-heading">
            Authorized Project Attachments ({selectedDetail.request.attachments?.length || 0})
          </h4>
          {!selectedDetail.request.attachments?.length ? (
            <p className="empty-inline" style={{ marginBottom: '14px' }}>
              No documents attached by the customer for this request.
            </p>
          ) : (
            <div className="doc-list" style={{ marginBottom: '16px' }}>
              {selectedDetail.request.attachments.map((att) => (
                <div key={att.id} className="doc-row">
                  <div>
                    <strong>{att.title}</strong>
                    <div className="admin-user-meta">
                      {att.originalFileName} · {att.mimeType} · {Math.ceil(att.sizeBytes / 1024)} KB
                    </div>
                  </div>
                  <div className="doc-actions">
                    <Button
                      type="button"
                      size="small"
                      variant="outline"
                      onClick={() => handlePreviewAttachment(att)}
                    >
                      Preview
                    </Button>
                    <Button
                      type="button"
                      size="small"
                      variant="outline"
                      onClick={() => handleDownloadAttachment(att)}
                    >
                      Download
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Accept / Decline Workflow */}
          {selectedDetail.request.status === 'pending' && (
            <div className="decision-box" style={{ marginBottom: '16px' }}>
              <h4 className="subsection-heading">Respond to Project Request</h4>
              <div className="input-group">
                <label className="input-label" htmlFor="arch-accept-note">
                  Response Note (Optional when accepting)
                </label>
                <input
                  id="arch-accept-note"
                  type="text"
                  className="input-control"
                  value={acceptNote}
                  onChange={(e) => setAcceptNote(e.target.value)}
                  placeholder="Initial acknowledgement or site visit readiness note..."
                />
              </div>
              <div className="doc-actions">
                <Button
                  type="button"
                  variant="primary"
                  loading={busy}
                  onClick={handleAcceptRequest}
                  data-testid="accept-request-btn"
                >
                  Accept Project Request
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setShowDeclineBox((v) => !v)}
                  data-testid="toggle-decline-btn"
                >
                  {showDeclineBox ? 'Cancel Decline' : 'Decline Request'}
                </Button>
              </div>

              {showDeclineBox && (
                <form onSubmit={handleDeclineRequest} style={{ marginTop: '14px' }}>
                  <div className="input-group">
                    <label className="input-label" htmlFor="arch-decline-reason">
                      Decline Reason (Mandatory)
                    </label>
                    <textarea
                      id="arch-decline-reason"
                      rows={2}
                      className="input-control"
                      value={declineReason}
                      onChange={(e) => setDeclineReason(e.target.value)}
                      placeholder="Explain clearly why you are declining (e.g., schedule capacity, scope mismatch)..."
                      required
                    />
                  </div>
                  <Button type="submit" variant="primary" loading={busy} data-testid="confirm-decline-btn">
                    Confirm Decline &amp; Notify Customer
                  </Button>
                </form>
              )}
            </div>
          )}

          {/* Confirmed Engagement Banner */}
          {selectedDetail.engagement && (
            <div className="alert alert-success" style={{ marginBottom: '16px' }}>
              <div className="banner-alert-row" style={{ width: '100%' }}>
                <span>
                  <strong>Engagement Confirmed:</strong>{' '}
                  <code>{selectedDetail.engagement.engagementCode}</code> (Offer v
                  {selectedDetail.engagement.offerVersion}) · Status:{' '}
                  <strong>{selectedDetail.engagement.status}</strong>
                </span>
                {onNavigateToMyProjects && (
                  <Button
                    type="button"
                    size="small"
                    variant="primary"
                    onClick={onNavigateToMyProjects}
                  >
                    View in My Projects
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Engagement Offer Submission Form */}
          {selectedDetail.request.status === 'accepted' && !selectedDetail.engagement && (
            <div className="decision-box" style={{ marginBottom: '16px' }}>
              <h4 className="subsection-heading">
                {selectedDetail.request.latestOfferVersion > 0
                  ? `Submit Revised Engagement Offer (v${selectedDetail.request.latestOfferVersion + 1})`
                  : 'Submit Engagement Offer (v1)'}
              </h4>
              <p className="muted-note" style={{ marginBottom: '12px' }}>
                Fees, deliverables, and terms are architect-defined for this engagement. Submitting
                a new revision automatically supersedes any open previous offer.
              </p>
              <form onSubmit={handleSubmitOffer} className="auth-form">
                <div className="two-col-grid">
                  <InputField
                    id="offer-proj-ref"
                    label="Project Reference"
                    value={offerForm.projectReference}
                    onChange={(e) =>
                      setOfferForm((p) => ({ ...p, projectReference: e.target.value }))
                    }
                    required
                  />
                  <InputField
                    id="offer-duration"
                    label="Estimated Service Duration"
                    placeholder="e.g., 10 months"
                    value={offerForm.estimatedDuration}
                    onChange={(e) =>
                      setOfferForm((p) => ({ ...p, estimatedDuration: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="input-group">
                  <label className="input-label" htmlFor="offer-scope">
                    Proposed Service Scope
                  </label>
                  <textarea
                    id="offer-scope"
                    rows={3}
                    className="input-control"
                    placeholder="Detail concept design, statutory coordination, GFC drawings, site inspections..."
                    value={offerForm.proposedServiceScope}
                    onChange={(e) =>
                      setOfferForm((p) => ({ ...p, proposedServiceScope: e.target.value }))
                    }
                    required
                  />
                </div>

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={offerForm.feeApplicable}
                    onChange={(e) =>
                      setOfferForm((p) => ({ ...p, feeApplicable: e.target.checked }))
                    }
                  />
                  <span>Professional service fee applicable</span>
                </label>

                {offerForm.feeApplicable && (
                  <div className="three-col-grid">
                    <InputField
                      id="offer-fee-amount"
                      label="Proposed Fee Amount"
                      type="number"
                      placeholder="e.g., 550000"
                      value={offerForm.feeAmount}
                      onChange={(e) =>
                        setOfferForm((p) => ({ ...p, feeAmount: e.target.value }))
                      }
                    />
                    <InputField
                      id="offer-fee-currency"
                      label="Currency"
                      value={offerForm.feeCurrency}
                      onChange={(e) =>
                        setOfferForm((p) => ({ ...p, feeCurrency: e.target.value }))
                      }
                    />
                    <div className="input-group">
                      <label className="input-label" htmlFor="offer-fee-structure">
                        Fee Structure
                      </label>
                      <select
                        id="offer-fee-structure"
                        className="input-control select-control"
                        value={offerForm.feeStructure}
                        onChange={(e) =>
                          setOfferForm((p) => ({ ...p, feeStructure: e.target.value }))
                        }
                      >
                        <option value="milestone_based">Milestone Based</option>
                        <option value="fixed">Fixed Fee</option>
                        <option value="percentage">Percentage of Construction</option>
                        <option value="hourly">Hourly Consultation</option>
                      </select>
                    </div>
                  </div>
                )}

                <InputField
                  id="offer-fee-notes"
                  label="Fee Payment Schedule / Notes (Optional)"
                  placeholder="e.g., 20% advance, 50% GFC issue, 30% execution completion"
                  value={offerForm.feeNotes}
                  onChange={(e) => setOfferForm((p) => ({ ...p, feeNotes: e.target.value }))}
                />

                <div className="input-group">
                  <span className="input-label">Deliverables ({offerForm.deliverables.length})</span>
                  <div className="chip-grid">
                    {offerForm.deliverables.map((d, idx) => (
                      <button
                        key={`${d}-${idx}`}
                        type="button"
                        className="chip-btn selected"
                        onClick={() => handleRemoveDeliverable(idx)}
                        title="Click to remove deliverable"
                      >
                        {d} &times;
                      </button>
                    ))}
                  </div>
                  <div className="inline-add-row">
                    <input
                      type="text"
                      className="input-control"
                      placeholder="Add deliverable item..."
                      value={offerForm.newDeliverable}
                      onChange={(e) =>
                        setOfferForm((p) => ({ ...p, newDeliverable: e.target.value }))
                      }
                    />
                    <Button type="button" variant="outline" onClick={handleAddDeliverable}>
                      Add
                    </Button>
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label" htmlFor="offer-terms">
                    Engagement Terms
                  </label>
                  <textarea
                    id="offer-terms"
                    rows={3}
                    className="input-control"
                    placeholder="Revision policy, site visit cadence, termination notice, statutory responsibilities..."
                    value={offerForm.engagementTerms}
                    onChange={(e) =>
                      setOfferForm((p) => ({ ...p, engagementTerms: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="two-col-grid">
                  <InputField
                    id="offer-valid-until"
                    label="Offer Valid Until"
                    type="date"
                    value={offerForm.validUntil}
                    onChange={(e) => setOfferForm((p) => ({ ...p, validUntil: e.target.value }))}
                    required
                  />
                  <InputField
                    id="offer-remarks"
                    label="Additional Remarks (Optional)"
                    value={offerForm.additionalRemarks}
                    onChange={(e) =>
                      setOfferForm((p) => ({ ...p, additionalRemarks: e.target.value }))
                    }
                  />
                </div>

                <Button type="submit" variant="primary" loading={busy} data-testid="submit-offer-btn">
                  Submit Engagement Offer
                </Button>
              </form>
            </div>
          )}

          {/* Offer Version History */}
          <h4 className="subsection-heading">
            Offer Revision History ({selectedDetail.offers?.length || 0})
          </h4>
          {!selectedDetail.offers?.length ? (
            <p className="empty-inline">No engagement offers submitted yet.</p>
          ) : (
            <div className="section-list" style={{ marginBottom: '16px' }}>
              {selectedDetail.offers.map((offer) => (
                <div key={offer.id} className="repeater-item" data-testid={`offer-v${offer.versionNumber}`}>
                  <div className="doc-title-row">
                    <div>
                      <strong>
                        Offer v{offer.versionNumber} · {offer.projectReference}
                      </strong>
                      <div className="admin-user-meta">
                        Duration: {offer.estimatedDuration} · Valid until:{' '}
                        {formatDate(offer.validUntil)}
                      </div>
                    </div>
                    <div className="doc-actions">
                      <span className={`status-pill ${statusPillClass(offer.status)}`}>
                        {offer.status}
                      </span>
                      {(offer.status === 'pending_customer_review' ||
                        offer.status === 'revision_requested') && (
                        <Button
                          type="button"
                          size="small"
                          variant="outline"
                          disabled={busy}
                          onClick={() => handleWithdrawOffer(offer.id)}
                        >
                          Withdraw Offer
                        </Button>
                      )}
                    </div>
                  </div>
                  <p className="muted-note" style={{ marginTop: '8px' }}>
                    <strong>Scope:</strong> {offer.proposedServiceScope}
                  </p>
                  <p className="muted-note">
                    <strong>Fee:</strong>{' '}
                    {offer.professionalFee?.applicable
                      ? `${offer.professionalFee.currency || 'INR'} ${Number(offer.professionalFee.amount || 0).toLocaleString()} (${offer.professionalFee.feeStructure || 'custom'})`
                      : 'Not applicable / TBD'}
                    {offer.professionalFee?.feeNotes ? ` · ${offer.professionalFee.feeNotes}` : ''}
                  </p>
                  <p className="muted-note">
                    <strong>Deliverables:</strong> {(offer.deliverables || []).join(', ')}
                  </p>
                  <p className="muted-note">
                    <strong>Terms:</strong> {offer.engagementTerms}
                  </p>
                  {offer.customerFeedback && (
                    <div className="alert alert-info" style={{ marginTop: '8px', marginBottom: 0 }}>
                      <span>
                        <strong>Customer Feedback:</strong> {offer.customerFeedback}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Request Audit Trail */}
          <h4 className="subsection-heading">Request &amp; Offer Audit Trail</h4>
          <div className="admin-users-list">
            {(selectedDetail.auditHistory || []).slice(0, 10).map((entry) => (
              <div key={entry.id} className="admin-user-row">
                <div className="doc-title-row">
                  <strong className="text-capitalize">{entry.action.replaceAll('_', ' ')}</strong>
                  <span className="admin-user-meta">
                    {formatDate(entry.occurredAt)} · {entry.actorRole}
                  </span>
                </div>
                {(entry.reason || entry.notes) && (
                  <div className="admin-user-meta">{entry.reason || entry.notes}</div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <DocumentPreviewModal
        preview={previewDoc}
        onClose={() => {
          if (previewDoc?.objectUrl) URL.revokeObjectURL(previewDoc.objectUrl);
          setPreviewDoc(null);
        }}
        onDownload={
          previewDoc
            ? () =>
                handleDownloadAttachment({
                  id: previewDoc.id,
                  originalFileName: previewDoc.fileName,
                })
            : undefined
        }
      />
    </div>
  );
}

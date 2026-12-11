import { useCallback, useEffect, useState } from 'react';
import { selectionService } from '../services/selectionService';
import { Button } from './Button';
import { Card } from './Card';
import { InputField } from './InputField';

const REQUEST_STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'declined', label: 'Declined' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'expired', label: 'Expired' },
];

function statusPillClass(status) {
  switch (status) {
    case 'accepted':
    case 'approved':
    case 'active':
      return 'pill-green';
    case 'pending':
    case 'pending_customer_review':
    case 'pending_admin_review':
    case 'awaiting_architect_acceptance':
    case 'revision_requested':
    case 'replacement_pending':
      return 'pill-amber';
    case 'declined':
    case 'rejected':
    case 'architect_declined':
    case 'expired':
    case 'replaced':
    case 'terminated':
      return 'pill-red';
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

function defaultRequestExpiryDate() {
  return new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function CustomerSelectionWorkspace({ mode = 'requests', user }) {
  const [architects, setArchitects] = useState([]);
  const [requests, setRequests] = useState([]);
  const [engagements, setEngagements] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [requestForm, setRequestForm] = useState({
    architectUserId: '',
    projectName: '',
    location: '',
    propertyType: 'Residential Villa',
    requirements: '',
    scope: '',
    minAmount: '',
    maxAmount: '',
    currency: 'INR',
    budgetNotes: '',
    expectedTimeline: '',
    expiresAt: defaultRequestExpiryDate(),
    companyOrHousehold: '',
    discloseContactDetails: true,
  });

  const [selectedRequestDetail, setSelectedRequestDetail] = useState(null);
  const [selectedEngagementDetail, setSelectedEngagementDetail] = useState(null);
  const [offerFeedbackByOfferId, setOfferFeedbackByOfferId] = useState({});
  const [confirmAcceptOfferId, setConfirmAcceptOfferId] = useState(null);

  const [attachTitle, setAttachTitle] = useState('');
  const [attachFile, setAttachFile] = useState(null);

  const [replacementForm, setReplacementForm] = useState({
    requestType: 'replacement',
    reason: '',
    proposedReplacementArchitectUserId: '',
  });

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const refreshAll = useCallback(async () => {
    setErrorMsg('');
    try {
      const [archRes, reqRes, engRes, notifRes] = await Promise.all([
        selectionService.listEligibleArchitects(),
        selectionService.customerListRequests({ status: statusFilter, search: searchQuery }),
        selectionService.customerListEngagements(),
        selectionService.customerListNotifications(),
      ]);
      setArchitects(archRes.architects || []);
      setRequests(reqRes.items || []);
      setEngagements(engRes.engagements || []);
      setNotifications(notifRes.notifications || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load customer selection workspace.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    let active = true;
    Promise.all([
      selectionService.listEligibleArchitects(),
      selectionService.customerListRequests({ status: statusFilter, search: searchQuery }),
      selectionService.customerListEngagements(),
      selectionService.customerListNotifications(),
    ])
      .then(([archRes, reqRes, engRes, notifRes]) => {
        if (!active) return;
        const archList = archRes.architects || [];
        setArchitects(archList);
        setRequests(reqRes.items || []);
        setEngagements(engRes.engagements || []);
        setNotifications(notifRes.notifications || []);
        if (archList.length > 0) {
          setRequestForm((prev) =>
            prev.architectUserId ? prev : { ...prev, architectUserId: archList[0].architectUserId }
          );
        }
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message || 'Failed to load customer selection workspace.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, searchQuery]);

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const payload = {
        architectUserId: requestForm.architectUserId,
        projectName: requestForm.projectName.trim(),
        location: requestForm.location.trim(),
        propertyType: requestForm.propertyType.trim(),
        requirements: requestForm.requirements.trim(),
        scope: requestForm.scope.trim(),
        budget: {
          minAmount: requestForm.minAmount !== '' ? Number(requestForm.minAmount) : undefined,
          maxAmount: requestForm.maxAmount !== '' ? Number(requestForm.maxAmount) : undefined,
          currency: requestForm.currency.trim() || 'INR',
          notes: requestForm.budgetNotes.trim() || undefined,
        },
        expectedTimeline: requestForm.expectedTimeline.trim(),
        expiresAt: requestForm.expiresAt
          ? new Date(`${requestForm.expiresAt}T23:59:59Z`).toISOString()
          : undefined,
        customerDisclosure: {
          displayName: user?.name || 'Property Owner',
          companyOrHousehold: requestForm.companyOrHousehold.trim() || undefined,
          contactEmail: user?.email,
          contactPhone: user?.mobileNumber,
          discloseContactDetails: requestForm.discloseContactDetails,
        },
      };
      const res = await selectionService.customerCreateRequest(payload);
      setSelectedRequestDetail(res);
      setRequestForm((prev) => ({
        ...prev,
        projectName: '',
        location: '',
        requirements: '',
        scope: '',
        minAmount: '',
        maxAmount: '',
        budgetNotes: '',
        expectedTimeline: '',
      }));
      setFeedback(`Project request ${res.request.referenceCode} sent to eligible architect.`);
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not send project request.');
    } finally {
      setBusy(false);
    }
  };

  const openRequestDetail = async (requestId) => {
    setErrorMsg('');
    setFeedback('');
    setConfirmAcceptOfferId(null);
    try {
      const detail = await selectionService.customerGetRequestDetail(requestId);
      setSelectedRequestDetail(detail);
    } catch (err) {
      setErrorMsg(err.message || 'Could not load project request detail.');
    }
  };

  const handleUploadAttachment = async (e) => {
    e.preventDefault();
    if (!selectedRequestDetail || !attachFile) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const updated = await selectionService.customerUploadAttachment(
        selectedRequestDetail.request.id,
        {
          file: attachFile,
          title: attachTitle.trim() || attachFile.name,
        }
      );
      setSelectedRequestDetail(updated);
      setAttachTitle('');
      setAttachFile(null);
      setFeedback('Attachment uploaded securely to project request.');
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not upload attachment.');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawRequest = async (requestId) => {
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const updated = await selectionService.customerWithdrawRequest(
        requestId,
        'Withdrawn by customer'
      );
      setSelectedRequestDetail(updated);
      setFeedback('Project request withdrawn.');
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not withdraw request.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptOffer = async (offerId) => {
    if (!selectedRequestDetail) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const res = await selectionService.customerAcceptOffer(
        selectedRequestDetail.request.id,
        offerId
      );
      setSelectedRequestDetail(res.detail);
      setConfirmAcceptOfferId(null);
      setFeedback(
        `Offer accepted! Confirmed engagement ${res.engagement.engagementCode} and granted architect project membership.`
      );
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not accept engagement offer.');
    } finally {
      setBusy(false);
    }
  };

  const handleOfferFeedbackAction = async (offerId, actionType) => {
    if (!selectedRequestDetail) return;
    const text = (offerFeedbackByOfferId[offerId] || '').trim();
    if (text.length < 5) {
      setErrorMsg('Please enter feedback of at least 5 characters before submitting.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const updated =
        actionType === 'reject'
          ? await selectionService.customerRejectOffer(
              selectedRequestDetail.request.id,
              offerId,
              text
            )
          : await selectionService.customerRequestOfferRevision(
              selectedRequestDetail.request.id,
              offerId,
              text
            );
      setSelectedRequestDetail(updated);
      setOfferFeedbackByOfferId((prev) => ({ ...prev, [offerId]: '' }));
      setFeedback(
        actionType === 'reject'
          ? 'Engagement offer rejected and architect notified.'
          : 'Revision requested from architect.'
      );
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not process offer response.');
    } finally {
      setBusy(false);
    }
  };

  const openEngagementDetail = async (engagementId, { preserveFeedback = false } = {}) => {
    setErrorMsg('');
    if (!preserveFeedback) setFeedback('');
    try {
      const detail = await selectionService.customerGetEngagementDetail(engagementId);
      setSelectedEngagementDetail(detail);
    } catch (err) {
      setErrorMsg(err.message || 'Could not load engagement detail.');
    }
  };

  const handleSubmitReplacement = async (e) => {
    e.preventDefault();
    if (!selectedEngagementDetail) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const res = await selectionService.customerRequestReplacement(
        selectedEngagementDetail.engagement.id,
        {
          requestType: replacementForm.requestType,
          reason: replacementForm.reason.trim(),
          proposedReplacementArchitectUserId:
            replacementForm.requestType === 'replacement' &&
            replacementForm.proposedReplacementArchitectUserId
              ? replacementForm.proposedReplacementArchitectUserId
              : undefined,
        }
      );
      setReplacementForm({
        requestType: 'replacement',
        reason: '',
        proposedReplacementArchitectUserId: '',
      });
      await openEngagementDetail(selectedEngagementDetail.engagement.id, {
        preserveFeedback: true,
      });
      await refreshAll();
      setFeedback(
        `Submitted ${res.replacementRequest.requestType} request for administrator governance review.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit replacement request.');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkNotifRead = async (notifId) => {
    try {
      await selectionService.customerMarkNotificationRead(notifId);
      await refreshAll();
    } catch {
      // ignore
    }
  };

  const unreadNotifs = notifications.filter((n) => !n.isRead);

  return (
    <div className="workspace-stack" data-testid="customer-selection-workspace">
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

      {unreadNotifs.length > 0 && (
        <Card className="dashboard-card" title={`Project & Offer Notifications (${unreadNotifs.length} unread)`}>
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

      {mode === 'requests' && (
        <>
          <div className="alert alert-info">
            <span>
              <strong>R01 Brief Integration Disclosure:</strong> The standalone R01{' '}
              <code>project-requirements</code> module is currently a scaffold, so you can enter your
              project brief, budget, timeline, and supporting attachments directly below to engage
              platform-verified architects.
            </span>
          </div>

          {/* Eligible Verified Architects Directory */}
          <Card
            className="dashboard-card"
            title={`Eligible Verified Architects (${architects.length})`}
            subtitle="Only active architects with platform-verified, non-expired credentials and available capacity are shown."
          >
            {loading ? (
              <div className="loading-inline">
                <div className="loader-spinner small"></div>
                <span>Loading verified architects...</span>
              </div>
            ) : architects.length === 0 ? (
              <div className="empty-state">
                No verified, available architects are currently open for new requests.
              </div>
            ) : (
              <div className="section-list" data-testid="eligible-architects-list">
                {architects.map((arch) => {
                  const isSelected = requestForm.architectUserId === arch.architectUserId;
                  return (
                    <div
                      key={arch.architectUserId}
                      className={`repeater-item ${isSelected ? 'notif-unread' : ''}`}
                      data-testid={`eligible-arch-${arch.architectUserId}`}
                    >
                      <div className="doc-title-row">
                        <div>
                          <strong>{arch.name}</strong>
                          {arch.firmName ? ` · ${arch.firmName}` : ''}
                          <div className="admin-user-meta">
                            {arch.headline || 'Verified Architect'} · {arch.yearsOfExperience ?? 0}{' '}
                            yrs exp · Specializations: {(arch.specializations || []).join(', ') || 'General'}
                          </div>
                          <div className="admin-user-meta">
                            Locations:{' '}
                            {(arch.serviceLocations || [])
                              .map((l) => `${l.city}, ${l.country}`)
                              .join(' | ') || 'Remote'}
                          </div>
                        </div>
                        <div className="doc-actions">
                          <span className="status-pill pill-green">Verified</span>
                          <span className="status-pill pill-blue text-capitalize">
                            {arch.availability?.status || 'available'}
                          </span>
                          <Button
                            type="button"
                            size="small"
                            variant={isSelected ? 'primary' : 'outline'}
                            onClick={() =>
                              setRequestForm((p) => ({
                                ...p,
                                architectUserId: arch.architectUserId,
                              }))
                            }
                          >
                            {isSelected ? 'Selected' : 'Select Architect'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Create Project Request Form */}
          <Card
            className="dashboard-card"
            title="Send Project Request to Verified Architect"
            subtitle="Submit your project brief and scope directly to your selected architect."
          >
            <form onSubmit={handleCreateRequest} className="auth-form">
              <div className="two-col-grid">
                <div className="input-group">
                  <label className="input-label" htmlFor="cust-arch-select">
                    Target Verified Architect
                  </label>
                  <select
                    id="cust-arch-select"
                    className="input-control select-control"
                    value={requestForm.architectUserId}
                    onChange={(e) =>
                      setRequestForm((p) => ({ ...p, architectUserId: e.target.value }))
                    }
                    required
                  >
                    <option value="">Select an eligible architect...</option>
                    {architects.map((a) => (
                      <option key={a.architectUserId} value={a.architectUserId}>
                        {a.name} ({a.firmName || 'Independent'})
                      </option>
                    ))}
                  </select>
                </div>
                <InputField
                  id="cust-proj-name"
                  label="Project Name"
                  placeholder="e.g., Horizon Courtyard Residence"
                  value={requestForm.projectName}
                  onChange={(e) =>
                    setRequestForm((p) => ({ ...p, projectName: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="three-col-grid">
                <InputField
                  id="cust-location"
                  label="Site Location"
                  placeholder="e.g., Indiranagar, Bengaluru"
                  value={requestForm.location}
                  onChange={(e) => setRequestForm((p) => ({ ...p, location: e.target.value }))}
                  required
                />
                <InputField
                  id="cust-prop-type"
                  label="Property Type"
                  placeholder="Residential Villa / Commercial"
                  value={requestForm.propertyType}
                  onChange={(e) =>
                    setRequestForm((p) => ({ ...p, propertyType: e.target.value }))
                  }
                  required
                />
                <InputField
                  id="cust-timeline"
                  label="Expected Timeline"
                  placeholder="e.g., 12 months"
                  value={requestForm.expectedTimeline}
                  onChange={(e) =>
                    setRequestForm((p) => ({ ...p, expectedTimeline: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="cust-scope">
                  Requested Service Scope
                </label>
                <input
                  id="cust-scope"
                  type="text"
                  className="input-control"
                  placeholder="e.g., Full architectural design, structural coordination, and site supervision"
                  value={requestForm.scope}
                  onChange={(e) => setRequestForm((p) => ({ ...p, scope: e.target.value }))}
                  required
                />
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="cust-requirements">
                  Detailed Requirements &amp; Brief
                </label>
                <textarea
                  id="cust-requirements"
                  rows={3}
                  className="input-control"
                  placeholder="Plot dimensions, number of floors, sustainability goals, parking, Vastu/orientation..."
                  value={requestForm.requirements}
                  onChange={(e) =>
                    setRequestForm((p) => ({ ...p, requirements: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="three-col-grid">
                <InputField
                  id="cust-budget-min"
                  label="Min Budget"
                  type="number"
                  value={requestForm.minAmount}
                  onChange={(e) => setRequestForm((p) => ({ ...p, minAmount: e.target.value }))}
                />
                <InputField
                  id="cust-budget-max"
                  label="Max Budget"
                  type="number"
                  value={requestForm.maxAmount}
                  onChange={(e) => setRequestForm((p) => ({ ...p, maxAmount: e.target.value }))}
                />
                <InputField
                  id="cust-expires"
                  label="Request Valid Until"
                  type="date"
                  value={requestForm.expiresAt}
                  onChange={(e) => setRequestForm((p) => ({ ...p, expiresAt: e.target.value }))}
                />
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={requestForm.discloseContactDetails}
                  onChange={(e) =>
                    setRequestForm((p) => ({ ...p, discloseContactDetails: e.target.checked }))
                  }
                />
                <span>Authorize disclosure of my contact email/mobile to the selected architect</span>
              </label>

              <Button type="submit" variant="primary" loading={busy} data-testid="send-project-request-btn">
                Send Project Request
              </Button>
            </form>
          </Card>

          {/* Sent Requests List & Offer Review */}
          <Card className="dashboard-card" title="My Sent Project Requests">
            <div className="filter-bar">
              <select
                aria-label="Filter sent requests by status"
                className="input-control select-control"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {REQUEST_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label="Search sent requests"
                className="input-control"
                placeholder="Search sent project requests..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Button type="button" variant="outline" onClick={refreshAll}>
                Refresh
              </Button>
            </div>

            {requests.length === 0 ? (
              <div className="empty-state">No sent project requests yet.</div>
            ) : (
              <div className="admin-users-list" data-testid="customer-requests-list">
                {requests.map((item) => {
                  const req = item.request || item;
                  return (
                    <div key={req.id} className="admin-user-row">
                      <div className="doc-title-row">
                        <div>
                          <strong>{req.projectName}</strong>{' '}
                          <span className="muted-inline">({req.referenceCode})</span>
                          <div className="admin-user-meta">
                            {item.architectSummary?.name ? `Architect: ${item.architectSummary.name} · ` : ''}
                            {req.location} · {req.propertyType} · Offer revisions: v
                            {req.latestOfferVersion}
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
                            onClick={() => openRequestDetail(req.id)}
                          >
                            Manage &amp; Review Offers
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {selectedRequestDetail && (
            <Card
              className="dashboard-card"
              title={`Request Detail: ${selectedRequestDetail.request.projectName} (${selectedRequestDetail.request.referenceCode})`}
              subtitle={`Architect: ${selectedRequestDetail.architectSummary?.name || 'Architect'} · Status: ${selectedRequestDetail.request.status}`}
            >
              {(selectedRequestDetail.request.status === 'pending' ||
                selectedRequestDetail.request.status === 'accepted') &&
                !selectedRequestDetail.engagement && (
                  <div className="doc-actions" style={{ marginBottom: '14px' }}>
                    <Button
                      type="button"
                      size="small"
                      variant="outline"
                      disabled={busy}
                      onClick={() => handleWithdrawRequest(selectedRequestDetail.request.id)}
                    >
                      Withdraw Project Request
                    </Button>
                  </div>
                )}

              {/* Upload Attachment */}
              {!selectedRequestDetail.engagement && (
                <form onSubmit={handleUploadAttachment} className="decision-box" style={{ marginBottom: '16px' }}>
                  <h4 className="subsection-heading">Attach Brief or Site Document (PDF / Image)</h4>
                  <div className="two-col-grid">
                    <InputField
                      id="cust-attach-title"
                      label="Attachment Title"
                      placeholder="e.g., Site Boundary Plan"
                      value={attachTitle}
                      onChange={(e) => setAttachTitle(e.target.value)}
                      required
                    />
                    <div className="input-group">
                      <label className="input-label" htmlFor="cust-attach-file">
                        File (PDF, PNG, JPEG, WEBP)
                      </label>
                      <input
                        id="cust-attach-file"
                        type="file"
                        className="input-control"
                        onChange={(e) => setAttachFile(e.target.files?.[0] || null)}
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit" size="small" variant="outline" loading={busy}>
                    Upload Attachment
                  </Button>
                </form>
              )}

              {/* Offer Review Section */}
              <h4 className="subsection-heading">
                Engagement Offers ({selectedRequestDetail.offers?.length || 0})
              </h4>
              {!selectedRequestDetail.offers?.length ? (
                <p className="empty-inline">
                  Waiting for the architect to accept your request and submit an engagement offer.
                </p>
              ) : (
                <div className="section-list" data-testid="customer-offers-list">
                  {selectedRequestDetail.offers.map((offer) => {
                    const isLatestReviewable =
                      offer.status === 'pending_customer_review' &&
                      offer.versionNumber === selectedRequestDetail.request.latestOfferVersion &&
                      !selectedRequestDetail.engagement;
                    return (
                      <div key={offer.id} className="repeater-item">
                        <div className="doc-title-row">
                          <strong>
                            Offer v{offer.versionNumber} · {offer.projectReference}
                          </strong>
                          <span className={`status-pill ${statusPillClass(offer.status)}`}>
                            {offer.status}
                          </span>
                        </div>
                        <p className="muted-note">
                          <strong>Scope:</strong> {offer.proposedServiceScope}
                        </p>
                        <p className="muted-note">
                          <strong>Fee:</strong>{' '}
                          {offer.professionalFee?.applicable
                            ? `${offer.professionalFee.currency || 'INR'} ${Number(offer.professionalFee.amount || 0).toLocaleString()} (${offer.professionalFee.feeStructure || 'custom'})`
                            : 'Not applicable / TBD'}
                          {offer.professionalFee?.feeNotes
                            ? ` · ${offer.professionalFee.feeNotes}`
                            : ''}
                        </p>
                        <p className="muted-note">
                          <strong>Duration:</strong> {offer.estimatedDuration} ·{' '}
                          <strong>Valid Until:</strong> {formatDate(offer.validUntil)}
                        </p>
                        <p className="muted-note">
                          <strong>Deliverables:</strong> {(offer.deliverables || []).join(', ')}
                        </p>
                        <p className="muted-note">
                          <strong>Terms:</strong> {offer.engagementTerms}
                        </p>

                        {isLatestReviewable && (
                          <div className="decision-box" style={{ marginTop: '12px' }}>
                            <div className="input-group">
                              <label
                                className="input-label"
                                htmlFor={`offer-feedback-${offer.id}`}
                              >
                                Feedback (Required if requesting revision or rejecting)
                              </label>
                              <input
                                id={`offer-feedback-${offer.id}`}
                                type="text"
                                className="input-control"
                                placeholder="Provide revision notes or rejection reason..."
                                value={offerFeedbackByOfferId[offer.id] || ''}
                                onChange={(e) =>
                                  setOfferFeedbackByOfferId((prev) => ({
                                    ...prev,
                                    [offer.id]: e.target.value,
                                  }))
                                }
                              />
                            </div>
                            <div className="doc-actions">
                              {confirmAcceptOfferId === offer.id ? (
                                <>
                                  <Button
                                    type="button"
                                    variant="primary"
                                    loading={busy}
                                    onClick={() => handleAcceptOffer(offer.id)}
                                    data-testid={`confirm-accept-offer-v${offer.versionNumber}`}
                                  >
                                    Confirm Mutual Acceptance &amp; Assign Architect
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() => setConfirmAcceptOfferId(null)}
                                  >
                                    Cancel
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  type="button"
                                  variant="primary"
                                  disabled={busy}
                                  onClick={() => setConfirmAcceptOfferId(offer.id)}
                                  data-testid={`accept-offer-v${offer.versionNumber}`}
                                >
                                  Accept Offer v{offer.versionNumber}
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="outline"
                                disabled={busy}
                                onClick={() => handleOfferFeedbackAction(offer.id, 'revision')}
                              >
                                Request Revision
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                disabled={busy}
                                onClick={() => handleOfferFeedbackAction(offer.id, 'reject')}
                              >
                                Reject Offer
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}
        </>
      )}

      {mode === 'engagements' && (
        <>
          <Card
            className="dashboard-card"
            title="My Confirmed Architectural Engagements"
            subtitle="Projects with confirmed mutual offer acceptance. You can inspect agreed deliverables or initiate an architect replacement/termination request for administrator review."
          >
            {engagements.length === 0 ? (
              <div className="empty-state">
                No confirmed architectural engagements yet. Accept an architect&apos;s engagement
                offer to confirm a project.
              </div>
            ) : (
              <div className="admin-users-list" data-testid="customer-engagements-list">
                {engagements.map((eng) => (
                  <div key={eng.id} className="admin-user-row">
                    <div className="doc-title-row">
                      <div>
                        <strong>{eng.projectName}</strong>{' '}
                        <span className="muted-inline">({eng.engagementCode})</span>
                        <div className="admin-user-meta">
                          {eng.location} · Offer v{eng.offerVersion} · Confirmed:{' '}
                          {formatDate(eng.confirmedAt)}
                        </div>
                      </div>
                      <div className="doc-actions">
                        <span className={`status-pill ${statusPillClass(eng.status)}`}>
                          {eng.status}
                        </span>
                        <Button
                          type="button"
                          size="small"
                          variant="primary"
                          onClick={() => openEngagementDetail(eng.id)}
                        >
                          View &amp; Manage
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {selectedEngagementDetail && (
            <Card
              className="dashboard-card"
              title={`${selectedEngagementDetail.engagement.projectName} (${selectedEngagementDetail.engagement.engagementCode})`}
              subtitle={`Status: ${selectedEngagementDetail.engagement.status}`}
            >
              <div className="review-detail-grid">
                <div>
                  <strong>Agreed Scope</strong>
                  <p>{selectedEngagementDetail.engagement.agreedScope}</p>
                </div>
                <div>
                  <strong>Agreed Fee &amp; Duration</strong>
                  <p>
                    {selectedEngagementDetail.engagement.agreedFee?.applicable
                      ? `${selectedEngagementDetail.engagement.agreedFee.currency || 'INR'} ${Number(selectedEngagementDetail.engagement.agreedFee.amount || 0).toLocaleString()} (${selectedEngagementDetail.engagement.agreedFee.feeStructure || 'custom'})`
                      : 'N/A'}{' '}
                    · {selectedEngagementDetail.engagement.estimatedDuration}
                  </p>
                </div>
                <div>
                  <strong>Deliverables</strong>
                  <p>{(selectedEngagementDetail.engagement.agreedDeliverables || []).join(', ')}</p>
                </div>
                <div>
                  <strong>Terms</strong>
                  <p>{selectedEngagementDetail.engagement.agreedTerms}</p>
                </div>
              </div>

              {selectedEngagementDetail.engagement.status === 'active' && (
                <form onSubmit={handleSubmitReplacement} className="decision-box" style={{ marginBottom: '16px' }}>
                  <h4 className="subsection-heading">Request Architect Replacement or Termination</h4>
                  <p className="muted-note" style={{ marginBottom: '10px' }}>
                    Requires administrator governance approval. Existing project records and
                    deliverables remain preserved upon transition.
                  </p>
                  <div className="two-col-grid">
                    <div className="input-group">
                      <label className="input-label" htmlFor="rep-type">
                        Governance Action
                      </label>
                      <select
                        id="rep-type"
                        className="input-control select-control"
                        value={replacementForm.requestType}
                        onChange={(e) =>
                          setReplacementForm((p) => ({ ...p, requestType: e.target.value }))
                        }
                      >
                        <option value="replacement">Replace Architect</option>
                        <option value="termination">Terminate Engagement</option>
                      </select>
                    </div>
                    {replacementForm.requestType === 'replacement' && (
                      <div className="input-group">
                        <label className="input-label" htmlFor="rep-arch">
                          Proposed Replacement Architect (Optional)
                        </label>
                        <select
                          id="rep-arch"
                          className="input-control select-control"
                          value={replacementForm.proposedReplacementArchitectUserId}
                          onChange={(e) =>
                            setReplacementForm((p) => ({
                              ...p,
                              proposedReplacementArchitectUserId: e.target.value,
                            }))
                          }
                        >
                          <option value="">Decide later after approval</option>
                          {architects
                            .filter(
                              (a) =>
                                a.architectUserId !==
                                selectedEngagementDetail.engagement.architectUserId
                            )
                            .map((a) => (
                              <option key={a.architectUserId} value={a.architectUserId}>
                                {a.name} ({a.firmName || 'Independent'})
                              </option>
                            ))}
                        </select>
                      </div>
                    )}
                  </div>
                  <div className="input-group">
                    <label className="input-label" htmlFor="rep-reason">
                      Mandatory Reason (Min 10 characters)
                    </label>
                    <textarea
                      id="rep-reason"
                      rows={2}
                      className="input-control"
                      placeholder="Explain reason for replacement or termination..."
                      value={replacementForm.reason}
                      onChange={(e) =>
                        setReplacementForm((p) => ({ ...p, reason: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <Button type="submit" variant="primary" loading={busy} data-testid="submit-replacement-btn">
                    Submit Replacement / Termination Request
                  </Button>
                </form>
              )}

              {(selectedEngagementDetail.replacementRequests || []).length > 0 && (
                <>
                  <h4 className="subsection-heading">Replacement &amp; Transition Requests</h4>
                  <div className="admin-users-list" style={{ marginBottom: '16px' }}>
                    {selectedEngagementDetail.replacementRequests.map((rep) => (
                      <div key={rep.id} className="admin-user-row">
                        <div className="doc-title-row">
                          <strong className="text-capitalize">{rep.requestType}</strong>
                          <span className={`status-pill ${statusPillClass(rep.status)}`}>
                            {rep.status}
                          </span>
                        </div>
                        <div className="admin-user-meta">
                          Reason: {rep.reason}
                          {rep.status === 'awaiting_architect_acceptance' &&
                            ' · Admin approved transition; waiting for replacement architect to explicitly accept engagement terms.'}
                          {rep.replacementAcceptanceNotes &&
                            ` · Replacement Acceptance: ${rep.replacementAcceptanceNotes}`}
                          {rep.replacementDeclineReason &&
                            ` · Replacement Declined: ${rep.replacementDeclineReason}`}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <h4 className="subsection-heading">Governance &amp; Audit History</h4>
              <div className="admin-users-list">
                {(selectedEngagementDetail.auditHistory || []).map((entry) => (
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
        </>
      )}
    </div>
  );
}

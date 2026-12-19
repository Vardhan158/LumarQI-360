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
    case 'active':
      return 'pill-green';
    case 'pending':
    case 'pending_customer_review':
    case 'revision_requested':
    case 'replacement_pending':
      return 'pill-amber';
    case 'declined':
    case 'rejected':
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

export function CustomerSelectionWorkspace({ mode = 'requests', user, project }) {
  const [architects, setArchitects] = useState([]);
  const [requests, setRequests] = useState([]);
  const [engagements, setEngagements] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [requestForm, setRequestForm] = useState({
    architectUserId: '',
    projectName: project?.name || '',
    location: project?.location || '',
    propertyType: project?.propertyType || 'Residential Villa',
    requirements: project?.projectDescription || project?.projectObjectives || '',
    scope: project?.architectureTheme || 'Full Architectural Service',
    minAmount: project?.totalBudget ? Math.round(project.totalBudget * 0.05) : '',
    maxAmount: project?.totalBudget ? Math.round(project.totalBudget * 0.12) : '',
    currency: project?.currency || 'INR',
    budgetNotes: project?.additionalRequirementsNotes || '',
    expectedTimeline: project?.targetTimeline || '',
    expiresAt: defaultRequestExpiryDate(),
    companyOrHousehold: '',
    discloseContactDetails: false, // Unchecked by default per requirement 7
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
        projectId: project?._id,
        scopeVersion: project?.scopeVersion || 'v1.0',
        architectUserId: requestForm.architectUserId,
        projectName: project?.name || requestForm.projectName.trim(),
        location: project?.location || requestForm.location.trim(),
        propertyType: project?.propertyType || requestForm.propertyType.trim(),
        requirements: project?.projectDescription || project?.projectObjectives || requestForm.requirements.trim(),
        scope: project?.architectureTheme || requestForm.scope.trim(),
        budget: {
          minAmount: project?.totalBudget ? Math.round(project.totalBudget * 0.05) : (requestForm.minAmount !== '' ? Number(requestForm.minAmount) : undefined),
          maxAmount: project?.totalBudget ? Math.round(project.totalBudget * 0.12) : (requestForm.maxAmount !== '' ? Number(requestForm.maxAmount) : undefined),
          currency: project?.currency || requestForm.currency.trim() || 'INR',
          notes: project?.additionalRequirementsNotes || requestForm.budgetNotes.trim() || undefined,
        },
        expectedTimeline: project?.targetTimeline || requestForm.expectedTimeline.trim(),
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
        architectUserId: '',
        discloseContactDetails: false,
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
      setSelectedEngagementDetail(res);
      setFeedback('Replacement / termination governance request submitted successfully.');
      await refreshAll();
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
    } catch (err) {
      setErrorMsg(err.message || 'Could not mark notification read.');
    }
  };

  return (
    <div className="workspace-stack" data-testid="customer-selection-workspace">
      {errorMsg && (
        <div className="alert alert-error" role="alert">
          <span>⚠️ {errorMsg}</span>
        </div>
      )}
      {feedback && (
        <div className="alert alert-success" role="status">
          <span>✓ {feedback}</span>
        </div>
      )}

      {/* Mode navigation / overview */}
      <div className="admin-toolbar">
        <div className="admin-tabs">
          <button
            type="button"
            className={`admin-tab ${mode === 'requests' ? 'active' : ''}`}
            onClick={() => {
              setSelectedRequestDetail(null);
              setSelectedEngagementDetail(null);
            }}
          >
            Project Requests &amp; Proposals ({requests.length})
          </button>
          <button
            type="button"
            className={`admin-tab ${mode === 'engagements' ? 'active' : ''}`}
            onClick={() => {
              setSelectedRequestDetail(null);
            }}
          >
            Active Engagements &amp; Governance ({engagements.length})
          </button>
          <button
            type="button"
            className={`admin-tab ${notifications.some((n) => !n.isRead) ? 'font-bold' : ''}`}
            onClick={() => {}}
          >
            Notifications ({notifications.filter((n) => !n.isRead).length})
          </button>
        </div>
      </div>

      {mode === 'requests' && selectedRequestDetail && (
        <Card className="dashboard-card" title="Project Request & Engagement Proposals">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Request #{selectedRequestDetail.request.referenceCode} ·{' '}
                  <span className={`status-pill ${statusPillClass(selectedRequestDetail.request.status)}`}>
                    {selectedRequestDetail.request.status}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Project: {selectedRequestDetail.request.projectName} · Target Architect: <code>{selectedRequestDetail.request.architectUserId}</code>
                </p>
              </div>
              <div className="flex gap-2">
                {!['accepted', 'declined', 'withdrawn', 'expired'].includes(selectedRequestDetail.request.status) && (
                  <Button
                    type="button"
                    size="small"
                    variant="danger"
                    loading={busy}
                    onClick={() => handleWithdrawRequest(selectedRequestDetail.request.id)}
                  >
                    Withdraw Request
                  </Button>
                )}
                <Button type="button" size="small" variant="outline" onClick={() => setSelectedRequestDetail(null)}>
                  Back to List
                </Button>
              </div>
            </div>

            {/* Request Details & Proposals */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl text-xs text-slate-700">
              <div><strong>Location:</strong> {selectedRequestDetail.request.location}</div>
              <div><strong>Property Type:</strong> {selectedRequestDetail.request.propertyType}</div>
              <div><strong>Scope:</strong> {selectedRequestDetail.request.scope}</div>
              <div><strong>Timeline:</strong> {selectedRequestDetail.request.expectedTimeline}</div>
              <div className="md:col-span-2"><strong>Requirements:</strong> {selectedRequestDetail.request.requirements}</div>
            </div>

            {/* Proposals Received */}
            <h4 className="text-sm font-extrabold text-slate-900 pt-2">
              Proposals Received ({selectedRequestDetail.offers?.length || 0})
            </h4>
            {(!selectedRequestDetail.offers || selectedRequestDetail.offers.length === 0) ? (
              <p className="text-xs text-slate-500">Awaiting architect response and professional fee proposal.</p>
            ) : (
              <div className="space-y-3">
                {selectedRequestDetail.offers.map((offer) => {
                  const isAccepted = offer.status === 'accepted';
                  return (
                    <div key={offer.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <strong>Proposal v{offer.version}</strong>
                          <span className={`ml-2 status-pill ${statusPillClass(offer.status)}`}>{offer.status}</span>
                        </div>
                        <span className="font-extrabold text-slate-900 text-sm">
                          {offer.feeStructure?.currency || 'INR'} {Number(offer.feeStructure?.totalFeeAmount || 0).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{offer.proposalText}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-lg">
                        <div><strong>Milestones:</strong> {offer.feeStructure?.milestones?.length || 0} stages</div>
                        <div><strong>Deliverables:</strong> {offer.deliverablesList?.length || 0} items</div>
                        <div><strong>Valid Until:</strong> {formatDate(offer.validUntil)}</div>
                      </div>

                      {offer.status === 'pending_customer_review' && (
                        <div className="space-y-3 pt-2 border-t border-slate-100">
                          {confirmAcceptOfferId === offer.id ? (
                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-xs">
                              <p className="font-bold text-amber-900">Confirm Master Engagement Acceptance</p>
                              <p className="text-amber-800 leading-relaxed">
                                Accepting this proposal locks professional fees, binds master terms, creates engagement code, and grants the architect project access.
                              </p>
                              <div className="flex gap-2">
                                <Button
                                  type="button"
                                  size="small"
                                  variant="primary"
                                  loading={busy}
                                  onClick={() => handleAcceptOffer(offer.id)}
                                >
                                  Confirm &amp; Execute Engagement
                                </Button>
                                <Button
                                  type="button"
                                  size="small"
                                  variant="outline"
                                  onClick={() => setConfirmAcceptOfferId(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                type="button"
                                size="small"
                                variant="primary"
                                onClick={() => setConfirmAcceptOfferId(offer.id)}
                              >
                                Accept Proposal &amp; Execute Engagement
                              </Button>
                              <Button
                                type="button"
                                size="small"
                                variant="outline"
                                onClick={() => handleOfferFeedbackAction(offer.id, 'revision')}
                              >
                                Request Revision
                              </Button>
                              <Button
                                type="button"
                                size="small"
                                variant="danger"
                                onClick={() => handleOfferFeedbackAction(offer.id, 'reject')}
                              >
                                Reject Proposal
                              </Button>
                            </div>
                          )}

                          <div className="space-y-1">
                            <label className="input-label" htmlFor={`feedback-${offer.id}`}>
                              Revision Notes / Rejection Reason (min 5 chars)
                            </label>
                            <input
                              id={`feedback-${offer.id}`}
                              type="text"
                              className="input-control"
                              placeholder="Enter feedback notes..."
                              value={offerFeedbackByOfferId[offer.id] || ''}
                              onChange={(e) =>
                                setOfferFeedbackByOfferId((prev) => ({ ...prev, [offer.id]: e.target.value }))
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      )}

      {mode === 'requests' && !selectedRequestDetail && (
        <>
          {project && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold rounded-xl mb-4">
              ✓ Authoritative project scope v1.0 data loaded read-only from "{project.name}". All project brief parameters are locked and read-only.
            </div>
          )}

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
                  disabled={Boolean(project)}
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
                  disabled={Boolean(project)}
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
                  disabled={Boolean(project)}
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
                  disabled={Boolean(project)}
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
                  className={`input-control ${project ? 'opacity-60 bg-slate-100 cursor-not-allowed' : ''}`}
                  placeholder="e.g., Full architectural design, structural coordination, and site supervision"
                  value={requestForm.scope}
                  onChange={(e) => setRequestForm((p) => ({ ...p, scope: e.target.value }))}
                  disabled={Boolean(project)}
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
                  className={`input-control ${project ? 'opacity-60 bg-slate-100 cursor-not-allowed' : ''}`}
                  placeholder="Plot dimensions, number of floors, sustainability goals, parking, Vastu/orientation..."
                  value={requestForm.requirements}
                  onChange={(e) =>
                    setRequestForm((p) => ({ ...p, requirements: e.target.value }))
                  }
                  disabled={Boolean(project)}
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
                  disabled={Boolean(project)}
                />
                <InputField
                  id="cust-budget-max"
                  label="Max Budget"
                  type="number"
                  value={requestForm.maxAmount}
                  onChange={(e) => setRequestForm((p) => ({ ...p, maxAmount: e.target.value }))}
                  disabled={Boolean(project)}
                />
                <InputField
                  id="cust-expires"
                  label="Request Valid Until"
                  type="date"
                  value={requestForm.expiresAt}
                  onChange={(e) => setRequestForm((p) => ({ ...p, expiresAt: e.target.value }))}
                />
              </div>

              <label className="checkbox-row mt-4 flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <input
                  type="checkbox"
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  checked={requestForm.discloseContactDetails}
                  onChange={(e) =>
                    setRequestForm((p) => ({ ...p, discloseContactDetails: e.target.checked }))
                  }
                />
                <span className="text-xs font-semibold text-slate-700">
                  Explicitly authorize disclosure of my contact email/mobile to the selected architect before sharing contact information.
                </span>
              </label>

              <div className="mt-4">
                <Button
                  type="submit"
                  variant="primary"
                  loading={busy}
                  disabled={busy || !requestForm.architectUserId || architects.length === 0 || !requestForm.discloseContactDetails}
                  data-testid="send-project-request-btn"
                >
                  Send Project Request
                </Button>
              </div>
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
                className="input-control"
                placeholder="Search sent requests..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {loading ? (
              <div className="loading-inline">
                <div className="loader-spinner small"></div>
                <span>Loading sent requests...</span>
              </div>
            ) : requests.length === 0 ? (
              <div className="empty-state">No project requests sent yet.</div>
            ) : (
              <div className="section-list" data-testid="sent-requests-list">
                {requests.map((reqItem) => (
                  <div key={reqItem.id} className="repeater-item" data-testid={`sent-request-${reqItem.id}`}>
                    <div className="doc-title-row">
                      <div>
                        <strong>{reqItem.projectName}</strong>
                        <span className={`ml-2 status-pill ${statusPillClass(reqItem.status)}`}>
                          {reqItem.status}
                        </span>
                        <div className="admin-user-meta">
                          Request #{reqItem.referenceCode} · Architect: <code>{reqItem.architectUserId}</code> · Sent:{' '}
                          {formatDate(reqItem.createdAt)}
                        </div>
                        <div className="admin-user-meta">
                          Offers: {reqItem.offerCount ?? 0} · Valid Until: {formatDate(reqItem.expiresAt)}
                        </div>
                      </div>
                      <div className="doc-actions">
                        <Button
                          type="button"
                          size="small"
                          variant="outline"
                          onClick={() => openRequestDetail(reqItem.id)}
                        >
                          Review Proposals ({reqItem.offerCount ?? 0})
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      {mode === 'engagements' && (
        <Card className="dashboard-card" title="Active Engagements &amp; Master Agreements">
          {loading ? (
            <div className="loading-inline">
              <div className="loader-spinner small"></div>
              <span>Loading engagements...</span>
            </div>
          ) : engagements.length === 0 ? (
            <div className="empty-state">No active master engagements executed yet.</div>
          ) : (
            <div className="section-list" data-testid="engagements-list">
              {engagements.map((eng) => (
                <div key={eng.id} className="repeater-item" data-testid={`engagement-${eng.id}`}>
                  <div className="doc-title-row">
                    <div>
                      <strong>{eng.projectName}</strong>
                      <span className={`ml-2 status-pill ${statusPillClass(eng.status)}`}>{eng.status}</span>
                      <div className="admin-user-meta">
                        Code: {eng.engagementCode} · Architect: <code>{eng.architectUserId}</code> · Executed:{' '}
                        {formatDate(eng.executedAt)}
                      </div>
                      <div className="admin-user-meta">
                        Fee: {eng.feeStructure?.currency || 'INR'} {Number(eng.feeStructure?.totalFeeAmount || 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="doc-actions">
                      <Button
                        type="button"
                        size="small"
                        variant="outline"
                        onClick={() => openEngagementDetail(eng.id)}
                      >
                        View Master Agreement
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Engagement Detail / Replacement Modal or View */}
      {selectedEngagementDetail && (
        <Card className="dashboard-card" title="Master Agreement &amp; Governance Record">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Engagement {selectedEngagementDetail.engagement.engagementCode} ·{' '}
                  <span className={`status-pill ${statusPillClass(selectedEngagementDetail.engagement.status)}`}>
                    {selectedEngagementDetail.engagement.status}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Project: {selectedEngagementDetail.engagement.projectName} · Architect: <code>{selectedEngagementDetail.engagement.architectUserId}</code>
                </p>
              </div>
              <Button type="button" size="small" variant="outline" onClick={() => setSelectedEngagementDetail(null)}>
                Back to List
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl text-xs text-slate-700">
              <div><strong>Total Fee:</strong> {selectedEngagementDetail.engagement.feeStructure?.currency || 'INR'} {Number(selectedEngagementDetail.engagement.feeStructure?.totalFeeAmount || 0).toLocaleString()}</div>
              <div><strong>Executed At:</strong> {formatDate(selectedEngagementDetail.engagement.executedAt)}</div>
              <div><strong>Status:</strong> {selectedEngagementDetail.engagement.status}</div>
            </div>

            <h4 className="text-sm font-extrabold text-slate-900 pt-2">Replacement &amp; Termination Governance</h4>
            <form onSubmit={handleSubmitReplacement} className="auth-form bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="two-col-grid">
                <div className="input-group">
                  <label className="input-label" htmlFor="rep-type">Governance Action Type</label>
                  <select
                    id="rep-type"
                    className="input-control select-control"
                    value={replacementForm.requestType}
                    onChange={(e) => setReplacementForm((p) => ({ ...p, requestType: e.target.value }))}
                  >
                    <option value="replacement">Architect Replacement</option>
                    <option value="termination">Engagement Termination</option>
                  </select>
                </div>
                <InputField
                  id="rep-proposed"
                  label="Proposed Replacement Architect ID (Optional)"
                  placeholder="Enter verified architect user ID..."
                  value={replacementForm.proposedReplacementArchitectUserId}
                  onChange={(e) => setReplacementForm((p) => ({ ...p, proposedReplacementArchitectUserId: e.target.value }))}
                />
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="rep-reason">Reason for Replacement / Termination</label>
                <textarea
                  id="rep-reason"
                  rows={2}
                  className="input-control"
                  placeholder="Provide detailed justification..."
                  value={replacementForm.reason}
                  onChange={(e) => setReplacementForm((p) => ({ ...p, reason: e.target.value }))}
                  required
                />
              </div>

              <Button type="submit" variant="danger" loading={busy}>
                Submit Governance Request
              </Button>
            </form>
          </div>
        </Card>
      )}
    </div>
  );
}

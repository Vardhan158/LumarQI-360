import { useCallback, useEffect, useMemo, useState } from 'react';
import { consultationService } from '../services/consultationService';
import { ArchitecturalDesignPanel } from './ArchitecturalDesignPanel';
import { Button } from './Button';
import { Card } from './Card';
import { SiteAssessmentPanel } from './SiteAssessmentPanel';

const MODE_OPTIONS = [
  { value: 'online', label: 'Online Video Call' },
  { value: 'office_meeting', label: 'Office Meeting' },
  { value: 'site_visit', label: 'Site Visit' },
];

function statusPillClass(status) {
  switch (status) {
    case 'confirmed':
    case 'rescheduled':
    case 'completed':
      return 'pill-green';
    case 'requested':
    case 'reschedule_requested':
      return 'pill-amber';
    case 'declined':
    case 'cancelled':
      return 'pill-red';
    default:
      return 'pill-slate';
  }
}

function formatModeLabel(mode) {
  switch (mode) {
    case 'online':
    case 'video':
      return 'Online';
    case 'office_meeting':
    case 'in_person':
      return 'Office Meeting';
    case 'site_visit':
      return 'Site Visit';
    default:
      return mode || 'Online';
  }
}

export function CustomerConsultationsPanel({ onNavigateToEngagements }) {
  const [workspaceSection, setWorkspaceSection] = useState('consultations');
  const [projects, setProjects] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [past, setPast] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('schedule');

  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestForm, setRequestForm] = useState({
    projectId: '',
    title: '',
    purpose: '',
    agenda: '',
    consultationDate: '',
    startTime: '11:00',
    endTime: '12:00',
    timezone: 'Asia/Kolkata',
    meetingMode: 'online',
    meetingLocationOrNote: '',
  });

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleForm, setRescheduleForm] = useState({
    proposedDate: '',
    proposedStartTime: '15:00',
    proposedEndTime: '16:00',
    proposedTimezone: 'Asia/Kolkata',
    proposedMode: 'online',
    reason: '',
  });
  const [rescheduleRespondRemarks, setRescheduleRespondRemarks] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [itemDraft, setItemDraft] = useState({});

  const [docTitle, setDocTitle] = useState('');
  const [docFile, setDocFile] = useState(null);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadSchedule = useCallback(async () => {
    setErrorMsg('');
    try {
      const [projRes, schedRes] = await Promise.all([
        consultationService.customerListProjects(),
        consultationService.customerListConsultations(),
      ]);
      const projList = projRes.projects || [];
      setProjects(projList);
      setRequestForm((prev) => ({
        ...prev,
        projectId: prev.projectId || projList[0]?.projectId || '',
      }));
      setUpcoming(schedRes.upcoming || []);
      setPast(schedRes.past || []);
      setNotifications(schedRes.notifications || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load customer consultations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      consultationService.customerListProjects(),
      consultationService.customerListConsultations(),
    ])
      .then(([projRes, schedRes]) => {
        if (!active) return;
        const projList = projRes.projects || [];
        setProjects(projList);
        setRequestForm((prev) => ({
          ...prev,
          projectId: prev.projectId || projList[0]?.projectId || '',
        }));
        setUpcoming(schedRes.upcoming || []);
        setPast(schedRes.past || []);
        setNotifications(schedRes.notifications || []);
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message || 'Failed to load customer consultations.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openDetail = useCallback(async (consultationId) => {
    if (!consultationId) return;
    setSelectedId(consultationId);
    setDetailLoading(true);
    setErrorMsg('');
    try {
      const res = await consultationService.customerGetConsultationDetail(consultationId);
      setDetail(res);
      setRescheduleForm({
        proposedDate: res.consultation.consultationDate || '',
        proposedStartTime: res.consultation.startTime || '11:00',
        proposedEndTime: res.consultation.endTime || '12:00',
        proposedTimezone: res.consultation.timezone || 'Asia/Kolkata',
        proposedMode: res.consultation.meetingMode || 'online',
        reason: '',
      });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load consultation detail.');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const allConsultations = useMemo(() => [...upcoming, ...past], [upcoming, past]);

  const calendarGroups = useMemo(() => {
    const groups = new Map();
    for (const item of allConsultations) {
      const key = item.consultationDate || 'Unscheduled';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [allConsultations]);

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.customerRequestConsultation(requestForm);
      setShowRequestForm(false);
      setRequestForm((prev) => ({
        ...prev,
        title: '',
        purpose: '',
        agenda: '',
        meetingLocationOrNote: '',
      }));
      await loadSchedule();
      await openDetail(res.consultation.id);
      setFeedback('Consultation request sent to your assigned architect.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to request consultation.');
    } finally {
      setBusy(false);
    }
  };

  const handleProposeReschedule = async (e) => {
    e.preventDefault();
    if (!detail?.consultation) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationService.customerProposeReschedule(
        detail.consultation.id,
        rescheduleForm
      );
      setRescheduleOpen(false);
      await Promise.all([loadSchedule(), openDetail(detail.consultation.id)]);
      setFeedback('Reschedule request sent to architect.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to propose reschedule.');
    } finally {
      setBusy(false);
    }
  };

  const handleRespondReschedule = async (decision) => {
    if (!detail?.consultation) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationService.customerRespondToReschedule(detail.consultation.id, {
        decision,
        remarks: rescheduleRespondRemarks || undefined,
      });
      setRescheduleRespondRemarks('');
      await Promise.all([loadSchedule(), openDetail(detail.consultation.id)]);
      setFeedback(
        decision === 'accept'
          ? 'Reschedule confirmed!'
          : 'Reschedule declined; original slot kept.'
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to respond to reschedule.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!detail?.consultation) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationService.customerCancelConsultation(
        detail.consultation.id,
        cancelReason
      );
      setCancelReason('');
      await Promise.all([loadSchedule(), openDetail(detail.consultation.id)]);
      setFeedback('Consultation cancelled.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to cancel consultation.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateCustomerActionItem = async (actionItemId, currentItem) => {
    if (!detail?.consultation) return;
    const draft = itemDraft[actionItemId] || {};
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationService.customerUpdateActionItem(detail.consultation.id, actionItemId, {
        status: draft.status || currentItem.status,
        progressNote: draft.progressNote ?? currentItem.progressNote ?? '',
      });
      await openDetail(detail.consultation.id);
      setFeedback('Action item progress saved.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update action item.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!detail?.consultation || !docFile) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationService.customerUploadDocument(detail.consultation.id, {
        file: docFile,
        title: docTitle || docFile.name,
      });
      setDocTitle('');
      setDocFile(null);
      await openDetail(detail.consultation.id);
      setFeedback('Document uploaded to consultation.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to upload consultation document.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadDoc = async (docId) => {
    if (!detail?.consultation) return;
    try {
      const { blob, fileName } = await consultationService.customerFetchDocumentBlob(
        detail.consultation.id,
        docId
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to download document.');
    }
  };

  const c = detail?.consultation;
  const isTerminal = c && ['cancelled', 'declined', 'completed'].includes(c.status);

  if (workspaceSection === 'site-assessment') {
    return (
      <div className="workspace-stack">
        <div className="workspace-tabs">
          <button
            type="button"
            className="workspace-tab"
            onClick={() => setWorkspaceSection('consultations')}
          >
            Consultations (CP6)
          </button>
          <button
            type="button"
            className="workspace-tab active"
            onClick={() => setWorkspaceSection('site-assessment')}
          >
            Site Visits &amp; Assessment Reports (CP7)
          </button>
          <button
            type="button"
            className="workspace-tab"
            onClick={() => setWorkspaceSection('architectural-design')}
          >
            Architectural Design &amp; Drawings (CP8)
          </button>
        </div>
        <SiteAssessmentPanel mode="customer" />
      </div>
    );
  }

  if (workspaceSection === 'architectural-design') {
    return (
      <div className="workspace-stack">
        <div className="workspace-tabs">
          <button
            type="button"
            className="workspace-tab"
            onClick={() => setWorkspaceSection('consultations')}
          >
            Consultations (CP6)
          </button>
          <button
            type="button"
            className="workspace-tab"
            onClick={() => setWorkspaceSection('site-assessment')}
          >
            Site Visits &amp; Assessment Reports (CP7)
          </button>
          <button
            type="button"
            className="workspace-tab active"
            onClick={() => setWorkspaceSection('architectural-design')}
          >
            Architectural Design &amp; Drawings (CP8)
          </button>
        </div>
        <ArchitecturalDesignPanel mode="customer" />
      </div>
    );
  }

  return (
    <div className="workspace-stack">
      <div className="workspace-tabs">
        <button
          type="button"
          className="workspace-tab active"
          onClick={() => setWorkspaceSection('consultations')}
        >
          Consultations (CP6)
        </button>
        <button
          type="button"
          className="workspace-tab"
          onClick={() => setWorkspaceSection('site-assessment')}
        >
          Site Visits &amp; Assessment Reports (CP7)
        </button>
        <button
          type="button"
          className="workspace-tab"
          onClick={() => setWorkspaceSection('architectural-design')}
        >
          Architectural Design &amp; Drawings (CP8)
        </button>
      </div>
      <Card
        className="dashboard-card"
        title="My Architect Consultations (R01 / M05)"
        subtitle="Request consultations with your engaged architect, manage reschedules, review consultation summaries, and track your action items."
      >
        <div className="action-row" style={{ marginBottom: '12px' }}>
          <Button
            size="small"
            variant="primary"
            onClick={() => setShowRequestForm((prev) => !prev)}
            disabled={projects.length === 0}
          >
            {showRequestForm ? 'Close Request Form' : '+ Request Consultation'}
          </Button>
          <Button
            size="small"
            variant={viewMode === 'schedule' ? 'primary' : 'outline'}
            onClick={() => setViewMode('schedule')}
          >
            Schedule List
          </Button>
          <Button
            size="small"
            variant={viewMode === 'calendar' ? 'primary' : 'outline'}
            onClick={() => setViewMode('calendar')}
          >
            Calendar View
          </Button>
          <Button size="small" variant="outline" onClick={loadSchedule}>
            Refresh
          </Button>
        </div>

        {feedback && (
          <div className="alert alert-success">
            <span>✅ {feedback}</span>
          </div>
        )}
        {errorMsg && (
          <div className="alert alert-danger">
            <span>⚠️ {errorMsg}</span>
          </div>
        )}

        {projects.length === 0 && !loading && (
          <div className="alert alert-warning">
            <span>
              You need an active confirmed architect engagement before requesting a consultation.
            </span>
          </div>
        )}

        {showRequestForm && projects.length > 0 && (
          <form onSubmit={handleRequestSubmit} className="subcard" style={{ marginBottom: '16px' }}>
            <h4 style={{ marginTop: 0 }}>Request Architect Consultation</h4>
            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cust-req-project">
                  Project with Active Architect *
                </label>
                <select
                  id="cust-req-project"
                  className="input-control select-control"
                  value={requestForm.projectId}
                  onChange={(e) =>
                    setRequestForm((p) => ({ ...p, projectId: e.target.value }))
                  }
                  required
                >
                  {projects.map((p) => (
                    <option key={p.projectId} value={p.projectId}>
                      {p.projectName} — {p.architectName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cust-req-mode">
                  Preferred Mode *
                </label>
                <select
                  id="cust-req-mode"
                  className="input-control select-control"
                  value={requestForm.meetingMode}
                  onChange={(e) =>
                    setRequestForm((p) => ({ ...p, meetingMode: e.target.value }))
                  }
                >
                  {MODE_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cust-req-title">
                  Title
                </label>
                <input
                  id="cust-req-title"
                  className="input-control"
                  value={requestForm.title}
                  onChange={(e) => setRequestForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., Floor Plan Walkthrough"
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cust-req-purpose">
                  Purpose *
                </label>
                <input
                  id="cust-req-purpose"
                  className="input-control"
                  value={requestForm.purpose}
                  onChange={(e) => setRequestForm((p) => ({ ...p, purpose: e.target.value }))}
                  placeholder="What would you like to discuss?"
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="cust-req-agenda">
                Agenda / Questions
              </label>
              <textarea
                id="cust-req-agenda"
                className="input-control"
                rows={2}
                value={requestForm.agenda}
                onChange={(e) => setRequestForm((p) => ({ ...p, agenda: e.target.value }))}
                placeholder="List topics or questions for your architect"
              />
            </div>

            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cust-req-date">
                  Preferred Date *
                </label>
                <input
                  id="cust-req-date"
                  type="date"
                  className="input-control"
                  value={requestForm.consultationDate}
                  onChange={(e) =>
                    setRequestForm((p) => ({ ...p, consultationDate: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cust-req-tz">
                  Timezone *
                </label>
                <input
                  id="cust-req-tz"
                  className="input-control"
                  value={requestForm.timezone}
                  onChange={(e) => setRequestForm((p) => ({ ...p, timezone: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cust-req-start">
                  Start Time *
                </label>
                <input
                  id="cust-req-start"
                  type="time"
                  className="input-control"
                  value={requestForm.startTime}
                  onChange={(e) => setRequestForm((p) => ({ ...p, startTime: e.target.value }))}
                  required
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cust-req-end">
                  End Time *
                </label>
                <input
                  id="cust-req-end"
                  type="time"
                  className="input-control"
                  value={requestForm.endTime}
                  onChange={(e) => setRequestForm((p) => ({ ...p, endTime: e.target.value }))}
                  required
                />
              </div>
            </div>

            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Submitting...' : 'Submit Consultation Request'}
            </Button>
          </form>
        )}

        {notifications.length > 0 && (
          <div className="alert alert-info" style={{ marginBottom: '14px' }}>
            <strong>Latest Consultation Update:</strong> {notifications[0].message}
          </div>
        )}

        {loading ? (
          <p className="muted-text">Loading your consultations...</p>
        ) : viewMode === 'calendar' ? (
          <div className="workspace-stack">
            {calendarGroups.length === 0 ? (
              <p className="muted-text">No consultations scheduled yet.</p>
            ) : (
              calendarGroups.map(([dateKey, items]) => (
                <div key={dateKey} className="consultation-calendar-day">
                  <div className="consultation-calendar-date">{dateKey}</div>
                  <div className="consultation-calendar-slots">
                    {items.map((item) => (
                      <button
                        type="button"
                        key={item.id}
                        className={`list-row-card ${selectedId === item.id ? 'selected-row' : ''}`}
                        onClick={() => openDetail(item.id)}
                        style={{ textAlign: 'left', width: '100%' }}
                      >
                        <div className="list-row-main">
                          <strong>
                            {item.startTime}–{item.endTime} ({item.timezone}) · {item.title}
                          </strong>
                          <span className="muted-text">
                            {item.projectName} · Architect: {item.architectName}
                          </span>
                        </div>
                        <span className={`status-pill ${statusPillClass(item.status)}`}>
                          {item.status}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="dashboard-split-grid">
            <div>
              <h4>Upcoming Consultations ({upcoming.length})</h4>
              {upcoming.length === 0 ? (
                <p className="muted-text">No upcoming consultations.</p>
              ) : (
                <div className="workspace-stack">
                  {upcoming.map((item) => (
                    <div
                      key={item.id}
                      className={`list-row-card ${selectedId === item.id ? 'selected-row' : ''}`}
                      onClick={() => openDetail(item.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === 'Enter' && openDetail(item.id)}
                    >
                      <div className="list-row-main">
                        <strong>{item.title}</strong>
                        <span className="muted-text">
                          {item.projectName} · {item.consultationDate} {item.startTime}–
                          {item.endTime} ({item.timezone})
                        </span>
                        <span className="muted-text">
                          Architect: {item.architectName} · {formatModeLabel(item.meetingMode)}
                        </span>
                      </div>
                      <span className={`status-pill ${statusPillClass(item.status)}`}>
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4>Past &amp; Closed Consultations ({past.length})</h4>
              {past.length === 0 ? (
                <p className="muted-text">No past consultations.</p>
              ) : (
                <div className="workspace-stack">
                  {past.map((item) => (
                    <div
                      key={item.id}
                      className={`list-row-card ${selectedId === item.id ? 'selected-row' : ''}`}
                      onClick={() => openDetail(item.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === 'Enter' && openDetail(item.id)}
                    >
                      <div className="list-row-main">
                        <strong>{item.title}</strong>
                        <span className="muted-text">
                          {item.projectName} · {item.consultationDate} {item.startTime}–
                          {item.endTime}
                        </span>
                      </div>
                      <span className={`status-pill ${statusPillClass(item.status)}`}>
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Card>

      {detailLoading && (
        <Card className="dashboard-card">
          <p className="muted-text">Loading consultation details...</p>
        </Card>
      )}

      {c && !detailLoading && (
        <Card
          className="dashboard-card"
          title={`Consultation: ${c.title}`}
          subtitle={`${c.projectName} · Architect: ${c.architectName} · Linked Brief v${c.associatedRequirementsVersion ?? detail.currentRequirementsVersion}`}
        >
          <div className="detail-meta-strip">
            <span className={`status-pill ${statusPillClass(c.status)}`}>{c.status}</span>
            <span>
              <strong>Date &amp; Time:</strong> {c.consultationDate} {c.startTime}–{c.endTime} (
              {c.timezone})
            </span>
            <span>
              <strong>Mode:</strong> {formatModeLabel(c.meetingMode)}
            </span>
          </div>

          <p>
            <strong>Purpose:</strong> {c.purpose}
          </p>
          {c.agenda && (
            <p>
              <strong>Agenda:</strong> {c.agenda}
            </p>
          )}
          {c.declinedReason && (
            <div className="alert alert-danger">
              <span>
                <strong>Decline Reason:</strong> {c.declinedReason}
              </span>
            </div>
          )}
          {c.cancellationReason && (
            <div className="alert alert-danger">
              <span>
                <strong>Cancellation Reason:</strong> {c.cancellationReason}
              </span>
            </div>
          )}

          {c.status === 'reschedule_requested' && c.pendingReschedule && (
            <div className="alert alert-warning" style={{ marginBottom: '16px' }}>
              <div>
                <strong>Pending Reschedule Proposal ({c.pendingReschedule.requestedByRole}):</strong>{' '}
                {c.pendingReschedule.proposedDate} {c.pendingReschedule.proposedStartTime}–
                {c.pendingReschedule.proposedEndTime} ({c.pendingReschedule.proposedTimezone})
                <br />
                <span>Reason: {c.pendingReschedule.reason}</span>
              </div>
              {c.pendingReschedule.requestedByRole !== 'customer' && (
                <div className="action-row" style={{ marginTop: '8px' }}>
                  <input
                    className="input-control"
                    placeholder="Optional response note"
                    value={rescheduleRespondRemarks}
                    onChange={(e) => setRescheduleRespondRemarks(e.target.value)}
                    style={{ maxWidth: '280px' }}
                  />
                  <Button
                    size="small"
                    variant="primary"
                    disabled={busy}
                    onClick={() => handleRespondReschedule('accept')}
                  >
                    Accept Reschedule
                  </Button>
                  <Button
                    size="small"
                    variant="outline"
                    disabled={busy}
                    onClick={() => handleRespondReschedule('reject')}
                  >
                    Decline Proposal
                  </Button>
                </div>
              )}
            </div>
          )}

          {!isTerminal && (
            <div className="subcard" style={{ marginBottom: '16px' }}>
              <div className="action-row" style={{ marginBottom: '10px' }}>
                <Button
                  size="small"
                  variant="outline"
                  onClick={() => setRescheduleOpen((prev) => !prev)}
                >
                  {rescheduleOpen ? 'Close Reschedule Form' : 'Propose Reschedule'}
                </Button>
              </div>
              {rescheduleOpen && (
                <form onSubmit={handleProposeReschedule} style={{ marginBottom: '12px' }}>
                  <div className="two-col-grid">
                    <div className="input-group">
                      <label className="input-label">New Date</label>
                      <input
                        type="date"
                        className="input-control"
                        value={rescheduleForm.proposedDate}
                        onChange={(e) =>
                          setRescheduleForm((p) => ({ ...p, proposedDate: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="input-group">
                      <label className="input-label">New Mode</label>
                      <select
                        className="input-control select-control"
                        value={rescheduleForm.proposedMode}
                        onChange={(e) =>
                          setRescheduleForm((p) => ({ ...p, proposedMode: e.target.value }))
                        }
                      >
                        {MODE_OPTIONS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="two-col-grid">
                    <div className="input-group">
                      <label className="input-label">New Start Time</label>
                      <input
                        type="time"
                        className="input-control"
                        value={rescheduleForm.proposedStartTime}
                        onChange={(e) =>
                          setRescheduleForm((p) => ({ ...p, proposedStartTime: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="input-group">
                      <label className="input-label">New End Time</label>
                      <input
                        type="time"
                        className="input-control"
                        value={rescheduleForm.proposedEndTime}
                        onChange={(e) =>
                          setRescheduleForm((p) => ({ ...p, proposedEndTime: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>
                  <div className="input-group">
                    <label className="input-label">Reschedule Reason *</label>
                    <input
                      className="input-control"
                      value={rescheduleForm.reason}
                      onChange={(e) =>
                        setRescheduleForm((p) => ({ ...p, reason: e.target.value }))
                      }
                      placeholder="Explain why rescheduling is needed"
                      required
                    />
                  </div>
                  <Button size="small" type="submit" variant="primary" disabled={busy}>
                    Submit Reschedule Proposal
                  </Button>
                </form>
              )}

              <div className="action-row">
                <input
                  className="input-control"
                  style={{ maxWidth: '340px' }}
                  placeholder="Cancellation reason (min 5 chars)"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
                <Button size="small" variant="outline" disabled={busy} onClick={handleCancel}>
                  Cancel Consultation
                </Button>
              </div>
            </div>
          )}

          {/* Customer-visible Summary & Preferences (Internal architect notes never shown) */}
          <div className="subcard" style={{ marginBottom: '16px' }}>
            <h4 style={{ marginTop: 0 }}>Consultation Summary &amp; Captured Preferences</h4>
            {c.discussionSummary ? (
              <p>
                <strong>Discussion Summary:</strong> {c.discussionSummary}
              </p>
            ) : (
              <p className="muted-text">Discussion summary has not been published yet.</p>
            )}
            {c.architectNotes && (
              <p>
                <strong>Architect Notes:</strong> {c.architectNotes}
              </p>
            )}
            {(c.capturedPreferences || []).length > 0 && (
              <p>
                <strong>Captured Preferences:</strong> {c.capturedPreferences.join(', ')}
              </p>
            )}
            {(c.designExpectations || []).length > 0 && (
              <p>
                <strong>Design Expectations:</strong> {c.designExpectations.join(', ')}
              </p>
            )}
            {(c.functionalRequirements || []).length > 0 && (
              <p>
                <strong>Functional Requirements:</strong> {c.functionalRequirements.join(', ')}
              </p>
            )}
            {c.requiresBriefRevision && (
              <div className="alert alert-warning" style={{ marginTop: '8px' }}>
                <div>
                  <strong>Brief Revision Suggested:</strong>{' '}
                  {c.suggestedRevisionSummary ||
                    'Your architect flagged requirement updates for formal brief clarification.'}
                </div>
                {onNavigateToEngagements && (
                  <Button
                    size="small"
                    variant="outline"
                    onClick={onNavigateToEngagements}
                    style={{ marginTop: '6px' }}
                  >
                    Open My Engagements to Revise Brief
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Action Items */}
          <div className="subcard" style={{ marginBottom: '16px' }}>
            <h4 style={{ marginTop: 0 }}>Follow-up Action Items ({(c.actionItems || []).length})</h4>
            {(c.actionItems || []).length === 0 ? (
              <p className="muted-text">No action items assigned yet.</p>
            ) : (
              <div className="workspace-stack">
                {c.actionItems.map((item) => {
                  const draft = itemDraft[item.id] || {};
                  const canUpdate = item.responsibleRole === 'customer';
                  return (
                    <div key={item.id} className="list-row-card">
                      <div className="list-row-main">
                        <strong>{item.title}</strong>
                        <span className="muted-text">
                          Assigned: {item.responsibleName} ({item.responsibleRole}) · Due:{' '}
                          {item.dueDate} · Status: {item.status}
                        </span>
                        {item.progressNote && (
                          <span className="muted-text">Note: {item.progressNote}</span>
                        )}
                      </div>
                      {canUpdate && !['cancelled', 'declined'].includes(c.status) && (
                        <div className="action-row">
                          <select
                            className="input-control select-control"
                            style={{ width: '150px' }}
                            value={draft.status || item.status}
                            onChange={(e) =>
                              setItemDraft((p) => ({
                                ...p,
                                [item.id]: { ...p[item.id], status: e.target.value },
                              }))
                            }
                          >
                            <option value="pending">pending</option>
                            <option value="in_progress">in_progress</option>
                            <option value="completed">completed</option>
                          </select>
                          <input
                            className="input-control"
                            style={{ width: '180px' }}
                            placeholder="Progress note"
                            value={draft.progressNote ?? item.progressNote ?? ''}
                            onChange={(e) =>
                              setItemDraft((p) => ({
                                ...p,
                                [item.id]: { ...p[item.id], progressNote: e.target.value },
                              }))
                            }
                          />
                          <Button
                            size="small"
                            variant="outline"
                            disabled={busy}
                            onClick={() => handleUpdateCustomerActionItem(item.id, item)}
                          >
                            Save Progress
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Supporting Documents */}
          <div className="subcard" style={{ marginBottom: '16px' }}>
            <h4 style={{ marginTop: 0 }}>
              Supporting Documents ({(c.supportingDocuments || []).length})
            </h4>
            {!['cancelled', 'declined'].includes(c.status) && (
              <form onSubmit={handleUploadDoc} className="action-row" style={{ marginBottom: '12px' }}>
                <input
                  className="input-control"
                  style={{ maxWidth: '220px' }}
                  placeholder="Document title *"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  required
                />
                <input
                  type="file"
                  accept=".pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                  required
                />
                <Button size="small" type="submit" variant="primary" disabled={busy || !docFile}>
                  Upload Document
                </Button>
              </form>
            )}

            {(c.supportingDocuments || []).length === 0 ? (
              <p className="muted-text">No consultation documents uploaded.</p>
            ) : (
              <div className="workspace-stack">
                {c.supportingDocuments.map((doc) => (
                  <div key={doc.id} className="list-row-card">
                    <div className="list-row-main">
                      <strong>{doc.title}</strong>
                      <span className="muted-text">
                        {doc.originalFileName} ({doc.mimeType})
                      </span>
                    </div>
                    <Button size="small" variant="outline" onClick={() => handleDownloadDoc(doc.id)}>
                      Download
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reschedule History */}
          {(c.reschedulingHistory || []).length > 0 && (
            <div className="subcard">
              <h4 style={{ marginTop: 0 }}>Rescheduling History</h4>
              <div className="workspace-stack">
                {c.reschedulingHistory.map((h) => (
                  <div key={h.version} className="activity-timeline-item">
                    <strong>
                      v{h.version} ({h.status})
                    </strong>
                    <div className="muted-text">
                      {h.previousDate} {h.previousStartTime}–{h.previousEndTime} → {h.proposedDate}{' '}
                      {h.proposedStartTime}–{h.proposedEndTime} · Reason: {h.reason}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

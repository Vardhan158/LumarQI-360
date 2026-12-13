import { useCallback, useEffect, useMemo, useState } from 'react';
import { consultationService } from '../services/consultationService';
import { ArchitecturalDesignPanel } from './ArchitecturalDesignPanel';
import { Button } from './Button';
import { Card } from './Card';
import { SiteAssessmentPanel } from './SiteAssessmentPanel';

const STATUS_FILTERS = [
  { value: '', label: 'All Statuses' },
  { value: 'requested', label: 'Requested' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'reschedule_requested', label: 'Reschedule Requested' },
  { value: 'rescheduled', label: 'Rescheduled' },
  { value: 'completed', label: 'Completed' },
  { value: 'declined', label: 'Declined' },
  { value: 'cancelled', label: 'Cancelled' },
];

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

function splitLinesOrCommas(text) {
  return String(text || '')
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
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
    case 'phone':
      return 'Phone';
    default:
      return mode || 'Online';
  }
}

export function ArchitectConsultationsPanel({ onBackToDashboard }) {
  const [workspaceSection, setWorkspaceSection] = useState('consultations');
  const [projects, setProjects] = useState([]);
  const [projectFilter, setProjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [viewMode, setViewMode] = useState('schedule'); // 'schedule' | 'calendar'
  const [upcoming, setUpcoming] = useState([]);
  const [past, setPast] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    projectId: '',
    title: '',
    purpose: '',
    agenda: '',
    consultationDate: '',
    startTime: '10:00',
    endTime: '11:00',
    timezone: 'Asia/Kolkata',
    meetingMode: 'online',
    meetingLocationOrNote: '',
  });

  const [confirmRemarks, setConfirmRemarks] = useState('');
  const [declineReason, setDeclineReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleForm, setRescheduleForm] = useState({
    proposedDate: '',
    proposedStartTime: '14:00',
    proposedEndTime: '15:00',
    proposedTimezone: 'Asia/Kolkata',
    proposedMode: 'online',
    reason: '',
  });
  const [rescheduleRespondRemarks, setRescheduleRespondRemarks] = useState('');

  const [notesForm, setNotesForm] = useState({
    discussionSummary: '',
    architectNotes: '',
    internalNotes: '',
    capturedPreferencesText: '',
    designExpectationsText: '',
    functionalRequirementsText: '',
    requiresBriefRevision: false,
    suggestedRevisionSummary: '',
  });

  const [actionItemForm, setActionItemForm] = useState({
    title: '',
    description: '',
    responsibleRole: 'customer',
    dueDate: '',
  });
  const [itemStatusDraft, setItemStatusDraft] = useState({});

  const [docTitle, setDocTitle] = useState('');
  const [docCustomerVisible, setDocCustomerVisible] = useState(true);
  const [docFile, setDocFile] = useState(null);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const syncNotesFormFromConsultation = useCallback((c) => {
    if (!c) return;
    setNotesForm({
      discussionSummary: c.discussionSummary || '',
      architectNotes: c.architectNotes || '',
      internalNotes: c.internalNotes || '',
      capturedPreferencesText: (c.capturedPreferences || []).join('\n'),
      designExpectationsText: (c.designExpectations || []).join('\n'),
      functionalRequirementsText: (c.functionalRequirements || []).join('\n'),
      requiresBriefRevision: Boolean(c.requiresBriefRevision),
      suggestedRevisionSummary: c.suggestedRevisionSummary || '',
    });
  }, []);

  const loadWorkspace = useCallback(async () => {
    setErrorMsg('');
    try {
      const [projRes, schedRes] = await Promise.all([
        consultationService.architectListProjects(),
        consultationService.architectListConsultations({
          projectId: projectFilter,
          status: statusFilter,
        }),
      ]);
      const projList = projRes.projects || [];
      setProjects(projList);
      setScheduleForm((prev) => ({
        ...prev,
        projectId: prev.projectId || projList[0]?.projectId || '',
      }));
      setUpcoming(schedRes.upcoming || []);
      setPast(schedRes.past || []);
      setNotifications(schedRes.notifications || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load consultation workspace.');
    } finally {
      setLoading(false);
    }
  }, [projectFilter, statusFilter]);

  useEffect(() => {
    let active = true;
    Promise.all([
      consultationService.architectListProjects(),
      consultationService.architectListConsultations({
        projectId: projectFilter,
        status: statusFilter,
      }),
    ])
      .then(([projRes, schedRes]) => {
        if (!active) return;
        const projList = projRes.projects || [];
        setProjects(projList);
        setScheduleForm((prev) => ({
          ...prev,
          projectId: prev.projectId || projList[0]?.projectId || '',
        }));
        setUpcoming(schedRes.upcoming || []);
        setPast(schedRes.past || []);
        setNotifications(schedRes.notifications || []);
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message || 'Failed to load consultation workspace.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectFilter, statusFilter]);

  const openDetail = useCallback(
    async (consultationId) => {
      if (!consultationId) return;
      setSelectedId(consultationId);
      setDetailLoading(true);
      setErrorMsg('');
      try {
        const res = await consultationService.architectGetConsultationDetail(consultationId);
        setDetail(res);
        syncNotesFormFromConsultation(res.consultation);
        setRescheduleForm({
          proposedDate: res.consultation.consultationDate || '',
          proposedStartTime: res.consultation.startTime || '10:00',
          proposedEndTime: res.consultation.endTime || '11:00',
          proposedTimezone: res.consultation.timezone || 'Asia/Kolkata',
          proposedMode: res.consultation.meetingMode || 'online',
          reason: '',
        });
      } catch (err) {
        setErrorMsg(err.message || 'Failed to load consultation details.');
      } finally {
        setDetailLoading(false);
      }
    },
    [syncNotesFormFromConsultation]
  );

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

  const handleScheduleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectScheduleConsultation(scheduleForm);
      setShowScheduleForm(false);
      setScheduleForm((prev) => ({
        ...prev,
        title: '',
        purpose: '',
        agenda: '',
        meetingLocationOrNote: '',
      }));
      await loadWorkspace();
      await openDetail(res.consultation.id);
      setFeedback(`Scheduled "${res.consultation.title}" for ${res.consultation.consultationDate}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to schedule consultation.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!detail?.consultation) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      await consultationService.architectConfirmConsultation(
        detail.consultation.id,
        confirmRemarks
      );
      setConfirmRemarks('');
      await Promise.all([loadWorkspace(), openDetail(detail.consultation.id)]);
      setFeedback('Consultation confirmed and customer notified.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to confirm consultation.');
    } finally {
      setBusy(false);
    }
  };

  const handleDecline = async () => {
    if (!detail?.consultation) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      await consultationService.architectDeclineConsultation(
        detail.consultation.id,
        declineReason
      );
      setDeclineReason('');
      await Promise.all([loadWorkspace(), openDetail(detail.consultation.id)]);
      setFeedback('Consultation declined with recorded reason.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to decline consultation.');
    } finally {
      setBusy(false);
    }
  };

  const handleProposeReschedule = async (e) => {
    e.preventDefault();
    if (!detail?.consultation) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      await consultationService.architectProposeReschedule(
        detail.consultation.id,
        rescheduleForm
      );
      setRescheduleOpen(false);
      await Promise.all([loadWorkspace(), openDetail(detail.consultation.id)]);
      setFeedback('Reschedule proposal sent to customer.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to propose reschedule.');
    } finally {
      setBusy(false);
    }
  };

  const handleRespondReschedule = async (decision) => {
    if (!detail?.consultation) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      await consultationService.architectRespondToReschedule(detail.consultation.id, {
        decision,
        remarks: rescheduleRespondRemarks || undefined,
      });
      setRescheduleRespondRemarks('');
      await Promise.all([loadWorkspace(), openDetail(detail.consultation.id)]);
      setFeedback(
        decision === 'accept'
          ? 'Reschedule accepted and schedule updated.'
          : 'Reschedule proposal rejected.'
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to respond to reschedule proposal.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!detail?.consultation) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      await consultationService.architectCancelConsultation(
        detail.consultation.id,
        cancelReason
      );
      setCancelReason('');
      await Promise.all([loadWorkspace(), openDetail(detail.consultation.id)]);
      setFeedback('Consultation cancelled.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to cancel consultation.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNotes = async (e) => {
    e.preventDefault();
    if (!detail?.consultation) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      await consultationService.architectRecordNotes(detail.consultation.id, {
        discussionSummary: notesForm.discussionSummary,
        architectNotes: notesForm.architectNotes,
        internalNotes: notesForm.internalNotes,
        capturedPreferences: splitLinesOrCommas(notesForm.capturedPreferencesText),
        designExpectations: splitLinesOrCommas(notesForm.designExpectationsText),
        functionalRequirements: splitLinesOrCommas(notesForm.functionalRequirementsText),
        requiresBriefRevision: notesForm.requiresBriefRevision,
        suggestedRevisionSummary: notesForm.suggestedRevisionSummary,
      });
      await Promise.all([loadWorkspace(), openDetail(detail.consultation.id)]);
      setFeedback('Consultation notes and preferences saved.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save consultation notes.');
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteConsultation = async () => {
    if (!detail?.consultation) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      await consultationService.architectCompleteConsultation(detail.consultation.id, {
        discussionSummary: notesForm.discussionSummary,
        architectNotes: notesForm.architectNotes,
        internalNotes: notesForm.internalNotes,
        capturedPreferences: splitLinesOrCommas(notesForm.capturedPreferencesText),
        designExpectations: splitLinesOrCommas(notesForm.designExpectationsText),
        functionalRequirements: splitLinesOrCommas(notesForm.functionalRequirementsText),
        requiresBriefRevision: notesForm.requiresBriefRevision,
        suggestedRevisionSummary: notesForm.suggestedRevisionSummary,
      });
      await Promise.all([loadWorkspace(), openDetail(detail.consultation.id)]);
      setFeedback('Consultation marked as completed.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to complete consultation.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateActionItem = async (e) => {
    e.preventDefault();
    if (!detail?.consultation) return;
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      await consultationService.architectCreateActionItem(
        detail.consultation.id,
        actionItemForm
      );
      setActionItemForm({
        title: '',
        description: '',
        responsibleRole: 'customer',
        dueDate: '',
      });
      await openDetail(detail.consultation.id);
      setFeedback('Follow-up action item created.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create action item.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateActionItem = async (actionItemId, currentItem) => {
    if (!detail?.consultation) return;
    const draft = itemStatusDraft[actionItemId] || {};
    setBusy(true);
    setErrorMsg('');
    setFeedback('');
    try {
      await consultationService.architectUpdateActionItem(detail.consultation.id, actionItemId, {
        status: draft.status || currentItem.status,
        progressNote: draft.progressNote ?? currentItem.progressNote ?? '',
      });
      await openDetail(detail.consultation.id);
      setFeedback('Action item updated.');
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
    setErrorMsg('');
    setFeedback('');
    try {
      await consultationService.architectUploadDocument(detail.consultation.id, {
        file: docFile,
        title: docTitle || docFile.name,
        customerVisible: docCustomerVisible,
      });
      setDocTitle('');
      setDocFile(null);
      await openDetail(detail.consultation.id);
      setFeedback('Supporting consultation document uploaded.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to upload consultation document.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadDoc = async (docId) => {
    if (!detail?.consultation) return;
    try {
      const { blob, fileName } = await consultationService.architectFetchDocumentBlob(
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
            Consultations &amp; Brief Alignment (CP6)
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
        <SiteAssessmentPanel
          mode="architect"
          initialProjectId={projectFilter}
          onBack={onBackToDashboard}
        />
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
            Consultations &amp; Brief Alignment (CP6)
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
        <ArchitecturalDesignPanel
          mode="architect"
          initialProjectId={projectFilter}
          onBack={onBackToDashboard}
        />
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
          Consultations &amp; Brief Alignment (CP6)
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
        title="Architect Customer Consultation Workspace (M05)"
        subtitle="Schedule consultations for active engagements, manage reschedules, record discussion notes & preferences, and track follow-up action items."
      >
        <div className="action-row" style={{ marginBottom: '12px' }}>
          {onBackToDashboard && (
            <Button size="small" variant="outline" onClick={onBackToDashboard}>
              Back to Dashboard
            </Button>
          )}
          <Button
            size="small"
            variant="primary"
            onClick={() => setShowScheduleForm((prev) => !prev)}
            disabled={projects.length === 0}
          >
            {showScheduleForm ? 'Close Scheduler' : '+ Schedule Consultation'}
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
          <Button size="small" variant="outline" onClick={loadWorkspace}>
            Refresh
          </Button>
        </div>

        <div className="two-col-grid" style={{ marginBottom: '12px' }}>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label" htmlFor="arch-consult-proj-filter">
              Filter by Authorized Project
            </label>
            <select
              id="arch-consult-proj-filter"
              className="input-control select-control"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
            >
              <option value="">All Authorized Active Projects ({projects.length})</option>
              {projects.map((p) => (
                <option key={p.projectId} value={p.projectId}>
                  {p.projectName} ({p.engagementCode}) — Brief v{p.currentRequirementsVersion}
                </option>
              ))}
            </select>
          </div>
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label" htmlFor="arch-consult-status-filter">
              Filter by Status
            </label>
            <select
              id="arch-consult-status-filter"
              className="input-control select-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {STATUS_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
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
              No active architect engagements with project membership found. Consultations are
              only available for assigned projects with active engagements.
            </span>
          </div>
        )}

        {showScheduleForm && projects.length > 0 && (
          <form onSubmit={handleScheduleSubmit} className="subcard" style={{ marginBottom: '16px' }}>
            <h4 style={{ marginTop: 0 }}>Schedule New Consultation</h4>
            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="arch-sched-project">
                  Authorized Project *
                </label>
                <select
                  id="arch-sched-project"
                  className="input-control select-control"
                  value={scheduleForm.projectId}
                  onChange={(e) =>
                    setScheduleForm((p) => ({ ...p, projectId: e.target.value }))
                  }
                  required
                >
                  {projects.map((p) => (
                    <option key={p.projectId} value={p.projectId}>
                      {p.projectName} — {p.customerName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="arch-sched-mode">
                  Consultation Mode *
                </label>
                <select
                  id="arch-sched-mode"
                  className="input-control select-control"
                  value={scheduleForm.meetingMode}
                  onChange={(e) =>
                    setScheduleForm((p) => ({ ...p, meetingMode: e.target.value }))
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
                <label className="input-label" htmlFor="arch-sched-title">
                  Title
                </label>
                <input
                  id="arch-sched-title"
                  className="input-control"
                  value={scheduleForm.title}
                  onChange={(e) => setScheduleForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., Concept Design & Plot Orientation Review"
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="arch-sched-purpose">
                  Purpose *
                </label>
                <input
                  id="arch-sched-purpose"
                  className="input-control"
                  value={scheduleForm.purpose}
                  onChange={(e) => setScheduleForm((p) => ({ ...p, purpose: e.target.value }))}
                  placeholder="Primary objective of the consultation"
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="arch-sched-agenda">
                Agenda
              </label>
              <textarea
                id="arch-sched-agenda"
                className="input-control"
                rows={2}
                value={scheduleForm.agenda}
                onChange={(e) => setScheduleForm((p) => ({ ...p, agenda: e.target.value }))}
                placeholder="Topics to cover during the meeting"
              />
            </div>

            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="arch-sched-date">
                  Date (YYYY-MM-DD) *
                </label>
                <input
                  id="arch-sched-date"
                  type="date"
                  className="input-control"
                  value={scheduleForm.consultationDate}
                  onChange={(e) =>
                    setScheduleForm((p) => ({ ...p, consultationDate: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="arch-sched-tz">
                  Timezone *
                </label>
                <input
                  id="arch-sched-tz"
                  className="input-control"
                  value={scheduleForm.timezone}
                  onChange={(e) => setScheduleForm((p) => ({ ...p, timezone: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="arch-sched-start">
                  Start Time (HH:mm) *
                </label>
                <input
                  id="arch-sched-start"
                  type="time"
                  className="input-control"
                  value={scheduleForm.startTime}
                  onChange={(e) => setScheduleForm((p) => ({ ...p, startTime: e.target.value }))}
                  required
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="arch-sched-end">
                  End Time (HH:mm) *
                </label>
                <input
                  id="arch-sched-end"
                  type="time"
                  className="input-control"
                  value={scheduleForm.endTime}
                  onChange={(e) => setScheduleForm((p) => ({ ...p, endTime: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="arch-sched-loc">
                Meeting Link / Office / Site Location Note
              </label>
              <input
                id="arch-sched-loc"
                className="input-control"
                value={scheduleForm.meetingLocationOrNote}
                onChange={(e) =>
                  setScheduleForm((p) => ({ ...p, meetingLocationOrNote: e.target.value }))
                }
                placeholder="Video link or site address instruction"
              />
            </div>

            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Scheduling...' : 'Confirm & Schedule Consultation'}
            </Button>
          </form>
        )}

        {notifications.length > 0 && (
          <div className="alert alert-info" style={{ marginBottom: '14px' }}>
            <strong>Recent Consultation Alerts:</strong>{' '}
            {notifications.slice(0, 2).map((n) => n.message).join(' | ')}
          </div>
        )}

        {loading ? (
          <p className="muted-text">Loading consultation schedule...</p>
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
                            {item.projectName} · {formatModeLabel(item.meetingMode)}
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
                          Mode: {formatModeLabel(item.meetingMode)} · Initiated by {item.initiatedBy}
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
          subtitle={`${c.projectName} · Customer: ${c.customerName} · Linked Brief v${c.associatedRequirementsVersion ?? detail.currentRequirementsVersion}`}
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
          {c.meetingLocationOrNote && (
            <p>
              <strong>Location / Link:</strong> {c.meetingLocationOrNote}
            </p>
          )}

          {/* Decision controls for customer-requested consultations */}
          {c.status === 'requested' && (
            <div className="subcard" style={{ marginBottom: '16px' }}>
              <h4>Confirm or Decline Customer Request</h4>
              <div className="two-col-grid">
                <div>
                  <input
                    className="input-control"
                    placeholder="Confirmation remarks (optional)"
                    value={confirmRemarks}
                    onChange={(e) => setConfirmRemarks(e.target.value)}
                    style={{ marginBottom: '8px' }}
                  />
                  <Button size="small" variant="primary" disabled={busy} onClick={handleConfirm}>
                    Confirm Consultation
                  </Button>
                </div>
                <div>
                  <input
                    className="input-control"
                    placeholder="Decline reason (min 5 chars)"
                    value={declineReason}
                    onChange={(e) => setDeclineReason(e.target.value)}
                    style={{ marginBottom: '8px' }}
                  />
                  <Button size="small" variant="outline" disabled={busy} onClick={handleDecline}>
                    Decline Request
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Pending Reschedule Banner */}
          {c.status === 'reschedule_requested' && c.pendingReschedule && (
            <div className="alert alert-warning" style={{ marginBottom: '16px' }}>
              <div>
                <strong>Pending Reschedule Proposal ({c.pendingReschedule.requestedByRole}):</strong>{' '}
                {c.pendingReschedule.proposedDate} {c.pendingReschedule.proposedStartTime}–
                {c.pendingReschedule.proposedEndTime} ({c.pendingReschedule.proposedTimezone}) ·
                Mode: {formatModeLabel(c.pendingReschedule.proposedMode)}
                <br />
                <span>Reason: {c.pendingReschedule.reason}</span>
              </div>
              {c.pendingReschedule.requestedByRole !== 'architect' && (
                <div className="action-row" style={{ marginTop: '8px' }}>
                  <input
                    className="input-control"
                    placeholder="Optional response remarks"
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
                    Reject Reschedule
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Lifecycle controls: Reschedule & Cancel */}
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

          {/* Notes, Preferences, Brief Link & Completion */}
          <form onSubmit={handleSaveNotes} className="subcard" style={{ marginBottom: '16px' }}>
            <h4 style={{ marginTop: 0 }}>
              Consultation Notes, Client Preferences &amp; Requirements Alignment (Brief v
              {c.associatedRequirementsVersion ?? detail.currentRequirementsVersion})
            </h4>
            <p className="muted-text" style={{ marginTop: 0 }}>
              Approved R01 customer requirements cannot be altered directly here. Flag brief changes
              below to route them through the CP5/R01 clarification-revision workflow.
            </p>
            <div className="input-group">
              <label className="input-label" htmlFor="arch-discussion-summary">
                Customer-Visible Discussion Summary (required before completion)
              </label>
              <textarea
                id="arch-discussion-summary"
                className="input-control"
                rows={3}
                value={notesForm.discussionSummary}
                onChange={(e) =>
                  setNotesForm((p) => ({ ...p, discussionSummary: e.target.value }))
                }
                placeholder="Key consultation outcomes, agreed design direction, and summary..."
              />
            </div>

            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="arch-visible-notes">
                  Customer-Visible Architect Notes
                </label>
                <textarea
                  id="arch-visible-notes"
                  className="input-control"
                  rows={2}
                  value={notesForm.architectNotes}
                  onChange={(e) =>
                    setNotesForm((p) => ({ ...p, architectNotes: e.target.value }))
                  }
                  placeholder="Shared architectural guidance for the client"
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="arch-internal-notes">
                  Internal Studio Notes (Private — Hidden from Customer)
                </label>
                <textarea
                  id="arch-internal-notes"
                  className="input-control"
                  rows={2}
                  value={notesForm.internalNotes}
                  onChange={(e) =>
                    setNotesForm((p) => ({ ...p, internalNotes: e.target.value }))
                  }
                  placeholder="Internal engineering/fee prep notes not visible to customer"
                />
              </div>
            </div>

            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="arch-captured-prefs">
                  Captured Preferences (one per line or comma-separated)
                </label>
                <textarea
                  id="arch-captured-prefs"
                  className="input-control"
                  rows={2}
                  value={notesForm.capturedPreferencesText}
                  onChange={(e) =>
                    setNotesForm((p) => ({ ...p, capturedPreferencesText: e.target.value }))
                  }
                  placeholder="Natural daylight courtyard, Exposed brick facade"
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="arch-design-expectations">
                  Design Expectations (one per line or comma-separated)
                </label>
                <textarea
                  id="arch-design-expectations"
                  className="input-control"
                  rows={2}
                  value={notesForm.designExpectationsText}
                  onChange={(e) =>
                    setNotesForm((p) => ({ ...p, designExpectationsText: e.target.value }))
                  }
                  placeholder="Passive cooling cross-ventilation, Vastu northeast entrance"
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="arch-functional-reqs">
                Functional Requirements Discussed (one per line or comma-separated)
              </label>
              <textarea
                id="arch-functional-reqs"
                className="input-control"
                rows={2}
                value={notesForm.functionalRequirementsText}
                onChange={(e) =>
                  setNotesForm((p) => ({ ...p, functionalRequirementsText: e.target.value }))
                }
                placeholder="Home office acoustic isolation, EV charger bay"
              />
            </div>

            <div className="input-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={notesForm.requiresBriefRevision}
                  onChange={(e) =>
                    setNotesForm((p) => ({ ...p, requiresBriefRevision: e.target.checked }))
                  }
                />
                Flag for Customer Brief Revision (routes via CP5/R01 clarification workflow)
              </label>
              {notesForm.requiresBriefRevision && (
                <input
                  className="input-control"
                  style={{ marginTop: '6px' }}
                  placeholder="Suggested brief clarification / revision summary for customer"
                  value={notesForm.suggestedRevisionSummary}
                  onChange={(e) =>
                    setNotesForm((p) => ({ ...p, suggestedRevisionSummary: e.target.value }))
                  }
                />
              )}
            </div>

            <div className="action-row">
              {!['cancelled', 'declined'].includes(c.status) && (
                <Button size="small" type="submit" variant="outline" disabled={busy}>
                  Save Notes &amp; Preferences
                </Button>
              )}
              {(c.status === 'confirmed' || c.status === 'rescheduled') && (
                <Button
                  size="small"
                  type="button"
                  variant="primary"
                  disabled={busy}
                  onClick={handleCompleteConsultation}
                >
                  Mark Consultation Completed
                </Button>
              )}
            </div>
          </form>

          {/* Action Items */}
          <div className="subcard" style={{ marginBottom: '16px' }}>
            <h4 style={{ marginTop: 0 }}>Follow-up Action Items ({(c.actionItems || []).length})</h4>
            {!['cancelled', 'declined'].includes(c.status) && (
              <form onSubmit={handleCreateActionItem} className="two-col-grid" style={{ marginBottom: '12px' }}>
                <input
                  className="input-control"
                  placeholder="Action item title *"
                  value={actionItemForm.title}
                  onChange={(e) => setActionItemForm((p) => ({ ...p, title: e.target.value }))}
                  required
                />
                <select
                  className="input-control select-control"
                  value={actionItemForm.responsibleRole}
                  onChange={(e) =>
                    setActionItemForm((p) => ({ ...p, responsibleRole: e.target.value }))
                  }
                >
                  <option value="customer">Assign to Customer</option>
                  <option value="architect">Assign to Architect</option>
                </select>
                <input
                  type="date"
                  className="input-control"
                  value={actionItemForm.dueDate}
                  onChange={(e) => setActionItemForm((p) => ({ ...p, dueDate: e.target.value }))}
                  required
                />
                <input
                  className="input-control"
                  placeholder="Description (optional)"
                  value={actionItemForm.description}
                  onChange={(e) =>
                    setActionItemForm((p) => ({ ...p, description: e.target.value }))
                  }
                />
                <div>
                  <Button size="small" type="submit" variant="primary" disabled={busy}>
                    + Add Action Item
                  </Button>
                </div>
              </form>
            )}

            {(c.actionItems || []).length === 0 ? (
              <p className="muted-text">No follow-up action items recorded.</p>
            ) : (
              <div className="workspace-stack">
                {c.actionItems.map((item) => {
                  const draft = itemStatusDraft[item.id] || {};
                  return (
                    <div key={item.id} className="list-row-card">
                      <div className="list-row-main">
                        <strong>{item.title}</strong>
                        <span className="muted-text">
                          Assigned: {item.responsibleName} ({item.responsibleRole}) · Due:{' '}
                          {item.dueDate}
                        </span>
                        {item.description && <span className="muted-text">{item.description}</span>}
                      </div>
                      <div className="action-row">
                        <select
                          className="input-control select-control"
                          style={{ width: '150px' }}
                          value={draft.status || item.status}
                          onChange={(e) =>
                            setItemStatusDraft((p) => ({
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
                            setItemStatusDraft((p) => ({
                              ...p,
                              [item.id]: { ...p[item.id], progressNote: e.target.value },
                            }))
                          }
                        />
                        <Button
                          size="small"
                          variant="outline"
                          disabled={busy}
                          onClick={() => handleUpdateActionItem(item.id, item)}
                        >
                          Update
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Supporting Documents */}
          <div className="subcard" style={{ marginBottom: '16px' }}>
            <h4 style={{ marginTop: 0 }}>
              Supporting Consultation Documents ({(c.supportingDocuments || []).length})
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
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
                  <input
                    type="checkbox"
                    checked={docCustomerVisible}
                    onChange={(e) => setDocCustomerVisible(e.target.checked)}
                  />
                  Share with Customer
                </label>
                <Button size="small" type="submit" variant="primary" disabled={busy || !docFile}>
                  Upload Document
                </Button>
              </form>
            )}

            {(c.supportingDocuments || []).length === 0 ? (
              <p className="muted-text">No supporting consultation documents uploaded.</p>
            ) : (
              <div className="workspace-stack">
                {c.supportingDocuments.map((doc) => (
                  <div key={doc.id} className="list-row-card">
                    <div className="list-row-main">
                      <strong>{doc.title}</strong>
                      <span className="muted-text">
                        {doc.originalFileName} ({doc.mimeType}) ·{' '}
                        {doc.customerVisible ? 'Shared with customer' : 'Internal studio only'}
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

          {/* Rescheduling & Audit History */}
          <div className="dashboard-split-grid">
            <div className="subcard">
              <h4 style={{ marginTop: 0 }}>
                Rescheduling History ({(c.reschedulingHistory || []).length})
              </h4>
              {(c.reschedulingHistory || []).length === 0 ? (
                <p className="muted-text">No reschedule requests recorded.</p>
              ) : (
                <div className="workspace-stack">
                  {c.reschedulingHistory.map((h) => (
                    <div key={h.version} className="activity-timeline-item">
                      <strong>
                        v{h.version} ({h.status})
                      </strong>
                      <div className="muted-text">
                        From {h.previousDate} {h.previousStartTime}–{h.previousEndTime} →{' '}
                        {h.proposedDate} {h.proposedStartTime}–{h.proposedEndTime}
                      </div>
                      <div className="muted-text">Reason: {h.reason}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="subcard">
              <h4 style={{ marginTop: 0 }}>Audit Log ({(detail.auditHistory || []).length})</h4>
              {(detail.auditHistory || []).length === 0 ? (
                <p className="muted-text">No audit entries.</p>
              ) : (
                <div className="workspace-stack">
                  {detail.auditHistory.map((entry) => (
                    <div key={entry.id} className="activity-timeline-item">
                      <strong>{entry.action}</strong>{' '}
                      <span className="muted-text">by {entry.actorRole}</span>
                      {entry.notes && <div className="muted-text">{entry.notes}</div>}
                      {entry.reason && <div className="muted-text">Reason: {entry.reason}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { consultationPlanningService } from '../services/consultationPlanningService';
import { Button } from './Button';
import { Card } from './Card';
import { InputField } from './InputField';

function statusPillClass(status) {
  switch (status) {
    case 'approved':
    case 'confirmed':
    case 'answered':
    case 'feasible':
      return 'pill-green';
    case 'pending_customer_review':
    case 'requested':
    case 'open':
    case 'revision_requested':
    case 'conditional':
      return 'pill-amber';
    case 'rejected':
    case 'cancelled':
    case 'expired':
    case 'superseded':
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

export function CustomerConsultationWorkspace({ project }) {
  const [surveyReport, setSurveyReport] = useState(null);
  const [consultations, setConsultations] = useState([]);
  const [drawings, setDrawings] = useState([]);
  const [rfis, setRfis] = useState([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Consultation scheduling form
  const [consultationForm, setConsultationForm] = useState({
    requestedDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    requestedTimeSlot: '10:00 AM - 11:00 AM',
    purpose: 'Review architectural preliminary drawings and structural requirements',
    meetingMode: 'video',
  });

  // RFI Form
  const [rfiForm, setRfiForm] = useState({
    subject: '',
    question: '',
  });

  // Comment & Revision Form per drawing
  const [commentText, setCommentText] = useState({});
  const [revisionReason, setRevisionReason] = useState({});

  const refreshAll = useCallback(async () => {
    if (!project?._id) return;
    setErrorMsg('');
    try {
      const [surveyRes, consRes, drwRes, rfiRes] = await Promise.all([
        consultationPlanningService.getSiteSurveyReport(project._id),
        consultationPlanningService.listConsultations(),
        consultationPlanningService.listProjectDrawings(project._id),
        consultationPlanningService.listRfis(project._id),
      ]);
      setSurveyReport(surveyRes.data || null);
      setConsultations(consRes.data || []);
      setDrawings(drwRes.data || []);
      setRfis(rfiRes.data || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load consultation & planning data.');
    } finally {
      setLoading(false);
    }
  }, [project?._id]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleScheduleConsultation = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationPlanningService.scheduleConsultation({
        projectId: project._id,
        architectUserId: project.selectedArchitectId,
        requestedDate: consultationForm.requestedDate,
        requestedTimeSlot: consultationForm.requestedTimeSlot,
        purpose: consultationForm.purpose,
        meetingMode: consultationForm.meetingMode,
      });
      setFeedback('Consultation appointment requested with assigned architect.');
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not schedule consultation.');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveDesign = async (drawingId, versionNumber) => {
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationPlanningService.approveDesignPackage(drawingId, {
        expectedVersionNumber: versionNumber,
        remarks: 'Approved by customer after design review',
      });
      setFeedback('Design package approved successfully.');
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not approve design package.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestRevision = async (drawingId) => {
    const reason = revisionReason[drawingId];
    if (!reason) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationPlanningService.requestDesignRevision(drawingId, { reason });
      setFeedback('Design revision requested from architect.');
      setRevisionReason((prev) => ({ ...prev, [drawingId]: '' }));
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not request revision.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddComment = async (drawingId) => {
    const text = commentText[drawingId];
    if (!text) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationPlanningService.addDrawingComment(drawingId, text);
      setFeedback('Comment recorded on drawing revision.');
      setCommentText((prev) => ({ ...prev, [drawingId]: '' }));
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not add comment.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRfi = async (e) => {
    e.preventDefault();
    if (!rfiForm.subject || !rfiForm.question) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationPlanningService.submitRfi(project._id, {
        subject: rfiForm.subject,
        question: rfiForm.question,
      });
      setFeedback('RFI submitted to assigned architect.');
      setRfiForm({ subject: '', question: '' });
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit RFI.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-slate-500 text-sm">Loading consultation & planning workspace...</div>;
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div role="alert" className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-lg font-medium">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg font-medium">
          {errorMsg}
        </div>
      )}

      {/* 060 Site Survey & Feasibility */}
      {surveyReport && (
        <Card title="060 | Site Survey Report & Feasibility Findings">
          <div className="space-y-3 text-xs text-slate-700">
            <div className="flex justify-between items-start">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">{surveyReport.surveyorName}</h4>
                <p className="text-slate-500">Property Dimensions: {surveyReport.propertyDimensions}</p>
              </div>
              <span className={`px-2.5 py-1 font-bold rounded ${statusPillClass(surveyReport.status)}`}>
                {surveyReport.status.toUpperCase()}
              </span>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
              <p><strong>Site Observations:</strong> {surveyReport.siteObservations?.join('; ')}</p>
              <p><strong>Setback & Height Constraints:</strong> {surveyReport.constraints?.join('; ')}</p>
              <p><strong>Feasibility Findings:</strong> {surveyReport.feasibilityFindings}</p>
            </div>
          </div>
        </Card>
      )}

      {/* 061 Consultation Scheduling */}
      <Card title="061 | Consultation Scheduling with Architect">
        <form onSubmit={handleScheduleConsultation} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <InputField
              label="Consultation Date"
              type="date"
              value={consultationForm.requestedDate}
              onChange={(e) => setConsultationForm((prev) => ({ ...prev, requestedDate: e.target.value }))}
              required
            />
            <InputField
              label="Time Slot"
              type="select"
              value={consultationForm.requestedTimeSlot}
              onChange={(e) => setConsultationForm((prev) => ({ ...prev, requestedTimeSlot: e.target.value }))}
              required
              options={[
                { value: '10:00 AM - 11:00 AM', label: '10:00 AM - 11:00 AM' },
                { value: '02:00 PM - 03:00 PM', label: '02:00 PM - 03:00 PM' },
                { value: '04:00 PM - 05:00 PM', label: '04:00 PM - 05:00 PM' },
              ]}
            />
            <InputField
              label="Meeting Mode"
              type="select"
              value={consultationForm.meetingMode}
              onChange={(e) => setConsultationForm((prev) => ({ ...prev, meetingMode: e.target.value }))}
              required
              options={[
                { value: 'video', label: 'Video Call' },
                { value: 'site_visit', label: 'Site Visit' },
                { value: 'in_person', label: 'In-Person Meeting' },
                { value: 'phone', label: 'Phone Call' },
              ]}
            />
          </div>

          <InputField
            label="Consultation Purpose & Discussion Points"
            type="textarea"
            value={consultationForm.purpose}
            onChange={(e) => setConsultationForm((prev) => ({ ...prev, purpose: e.target.value }))}
            required
            rows={2}
          />

          <div className="flex justify-end">
            <Button variant="primary" type="submit" loading={busy}>
              Request Consultation (061)
            </Button>
          </div>
        </form>

        {consultations.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-200 space-y-2">
            <h5 className="font-bold text-slate-800 text-xs">Scheduled Consultations History:</h5>
            {consultations.map((c) => (
              <div key={c.id} className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs flex justify-between items-center">
                <div>
                  <span className="font-semibold text-slate-900">{c.requestedDate} ({c.requestedTimeSlot})</span>
                  <span className="text-slate-500 block">Mode: {c.meetingMode} • Purpose: {c.purpose}</span>
                </div>
                <span className={`px-2 py-0.5 font-bold rounded text-[10px] ${statusPillClass(c.status)}`}>
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 062, 063, 064, 065, 067, 068, 069, 070, 071, 072 Drawings & Approval */}
      <Card title="062–072 | Architectural, Structural & MEP Drawings & Approvals">
        <div className="space-y-6">
          {drawings.map((drw) => (
            <div key={drw.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-4 shadow-xs">
              <div className="flex justify-between items-start">
                <div>
                  <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded uppercase mr-2">
                    {drw.category}
                  </span>
                  <span className="font-bold text-slate-900 text-sm">{drw.title}</span>
                  <span className="text-xs text-slate-500 block">Version v{drw.versionNumber} {drw.isLatest ? '(Latest)' : '(Superseded)'}</span>
                </div>
                <span className={`px-2.5 py-1 font-bold text-xs rounded ${statusPillClass(drw.status)}`}>
                  {drw.status}
                </span>
              </div>

              {/* Professional Technical Sign-Offs (Item 072) */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
                <span className="font-bold text-slate-800 block mb-1">072 | Independent Professional Technical Sign-Offs:</span>
                {drw.professionalSignoffs?.map((s, idx) => (
                  <div key={idx} className="flex justify-between items-center text-slate-700 text-[11px]">
                    <span>✓ {s.signoffType.replace('_', ' ').toUpperCase()} Sign-Off by {s.signedOffByName}</span>
                    <span className="text-slate-500">{formatDate(s.signedOffAt)}</span>
                  </div>
                ))}
                {(!drw.professionalSignoffs || drw.professionalSignoffs.length === 0) && (
                  <span className="text-amber-700 italic">⚠️ Professional technical sign-off required prior to customer approval.</span>
                )}
              </div>

              {/* Approval / Revision Actions */}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 items-center justify-between">
                <div className="flex gap-2">
                  {drw.status !== 'approved' && drw.isLatest && (
                    <Button
                      size="small"
                      variant="primary"
                      loading={busy}
                      onClick={() => handleApproveDesign(drw.id, drw.versionNumber)}
                    >
                      Approve Design Package (069)
                    </Button>
                  )}
                  {drw.status === 'approved' && (
                    <span className="px-3 py-1 bg-emerald-100 text-emerald-800 font-bold text-xs rounded-md">
                      ✓ Approved Baseline v{drw.versionNumber} (070)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Enter reason for revision..."
                    className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg w-48"
                    value={revisionReason[drw.id] || ''}
                    onChange={(e) => setRevisionReason((prev) => ({ ...prev, [drw.id]: e.target.value }))}
                  />
                  <Button
                    size="small"
                    variant="outline"
                    loading={busy}
                    onClick={() => handleRequestRevision(drw.id)}
                  >
                    Request Revision (068)
                  </Button>
                </div>
              </div>

              {/* 067 Comments */}
              <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                <span className="font-bold text-slate-800 block">067 | Design Review Comments & Feedback:</span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add comment on this revision..."
                    className="flex-1 px-2.5 py-1 text-xs border border-slate-300 rounded-lg"
                    value={commentText[drw.id] || ''}
                    onChange={(e) => setCommentText((prev) => ({ ...prev, [drw.id]: e.target.value }))}
                  />
                  <Button size="small" variant="outline" onClick={() => handleAddComment(drw.id)}>
                    Add Comment
                  </Button>
                </div>
              </div>
            </div>
          ))}

          {drawings.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No drawing packages submitted by architect yet.</p>
          )}
        </div>
      </Card>

      {/* 066 Request for Information (RFI) */}
      <Card title="066 | Request for Information (RFI)">
        <form onSubmit={handleSubmitRfi} className="space-y-3 text-xs mb-6">
          <InputField
            label="RFI Subject"
            value={rfiForm.subject}
            onChange={(e) => setRfiForm((prev) => ({ ...prev, subject: e.target.value }))}
            required
            placeholder="e.g. Clarification on Column C3 reinforcement"
          />
          <InputField
            label="Design Question / Clarification Request"
            type="textarea"
            value={rfiForm.question}
            onChange={(e) => setRfiForm((prev) => ({ ...prev, question: e.target.value }))}
            required
            rows={2}
          />
          <div className="flex justify-end">
            <Button variant="primary" type="submit" loading={busy}>
              Submit RFI (066)
            </Button>
          </div>
        </form>

        <div className="space-y-3">
          {rfis.map((rfi) => (
            <div key={rfi.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
              <div className="flex justify-between items-start">
                <span className="font-bold text-slate-900">{rfi.subject}</span>
                <span className={`px-2 py-0.5 font-bold text-[10px] rounded ${statusPillClass(rfi.status)}`}>
                  {rfi.status}
                </span>
              </div>
              <p className="text-slate-700">Q: {rfi.question}</p>
              {rfi.answer && (
                <p className="text-emerald-800 font-medium pt-1 border-t border-slate-200">
                  A (Architect): {rfi.answer}
                </p>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

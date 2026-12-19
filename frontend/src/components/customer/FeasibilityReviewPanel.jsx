import { useCallback, useEffect, useState } from 'react';
import { customerService } from '../../services/customerService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getReadableWorkflowStatus } from '../../utils/projectWorkflowStatus';
import { Button } from '../Button';
import { Card } from '../Card';
import { formatCustomerDate } from '../../utils/formatCustomerDate';

const reviewOutcomes = [
  ['feasible', 'Feasible'],
  ['conditionally_feasible', 'Conditionally feasible'],
  ['not_feasible', 'Not feasible'],
  ['further_investigation_required', 'Further investigation required'],
  ['changes_requested', 'Changes requested'],
];

export function FeasibilityReviewPanel({ role = 'architect' }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [projects, setProjects] = useState([]);
  const [reviewers, setReviewers] = useState([]);
  const [revisions, setRevisions] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [queue, reviewerList, revisionQueue] = await Promise.all([
        customerService.getFeasibilityReviews(),
        role === 'admin' ? customerService.getFeasibilityReviewers() : Promise.resolve({ data: [] }),
        role === 'admin' ? customerService.getProjectRevisionQueue() : Promise.resolve({ data: [] }),
      ]);
      setProjects(Array.isArray(queue.data) ? queue.data : []);
      setReviewers(Array.isArray(reviewerList.data) ? reviewerList.data : []);
      setRevisions(Array.isArray(revisionQueue.data) ? revisionQueue.data : []);
    } catch (err) {
      addToast({ type: 'error', message: err.message || 'Could not load review queue.' });
    } finally {
      setLoading(false);
    }
  }, [role, addToast]);

  useEffect(() => { refresh(); }, [refresh]);

  const getReviewerDisplayName = (reviewerId) => {
    if (!reviewerId) return 'Build360 Administrator';
    if (user && (user.id === reviewerId || user._id === reviewerId)) return user.name || user.email || 'Administrator';
    const found = reviewers.find((r) => r.id === reviewerId || r._id === reviewerId);
    if (found) return found.name || found.email || reviewerId;
    return 'System Administrator';
  };

  const updateDraft = (id, update) => setDrafts((current) => ({ ...current, [id]: { outcome: 'feasible', remarks: '', conditions: '', ...current[id], ...update } }));
  const assignReviewer = async (projectId, architectId) => {
    setSavingId(projectId);
    try {
      await customerService.assignFeasibilityReviewer(projectId, architectId);
      addToast({ type: 'success', message: 'Feasibility reviewer assigned successfully.' });
      await refresh();
    } catch (err) {
      addToast({ type: 'error', message: err.message || 'Could not assign the reviewer.' });
    } finally {
      setSavingId('');
    }
  };
  const submitReview = async (project) => {
    const draft = drafts[project._id] || { outcome: 'feasible', remarks: '', conditions: '' };
    setSavingId(project._id);
    try {
      await customerService.reviewFeasibility(project._id, { outcome: draft.outcome, remarks: draft.remarks, conditions: draft.conditions.split(/\r?\n/).map((value) => value.trim()).filter(Boolean) });
      addToast({ type: 'success', message: 'Feasibility review saved successfully.' });
      await refresh();
    } catch (err) {
      addToast({ type: 'error', message: err.message || 'Could not save the feasibility decision.' });
    } finally {
      setSavingId('');
    }
  };
  const decideRevision = async (project, revision, status) => {
    const key = `${project._id}:${revision.id}`;
    const remarks = drafts[key]?.remarks || '';
    setSavingId(key);
    try {
      await customerService.reviewProjectRevision(project._id, revision.id, status, remarks);
      addToast({ type: 'success', message: 'Scope revision decision recorded successfully.' });
      await refresh();
    } catch (err) {
      addToast({ type: 'error', message: err.message || 'Could not save the revision decision.' });
    } finally {
      setSavingId('');
    }
  };
  const decideCondition = async (project, condition, decision) => {
    const key = `condition:${project._id}:${condition.id}`;
    const remarks = drafts[key]?.remarks || '';
    setSavingId(key);
    try {
      await customerService.reviewFeasibilityCondition(project._id, condition.id, decision, remarks);
      addToast({ type: 'success', message: 'Feasibility condition updated successfully.' });
      await refresh();
    } catch (err) {
      addToast({ type: 'error', message: err.message || 'Could not save the condition decision.' });
    } finally {
      setSavingId('');
    }
  };

  const reviewOwnershipDoc = async (project, doc, decision) => {
    const key = `ownership:${project._id}:${doc.id}`;
    const remarks = drafts[key]?.remarks || '';
    if (decision === 'Rejected' && !remarks.trim()) {
      addToast({ type: 'error', message: 'A rejection reason is required when rejecting ownership evidence.' });
      return;
    }
    setSavingId(key);
    try {
      await customerService.reviewOwnershipDocument(project._id, doc.id, decision, remarks);
      addToast({ type: 'success', message: 'Ownership evidence review recorded successfully.' });
      await refresh();
    } catch (err) {
      addToast({ type: 'error', message: err.message || 'Could not record ownership document review.' });
    } finally {
      setSavingId('');
    }
  };

  return <div className="space-y-5">
    <div className="flex items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-slate-900">Project Review Queue</h1><p className="text-sm text-slate-600">Review saved requirements versions, verify ownership evidence, and record decisions with server timestamps.</p></div><Button variant="outline" loading={loading} onClick={refresh}>Refresh</Button></div>
    {loading ? <Card title="Loading reviews"><p className="text-sm text-slate-500">Loading saved project reviews…</p></Card> : projects.length === 0 && revisions.length === 0 ? <Card title="Review Queue"><p className="text-sm text-slate-500">No submitted project reviews require action.</p></Card> : null}
    {projects.map((project) => {
      const draft = drafts[project._id] || { outcome: 'feasible', remarks: '', conditions: '' };
      const requirementFields = [
        ['Property Type', project.propertyType], ['Intended Use', project.intendedUse], ['Ownership Type', project.ownershipType],
        ['Address Line 1', project.address?.addressLine1], ['Address Line 2', project.address?.addressLine2],
        ['Country', project.address?.country], ['State / Province', project.address?.stateProvince], ['City', project.address?.city], ['Postal Code', project.address?.postalCode],
        ['Formatted Address', project.location], ['Plot Shape', project.plotShape], ['Plot Length', project.plotLength != null ? `${project.plotLength} ${project.dimensionUnit || ''}` : null],
        ['Plot Width', project.plotWidth != null ? `${project.plotWidth} ${project.dimensionUnit || ''}` : null], ['Plot Area', project.totalPlotArea != null ? `${project.totalPlotArea} ${project.areaUnit || ''}` : null],
        ['Budget', project.totalBudget != null ? `${project.totalBudget} ${project.currency || ''}` : null], ['Expected Start', formatCustomerDate(project.expectedStartDate)],
        ['Expected Completion', formatCustomerDate(project.expectedCompletionDate)], ['Number of Floors', project.numberOfFloors],
        ['Architecture Theme', project.architectureTheme], ['Architectural Preferences', project.architecturalPreferences],
        ['Structural Requirements', project.structuralRequirements], ['Room Requirements', project.roomRequirements],
        ['Material Preferences', project.materialPreferences], ['Amenities', project.amenities],
        ['Interior Design Requirements', project.interiorDesignRequirements], ['Accessibility Requirements', project.accessibilityRequirements],
        ['Additional Notes', project.additionalRequirementsNotes], ['Description', project.projectDescription], ['Objectives', project.projectObjectives],
      ];
      const requirementDocuments = Array.isArray(project.projectRequirementDocuments) ? project.projectRequirementDocuments : [];
      const ownershipDocuments = Array.isArray(project.ownershipDocuments) ? project.ownershipDocuments : [];

      return <Card key={project._id} title={`${project.name || 'Project'} · ${getReadableWorkflowStatus(project.feasibilityStatus, 'Pending Review')}`}>
        {role === 'admin' && ['submitted', 'under_review'].includes(project.submissionStatus) && <div className="mb-3 flex flex-wrap items-end gap-2"><label className="text-sm font-semibold text-slate-700">Assign verified architect<select className="mt-1 block rounded border border-slate-300 bg-white p-2" defaultValue={project.feasibilityReviewerId || ''} onChange={(event) => event.target.value && assignReviewer(project._id, event.target.value)}><option value="">Select reviewer</option>{reviewers.map((reviewer) => <option key={reviewer.id} value={reviewer.id}>{reviewer.name} ({reviewer.email})</option>)}</select></label></div>}
        <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2"><div><dt className="font-semibold">Project ID</dt><dd className="break-all text-slate-600">{project._id}</dd></div><div><dt className="font-semibold">Submitted version</dt><dd className="text-slate-600">{project.submittedRequirementsVersion ?? 'Unavailable'}</dd></div></dl>

        {/* Dedicated Ownership Evidence Verification Section (Admin) */}
        {role === 'admin' && (
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
            <h3 className="text-sm font-bold text-blue-950 flex items-center gap-2">
              <span>🛡️ Ownership Evidence Verification</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-blue-200 text-blue-900 font-extrabold uppercase">
                {project.ownershipVerificationStatus || 'Not Submitted'}
              </span>
            </h3>
            <p className="text-xs text-slate-600">
              Ownership Type: <strong className="text-slate-900">{project.ownershipType || 'Not specified'}</strong>
            </p>
            {ownershipDocuments.length > 0 ? (
              <div className="space-y-3">
                {ownershipDocuments.map((doc) => {
                  const docKey = `ownership:${project._id}:${doc.id}`;
                  const docDraft = drafts[docKey] || { remarks: '' };
                  return (
                    <div key={doc.id} className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900">{doc.documentType || doc.category || 'Ownership Document'}</span>
                          <span className="text-slate-500 ml-2">({doc.filename || 'file'} · v{doc.version || 1})</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase ${doc.verificationStatus === 'Verified' ? 'bg-emerald-100 text-emerald-800' : doc.verificationStatus === 'Rejected' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>
                          {doc.verificationStatus || 'Pending Verification'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          size="small"
                          variant="outline"
                          loading={savingId === `${project._id}:view:${doc.id}`}
                          onClick={async () => {
                            const key = `${project._id}:view:${doc.id}`;
                            setSavingId(key);
                            try {
                              await customerService.downloadOwnershipDocument(project._id, doc.id, { view: true, filename: doc.filename });
                            } catch (err) {
                              addToast({ type: 'error', message: err.message || 'Could not view ownership document.' });
                            } finally {
                              setSavingId('');
                            }
                          }}
                        >
                          View Document
                        </Button>
                        <Button
                          size="small"
                          variant="outline"
                          loading={savingId === `${project._id}:download:${doc.id}`}
                          onClick={async () => {
                            const key = `${project._id}:download:${doc.id}`;
                            setSavingId(key);
                            try {
                              await customerService.downloadOwnershipDocument(project._id, doc.id, { view: false, filename: doc.filename });
                            } catch (err) {
                              addToast({ type: 'error', message: err.message || 'Could not download ownership document.' });
                            } finally {
                              setSavingId('');
                            }
                          }}
                        >
                          Download
                        </Button>
                      </div>

                      {doc.reviewedAt && (
                        <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                          Reviewed by <span className="font-semibold text-slate-700">{getReviewerDisplayName(doc.reviewedBy)}</span> on {new Date(doc.reviewedAt).toLocaleString()}
                          {doc.reviewerRemarks && <p className="mt-0.5 text-slate-700 italic">Remarks: "{doc.reviewerRemarks}"</p>}
                        </div>
                      )}

                      {Array.isArray(doc.verificationHistory) && doc.verificationHistory.length > 0 && (
                        <details className="text-[11px] text-slate-500 pt-1">
                          <summary className="cursor-pointer font-semibold text-blue-700">Audit History ({doc.verificationHistory.length} events)</summary>
                          <ul className="mt-1 space-y-1 pl-3 border-l-2 border-blue-200">
                            {doc.verificationHistory.map((hist, idx) => (
                              <li key={idx}>
                                <strong className={hist.status === 'Verified' ? 'text-emerald-700' : 'text-rose-700'}>{hist.status}</strong> by <span className="font-semibold text-slate-700">{getReviewerDisplayName(hist.actorId)}</span> on {new Date(hist.timestamp).toLocaleString()} {hist.remarks ? `— "${hist.remarks}"` : ''}
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}

                      {doc.verificationStatus === 'Pending Verification' && (
                        <div className="pt-2 border-t border-slate-100 space-y-2">
                          <label className="block text-[11px] font-semibold text-slate-700">
                            Reviewer Remarks (required for rejection):
                            <textarea
                              value={docDraft.remarks}
                              onChange={(e) => updateDraft(docKey, { remarks: e.target.value })}
                              className="mt-1 block w-full rounded border border-slate-300 p-1.5 text-xs"
                              placeholder="Enter approval/rejection notes..."
                            />
                          </label>
                          <div className="flex items-center gap-2 justify-end">
                            <Button
                              size="small"
                              variant="danger"
                              loading={savingId === docKey}
                              onClick={() => reviewOwnershipDoc(project, doc, 'Rejected')}
                            >
                              Reject Evidence
                            </Button>
                            <Button
                              size="small"
                              variant="primary"
                              loading={savingId === docKey}
                              onClick={() => reviewOwnershipDoc(project, doc, 'Verified')}
                            >
                              Approve Evidence
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No ownership evidence documents uploaded yet.</p>
            )}
          </div>
        )}

        <details className="mt-3 rounded border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">Submitted project brief</summary><dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">{requirementFields.map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd className="whitespace-pre-wrap text-slate-600">{Array.isArray(value) ? value.filter(Boolean).join(', ') || 'Not provided' : value == null || value === '' ? 'Not provided' : String(value)}</dd></div>)}</dl>
          <div className="mt-3 border-t pt-3"><p className="text-sm font-semibold">Supporting documents</p>{requirementDocuments.length ? <ul className="mt-2 space-y-2">{requirementDocuments.map((document) => <li key={document.id} className="flex items-center justify-between gap-3 text-sm"><span>{document.category || 'Uncategorized'} · {document.filename || 'Filename unavailable'} · v{document.version || '—'}</span><Button size="small" variant="outline" loading={savingId === `${project._id}:document:${document.id}`} onClick={async () => { const key = `${project._id}:document:${document.id}`; setSavingId(key); try { await customerService.downloadRequirementDocument(project._id, document.id, { filename: document.filename }); } catch (err) { addToast({ type: 'error', message: err.message || 'Could not download the submitted brief document.' }); } finally { setSavingId(''); } }}>View / Download</Button></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">No supporting documents submitted.</p>}</div>
        </details>
        {(project.feasibilityConditions || []).filter((condition) => condition.status === 'pending_verification').map((condition) => { const conditionKey = `condition:${project._id}:${condition.id}`; const conditionDraft = drafts[conditionKey] || { remarks: '' }; return <div key={condition.id} className="mt-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm"><p className="font-semibold">Condition: {condition.text}</p><p className="mt-1">Customer response: {condition.response || 'Not provided'}</p><label className="mt-2 block">Reviewer remarks<textarea className="mt-1 block w-full rounded border p-2" value={conditionDraft.remarks} onChange={(event) => updateDraft(conditionKey, { remarks: event.target.value })} placeholder="Required for rejection" /></label><div className="mt-2 flex justify-end gap-2"><Button variant="outline" loading={savingId === conditionKey} onClick={() => decideCondition(project, condition, 'rejected')}>Reject</Button><Button variant="primary" loading={savingId === conditionKey} onClick={() => decideCondition(project, condition, 'satisfied')}>Mark Satisfied</Button></div></div>; })}
        {['submitted', 'under_review'].includes(project.submissionStatus) && <><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold text-slate-700">Outcome<select value={draft.outcome} onChange={(event) => updateDraft(project._id, { outcome: event.target.value })} className="mt-1 block w-full rounded border border-slate-300 bg-white p-2">{reviewOutcomes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="text-sm font-semibold text-slate-700">Reviewer remarks<textarea value={draft.remarks} onChange={(event) => updateDraft(project._id, { remarks: event.target.value })} className="mt-1 block w-full rounded border border-slate-300 p-2" placeholder="Required for outcomes other than feasible" /></label></div>
          {draft.outcome === 'conditionally_feasible' && <label className="mt-3 block text-sm font-semibold text-slate-700">Conditions, one per line<textarea value={draft.conditions} onChange={(event) => updateDraft(project._id, { conditions: event.target.value })} className="mt-1 block w-full rounded border border-slate-300 p-2" placeholder="Enter verified conditions" /></label>}
          <div className="mt-3 flex justify-end"><Button variant="primary" loading={savingId === project._id} onClick={() => submitReview(project)}>Save Review</Button></div></>}
      </Card>;
    })}
    {role === 'admin' && revisions.map((project) => project.pendingRevisions.map((revision) => {
      const key = `${project._id}:${revision.id}`; const draft = drafts[key] || { remarks: '' };
      return <Card key={key} title={`Scope revision · ${project.name || 'Project'}`}><p className="text-sm text-slate-600">Reason: {revision.reason}</p><p className="mt-1 text-sm text-slate-600">Expected impact: {revision.impact}</p><pre className="mt-2 max-h-48 overflow-auto rounded bg-slate-50 p-3 text-xs">{JSON.stringify(revision.changes, null, 2)}</pre><label className="mt-3 block text-sm font-semibold">Decision remarks<textarea value={draft.remarks} onChange={(event) => updateDraft(key, { remarks: event.target.value })} className="mt-1 block w-full rounded border border-slate-300 p-2" placeholder="Required when rejecting" /></label><div className="mt-3 flex justify-end gap-2"><Button variant="outline" loading={savingId === key} onClick={() => decideRevision(project, revision, 'rejected')}>Reject</Button><Button variant="primary" loading={savingId === key} onClick={() => decideRevision(project, revision, 'approved')}>Approve Revision</Button></div></Card>;
    }))}
  </div>;
}

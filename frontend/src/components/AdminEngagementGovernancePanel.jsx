import { useCallback, useEffect, useState } from 'react';
import { selectionService } from '../services/selectionService';
import { Button } from './Button';
import { Card } from './Card';
import { confirmAdminAction } from '../utils/adminConfirmation';
import { customerService } from '../services/customerService';

function statusPillClass(status) {
  switch (status) {
    case 'approved':
    case 'active':
      return 'pill-green';
    case 'pending_admin_review':
    case 'awaiting_architect_acceptance':
    case 'replacement_pending':
      return 'pill-amber';
    case 'rejected':
    case 'architect_declined':
    case 'replaced':
    case 'terminated':
      return 'pill-red';
    default:
      return 'pill-slate';
  }
}

export function AdminEngagementGovernancePanel() {
  const [replacements, setReplacements] = useState([]);
  const [engagements, setEngagements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notesByReqId, setNotesByReqId] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [activeTab, setActiveTab] = useState('monitor');
  const [lifecycleRows, setLifecycleRows] = useState([]);

  const loadGovernance = useCallback(async () => {
    setErrorMsg('');
    try {
      const [repRes, engRes, lifecycle] = await Promise.all([
        selectionService.adminListReplacements(),
        selectionService.adminListEngagements(),
        customerService.adminListEngagementMonitor(),
      ]);
      setReplacements(repRes.items || []);
      setEngagements(engRes.engagements || []);
      setLifecycleRows(lifecycle.requests || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load engagement governance data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      selectionService.adminListReplacements(),
      selectionService.adminListEngagements(),
      customerService.adminListEngagementMonitor(),
    ])
      .then(([repRes, engRes, lifecycle]) => {
        if (!active) return;
        setReplacements(repRes.items || []);
        setEngagements(engRes.engagements || []);
        setLifecycleRows(lifecycle.requests || []);
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message || 'Failed to load engagement governance data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDecision = async (replacementRequestId, decision) => {
    if (!confirmAdminAction(decision === 'approved' ? 'approve' : 'reject', 'this provider replacement request')) return;
    setBusyId(replacementRequestId);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await selectionService.adminDecideReplacement(replacementRequestId, {
        decision,
        notes: (notesByReqId[replacementRequestId] || '').trim() || undefined,
      });
      const isAwaitingArch =
        res.replacementRequest.status === 'awaiting_architect_acceptance';
      setFeedback(
        decision === 'approved'
          ? isAwaitingArch
            ? `Approved replacement governance (${res.supersededEngagement.engagementCode} marked ${res.supersededEngagement.status}; prior architect access revoked). Awaiting explicit mutual acceptance of engagement terms by replacement architect.`
            : `Approved ${res.replacementRequest.requestType} (${res.supersededEngagement.engagementCode} marked ${res.supersededEngagement.status}; prior architect access revoked).`
          : `Declined ${res.replacementRequest.requestType} request; engagement restored to active.`
      );
      await loadGovernance();
    } catch (err) {
      setErrorMsg(err.message || 'Could not record governance decision.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="workspace-stack" data-testid="admin-engagement-governance">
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

      <div className="workspace-tabs">
        <button type="button" className={`workspace-tab ${activeTab === 'monitor' ? 'active' : ''}`} onClick={() => setActiveTab('monitor')}>Engagement Lifecycle ({lifecycleRows.length})</button>
        <button type="button" className={`workspace-tab ${activeTab === 'governance' ? 'active' : ''}`} onClick={() => setActiveTab('governance')}>Replacement Governance ({replacements.length})</button>
      </div>

      {activeTab === 'monitor' && <>
        <Card className="dashboard-card" title={`Customer & Provider Engagements (${lifecycleRows.length})`} subtitle="Monitor requests, proposals, accepted offers, confirmed engagements, replacements, cancellations, and disputes. This view does not change engagement decisions.">
          {loading ? <div className="loading-inline"><div className="loader-spinner small"/><span>Loading engagement lifecycle…</span></div> : lifecycleRows.length === 0 ? <div className="empty-state">No engagement requests are recorded.</div> : <div className="admin-users-list">{lifecycleRows.map((row) => <div key={row.id} className="admin-user-row"><div className="doc-title-row"><div><strong>{row.projectName || 'Project request'}</strong> <code>{row.requestCode}</code><div className="admin-user-meta">Customer: {row.customer?.name || row.customerUserId} · Provider: {row.provider?.name || row.providerUserId} · {row.provider?.role || 'service provider'} · {row.projectId}</div></div><span className={`status-pill ${statusPillClass(row.latestEngagement?.status || row.latestOffer?.status || row.requestStatus)}`}>{row.latestEngagement?.status || row.latestOffer?.status || row.requestStatus}</span></div><div className="mt-3 grid gap-2 text-xs text-slate-600 md:grid-cols-3"><div><b>Request:</b> {row.requestStatus} · {row.createdAt ? new Date(row.createdAt).toLocaleDateString() : '—'}</div><div><b>Latest proposal:</b> {row.latestOffer ? `v${row.latestOffer.versionNumber} · ${row.latestOffer.status}` : 'None'}</div><div><b>Confirmed engagement:</b> {row.latestEngagement ? `${row.latestEngagement.engagementCode} · ${row.latestEngagement.status}` : 'Not confirmed'}</div></div>{row.replacements?.length > 0 && <div className="mt-2 text-xs text-amber-700">{row.replacements.length} replacement / cancellation request(s): {row.replacements.map((item) => `${item.requestType} (${item.status})`).join(', ')}</div>}{row.disputes?.length > 0 && <div className="mt-2 text-xs text-rose-700">{row.disputes.length} dispute / warranty issue(s): {row.disputes.map((item) => item.description || item.subject || item.status || 'Open issue').join(' · ')}</div>}</div>)}</div>}
        </Card>
        <Card className="dashboard-card" title={`Confirmed Engagement Records (${engagements.length})`}>
          {engagements.length === 0 ? <div className="empty-state">No confirmed engagement records yet.</div> : <div className="admin-users-list">{engagements.map((eng) => <div key={eng.id} className="admin-user-row"><div className="doc-title-row"><div><strong>{eng.projectName}</strong> ({eng.engagementCode})<div className="admin-user-meta">Architect: {eng.architectUserId} · Customer: {eng.customerUserId} · Offer v{eng.offerVersion}</div></div><span className={`status-pill ${statusPillClass(eng.status)}`}>{eng.status}</span></div></div>)}</div>}
        </Card>
      </>}

      {activeTab === 'governance' && <>
      <Card
        className="dashboard-card"
        title={`Architect Replacement & Termination Queue (${replacements.length})`}
        subtitle="Only authorized administrators can approve replacement or termination and revoke active project memberships while preserving historical project records."
      >
        {loading ? (
          <div className="loading-inline">
            <div className="loader-spinner small"></div>
            <span>Loading replacement requests...</span>
          </div>
        ) : replacements.length === 0 ? (
          <div className="empty-state">No replacement or termination requests found.</div>
        ) : (
          <div className="section-list" data-testid="admin-replacements-list">
            {replacements.map((rep) => (
              <div key={rep.id} className="repeater-item">
                <div className="doc-title-row">
                  <div>
                    <strong className="text-capitalize">{rep.requestType} Request</strong> ·{' '}
                    <code>{rep.engagementId}</code>
                    <div className="admin-user-meta">
                      Requested by: {rep.requestedByRole} · Current Architect:{' '}
                      <code>{rep.currentArchitectUserId}</code>
                      {rep.proposedReplacementArchitectUserId
                        ? ` · Proposed Replacement: ${rep.proposedReplacementArchitectUserId}`
                        : ''}
                    </div>
                  </div>
                  <span className={`status-pill ${statusPillClass(rep.status)}`}>{rep.status}</span>
                </div>
                <p className="muted-note" style={{ marginTop: '8px' }}>
                  <strong>Reason:</strong> {rep.reason}
                </p>

                {rep.status === 'pending_admin_review' ? (
                  <div className="decision-box" style={{ marginTop: '12px' }}>
                    <div className="input-group">
                      <label className="input-label" htmlFor={`gov-notes-${rep.id}`}>
                        Governance Decision Notes (Optional)
                      </label>
                      <input
                        id={`gov-notes-${rep.id}`}
                        type="text"
                        className="input-control"
                        placeholder="Record decision rationale..."
                        value={notesByReqId[rep.id] || ''}
                        onChange={(e) =>
                          setNotesByReqId((prev) => ({ ...prev, [rep.id]: e.target.value }))
                        }
                      />
                    </div>
                    <div className="doc-actions">
                      <Button
                        type="button"
                        variant="primary"
                        loading={busyId === rep.id}
                        onClick={() => handleDecision(rep.id, 'approved')}
                        data-testid={`approve-replacement-${rep.id}`}
                      >
                        Approve &amp; Revoke Prior Access
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busyId === rep.id}
                        onClick={() => handleDecision(rep.id, 'rejected')}
                        data-testid={`reject-replacement-${rep.id}`}
                      >
                        Reject Request
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="muted-note">
                    Reviewed by {rep.reviewerName || 'Admin'}: {rep.reviewNotes || '—'}
                    {rep.status === 'awaiting_architect_acceptance' &&
                      ' · Awaiting explicit terms acceptance from proposed replacement architect.'}
                    {rep.status === 'approved' &&
                      rep.replacementAcceptanceNotes &&
                      ` · Replacement Architect: ${rep.replacementAcceptanceNotes}`}
                    {rep.status === 'architect_declined' &&
                      rep.replacementDeclineReason &&
                      ` · Replacement Architect Declined: ${rep.replacementDeclineReason}`}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card
        className="dashboard-card"
        title={`Platform Project Engagements (${engagements.length})`}
      >
        {engagements.length === 0 ? (
          <div className="empty-state">No project engagements confirmed yet.</div>
        ) : (
          <div className="admin-users-list">
            {engagements.map((eng) => (
              <div key={eng.id} className="admin-user-row">
                <div className="doc-title-row">
                  <div>
                    <strong>{eng.projectName}</strong> ({eng.engagementCode})
                    <div className="admin-user-meta">
                      Architect: <code>{eng.architectUserId}</code> · Customer:{' '}
                      <code>{eng.customerUserId}</code> · Offer v{eng.offerVersion}
                    </div>
                  </div>
                  <span className={`status-pill ${statusPillClass(eng.status)}`}>{eng.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      </>}
    </div>
  );
}

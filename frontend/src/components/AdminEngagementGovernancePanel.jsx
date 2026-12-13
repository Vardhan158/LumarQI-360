import { useCallback, useEffect, useState } from 'react';
import { selectionService } from '../services/selectionService';
import { Button } from './Button';
import { Card } from './Card';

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

  const loadGovernance = useCallback(async () => {
    setErrorMsg('');
    try {
      const [repRes, engRes] = await Promise.all([
        selectionService.adminListReplacements(),
        selectionService.adminListEngagements(),
      ]);
      setReplacements(repRes.items || []);
      setEngagements(engRes.engagements || []);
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
    ])
      .then(([repRes, engRes]) => {
        if (!active) return;
        setReplacements(repRes.items || []);
        setEngagements(engRes.engagements || []);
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
    </div>
  );
}

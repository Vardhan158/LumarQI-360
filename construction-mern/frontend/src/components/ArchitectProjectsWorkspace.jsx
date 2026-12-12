import { useCallback, useEffect, useState } from 'react';
import { selectionService } from '../services/selectionService';
import { ArchitecturalDesignPanel } from './ArchitecturalDesignPanel';
import { ArchitectRequirementsReviewPanel } from './ArchitectRequirementsReviewPanel';
import { Button } from './Button';
import { Card } from './Card';
import { CoordinationWorkspacePanel } from './CoordinationWorkspacePanel';
import { SiteAssessmentPanel } from './SiteAssessmentPanel';

const ENGAGEMENT_STATUS_FILTERS = [
  { value: '', label: 'All Engagements' },
  { value: 'active', label: 'Active' },
  { value: 'replacement_pending', label: 'Replacement Pending' },
  { value: 'replaced', label: 'Replaced' },
  { value: 'terminated', label: 'Terminated' },
  { value: 'completed', label: 'Completed' },
];

function statusPillClass(status) {
  switch (status) {
    case 'active':
    case 'completed':
      return 'pill-green';
    case 'replacement_pending':
    case 'awaiting_architect_acceptance':
      return 'pill-amber';
    case 'replaced':
    case 'terminated':
    case 'architect_declined':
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

export function ArchitectProjectsWorkspace({ onNavigateToRequests, onBackToDashboard }) {
  const [statusFilter, setStatusFilter] = useState('');
  const [engagements, setEngagements] = useState([]);
  const [replacementInvites, setReplacementInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showSiteAssessment, setShowSiteAssessment] = useState(false);
  const [showArchitecturalDesign, setShowArchitecturalDesign] = useState(false);
  const [showCoordination, setShowCoordination] = useState(false);
  const [showSpecialistCoordination, setShowSpecialistCoordination] = useState(false);

  const [termsConfirmedByRepId, setTermsConfirmedByRepId] = useState({});
  const [notesByRepId, setNotesByRepId] = useState({});
  const [declineOpenByRepId, setDeclineOpenByRepId] = useState({});
  const [declineReasonByRepId, setDeclineReasonByRepId] = useState({});
  const [busyRepId, setBusyRepId] = useState(null);

  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadWorkspace = useCallback(async () => {
    setErrorMsg('');
    try {
      const [engRes, repRes] = await Promise.all([
        selectionService.architectListEngagements(statusFilter),
        selectionService.architectListReplacementAssignments('awaiting_architect_acceptance'),
      ]);
      setEngagements(engRes.engagements || []);
      setReplacementInvites(repRes.items || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load assigned projects.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    Promise.all([
      selectionService.architectListEngagements(statusFilter),
      selectionService.architectListReplacementAssignments('awaiting_architect_acceptance'),
    ])
      .then(([engRes, repRes]) => {
        if (!active) return;
        setEngagements(engRes.engagements || []);
        setReplacementInvites(repRes.items || []);
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message || 'Failed to load assigned projects.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  const openDetail = async (engagementId) => {
    setDetailLoading(true);
    setErrorMsg('');
    try {
      const detail = await selectionService.architectGetEngagementDetail(engagementId);
      setSelectedDetail(detail);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load engagement detail.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAcceptReplacement = async (repId) => {
    if (!termsConfirmedByRepId[repId]) {
      setErrorMsg(
        'Please review the engagement scope, fee, deliverables, and terms and check the explicit confirmation box before accepting.'
      );
      return;
    }
    setBusyRepId(repId);
    setErrorMsg('');
    setFeedback('');
    try {
      const res = await selectionService.architectAcceptReplacementAssignment(repId, {
        acceptedTermsConfirmed: true,
        notes: (notesByRepId[repId] || '').trim() || undefined,
      });
      setFeedback(
        `Replacement engagement ${res.engagement.engagementCode} accepted and activated. Project RBAC membership has been granted.`
      );
      if (res.detail) {
        setSelectedDetail(res.detail);
      }
      await loadWorkspace();
    } catch (err) {
      setErrorMsg(err.message || 'Could not accept replacement engagement.');
    } finally {
      setBusyRepId(null);
    }
  };

  const handleDeclineReplacement = async (e, repId) => {
    e.preventDefault();
    const reason = (declineReasonByRepId[repId] || '').trim();
    if (reason.length < 5) {
      setErrorMsg('Please provide a decline reason of at least 5 characters.');
      return;
    }
    setBusyRepId(repId);
    setErrorMsg('');
    setFeedback('');
    try {
      await selectionService.architectDeclineReplacementAssignment(repId, reason);
      setFeedback('Replacement assignment invitation declined. Customer and admin notified.');
      setDeclineOpenByRepId((prev) => ({ ...prev, [repId]: false }));
      await loadWorkspace();
    } catch (err) {
      setErrorMsg(err.message || 'Could not decline replacement assignment.');
    } finally {
      setBusyRepId(null);
    }
  };

  return (
    <div className="workspace-stack" data-testid="architect-projects-workspace">
      <div className="action-row">
        <Button
          type="button"
          variant={showSpecialistCoordination ? 'primary' : 'outline'}
          onClick={() => setShowSpecialistCoordination((p) => !p)}
          data-testid="toggle-specialist-coordination-btn"
        >
          {showSpecialistCoordination
            ? 'Hide My Specialist Coordination Assignments'
            : 'My Specialist Coordination Assignments (CP9)'}
        </Button>
      </div>
      {showSpecialistCoordination && <CoordinationWorkspacePanel mode="architect" />}
      <div className="overview-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="eyebrow-label">Checkpoint 4 · Assigned Projects</div>
          <h1 className="section-heading">My Projects &amp; Confirmed Engagements</h1>
          <p className="muted-subtitle">
            Only engagements confirmed through mutual acceptance and active RBAC project
            membership appear as active. Replacement invitations require explicit review and
            acceptance of engagement terms before assignment or project access is granted.
          </p>
        </div>
        <div className="doc-actions">
          {onBackToDashboard && (
            <Button type="button" variant="outline" onClick={onBackToDashboard}>
              &larr; Dashboard
            </Button>
          )}
          {onNavigateToRequests && (
            <Button type="button" variant="outline" onClick={onNavigateToRequests}>
              View Project Requests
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

      {replacementInvites.length > 0 && (
        <Card
          className="dashboard-card"
          title={`Pending Replacement Engagement Invitations (${replacementInvites.length})`}
          subtitle="Administrator governance approved transition to you. Review all engagement terms below and explicitly accept or decline before any project membership is created."
        >
          <div className="section-list" data-testid="pending-replacement-invitations">
            {replacementInvites.map((item) => {
              const rep = item.replacementRequest;
              const sup = item.supersededEngagement;
              const isDeclining = Boolean(declineOpenByRepId[rep.id]);
              return (
                <div
                  key={rep.id}
                  className="repeater-item notif-unread"
                  data-testid={`replacement-invitation-${rep.id}`}
                >
                  <div className="doc-title-row">
                    <div>
                      <strong>{sup.projectName}</strong>{' '}
                      <span className="muted-inline">
                        (Replacing prior engagement {sup.engagementCode})
                      </span>
                      <div className="admin-user-meta">
                        {sup.location} · {sup.propertyType} · Duration: {sup.estimatedDuration}
                        {item.customerSummary?.displayName
                          ? ` · Customer: ${item.customerSummary.displayName}`
                          : ''}
                      </div>
                    </div>
                    <span className={`status-pill ${statusPillClass(rep.status)}`}>
                      {rep.status}
                    </span>
                  </div>

                  <div className="review-detail-grid" style={{ marginTop: '12px' }}>
                    <div>
                      <strong>Agreed Scope</strong>
                      <p>{sup.agreedScope}</p>
                    </div>
                    <div>
                      <strong>Professional Fee &amp; Structure</strong>
                      <p>
                        {sup.agreedFee?.applicable
                          ? `${sup.agreedFee.currency || 'INR'} ${Number(sup.agreedFee.amount || 0).toLocaleString()} (${sup.agreedFee.feeStructure || 'custom'})`
                          : 'Not applicable / TBD'}
                        {sup.agreedFee?.feeNotes ? ` · ${sup.agreedFee.feeNotes}` : ''}
                      </p>
                    </div>
                    <div>
                      <strong>Deliverables</strong>
                      <p>{(sup.agreedDeliverables || []).join(', ')}</p>
                    </div>
                    <div>
                      <strong>Engagement Terms</strong>
                      <p>{sup.agreedTerms}</p>
                    </div>
                  </div>

                  <p className="muted-note" style={{ marginTop: '8px' }}>
                    <strong>Governance Transition Context:</strong> {rep.reason}
                    {rep.reviewNotes ? ` · Admin Notes: ${rep.reviewNotes}` : ''}
                  </p>

                  <div className="decision-box" style={{ marginTop: '12px' }}>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={Boolean(termsConfirmedByRepId[rep.id])}
                        onChange={(e) =>
                          setTermsConfirmedByRepId((prev) => ({
                            ...prev,
                            [rep.id]: e.target.checked,
                          }))
                        }
                        data-testid={`accept-replacement-terms-checkbox-${rep.id}`}
                      />
                      <span>
                        I have reviewed the engagement scope, fee, deliverables, and terms and
                        explicitly accept this replacement assignment.
                      </span>
                    </label>

                    <div className="input-group" style={{ marginTop: '10px' }}>
                      <label className="input-label" htmlFor={`rep-accept-notes-${rep.id}`}>
                        Acceptance Notes (Optional)
                      </label>
                      <input
                        id={`rep-accept-notes-${rep.id}`}
                        type="text"
                        className="input-control"
                        placeholder="Optional onboarding schedule or milestone note..."
                        value={notesByRepId[rep.id] || ''}
                        onChange={(e) =>
                          setNotesByRepId((prev) => ({ ...prev, [rep.id]: e.target.value }))
                        }
                      />
                    </div>

                    <div className="doc-actions">
                      <Button
                        type="button"
                        variant="primary"
                        loading={busyRepId === rep.id}
                        disabled={!termsConfirmedByRepId[rep.id]}
                        onClick={() => handleAcceptReplacement(rep.id)}
                        data-testid={`accept-replacement-btn-${rep.id}`}
                      >
                        Accept Replacement Engagement Terms
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busyRepId === rep.id}
                        onClick={() =>
                          setDeclineOpenByRepId((prev) => ({ ...prev, [rep.id]: !isDeclining }))
                        }
                      >
                        {isDeclining ? 'Cancel Decline' : 'Decline Assignment'}
                      </Button>
                    </div>

                    {isDeclining && (
                      <form
                        onSubmit={(e) => handleDeclineReplacement(e, rep.id)}
                        style={{ marginTop: '12px' }}
                      >
                        <div className="input-group">
                          <label className="input-label" htmlFor={`rep-decline-reason-${rep.id}`}>
                            Decline Reason (Mandatory, min 5 characters)
                          </label>
                          <textarea
                            id={`rep-decline-reason-${rep.id}`}
                            rows={2}
                            className="input-control"
                            value={declineReasonByRepId[rep.id] || ''}
                            onChange={(e) =>
                              setDeclineReasonByRepId((prev) => ({
                                ...prev,
                                [rep.id]: e.target.value,
                              }))
                            }
                            placeholder="Explain why you are declining this replacement assignment..."
                            required
                          />
                        </div>
                        <Button
                          type="submit"
                          variant="primary"
                          loading={busyRepId === rep.id}
                          data-testid={`decline-replacement-btn-${rep.id}`}
                        >
                          Confirm Decline
                        </Button>
                      </form>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card className="dashboard-card" title="Project Engagements">
        <div className="filter-bar">
          <select
            aria-label="Filter engagements by status"
            className="input-control select-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {ENGAGEMENT_STATUS_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <div />
          <Button type="button" variant="outline" onClick={loadWorkspace}>
            Refresh
          </Button>
        </div>

        {loading ? (
          <div className="loading-inline">
            <div className="loader-spinner small"></div>
            <span>Loading assigned projects...</span>
          </div>
        ) : engagements.length === 0 ? (
          <div className="empty-state" data-testid="architect-projects-empty">
            No confirmed project engagements found. Accept a customer request and receive mutual
            acceptance on your engagement offer (or accept a replacement invitation) to activate a
            project.
          </div>
        ) : (
          <div className="admin-users-list" data-testid="architect-projects-list">
            {engagements.map((eng) => (
              <div key={eng.id} className="admin-user-row">
                <div className="doc-title-row">
                  <div>
                    <strong>{eng.projectName}</strong>{' '}
                    <span className="muted-inline">({eng.engagementCode})</span>
                    <div className="admin-user-meta">
                      {eng.location} · {eng.propertyType} · Offer v{eng.offerVersion} · Duration:{' '}
                      {eng.estimatedDuration} · Confirmed: {formatDate(eng.confirmedAt)}
                    </div>
                  </div>
                  <div className="doc-actions">
                    <span className={`status-pill ${statusPillClass(eng.status)}`}>{eng.status}</span>
                    <Button
                      type="button"
                      size="small"
                      variant="primary"
                      onClick={() => openDetail(eng.id)}
                    >
                      Open Engagement
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {detailLoading && (
        <Card className="dashboard-card">
          <div className="loading-inline">
            <div className="loader-spinner small"></div>
            <span>Loading project engagement details...</span>
          </div>
        </Card>
      )}

      {selectedDetail && !detailLoading && (
        <Card
          className="dashboard-card"
          title={`${selectedDetail.engagement.projectName} (${selectedDetail.engagement.engagementCode})`}
          subtitle={`Status: ${selectedDetail.engagement.status} · Project ID: ${selectedDetail.engagement.projectId}`}
        >
          {(selectedDetail.engagement.status === 'replaced' ||
            selectedDetail.engagement.status === 'terminated') && (
            <div className="alert alert-danger" style={{ marginBottom: '14px' }}>
              <span>
                <strong>Access Revoked ({selectedDetail.engagement.status}):</strong> Your active
                project RBAC permissions were revoked under governance review. Historical engagement
                deliverables and audit trails remain preserved.
                {selectedDetail.engagement.terminationOrReplacementReason
                  ? ` Reason: ${selectedDetail.engagement.terminationOrReplacementReason}`
                  : ''}
              </span>
            </div>
          )}

          <div className="review-detail-grid" data-testid="architect-engagement-detail">
            <div>
              <strong>Agreed Scope</strong>
              <p>{selectedDetail.engagement.agreedScope}</p>
            </div>
            <div>
              <strong>Agreed Fee &amp; Duration</strong>
              <p>
                {selectedDetail.engagement.agreedFee?.applicable
                  ? `${selectedDetail.engagement.agreedFee.currency || 'INR'} ${Number(selectedDetail.engagement.agreedFee.amount || 0).toLocaleString()} (${selectedDetail.engagement.agreedFee.feeStructure || 'custom'})`
                  : 'Fee not applicable / TBD'}{' '}
                · {selectedDetail.engagement.estimatedDuration}
              </p>
            </div>
            <div>
              <strong>Agreed Deliverables</strong>
              <p>{(selectedDetail.engagement.agreedDeliverables || []).join(', ')}</p>
            </div>
            <div>
              <strong>Engagement Terms</strong>
              <p>{selectedDetail.engagement.agreedTerms}</p>
            </div>
          </div>

          <h4 className="subsection-heading">Project RBAC Memberships</h4>
          <div className="doc-list" style={{ marginBottom: '16px' }}>
            {(selectedDetail.authorizedMembers || []).map((m) => (
              <div key={m.subject} className="doc-row">
                <div>
                  <code>{m.subject}</code>
                </div>
                <div className="doc-actions">
                  <span className={`status-pill ${m.active ? 'pill-green' : 'pill-red'}`}>
                    {m.active ? 'Active Access' : 'Access Revoked'}
                  </span>
                  {(m.permissions || []).map((p) => (
                    <span key={p} className="status-pill pill-blue">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <h4 className="subsection-heading">Preserved Audit &amp; Governance History</h4>
          <div className="admin-users-list">
            {(selectedDetail.auditHistory || []).map((entry) => (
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

      {selectedDetail && !detailLoading && (
        <div className="doc-actions">
          <Button
            type="button"
            variant={showSiteAssessment ? 'primary' : 'outline'}
            onClick={() => setShowSiteAssessment((p) => !p)}
          >
            {showSiteAssessment
              ? 'Hide Site Assessment & Survey (CP7)'
              : 'Open Site Assessment & Survey (CP7)'}
          </Button>
          <Button
            type="button"
            variant={showArchitecturalDesign ? 'primary' : 'outline'}
            onClick={() => setShowArchitecturalDesign((p) => !p)}
            data-testid="toggle-architect-cp8-design-btn"
          >
            {showArchitecturalDesign
              ? 'Hide Architectural Design & Drawings (CP8)'
              : 'Open Architectural Design & Drawings (CP8)'}
          </Button>
          <Button
            type="button"
            variant={showCoordination ? 'primary' : 'outline'}
            onClick={() => setShowCoordination((p) => !p)}
            data-testid="toggle-architect-cp9-coordination-btn"
          >
            {showCoordination
              ? 'Hide Structural & MEP Coordination (CP9)'
              : 'Open Structural & MEP Coordination (CP9)'}
          </Button>
        </div>
      )}

      {selectedDetail && !detailLoading && showSiteAssessment && (
        <SiteAssessmentPanel
          mode="architect"
          initialProjectId={selectedDetail.engagement.projectId}
        />
      )}

      {selectedDetail && !detailLoading && showArchitecturalDesign && (
        <ArchitecturalDesignPanel
          mode="architect"
          initialProjectId={selectedDetail.engagement.projectId}
        />
      )}

      {selectedDetail && !detailLoading && showCoordination && (
        <CoordinationWorkspacePanel
          mode="architect"
          initialProjectId={selectedDetail.engagement.projectId}
        />
      )}

      {selectedDetail && !detailLoading && (
        <ArchitectRequirementsReviewPanel engagement={selectedDetail.engagement} />
      )}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { selectionService } from '../services/selectionService';
import { Button } from './Button';
import { Card } from './Card';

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
      return 'pill-amber';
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

export function ArchitectProjectsWorkspace({ onNavigateToRequests, onBackToDashboard }) {
  const [statusFilter, setStatusFilter] = useState('');
  const [engagements, setEngagements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadEngagements = useCallback(async () => {
    setErrorMsg('');
    try {
      const res = await selectionService.architectListEngagements(statusFilter);
      setEngagements(res.engagements || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load assigned projects.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    selectionService
      .architectListEngagements(statusFilter)
      .then((res) => {
        if (active) setEngagements(res.engagements || []);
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

  return (
    <div className="workspace-stack" data-testid="architect-projects-workspace">
      <div className="overview-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="eyebrow-label">Checkpoint 4 · Assigned Projects</div>
          <h1 className="section-heading">My Projects &amp; Confirmed Engagements</h1>
          <p className="muted-subtitle">
            Only engagements confirmed through mutual offer acceptance and active RBAC project
            membership appear as active. Replaced or terminated engagements preserve historical records
            while revoking live project access.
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

      {errorMsg && (
        <div className="alert alert-danger" role="alert">
          <span>⚠️ {errorMsg}</span>
        </div>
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
          <Button type="button" variant="outline" onClick={loadEngagements}>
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
            acceptance on your engagement offer to activate a project.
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
    </div>
  );
}

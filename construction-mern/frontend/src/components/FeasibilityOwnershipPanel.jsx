import { useCallback, useEffect, useState } from 'react';
import { customerService } from '../services/customerService';
import { Button } from './Button';
import { Card } from './Card';
import { SiteAssessmentPanel } from './SiteAssessmentPanel';

const FEASIBILITY_OUTCOMES = [
  { value: 'feasible', label: 'Feasible' },
  { value: 'conditionally_feasible', label: 'Conditionally Feasible' },
  { value: 'changes_requested', label: 'Changes Requested' },
  { value: 'further_investigation_required', label: 'Further Investigation Required' },
  { value: 'not_feasible', label: 'Not Feasible' },
];

export function FeasibilityOwnershipPanel({ role = 'admin' }) {
  const isAdmin = role === 'admin';
  const [ownershipQueue, setOwnershipQueue] = useState([]);
  const [feasibilityQueue, setFeasibilityQueue] = useState([]);
  const [reviewers, setReviewers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [ownershipRemarks, setOwnershipRemarks] = useState({});
  const [assignArchitectByProject, setAssignArchitectByProject] = useState({});
  const [decisionByProject, setDecisionByProject] = useState({});

  const refreshQueue = useCallback(async () => {
    setErrorMsg('');
    try {
      if (isAdmin) {
        const [ownRes, feasRes, revRes] = await Promise.all([
          customerService.adminListOwnershipReviews(),
          customerService.listFeasibilityReviews(),
          customerService.adminListFeasibilityReviewers(),
        ]);
        setOwnershipQueue(ownRes.data || []);
        setFeasibilityQueue(feasRes.data || []);
        setReviewers(revRes.data || []);
      } else {
        const feasRes = await customerService.listFeasibilityReviews();
        setFeasibilityQueue(feasRes.data || []);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load R01 governance queue.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    let active = true;
    const tasks = isAdmin
      ? Promise.all([
          customerService.adminListOwnershipReviews(),
          customerService.listFeasibilityReviews(),
          customerService.adminListFeasibilityReviewers(),
        ])
      : Promise.all([customerService.listFeasibilityReviews()]);

    tasks
      .then((results) => {
        if (!active) return;
        if (isAdmin) {
          setOwnershipQueue(results[0].data || []);
          setFeasibilityQueue(results[1].data || []);
          setReviewers(results[2].data || []);
        } else {
          setFeasibilityQueue(results[0].data || []);
        }
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message || 'Failed to load R01 governance queue.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAdmin]);

  const handleOwnershipDecision = async (item, decision) => {
    const docId = item.document.id;
    const remarks = (ownershipRemarks[docId] || '').trim();
    if (decision === 'Rejected' && !remarks) {
      setErrorMsg('Rejection remarks are required.');
      return;
    }
    setBusyKey(`own-${docId}`);
    setFeedback('');
    setErrorMsg('');
    try {
      await customerService.adminReviewOwnershipDocument(item.projectId, docId, {
        decision,
        remarks: remarks || `${decision} by administrator`,
      });
      await refreshQueue();
      setFeedback(`Ownership evidence ${item.document.filename} marked ${decision}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Could not process ownership decision.');
    } finally {
      setBusyKey('');
    }
  };

  const handleAssignReviewer = async (projectId) => {
    const architectId = assignArchitectByProject[projectId];
    if (!architectId) {
      setErrorMsg('Select a verified architect reviewer first.');
      return;
    }
    setBusyKey(`assign-${projectId}`);
    setFeedback('');
    setErrorMsg('');
    try {
      await customerService.assignFeasibilityReviewer(projectId, architectId);
      await refreshQueue();
      setFeedback(
        'Feasibility reviewer assigned (R01 feasibility scope only; zero project RBAC membership granted).'
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to assign feasibility reviewer.');
    } finally {
      setBusyKey('');
    }
  };

  const handleFeasibilityDecision = async (projectId) => {
    const entry = decisionByProject[projectId] || {
      outcome: 'feasible',
      remarks: '',
      conditionsText: '',
    };
    const conditions =
      entry.outcome === 'conditionally_feasible'
        ? (entry.conditionsText || '')
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean)
        : undefined;
    setBusyKey(`feas-${projectId}`);
    setFeedback('');
    setErrorMsg('');
    try {
      await customerService.submitFeasibilityDecision(projectId, {
        outcome: entry.outcome,
        remarks: (entry.remarks || '').trim() || 'Reviewed and cleared',
        conditions,
      });
      await refreshQueue();
      setFeedback(`Feasibility decision (${entry.outcome}) recorded for project.`);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to record feasibility decision.');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="workspace-stack" data-testid="feasibility-ownership-panel">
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

      {!isAdmin && (
        <div className="alert alert-info">
          <span>
            <strong>Feasibility Reviewer Isolation:</strong> Projects listed here are assigned solely
            for R01 pre-engagement feasibility review. Feasibility review assignment never grants
            active project RBAC membership or access to post-engagement CP5 workflows.
          </span>
        </div>
      )}

      {isAdmin && (
        <Card
          className="dashboard-card"
          title={`R01 Ownership Verification Queue (${ownershipQueue.length})`}
          subtitle="Verify customer property title deeds and co-owner authorization consent documents."
        >
          {loading ? (
            <div className="loading-inline">
              <div className="loader-spinner small"></div>
              <span>Loading pending ownership evidence...</span>
            </div>
          ) : ownershipQueue.length === 0 ? (
            <div className="empty-state">No pending ownership evidence documents to review.</div>
          ) : (
            <div className="section-list" data-testid="admin-ownership-queue">
              {ownershipQueue.map((item) => {
                const docId = item.document.id;
                return (
                  <div key={docId} className="repeater-item">
                    <div className="doc-title-row">
                      <div>
                        <strong>{item.projectName}</strong> · {item.document.documentType} (
                        {item.document.filename})
                        {item.coOwnerName && (
                          <span className="muted-inline"> · Co-owner: {item.coOwnerName}</span>
                        )}
                      </div>
                      <span className="status-pill pill-amber">
                        {item.document.verificationStatus}
                      </span>
                    </div>
                    <div className="two-col-grid" style={{ marginTop: '10px' }}>
                      <input
                        type="text"
                        className="input-control"
                        placeholder="Verification remarks (required if rejecting)..."
                        value={ownershipRemarks[docId] || ''}
                        onChange={(e) =>
                          setOwnershipRemarks((p) => ({ ...p, [docId]: e.target.value }))
                        }
                      />
                      <div className="doc-actions">
                        <Button
                          type="button"
                          size="small"
                          variant="primary"
                          loading={busyKey === `own-${docId}`}
                          onClick={() => handleOwnershipDecision(item, 'Verified')}
                          data-testid={`verify-ownership-${docId}`}
                        >
                          Verify Evidence
                        </Button>
                        <Button
                          type="button"
                          size="small"
                          variant="outline"
                          loading={busyKey === `own-${docId}`}
                          onClick={() => handleOwnershipDecision(item, 'Rejected')}
                        >
                          Reject
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      <Card
        className="dashboard-card"
        title={`R01 Feasibility Review Queue (${feasibilityQueue.length})`}
        subtitle={
          isAdmin
            ? 'Assign eligible architects to review feasibility or record administrative feasibility decisions.'
            : 'Projects explicitly assigned to you for R01 feasibility evaluation.'
        }
      >
        <div className="doc-actions" style={{ marginBottom: '12px' }}>
          <Button type="button" size="small" variant="outline" onClick={refreshQueue}>
            Refresh Queue
          </Button>
        </div>

        {loading ? (
          <div className="loading-inline">
            <div className="loader-spinner small"></div>
            <span>Loading feasibility queue...</span>
          </div>
        ) : feasibilityQueue.length === 0 ? (
          <div className="empty-state">No projects currently awaiting feasibility review.</div>
        ) : (
          <div className="section-list" data-testid="feasibility-review-queue">
            {feasibilityQueue.map((proj) => {
              const dec = decisionByProject[proj.id] || {
                outcome: 'feasible',
                remarks: '',
                conditionsText: '',
              };
              return (
                <div key={proj.id} className="repeater-item">
                  <div className="doc-title-row">
                    <div>
                      <strong>{proj.name}</strong> ({proj.propertyType} · {proj.intendedUse})
                      <div className="admin-user-meta">
                        {proj.address?.city}, {proj.address?.stateProvince} · Plot:{' '}
                        {proj.totalPlotArea} {proj.areaUnit} · Req v{proj.requirementsVersion} ·
                        Ownership: {proj.ownershipVerificationStatus || 'Not Submitted'}
                      </div>
                    </div>
                    <span className="status-pill pill-amber">{proj.submissionStatus}</span>
                  </div>

                  {isAdmin && (
                    <div className="two-col-grid" style={{ marginTop: '12px' }}>
                      <select
                        aria-label={`Assign reviewer for ${proj.name}`}
                        className="input-control select-control"
                        value={assignArchitectByProject[proj.id] ?? proj.feasibilityReviewerId ?? ''}
                        onChange={(e) =>
                          setAssignArchitectByProject((p) => ({
                            ...p,
                            [proj.id]: e.target.value,
                          }))
                        }
                      >
                        <option value="">Select verified architect reviewer...</option>
                        {reviewers.map((rev) => (
                          <option key={rev.id} value={rev.id}>
                            {rev.name} ({rev.email})
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        size="small"
                        variant="outline"
                        loading={busyKey === `assign-${proj.id}`}
                        onClick={() => handleAssignReviewer(proj.id)}
                      >
                        Assign Feasibility Reviewer
                      </Button>
                    </div>
                  )}

                  <div className="decision-box" style={{ marginTop: '12px' }}>
                    <div className="two-col-grid">
                      <div className="input-group">
                        <label className="input-label" htmlFor={`feas-outcome-${proj.id}`}>
                          Feasibility Outcome
                        </label>
                        <select
                          id={`feas-outcome-${proj.id}`}
                          className="input-control select-control"
                          value={dec.outcome}
                          onChange={(e) =>
                            setDecisionByProject((p) => ({
                              ...p,
                              [proj.id]: { ...dec, outcome: e.target.value },
                            }))
                          }
                        >
                          {FEASIBILITY_OUTCOMES.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="input-group">
                        <label className="input-label" htmlFor={`feas-remarks-${proj.id}`}>
                          Feasibility Remarks
                        </label>
                        <input
                          id={`feas-remarks-${proj.id}`}
                          type="text"
                          className="input-control"
                          placeholder="Assessment notes or conditions..."
                          value={dec.remarks}
                          onChange={(e) =>
                            setDecisionByProject((p) => ({
                              ...p,
                              [proj.id]: { ...dec, remarks: e.target.value },
                            }))
                          }
                        />
                      </div>
                    </div>
                    {dec.outcome === 'conditionally_feasible' && (
                      <div className="input-group">
                        <label className="input-label" htmlFor={`feas-cond-${proj.id}`}>
                          Conditions (comma-separated)
                        </label>
                        <input
                          id={`feas-cond-${proj.id}`}
                          type="text"
                          className="input-control"
                          placeholder="e.g., Soil bearing test report, 3m setback clearance"
                          value={dec.conditionsText || ''}
                          onChange={(e) =>
                            setDecisionByProject((p) => ({
                              ...p,
                              [proj.id]: { ...dec, conditionsText: e.target.value },
                            }))
                          }
                        />
                      </div>
                    )}
                    <Button
                      type="button"
                      size="small"
                      variant="primary"
                      loading={busyKey === `feas-${proj.id}`}
                      onClick={() => handleFeasibilityDecision(proj.id)}
                      data-testid={`decide-feasibility-${proj.id}`}
                    >
                      Submit Feasibility Decision
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <SiteAssessmentPanel mode={isAdmin ? 'admin' : 'reviewer'} />
    </div>
  );
}

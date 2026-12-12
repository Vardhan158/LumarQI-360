import { useCallback, useEffect, useState } from 'react';
import { interiorDesignService } from '../services/interiorDesignService';
import { Button } from './Button';
import { Card } from './Card';

function statusPillClass(status) {
  switch (status) {
    case 'approved':
    case 'completed':
    case 'accepted':
    case 'quality_certified':
      return 'pill-green';
    case 'in_progress':
    case 'selected':
      return 'pill-blue';
    case 'pending':
    case 'proposed':
    case 'revision_requested':
    case 'delayed':
      return 'pill-amber';
    case 'rejected':
    case 'cancelled':
      return 'pill-red';
    default:
      return 'pill-slate';
  }
}

export function CustomerInteriorWorkspace({ project }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [feedback, setFeedback] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectingProposalId, setRejectingProposalId] = useState(null);
  const [acceptanceComments, setAcceptanceComments] = useState('');

  const refreshInterior = useCallback(async () => {
    if (!project?._id) return;
    setErrorMsg('');
    try {
      const res = await interiorDesignService.getInteriorWorkspaceSummary(project._id);
      setSummary(res.data || null);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load interior design workspace.');
    } finally {
      setLoading(false);
    }
  }, [project?._id]);

  useEffect(() => {
    refreshInterior();
  }, [refreshInterior]);

  const handleApproveProposal = async (proposalId, versionNumber) => {
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await interiorDesignService.approveProposal(proposalId, versionNumber);
      setFeedback('Customer approval and applicable CP6, CP7 and CP8 approvals were recorded.');
      await refreshInterior();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to approve interior proposal.');
    } finally {
      setBusy(false);
    }
  };

  const handleRejectProposal = async (e) => {
    e.preventDefault();
    if (!rejectingProposalId || !rejectionReason.trim()) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const proposal = summary?.proposals?.find((item) => item.id === rejectingProposalId);
      await interiorDesignService.rejectProposal(rejectingProposalId, proposal?.versionNumber, rejectionReason);
      setFeedback('Interior design proposal rejected with reason.');
      setRejectingProposalId(null);
      setRejectionReason('');
      await refreshInterior();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to reject interior proposal.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptInterior = async () => {
    if (!acceptanceComments.trim()) {
      setErrorMsg('Acceptance comments / sign-off notes are required.');
      return;
    }
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const currentProposal = [...(summary?.proposals || [])]
        .filter((item) => item.status === 'approved' && item.customerDecisionStatus === 'approved')
        .sort((left, right) => Number(right.versionNumber) - Number(left.versionNumber))[0];
      if (!project?.scopeVersion || !currentProposal?.versionNumber) {
        throw new Error('The current approved scope and activated proposal versions are unavailable.');
      }
      await interiorDesignService.acceptInteriorDesign(project._id, {
        scopeVersion: project.scopeVersion,
        proposalVersion: currentProposal.versionNumber,
        decision: 'accepted',
        comments: acceptanceComments,
      });
      setFeedback('Customer interior acceptance recorded successfully.');
      setAcceptanceComments('');
      await refreshInterior();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to record interior acceptance.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-slate-500 text-sm">Loading interior design workspace...</div>;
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

      {/* 135 & 136 Interior Scope & Designer Info */}
      {summary?.scope && (
        <Card title="135–136 | Interior Design Scope & Assigned Designer">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <span className="text-slate-500 block">Interior Package Status</span>
              <span className="font-extrabold text-slate-900 text-sm">
                {summary.scope.interiorIncluded ? '✓ Included in Project Scope' : 'Excluded / Separately Approved'}
              </span>
              <p className="text-slate-600 mt-2">{summary.scope.scopeNotes || 'Not provided'}</p>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <span className="text-slate-500 block">Assigned Interior Designer</span>
              <span className="font-extrabold text-slate-900 text-sm">{summary.scope.designerName || 'Not assigned'}</span>
              <p className="text-slate-600 mt-2">Professional engagement active under project membership guidelines.</p>
            </div>
          </div>
        </Card>
      )}

      {/* 144 Installation Readiness Gate (CP8, CP10, CP11) */}
      {summary?.installationReadiness && (
        <Card title="144 | Installation Readiness Gate (Statutory & Quality Prerequisites)">
          <div className="p-4 rounded-xl border flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white text-xs">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`w-3 h-3 rounded-full ${
                    summary.installationReadiness.ready ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                />
                <h4 className="font-extrabold text-slate-900 text-sm">
                  {summary.installationReadiness.ready
                    ? 'Installation Prerequisites Satisfied (Ready for Turnkey Installation)'
                    : 'Installation Blocked: Outstanding Prerequisites'}
                </h4>
              </div>
              <p className="text-slate-500 mt-1">
                Statutory Authorization: {summary.installationReadiness.workHoldStatus?.authorized ? 'Authorized' : 'Hold Enforced'} • Independent quality readiness: {summary.installationReadiness.qualityCheck?.passed ? 'Ready' : 'Blocked'}
              </p>
            </div>

            <span
              className={`px-3 py-1 font-extrabold text-xs rounded-md ${
                summary.installationReadiness.ready
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-red-100 text-red-800'
              }`}
            >
              {summary.installationReadiness.ready ? '✓ READY' : '⚠️ PREREQUISITES PENDING'}
            </span>
          </div>

          {summary.installationReadiness.qualityCheck?.blockingReasons?.length > 0 && (
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-1">
              <span className="font-bold block">Blocking Quality / Billing Restrictions:</span>
              {summary.installationReadiness.qualityCheck.blockingReasons.map((reason, idx) => (
                <p key={idx}>• {reason}</p>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* 137 Room-Wise Requirements */}
      <Card title="137 | Approved Room-Wise Requirements & Preferences">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {summary?.rooms?.map((room) => (
            <div key={room.id} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-2">
              <h4 className="font-bold text-slate-900 text-sm">{room.roomName}</h4>
              <p className="text-slate-600"><strong>Measurements:</strong> {room.measurements}</p>
              <p className="text-slate-600"><strong>Functional Specs:</strong> {room.functionalSpecs}</p>
              <p className="text-slate-600"><strong>Preferences:</strong> {room.preferences}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* 138 & 142 Interior Design Proposals & Review */}
      <Card title="138–142 | Interior Design Proposals & Customer Approval Gate">
        <div className="space-y-4">
          {summary?.proposals?.map((prop) => (
            <div key={prop.id} className="p-4 bg-white border border-slate-200 rounded-xl space-y-3 text-xs">
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-mono text-[10px] text-slate-400 block">{prop.proposalReference}</span>
                  <h4 className="font-bold text-slate-900 text-sm">{prop.title} (Version {prop.versionNumber})</h4>
                  <p className="text-slate-500 mt-1">Drawings: {(prop.drawings || []).join(', ') || 'Not provided'}</p>
                  {prop.customerComments && (
                    <p className="text-red-700 mt-1">Rejection/Comments: {prop.customerComments}</p>
                  )}
                </div>
                <span className={`px-2.5 py-1 font-bold text-xs rounded ${statusPillClass(prop.status)}`}>
                  {String(prop.status || 'unavailable').replace('_', ' ').toUpperCase()}
                </span>
              </div>

              {prop.status === 'pending' && (
                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  <Button size="small" variant="primary" loading={busy} onClick={() => handleApproveProposal(prop.id, prop.versionNumber)}>
                    ✓ Approve Interior Proposal (142)
                  </Button>
                  <Button size="small" variant="outline" onClick={() => setRejectingProposalId(prop.id)}>
                    ✕ Reject Proposal
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* 139 Material & Finish Selections */}
      <Card title="139 | Designated Material & Finish Selections">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="p-2.5">Category</th>
                <th className="p-2.5">Item Name</th>
                <th className="p-2.5">Finish / Color</th>
                <th className="p-2.5">Selected Option</th>
                <th className="p-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary?.selections?.map((sel) => (
                <tr key={sel.id}>
                  <td className="p-2.5 font-bold text-slate-900">{sel.category}</td>
                  <td className="p-2.5 text-slate-700">{sel.itemName}</td>
                  <td className="p-2.5 text-slate-600">{sel.finishOrColor}</td>
                  <td className="p-2.5 text-slate-900 font-medium">{sel.selectedOption}</td>
                  <td className="p-2.5">
                    <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${statusPillClass(sel.status)}`}>
                      {sel.status.toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* 147 Customer Interior Acceptance */}
      <Card title="147 | Customer Interior Acceptance & Turnkey Handover Gate">
        <div className="space-y-3 text-xs">
          {summary?.acceptance ? (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 space-y-1">
              <span className="font-bold block">✓ Interior Acceptance Recorded</span>
              <p>Decision: <strong>{summary.acceptance.decision.toUpperCase()}</strong></p>
              <p>Sign-off Notes: {summary.acceptance.comments}</p>
              <p className="text-[11px] text-emerald-700">Timestamp: {new Date(summary.acceptance.timestamp).toLocaleString()}</p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-slate-600">
                Submit final customer acceptance after verifying installation completion and quality inspection sign-offs.
              </p>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Acceptance Comments / Punch List Sign-off Notes</label>
                <textarea
                  value={acceptanceComments}
                  onChange={(e) => setAcceptanceComments(e.target.value)}
                  rows={3}
                  className="w-full p-2 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter acceptance notes or punch list verification details..."
                />
              </div>
              <Button size="small" variant="primary" loading={busy} onClick={handleAcceptInterior}>
                ✓ Submit Customer Interior Acceptance (147)
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Rejection Form Modal */}
      {rejectingProposalId && (
        <Card title="Reject Interior Design Proposal">
          <form onSubmit={handleRejectProposal} className="space-y-3 text-xs">
            <div>
              <label className="font-bold text-slate-800 block mb-1">Reason for Rejection (Required)</label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                required
                rows={3}
                className="w-full p-2 border border-slate-300 rounded-md text-xs focus:ring-2 focus:ring-blue-500"
                placeholder="Explain why this interior proposal is rejected..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button size="small" variant="outline" type="button" onClick={() => setRejectingProposalId(null)}>
                Cancel
              </Button>
              <Button size="small" variant="primary" type="submit" loading={busy}>
                Confirm Rejection (142)
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}

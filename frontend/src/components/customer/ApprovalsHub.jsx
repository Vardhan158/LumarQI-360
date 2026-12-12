import { Card } from '../Card';
import { Button } from '../Button';

export function ApprovalsHub({ approvals, approvalsLoaded, loading, error, onRetry, onOpenApproval }) {
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900">My Pending Approvals</h2>
        <p className="text-sm text-slate-500 mt-1">
          Approvals below are awaiting a decision from you.
        </p>
      </div>

      <Card title={`Approvals Requiring Action (${loading ? '…' : approvals.length})`}>
        {error && (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
            <p>{error}</p>
            {approvalsLoaded && <p className="mt-1 text-xs">Previously fetched approvals may be outdated.</p>}
            <Button size="small" variant="outline" className="mt-2" loading={loading} onClick={onRetry}>Retry</Button>
          </div>
        )}
        {loading ? (
          <p className="text-sm text-slate-500 text-center py-8">Loading approvals…</p>
        ) : error && !approvalsLoaded ? null : approvals.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-8">No approvals currently require your action.</p>
        ) : (
          <div className="space-y-3">
            {approvals.map((approval) => (
              <div key={approval.id} className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap justify-between items-center gap-4">
                <div>
                  <h3 className="font-bold text-slate-900">{approval.projectName}</h3>
                  <p className="text-sm text-slate-700">{approval.approvalType}</p>
                  <p className="text-xs text-slate-500 mt-1">{approval.detail} · Status: {approval.status}</p>
                </div>
                <Button size="small" onClick={() => onOpenApproval(approval)}>
                  Open Approval Details
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

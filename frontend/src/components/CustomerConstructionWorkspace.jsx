import { useCallback, useEffect, useState } from 'react';
import { constructionExecutionService } from '../services/constructionExecutionService';
import { Card } from './Card';

function statusPillClass(status) {
  switch (status) {
    case 'completed':
    case 'quality_certified':
      return 'pill-green';
    case 'in_progress':
    case 'ready_to_start':
      return 'pill-blue';
    case 'delayed':
    case 'on_hold':
    case 'pending_inspection':
      return 'pill-amber';
    case 'cancelled':
      return 'pill-red';
    default:
      return 'pill-slate';
  }
}

export function CustomerConstructionWorkspace({ project }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const refreshSummary = useCallback(async () => {
    if (!project?._id) return;
    setErrorMsg('');
    try {
      const res = await constructionExecutionService.getConstructionProgressSummary(project._id);
      setSummary(res.data || null);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load construction progress tracking workspace.');
    } finally {
      setLoading(false);
    }
  }, [project?._id]);

  useEffect(() => {
    refreshSummary();
  }, [refreshSummary]);

  if (loading) {
    return <div className="p-6 text-slate-500 text-sm">Loading construction execution workspace...</div>;
  }

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg font-medium">
          {errorMsg}
        </div>
      )}

      {/* Work Hold Status & Construction Authorization Gate (119) */}
      {summary?.workHoldReport && (
        <Card title="119 | Construction Authorization & Work Hold Gate (Checkpoint 8 Integrated)">
          <div className="p-4 rounded-xl border flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`w-3 h-3 rounded-full ${
                    summary.workHoldReport.constructionAuthorized ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                />
                <h4 className="font-extrabold text-slate-900 text-base">
                  {summary.workHoldReport.constructionAuthorized
                    ? 'Construction Execution Authorized'
                    : 'Construction Work Hold Active (Backend Gate Enforced)'}
                </h4>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Approved Permits: {summary.workHoldReport.approvedPermitsCount} / {summary.workHoldReport.mandatoryPermitsCount} Mandatory Permits
              </p>
            </div>

            <span
              className={`px-3 py-1 font-extrabold text-xs rounded-md ${
                summary.workHoldReport.constructionAuthorized
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-red-100 text-red-800'
              }`}
            >
              {summary.workHoldReport.constructionAuthorized ? '✓ AUTHORIZED' : '⚠️ WORK HOLD ACTIVE'}
            </span>
          </div>

          {summary.workHoldReport.blockingReasons?.length > 0 && (
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-1">
              <span className="font-bold block">Mandatory Work Restrictions & Missing Approvals:</span>
              {summary.workHoldReport.blockingReasons.map((reason, idx) => (
                <p key={idx}>• {reason}</p>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* 111 Construction Schedule */}
      <Card title="111 | Approved Construction Schedule & Activities">
        <div className="space-y-3">
          {summary?.schedule?.map((act) => (
            <div key={act.id} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 flex justify-between items-center text-xs">
              <div>
                <span className="font-bold text-slate-900 block">{act.phaseName} • {act.activityName}</span>
                <span className="text-slate-500 text-[11px]">
                  Planned: {new Date(act.plannedStartDate).toLocaleDateString()} — {new Date(act.plannedEndDate).toLocaleDateString()}
                </span>
              </div>
              <span className={`px-2.5 py-1 font-bold text-[10px] rounded ${statusPillClass(act.status)}`}>
                {act.status.replace('_', ' ').toUpperCase()}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* 112 Construction Work Packages */}
      <Card title="112 | Project-Specific Work Packages">
        <div className="space-y-3">
          {summary?.workPackages?.map((wp) => (
            <div key={wp.id} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
              <div className="flex justify-between font-bold text-slate-900">
                <span>{wp.packageName}</span>
                <span className={`px-2 py-0.5 rounded text-[10px] ${statusPillClass(wp.status)}`}>{wp.status.toUpperCase()}</span>
              </div>
              <p className="text-slate-600">{wp.scope}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* 113 Construction Milestone Tracking */}
      <Card title="113 | Construction Milestone Tracking">
        <div className="space-y-3">
          {summary?.milestones?.map((ms) => (
            <div key={ms.id} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-2">
              <div className="flex justify-between font-bold text-slate-900">
                <span>{ms.title} ({ms.category})</span>
                <span>{ms.progressPercent}% Complete</span>
              </div>
              <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                <div className="bg-blue-600 h-full" style={{ width: `${ms.progressPercent}%` }} />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* 115 Daily Site Progress Updates */}
      <Card title="115 | Daily Site Progress Logs">
        <div className="space-y-3">
          {summary?.dailyLogs?.map((log) => (
            <div key={log.id} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
              <div className="flex justify-between font-bold text-slate-900">
                <span>Date: {new Date(log.date).toLocaleDateString()}</span>
                <span>Workers on Site: {log.workersOnSite} • Weather: {log.weather}</span>
              </div>
              <p className="text-slate-700">{log.summary}</p>
              {log.issuesAndDelays?.length > 0 && (
                <p className="text-red-700 text-[11px]">Reported Issues: {log.issuesAndDelays.join('; ')}</p>
              )}
            </div>
          ))}
          {summary?.dailyLogs?.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No daily site logs recorded yet.</p>
          )}
        </div>
      </Card>
    </div>
  );
}

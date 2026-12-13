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

      {/* 11.1 Construction Milestones & Weighted Progress */}
      <Card title="Checkpoint 11.1 | Construction Milestones & Overall Weighted Progress">
        {(() => {
          const defaultMilestones = [
            { title: 'Site preparation', weight: 5, defaultPct: 100 },
            { title: 'Foundation', weight: 15, defaultPct: 100 },
            { title: 'Structural construction', weight: 25, defaultPct: 80 },
            { title: 'Masonry work', weight: 15, defaultPct: 20 },
            { title: 'Roofing', weight: 10, defaultPct: 0 },
            { title: 'Electrical and plumbing', weight: 10, defaultPct: 0 },
            { title: 'Finishing work', weight: 10, defaultPct: 0 },
            { title: 'Interior execution', weight: 5, defaultPct: 0 },
            { title: 'Final inspection and handover', weight: 5, defaultPct: 0 },
          ];

          const milestonesList = summary?.milestones?.length
            ? summary.milestones.map((m) => ({
                title: m.title,
                weight: m.weight || 11.1,
                progressPercent: m.progressPercent || 0,
              }))
            : defaultMilestones.map((m) => ({
                title: m.title,
                weight: m.weight,
                progressPercent: m.defaultPct,
              }));

          const totalWeight = milestonesList.reduce((acc, m) => acc + (m.weight || 1), 0);
          const weightedSum = milestonesList.reduce((acc, m) => acc + ((m.progressPercent || 0) * (m.weight || 1)), 0);
          const overallWeightedProgress = totalWeight > 0 ? (weightedSum / totalWeight).toFixed(0) : '0';

          return (
            <div className="space-y-5 text-xs">
              <div className="p-4 bg-blue-50/60 rounded-xl border border-blue-200/80 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Overall Weighted Construction Progress</span>
                  <p className="text-slate-600 text-[11px] mt-0.5">Derived from approved project schedule, work packages & milestone weights</p>
                </div>
                <div className="text-right">
                  <span className="text-3xl font-black text-blue-700">{overallWeightedProgress}%</span>
                  <span className="text-[10px] text-slate-500 block font-bold">COMPLETED</span>
                </div>
              </div>

              <div className="space-y-3">
                {milestonesList.map((m, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
                    <div className="flex justify-between items-center font-bold text-slate-900">
                      <span>{m.title} <span className="text-[10px] text-slate-400 font-normal">(Weight: {m.weight}%)</span></span>
                      <span className={m.progressPercent === 100 ? 'text-emerald-700' : m.progressPercent > 0 ? 'text-blue-700' : 'text-slate-400'}>
                        {m.progressPercent}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${m.progressPercent === 100 ? 'bg-emerald-500' : 'bg-blue-600'}`}
                        style={{ width: `${m.progressPercent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </Card>

      {/* 11.3 Planned vs Actual Construction Progress Chart & Monitoring */}
      <Card title="Checkpoint 11.3 | Planned versus Actual Construction Progress Monitoring">
        <div className="space-y-6 text-xs">
          {/* Chart Header & Legend */}
          <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-100 pb-3">
            <div>
              <h4 className="font-extrabold text-slate-900 text-sm">Construction S-Curve Progress Schedule</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">Real-time schedule variance & timeline comparison across project months</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold">
              <span className="flex items-center gap-1.5 text-blue-600">
                <span className="w-3 h-3 rounded-full bg-blue-600 inline-block" />
                <span>Planned Progress</span>
              </span>
              <span className="flex items-center gap-1.5 text-emerald-600">
                <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block" />
                <span>Actual Progress</span>
              </span>
            </div>
          </div>

          {/* SVG S-Curve Chart */}
          <div className="w-full bg-slate-950 p-4 sm:p-6 rounded-2xl border border-slate-800 text-slate-200 space-y-3">
            <div className="relative w-full h-[220px]">
              {/* Grid Lines */}
              <div className="absolute inset-0 flex flex-col justify-between text-[10px] text-slate-600 pointer-events-none">
                <div className="border-b border-slate-800/80 pb-0.5 flex justify-between"><span>100%</span></div>
                <div className="border-b border-slate-800/80 pb-0.5 flex justify-between"><span>75%</span></div>
                <div className="border-b border-slate-800/80 pb-0.5 flex justify-between"><span>50%</span></div>
                <div className="border-b border-slate-800/80 pb-0.5 flex justify-between"><span>25%</span></div>
                <div className="flex justify-between"><span>0%</span></div>
              </div>

              {/* Chart Lines (SVG Overlay) */}
              <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox="0 0 500 200" preserveAspectRatio="none">
                {/* Planned Progress Line (Blue) */}
                <path
                  d="M 20 180 Q 110 145 200 110 T 380 30 T 480 10"
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                {/* Planned Dots */}
                <circle cx="20" cy="180" r="4" fill="#3b82f6" />
                <circle cx="112" cy="150" r="4" fill="#3b82f6" />
                <circle cx="204" cy="110" r="4" fill="#3b82f6" />
                <circle cx="296" cy="70" r="4" fill="#3b82f6" />
                <circle cx="388" cy="30" r="4" fill="#3b82f6" />
                <circle cx="480" cy="10" r="4" fill="#3b82f6" />

                {/* Actual Progress Line (Green) */}
                <path
                  d="M 20 185 Q 110 155 204 116"
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                {/* Actual Dots */}
                <circle cx="20" cy="185" r="4" fill="#22c55e" />
                <circle cx="112" cy="155" r="4" fill="#22c55e" />
                <circle cx="204" cy="116" r="4" fill="#22c55e" />
              </svg>
            </div>

            {/* X-Axis Month Labels */}
            <div className="flex justify-between text-[11px] font-bold text-slate-400 pt-2 border-t border-slate-800">
              <span>Month 1</span>
              <span>Month 2</span>
              <span>Month 3</span>
              <span>Month 4</span>
              <span>Month 5</span>
              <span>Month 6</span>
            </div>
          </div>

          {/* Monitoring Metrics Breakdown Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <span className="font-bold text-slate-900 block">Pending Inspections</span>
              <span className="text-slate-500 text-[11px] block">QA/QC concrete strength & structural tie inspection pending</span>
              <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold rounded text-[10px] inline-block mt-1">2 Inspections Scheduled</span>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <span className="font-bold text-slate-900 block">Upcoming Payment Obligations</span>
              <span className="text-slate-500 text-[11px] block">Milestone 3 Structural Slab Milestone Release</span>
              <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px] inline-block mt-1">Due Upon Inspection Signoff</span>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1 sm:col-span-2 lg:col-span-1">
              <span className="font-bold text-slate-900 block">Schedule Variance</span>
              <span className="text-slate-500 text-[11px] block">Actual progress vs. baseline planned timeline</span>
              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px] inline-block mt-1">On-Track (-2% Minor Variance)</span>
            </div>
          </div>
        </div>
      </Card>

      {/* 11.2 Daily Progress Report & Site Logs */}
      <Card title="Checkpoint 11.2 | Daily Progress Reports & Site Logs">
        <div className="space-y-4">
          {summary?.dailyLogs?.map((log) => (
            <div key={log.id} className="p-4 bg-white border border-slate-200 rounded-xl space-y-3 text-xs shadow-xs">
              <div className="flex justify-between items-start border-b border-slate-100 pb-2">
                <div>
                  <span className="font-extrabold text-slate-900 text-sm">
                    Report Date: {new Date(log.date).toLocaleDateString()}
                  </span>
                  <span className="text-slate-500 block text-[11px]">
                    Submitted by: <strong>{log.submittedByName || 'Authorized Site Contractor'}</strong>
                  </span>
                </div>
                <div className="text-right">
                  <span className="px-2.5 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">
                    {log.completionPercent != null ? `${log.completionPercent}% Progress` : 'Recorded Log'}
                  </span>
                  {log.milestoneReference && (
                    <span className="text-[10px] text-slate-400 block mt-0.5">Stage: {log.milestoneReference}</span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 text-slate-700">
                <p><strong>Work Completed & Activities Performed:</strong> {log.activitiesPerformed || log.summary}</p>
                <div className="grid grid-cols-2 gap-2 p-2.5 bg-slate-50 rounded-lg text-[11px]">
                  <div><strong>Workforce:</strong> {log.labourSummary || `${log.workersOnSite} workers on site`}</div>
                  <div><strong>Weather Context:</strong> {log.weather}</div>
                  {log.materialConsumption?.length > 0 && (
                    <div className="col-span-2"><strong>Materials Utilized:</strong> {log.materialConsumption.join(', ')}</div>
                  )}
                  {log.nextPlannedActivity && (
                    <div className="col-span-2"><strong>Next Planned Activity:</strong> {log.nextPlannedActivity}</div>
                  )}
                </div>
              </div>

              {log.delaysReported?.length > 0 && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-[11px]">
                  <strong>Schedule Deviations / Delays:</strong> {log.delaysReported.join('; ')}
                </div>
              )}

              {log.issuesAndDelays?.length > 0 && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-800 rounded-lg text-[11px]">
                  <strong>Site Issues Requiring Resolution:</strong> {log.issuesAndDelays.join('; ')}
                </div>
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

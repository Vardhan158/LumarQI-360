import { Card } from '../Card';
import { getProjectMilestoneRecords } from '../../utils/milestoneProgress';

export function ExecutionQualityTab({ project }) {
  if (!project) return null;
  const milestones = getProjectMilestoneRecords(project);
  const dailyLogs = Array.isArray(project.dailyLogs) ? project.dailyLogs.filter(Boolean) : [];
  const inspections = Array.isArray(project.inspections) ? project.inspections.filter(Boolean) : [];

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900">M09 & M10 • Execution Progress & Quality QA/QC</h2>
        <p className="text-sm text-slate-500 mt-1">
          Track site milestone progress, review daily construction logs, and inspect independent QA/QC certificates.
        </p>
      </div>

      {/* M09 Execution Milestones */}
      <Card title="M09 | Work Breakdown Structure (WBS) & Milestones">
        <div className="space-y-4">
          {milestones.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">{Array.isArray(project.milestones) ? 'No milestone records yet.' : 'Milestone data unavailable.'}</p>
          ) : milestones.map((m, index) => (
            <div key={m.id || `milestone-${index}`} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">{m.title || 'Milestone details unavailable'}</h4>
                  <span className="text-xs text-slate-500">{m.category || 'Category unavailable'} • Target: {m.dueDate || 'Date unavailable'}</span>
                </div>
                <span className={`px-2.5 py-0.5 rounded text-xs font-semibold ${
                  m.status === 'completed' ? 'bg-emerald-100 text-emerald-800'
                    : m.status === 'blocked' ? 'bg-red-100 text-red-800'
                    : m.status === 'in_progress' ? 'bg-blue-100 text-blue-800'
                    : 'bg-slate-200 text-slate-700'
                }`}>
                  {m.status === 'blocked' && m.requiresQualityCertification && !m.qualityCertificationSatisfied
                    ? 'Blocked · quality certification required'
                    : m.status || 'Status unavailable'}
                </span>
              </div>

              <div className="flex items-center gap-3 font-semibold text-xs text-slate-700">
                {Number.isFinite(m.progressPercent) ? <div className="flex-1 bg-slate-200 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${m.status === 'completed' ? 'bg-emerald-500' : m.status === 'blocked' ? 'bg-red-500' : 'bg-blue-600'}`}
                    style={{ width: `${m.progressPercent}%` }}
                  ></div>
                </div> : <span className="flex-1 text-slate-500">Progress unavailable</span>}
                {Number.isFinite(m.progressPercent) && <span>{m.progressPercent}%</span>}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Daily Site Logs & Quality QA/QC */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Daily Logs */}
        <Card title="Daily Site Logs & Updates">
          <div className="space-y-3">
            {dailyLogs.map((log, index) => (
              <div key={log.id || `daily-log-${index}`} className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>📅 {log.date || 'Date unavailable'}</span>
                  <span className="text-slate-500">☀️ {log.weather || 'Weather unavailable'} • {log.workersOnSite ?? 'Unavailable'} Workers</span>
                </div>
                <p className="text-slate-600 leading-relaxed">{log.summary || 'Summary unavailable'}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* M10 Quality Inspection Reports */}
        <Card title="M10 | Independent QA/QC Inspection Reports">
          <div className="space-y-3">
            {inspections.map((insp, index) => (
              <div key={insp.id || `inspection-${index}`} className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1.5">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>{insp.title || 'Inspection details unavailable'}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] ${insp.status === 'passed' ? 'bg-emerald-100 text-emerald-800' : insp.status ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-600'}`}>
                    {insp.status === 'passed' ? 'Passed QA Audit' : insp.status ? 'NCR Issued' : 'Status unavailable'}
                  </span>
                </div>
                <p className="text-slate-500">Inspector: {insp.inspectorName || 'Unavailable'} • Date: {insp.date || 'Unavailable'}</p>
                {insp.ncrDetails && (
                  <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-800 space-y-1">
                    <p><strong>NCR Details:</strong> {insp.ncrDetails}</p>
                    <p><strong>Rectification:</strong> {insp.rectified ? '✓ Rectified & Verified' : 'Pending Action'}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

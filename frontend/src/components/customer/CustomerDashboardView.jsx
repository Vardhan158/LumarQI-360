import { Card } from '../Card';
import { Button } from '../Button';
import { getProjectMilestoneProgress, getUpcomingProjectActivities } from '../../utils/milestoneProgress';

function RetryState({ error, loading, onRetry, stale }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
      <p>{error}</p>
      {stale && <p className="mt-1 text-xs">Showing previously fetched data, which may be outdated.</p>}
      <Button size="small" variant="outline" className="mt-2" loading={loading} onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

export function CustomerDashboardView({
  projects,
  projectsLoaded = false,
  projectsLoading = false,
  projectsError,
  onRetryProjects,
  pendingApprovals,
  approvalsLoaded = false,
  approvalsError,
  onRetryApprovals,
  approvalsLoading,
  recentActivities = [],
  recentActivitiesLoaded = false,
  recentActivitiesError,
  onRetryRecentActivities,
  recentActivitiesLoading = false,
  financialSummary,
  financialSummaryLoaded = false,
  financialSummaryError,
  onRetryFinancialSummary,
  financialSummaryLoading,
  activeProject,
  onSelectProject,
  onOpenApproval,
  onOpenCreateModal,
  onNavigateNav,
}) {
  const totalProjectsCount = projectsLoaded ? projects.length : null;
  const activeLifecycleStatuses = new Set(['active', 'in_progress']);
  const inactiveLifecycleStatuses = new Set([
    'draft', 'completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold',
  ]);
  const activeLifecyclePhases = new Set([
    'onboarding', 'design', 'contracting', 'approvals', 'procurement', 'construction',
  ]);
  const isProjectCompleted = (project) =>
    project.completionVerified === true && project.handoverAccepted === true;
  const completedProjectsCount = projectsLoaded ? projects.filter(isProjectCompleted).length : null;
  const activeProjectsCount = projectsLoaded ? projects.filter((project) => {
    if (isProjectCompleted(project)) return false;
    const status = project.status == null ? null : String(project.status).toLowerCase();
    const phase = String(project.currentPhase || '').toLowerCase();
    if (inactiveLifecycleStatuses.has(status || '') || inactiveLifecycleStatuses.has(phase)) return false;
    if (status != null) return activeLifecycleStatuses.has(status);
    return activeLifecyclePhases.has(phase);
  }).length : null;

  const pendingApprovalsCount = approvalsLoaded ? pendingApprovals.length : null;

  const addCurrencyAmount = (totals, currency, amount) => {
    const code = currency || null;
    totals.set(code, (totals.get(code) || 0) + amount);
  };
  const formatCurrency = (amount, currency) => {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
    } catch {
      return currency ? `${currency} ${amount.toLocaleString()}` : `${amount.toLocaleString()} (currency unavailable)`;
    }
  };
  const formatTotals = (totals, emptyLabel) => {
    const entries = totals instanceof Map
      ? [...totals.entries()]
      : (Array.isArray(totals) ? totals.filter(Boolean).map(({ currency, amount }) => [currency, amount]) : []);
    return entries.length
      ? entries.map(([currency, amount]) => amount === null || amount === undefined || !Number.isFinite(Number(amount))
        ? 'Amount unavailable'
        : formatCurrency(Number(amount), currency)).join(' · ')
      : emptyLabel;
  };

  const estimatedBudgetByCurrency = new Map();
  const approvedCostByCurrency = new Map();
  for (const project of projects.filter(Boolean)) {
    const currency = project.currency || null;
    const hasEstimate = project.totalBudget !== null && project.totalBudget !== undefined && project.totalBudget !== '';
    const estimate = Number(project.totalBudget);
    if (hasEstimate && Number.isFinite(estimate)) addCurrencyAmount(estimatedBudgetByCurrency, currency, estimate);

    if (!project.contractSigned) continue;
    const selectedQuote = (Array.isArray(project.contractors) ? project.contractors : []).find((contractor) => contractor?.id === project.selectedContractorId)?.amount;
    const rawBaseCost = project.approvedBaseCost ?? selectedQuote;
    if (rawBaseCost === null || rawBaseCost === undefined || rawBaseCost === '') continue;
    const baseCost = Number(rawBaseCost);
    if (!Number.isFinite(baseCost)) continue;

    const countedChanges = new Set();
    const approvedChanges = (Array.isArray(project.variationOrders) ? project.variationOrders : []).reduce((sum, change) => {
      if (!change) return sum;
      if (change.status !== 'approved' || (change.id && countedChanges.has(change.id))) return sum;
      if (change.id) countedChanges.add(change.id);
      if (change.amount === null || change.amount === undefined || change.amount === '') return sum;
      const amount = Number(change.amount);
      return sum + (Number.isFinite(amount) ? amount : 0);
    }, 0);
    addCurrencyAmount(approvedCostByCurrency, currency, baseCost + approvedChanges);
  }

  const overallProgress = projectsLoaded ? getProjectMilestoneProgress(activeProject) : null;
  const upcomingActivities = projectsLoaded ? getUpcomingProjectActivities(projects) : [];
  const projectDataUnavailable = !projectsLoaded;
  const financialPaid = financialSummaryLoading && !financialSummaryLoaded
    ? 'Loading…'
    : financialSummaryLoaded && Array.isArray(financialSummary?.paidByCurrency)
      ? formatTotals(financialSummary.paidByCurrency, 'No confirmed payments')
      : 'Unavailable';
  const financialOutstanding = financialSummaryLoading && !financialSummaryLoaded
    ? 'Loading…'
    : financialSummaryLoaded && Array.isArray(financialSummary?.outstandingByCurrency)
      ? formatTotals(financialSummary.outstandingByCurrency, 'No outstanding invoices')
      : 'Unavailable';

  return (
    <div style={{ gap: '24px' }} className="flex flex-col">
      {/* Wireframe Metric Headers */}
      <div className="bg-white p-[24px] rounded-2xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900 mb-1">Dashboard Overview</h2>
        <p className="text-sm text-slate-500 mb-6">
          Real-time summary of authorized backend construction records, metrics, and pending actions.
        </p>
        {projectsError && projectsLoaded && <p className="mb-4 text-xs text-amber-800">Project summary data may be outdated until it refreshes successfully.</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" style={{ gap: '16px' }}>
          <div className="bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between" style={{ padding: '16px' }}>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active Projects</span>
            <div className="text-xl font-black text-slate-900 mt-1 mb-1">{activeProjectsCount ?? 'Unavailable'}</div>
            <span className="text-[10px] text-slate-500 font-medium mt-auto">Authorized projects in progress</span>
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between" style={{ padding: '16px' }}>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Completed Projects</span>
            <div className="text-xl font-black text-slate-900 mt-1 mb-1">{completedProjectsCount ?? 'Unavailable'}</div>
            <span className="text-[10px] text-slate-500 font-medium mt-auto">Projects through handover</span>
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between" style={{ padding: '16px' }}>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Projects</span>
            <div className="text-xl font-black text-slate-900 mt-1 mb-1">{totalProjectsCount ?? 'Unavailable'}</div>
            <span className="text-[10px] text-slate-500 font-medium mt-auto">All authorized projects</span>
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between" style={{ padding: '16px' }}>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Pending Approvals</span>
            <div className="text-xl font-black text-amber-600 mt-1 mb-1">{approvalsLoaded ? pendingApprovalsCount : 'Unavailable'}</div>
            <span className="text-[10px] text-amber-700 font-medium mt-auto">Requires owner sign-off</span>
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 lg:col-span-2 flex flex-col justify-between" style={{ padding: '16px' }}>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Initial Estimated Budget</span>
            <div className="text-base font-black text-slate-900 mt-1 mb-1">{projectDataUnavailable ? 'Unavailable' : formatTotals(estimatedBudgetByCurrency, 'No project budgets yet')}</div>
            <span className="text-[10px] text-slate-500 font-medium mt-auto">Customer estimates from saved projects</span>
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 lg:col-span-2 flex flex-col justify-between" style={{ padding: '16px' }}>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Approved Project Cost</span>
            <div className="text-base font-black text-slate-900 mt-1 mb-1">{projectDataUnavailable ? 'Unavailable' : formatTotals(approvedCostByCurrency, 'No approved project costs yet')}</div>
            <span className="text-[10px] text-slate-500 font-medium mt-auto">Signed contractor quote plus approved changes</span>
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 lg:col-span-2 flex flex-col justify-between" style={{ padding: '16px' }}>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Paid</span>
            <div className="text-base font-black text-emerald-600 mt-1 mb-1">
              {financialPaid}
            </div>
            <span className="text-[10px] text-emerald-700 font-medium mt-auto">Confirmed and reconciled payments, less refunds</span>
            {financialSummaryError && <RetryState error={financialSummaryError} stale={financialSummaryLoaded} loading={financialSummaryLoading} onRetry={onRetryFinancialSummary} />}
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 lg:col-span-2 flex flex-col justify-between" style={{ padding: '16px' }}>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Outstanding Amount</span>
            <div className="text-base font-black text-blue-600 mt-1 mb-1">
              {financialOutstanding}
            </div>
            <span className="text-[10px] text-blue-700 font-medium mt-auto">Payable invoices less confirmed payments and credits</span>
            {financialSummaryError && <RetryState error={financialSummaryError} stale={financialSummaryLoaded} loading={financialSummaryLoading} onRetry={onRetryFinancialSummary} />}
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 lg:col-span-4 flex flex-col justify-between" style={{ padding: '16px' }}>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              {activeProject ? `${activeProject.name || 'Project name unavailable'} Milestone Progress` : 'Milestone Progress'}
            </span>
            {overallProgress == null ? (
              <div className="text-[11px] font-semibold text-slate-500 mt-1 mb-1">
                {projectDataUnavailable ? 'Unavailable' : !activeProject ? 'No project selected' : !Array.isArray(activeProject.milestones) ? 'Milestone data unavailable' : activeProject.milestones.length ? 'Milestone progress unavailable' : 'No milestone records yet'}
              </div>
            ) : (
              <div className="mt-1 mb-1">
                <div className="text-xl font-black text-emerald-600">{overallProgress}%</div>
                <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden mt-1.5">
                  <div className="bg-emerald-500 h-full rounded-full transition-all duration-500 ease-out" style={{ width: `${overallProgress}%` }}></div>
                </div>
              </div>
            )}
            <span className="text-[10px] text-slate-500 font-medium mt-auto">Aggregated completion percentage of all project milestones</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3" style={{ gap: '24px' }}>
        {/* My Projects Section */}
        <div className="xl:col-span-2 h-full">
          <Card title="My Projects" className="h-full">
            {projectsError && <RetryState error={projectsError} stale={projectsLoaded} loading={projectsLoading} onRetry={onRetryProjects} />}
            {!projectsLoaded && projectsLoading ? (
              <div className="flex items-center justify-center min-h-[200px] text-sm text-slate-500">Loading projects…</div>
            ) : !projectsLoaded ? null : projects.length === 0 ? (
              <div className="flex flex-col items-center justify-center min-h-[200px] text-center text-slate-500 space-y-2 p-8 bg-slate-50/50 rounded-xl border border-slate-200 border-dashed">
                <p className="font-semibold text-slate-700">No projects created yet</p>
                <p className="text-xs max-w-sm">Use the "+ Create Project" button at the top of the workspace to start defining your property requirements.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {projects.map((p) => {
                  const isSelected = activeProject?._id === p._id;
                  return (
                    <div
                      key={p._id}
                      style={{ padding: '20px' }}
                      className={`rounded-xl border transition-all flex flex-wrap items-center justify-between gap-4 ${
                        isSelected ? 'border-blue-500 bg-blue-50/40 shadow-xs' : 'border-slate-200 bg-slate-50/50 hover:bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-bold text-slate-900 text-sm">{p.name || 'Project name unavailable'}</h4>
                          <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded">
                            {p.propertyType || 'Property type unavailable'}
                          </span>
                          {String(p.status || '').toLowerCase() === 'draft' && <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-bold rounded">Draft · Continue brief</span>}
                        </div>
                        <p className="text-xs text-slate-500">📍 {p.location || 'Location unavailable'} • Phase: <span className="capitalize font-semibold text-slate-700">{p.currentPhase || 'Unavailable'}</span></p>
                      </div>

                      <div className="flex items-center gap-4">
                        <span className="text-sm font-bold text-slate-900">
                          {p.totalBudget === null || p.totalBudget === undefined || p.totalBudget === '' || !Number.isFinite(Number(p.totalBudget))
                            ? 'Amount unavailable'
                            : formatCurrency(Number(p.totalBudget), p.currency || null)}
                        </span>
                        <Button
                          variant={isSelected ? 'primary' : 'outline'}
                          size="small"
                          onClick={() => {
                            onSelectProject(p._id);
                            onNavigateNav('my_projects');
                          }}
                        >
                          {isSelected ? 'Open Lifecycle View →' : 'Select Project'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Pending Actions Section */}
        <div className="h-full">
          <Card title="Pending Actions" className="h-full">
            {approvalsError && <RetryState error={approvalsError} stale={approvalsLoaded} loading={approvalsLoading} onRetry={onRetryApprovals} />}
            {approvalsLoading && !approvalsLoaded ? (
              <div className="flex items-center justify-center min-h-[200px] text-slate-500 text-xs font-medium">Loading approvals…</div>
            ) : !approvalsLoaded ? null : pendingApprovalsCount === 0 ? (
              <div className="flex items-center justify-center min-h-[200px] text-center text-slate-500 text-xs font-medium p-8 bg-slate-50/50 rounded-xl border border-slate-200 border-dashed">
                No approvals currently require your action.
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {pendingApprovals.map((approval) => (
                  <div key={approval.id} style={{ padding: '16px' }} className="bg-amber-50 border border-amber-200 rounded-lg flex justify-between items-center gap-3">
                    <div>
                      <strong className="block text-amber-900 mb-1">{approval.projectName || 'Project name unavailable'}</strong>
                      <span className="text-amber-700">{approval.approvalType || 'Approval type unavailable'} · {approval.status || 'Status unavailable'}</span>
                    </div>
                    <Button size="small" onClick={() => onOpenApproval(approval)}>
                      Open
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2" style={{ gap: '24px' }}>
        <Card title="Upcoming Activities & Delays" className="h-full">
          {projectsError && <RetryState error={projectsError} stale={projectsLoaded} loading={projectsLoading} onRetry={onRetryProjects} />}
          {projectsLoaded && projects.some((project) => !Array.isArray(project?.milestones)) && (
            <p className="mb-3 text-xs text-amber-800">Some project milestone schedule data is unavailable.</p>
          )}
          {!projectsLoaded && projectsLoading ? (
            <div className="flex items-center justify-center min-h-[200px] text-sm text-slate-500">Loading scheduled activities…</div>
          ) : !projectsLoaded ? null : upcomingActivities.length === 0 ? (
            <div className="flex items-center justify-center min-h-[200px] text-center text-sm text-slate-500 p-8 bg-slate-50/50 rounded-xl border border-slate-200 border-dashed">
              {projects.some((project) => !Array.isArray(project?.milestones)) ? 'Some milestone schedule data is unavailable.' : 'No scheduled activities are available.'}
            </div>
          ) : (
            <div className="space-y-4">
              {upcomingActivities.map((activity) => (
                <div key={activity.id} style={{ padding: '20px' }} className="bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 mb-1">{activity.title}</h3>
                    <p className="text-sm text-slate-600 mb-1">{activity.projectName}</p>
                    <p className="text-xs text-slate-500">
                      {activity.revisedDueDate ? `Original date: ${activity.dueDate || 'Unavailable'} · Revised date: ${activity.revisedDueDate}` : `Scheduled: ${activity.dueDate || 'Unavailable'}`}
                    </p>
                    {activity.delayReason && <p className="text-xs text-amber-800 mt-2">Delay reason: {activity.delayReason}</p>}
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-xs text-slate-600 capitalize">{typeof activity.status === 'string' ? activity.status.replaceAll('_', ' ') : 'Status unavailable'}</span>
                    {(activity.isOverdue || activity.isDelayed) && (
                      <span className="px-2 py-1 rounded bg-amber-100 text-amber-800 text-xs font-semibold">
                        {activity.isOverdue ? 'Overdue' : 'Delayed'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Recent Activity" className="h-full">
          {recentActivitiesError && <RetryState error={recentActivitiesError} stale={recentActivitiesLoaded} loading={recentActivitiesLoading} onRetry={onRetryRecentActivities} />}
          {recentActivitiesLoading && !recentActivitiesLoaded ? (
            <div className="flex items-center justify-center min-h-[200px] text-sm text-slate-500">Loading recent activity…</div>
          ) : !recentActivitiesLoaded ? null : recentActivities.length === 0 ? (
            <div className="flex items-center justify-center min-h-[200px] text-center text-sm text-slate-500 p-8 bg-slate-50/50 rounded-xl border border-slate-200 border-dashed">
              No recent project activity yet.
            </div>
          ) : (
            <div className="space-y-4">
              {recentActivities.filter(Boolean).map((activity, index) => {
                const timestampValueIsSupported = typeof activity.timestamp === 'string' || typeof activity.timestamp === 'number';
                const rawTimestamp = timestampValueIsSupported && activity.timestamp !== '' ? new Date(activity.timestamp) : null;
                const timestampValid = rawTimestamp && !Number.isNaN(rawTimestamp.getTime());
                return (
                  <div key={activity.id || `activity-${index}`} style={{ padding: '20px' }} className="bg-slate-50 border border-slate-200 rounded-lg">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-slate-900 mb-1">{activity.projectName || 'Project name unavailable'}</h3>
                        <p className="text-sm text-slate-700 mb-1">{activity.action || 'Activity details unavailable'}</p>
                        <p className="text-xs text-slate-500">{activity.description || 'Description unavailable'}</p>
                      </div>
                      {timestampValid ? (
                        <time className="text-xs font-medium text-slate-500" dateTime={rawTimestamp.toISOString()}>
                          {rawTimestamp.toLocaleString()}
                        </time>
                      ) : <span className="text-xs font-medium text-slate-500">Time unavailable</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

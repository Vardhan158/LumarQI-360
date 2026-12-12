import { Card } from '../Card';
import { Button } from '../Button';
import { getProjectMilestoneProgress, getUpcomingProjectActivities } from '../../utils/milestoneProgress';
import { MapPin, Folder, CircleCheck, Layers3, ClipboardCheck, Wallet, BadgeDollarSign, CircleDollarSign, CreditCard, ChartNoAxesCombined, ArrowRight, Building2 } from 'lucide-react';

function KpiLabel({ children, icon: Icon, colorClass = 'bg-slate-100 text-slate-600' }) {
  return (
    <div className="dashboard-kpi__header flex items-center justify-between gap-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
      <span>{children}</span>
      <span className={`dashboard-kpi__icon grid size-7 shrink-0 place-items-center rounded-[10px] ${colorClass}`}>
        <Icon size={16} />
      </span>
    </div>
  );
}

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

  const getFullAddress = (project) => {
    if (project?.locationDetails && typeof project.locationDetails === 'object') {
      const { addressLine1, addressLine2, city, stateProvince, postalCode, country } = project.locationDetails;
      const parts = [addressLine1, addressLine2, city, stateProvince, postalCode, country].filter((part) => typeof part === 'string' && part.trim());
      if (parts.length > 0) return parts.join(', ');
    }
    return project?.location || 'Location unavailable';
  };

  const addCurrencyAmount = (totals, currency, amount) => {
    const code = currency || null;
    totals.set(code, (totals.get(code) || 0) + amount);
  };
  const formatCurrency = (amount, currency) => {
    if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
      return 'Amount unavailable';
    }
    const num = Number(amount);
    const code = (currency && typeof currency === 'string') ? currency.toUpperCase() : 'INR';
    const symbol = code === 'INR' ? '₹' : `${code} `;
    try {
      const formattedNumber = new Intl.NumberFormat('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(num);
      return `${symbol}${formattedNumber}`;
    } catch {
      return `${symbol}${num.toLocaleString('en-IN')}`;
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
    ? 'Loading...'
    : financialSummaryLoaded && Array.isArray(financialSummary?.paidByCurrency)
      ? formatTotals(financialSummary.paidByCurrency, 'No confirmed payments')
      : 'Unavailable';
  const financialOutstanding = financialSummaryLoading && !financialSummaryLoaded
    ? 'Loading...'
    : financialSummaryLoaded && Array.isArray(financialSummary?.outstandingByCurrency)
      ? formatTotals(financialSummary.outstandingByCurrency, 'No outstanding invoices')
      : 'Unavailable';
  const hasFinancialAmount = (entries) => Array.isArray(entries)
    && entries.some((entry) => entry?.amount !== null && entry?.amount !== undefined && entry.amount !== '' && Number.isFinite(Number(entry.amount)));
  const hasPaidAmount = financialSummaryLoaded && hasFinancialAmount(financialSummary?.paidByCurrency);
  const hasOutstandingAmount = financialSummaryLoaded && hasFinancialAmount(financialSummary?.outstandingByCurrency);
  const hasEstimatedBudget = projectsLoaded && estimatedBudgetByCurrency.size > 0;
  const hasApprovedCost = projectsLoaded && approvedCostByCurrency.size > 0;

  return (
    <div className="customer-dashboard-view flex flex-col gap-6">
      <div className="dashboard-section-grid grid grid-cols-1 gap-6 xl:grid-cols-3 items-start">
        {/* My Projects Section */}
        <div className="xl:col-span-2">
          <Card title="My Projects">
            {projectsError && <RetryState error={projectsError} stale={projectsLoaded} loading={projectsLoading} onRetry={onRetryProjects} />}
            {!projectsLoaded && projectsLoading ? (
              <div className="flex items-center justify-center p-6 text-sm text-slate-500">Loading projects...</div>
            ) : !projectsLoaded ? null : projects.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-6 text-center text-slate-500 space-y-1 bg-slate-50/60 rounded-xl border border-slate-200/80 border-dashed">
                <p className="font-semibold text-slate-700 text-sm">No projects created yet</p>
                <p className="text-xs text-slate-400 max-w-sm">Use the "+ Create Project" button at the top of the workspace to start defining your property requirements.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {projects.map((p) => {
                  const isSelected = activeProject?._id === p._id;
                  const isDraft = String(p.status || '').toLowerCase() === 'draft' || String(p.currentPhase || '').toLowerCase() === 'onboarding';

                  return (
                    <div
                      key={p._id}
                      style={{ padding: '20px' }}
                      className={`rounded-xl border bg-white transition-all flex flex-col gap-4 shadow-sm hover:shadow-md ${
                        isSelected ? 'border-blue-600 ring-1 ring-blue-600/20' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {/* Title & Status Badges */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0 border border-slate-200/80">
                            <Building2 size={18} />
                          </div>
                          <div>
                            <h4 className="font-bold text-slate-900 text-base leading-snug">{p.name || 'Project name unavailable'}</h4>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              <span className="px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold rounded-md uppercase tracking-wider">
                                {p.propertyType || 'Property type unavailable'}
                              </span>
                              {isDraft && (
                                <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold rounded-md">
                                  Draft · Continue brief
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Structured Metadata Details */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-1 text-xs">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Location</span>
                          {(() => {
                            const fullAddress = getFullAddress(p);
                            const displayLocation = p.location || fullAddress;
                            return (
                              <div className="flex items-center gap-1.5 font-medium text-slate-700 cursor-help" title={fullAddress}>
                                <MapPin size={14} className="text-slate-400 shrink-0" />
                                <span className="truncate" title={fullAddress}>{displayLocation}</span>
                              </div>
                            );
                          })()}
                        </div>

                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Current Phase</span>
                          <span className="font-semibold text-slate-800 capitalize">{p.currentPhase || 'Unavailable'}</span>
                        </div>

                        <div className="flex flex-col gap-1 sm:items-end">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Estimated Budget</span>
                          <span className="font-black text-slate-900 text-sm">
                            {p.totalBudget === null || p.totalBudget === undefined || p.totalBudget === '' || !Number.isFinite(Number(p.totalBudget))
                              ? 'Amount unavailable'
                              : formatCurrency(Number(p.totalBudget), p.currency || null)}
                          </span>
                        </div>
                      </div>

                      {/* Action Bar */}
                      <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between gap-4">
                        <span className="text-xs font-medium hidden sm:inline-block text-slate-500">
                          {isDraft
                            ? 'Draft brief pending completion — click to complete scope'
                            : isSelected
                            ? 'Currently active workspace project'
                            : 'Select project to view complete lifecycle'}
                        </span>
                        <Button
                          variant={isDraft ? 'primary' : isSelected ? 'primary' : 'outline'}
                          size="small"
                          className="!px-6 whitespace-nowrap shrink-0 ml-auto"
                          style={{ paddingLeft: '24px', paddingRight: '24px' }}
                          onClick={() => {
                            onSelectProject(p._id);
                            onNavigateNav('my_projects');
                          }}
                        >
                          <span className="flex items-center gap-2">
                            <span>{isDraft ? 'Continue Project Brief' : isSelected ? 'Open Lifecycle View' : 'Select Project'}</span>
                            <ArrowRight size={14} className="shrink-0" />
                          </span>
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
        <div>
          <Card title="Pending Actions">
            {approvalsError && <RetryState error={approvalsError} stale={approvalsLoaded} loading={approvalsLoading} onRetry={onRetryApprovals} />}
            {approvalsLoading && !approvalsLoaded ? (
              <div className="flex items-center justify-center p-4 text-slate-500 text-xs font-medium">Loading approvals...</div>
            ) : !approvalsLoaded ? null : pendingApprovalsCount === 0 ? (
              <div className="flex flex-col items-center justify-center p-4 text-center text-xs text-slate-500 bg-slate-50/60 rounded-lg border border-slate-200/80 border-dashed py-6">
                <span className="font-semibold text-slate-700">No pending approvals</span>
                <span className="text-[11px] text-slate-400 mt-0.5">All actions are up to date</span>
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

      {/* Metric Headers Container */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm" style={{ padding: '24px' }}>
        <div className="mb-6">
          <h3 className="text-base font-bold text-slate-900">Project Metrics & Financial Overview</h3>
          <p className="text-sm text-slate-500 mt-1">
            Real-time summary of your construction projects, finances, and active milestones.
          </p>
        </div>
        {projectsError && projectsLoaded && <p className="mb-4 text-xs text-amber-800">Project summary data may be outdated until it refreshes successfully.</p>}

        <div className="dashboard-kpi-panels flex flex-col gap-5">
        <div className="dashboard-kpi-grid dashboard-kpi-grid--overview grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-t-[3px] border-slate-200 border-t-blue-500 shadow-sm flex flex-col justify-between transition-all hover:-translate-y-px hover:shadow-lg" style={{ padding: '24px' }}>
            <KpiLabel icon={Folder} colorClass="bg-blue-50 text-blue-600">Active Projects</KpiLabel>
            <div className="dashboard-kpi__value text-2xl font-semibold tracking-tight text-slate-900 mt-1 mb-2">{activeProjectsCount ?? 'Unavailable'}</div>
            <span className="text-xs text-slate-500 font-medium mt-auto">Projects currently in progress</span>
          </div>

          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-t-[3px] border-slate-200 border-t-emerald-500 shadow-sm flex flex-col justify-between transition-all hover:-translate-y-px hover:shadow-lg" style={{ padding: '24px' }}>
            <KpiLabel icon={CircleCheck} colorClass="bg-emerald-50 text-emerald-600">Completed Projects</KpiLabel>
            <div className="dashboard-kpi__value text-2xl font-semibold tracking-tight text-slate-900 mt-1 mb-2">{completedProjectsCount ?? 'Unavailable'}</div>
            <span className="text-xs text-slate-500 font-medium mt-auto">Projects through handover</span>
          </div>

          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-t-[3px] border-slate-200 border-t-slate-400 shadow-sm flex flex-col justify-between transition-all hover:-translate-y-px hover:shadow-lg" style={{ padding: '24px' }}>
            <KpiLabel icon={Layers3} colorClass="bg-slate-100 text-slate-700">Total Projects</KpiLabel>
            <div className="dashboard-kpi__value text-2xl font-semibold tracking-tight text-slate-900 mt-1 mb-2">{totalProjectsCount ?? 'Unavailable'}</div>
            <span className="text-xs text-slate-500 font-medium mt-auto">All your projects</span>
          </div>

          <div className={`dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-t-[3px] border-slate-200 ${approvalsLoaded && pendingApprovalsCount > 0 ? 'border-t-amber-500' : 'border-t-slate-300'} shadow-sm flex flex-col justify-between transition-all hover:-translate-y-px hover:shadow-lg`} style={{ padding: '24px' }}>
            <KpiLabel icon={ClipboardCheck} colorClass={approvalsLoaded && pendingApprovalsCount > 0 ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-400'}>Pending Approvals</KpiLabel>
            <div className={`dashboard-kpi__value text-2xl font-semibold tracking-tight mt-1 mb-2 ${approvalsLoaded && pendingApprovalsCount > 0 ? 'text-amber-600' : 'text-slate-900'}`}>{approvalsLoaded ? pendingApprovalsCount : 'Unavailable'}</div>
            <span className={`text-xs font-medium mt-auto ${approvalsLoaded && pendingApprovalsCount > 0 ? 'text-amber-700' : 'text-slate-500'}`}>{!approvalsLoaded ? 'Approval status unavailable' : pendingApprovalsCount === 0 ? 'No approvals to review' : 'Requires owner sign-off'}</span>
          </div>

          <div className={`dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-t-[3px] border-slate-200 ${overallProgress != null ? 'border-t-emerald-500' : 'border-t-slate-300'} shadow-sm flex flex-col justify-between transition-all hover:-translate-y-px hover:shadow-lg md:col-span-2 xl:col-span-2`} style={{ padding: '24px' }}>
            <KpiLabel icon={ChartNoAxesCombined} colorClass={overallProgress != null ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-400'}>
              {activeProject ? `${activeProject.name || 'Project name'} Milestone Progress` : 'Milestone Progress'}
            </KpiLabel>
            {overallProgress == null ? (
              <div className="text-sm font-semibold text-slate-500 mt-1 mb-1">
                {projectDataUnavailable ? 'Unavailable' : !activeProject ? 'No project selected' : !Array.isArray(activeProject.milestones) ? 'Milestone data unavailable' : activeProject.milestones.length ? 'Milestone progress unavailable' : 'No milestone records yet'}
              </div>
            ) : (
              <div className="mt-1 mb-1">
                <div className="dashboard-kpi__value text-2xl font-semibold tracking-tight text-emerald-600">{overallProgress}%</div>
                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden mt-3">
                  <div className="bg-emerald-500 h-full rounded-full transition-all duration-500 ease-out" style={{ width: `${overallProgress}%` }}></div>
                </div>
              </div>
            )}
            <span className="text-xs text-slate-500 font-medium mt-auto">Overall progress across all project milestones</span>
          </div>
        </div>
        <section className="dashboard-financial-group" aria-labelledby="dashboard-financial-heading">
          <h3 id="dashboard-financial-heading" className="mb-3 text-[13px] font-semibold text-slate-700">Financial Summary</h3>
          <div className="dashboard-kpi-grid dashboard-kpi-grid--financial grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          <div className={`dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-t-[3px] border-slate-200 ${hasEstimatedBudget ? 'border-t-indigo-500' : 'border-t-slate-300'} shadow-sm flex flex-col justify-between transition-all hover:-translate-y-px hover:shadow-lg`} style={{ padding: '24px' }}>
            <KpiLabel icon={Wallet} colorClass={hasEstimatedBudget ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-400'}>Initial Estimated Budget</KpiLabel>
            <div className={`dashboard-kpi__value text-xl font-semibold tracking-tight mt-1 mb-2 ${hasEstimatedBudget ? 'text-slate-900' : 'text-slate-500'}`}>{projectDataUnavailable ? 'Unavailable' : formatTotals(estimatedBudgetByCurrency, 'No project budgets yet')}</div>
            <span className="text-xs text-slate-500 font-medium mt-auto">Estimated budget set during project creation</span>
          </div>

          <div className={`dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-t-[3px] border-slate-200 ${hasApprovedCost ? 'border-t-blue-600' : 'border-t-slate-300'} shadow-sm flex flex-col justify-between transition-all hover:-translate-y-px hover:shadow-lg`} style={{ padding: '24px' }}>
            <KpiLabel icon={BadgeDollarSign} colorClass={hasApprovedCost ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-400'}>Approved Project Cost</KpiLabel>
            <div className={`dashboard-kpi__value text-xl font-semibold tracking-tight mt-1 mb-2 ${hasApprovedCost ? 'text-slate-900' : 'text-slate-500'}`}>{projectDataUnavailable ? 'Unavailable' : formatTotals(approvedCostByCurrency, 'No approved project costs yet')}</div>
            <span className="text-xs text-slate-500 font-medium mt-auto">Agreed contractor cost including approved changes</span>
          </div>

          <div className={`dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-t-[3px] border-slate-200 ${hasPaidAmount ? 'border-t-emerald-600' : 'border-t-slate-300'} shadow-sm flex flex-col justify-between transition-all hover:-translate-y-px hover:shadow-lg`} style={{ padding: '24px' }}>
            <KpiLabel icon={CircleDollarSign} colorClass={hasPaidAmount ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'}>Total Paid</KpiLabel>
            <div className={`dashboard-kpi__value text-xl font-semibold tracking-tight mt-1 mb-2 ${hasPaidAmount ? 'text-emerald-600' : 'text-slate-500'}`}>
              {financialPaid}
            </div>
            <span className={`text-xs font-medium mt-auto ${hasPaidAmount ? 'text-emerald-700' : 'text-slate-500'}`}>Total payments completed to date</span>
            {financialSummaryError && <RetryState error={financialSummaryError} stale={financialSummaryLoaded} loading={financialSummaryLoading} onRetry={onRetryFinancialSummary} />}
          </div>

          <div className={`dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-t-[3px] border-slate-200 ${hasOutstandingAmount ? 'border-t-amber-600' : 'border-t-slate-300'} shadow-sm flex flex-col justify-between transition-all hover:-translate-y-px hover:shadow-lg`} style={{ padding: '24px' }}>
            <KpiLabel icon={CreditCard} colorClass={hasOutstandingAmount ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-400'}>Outstanding Amount</KpiLabel>
            <div className={`dashboard-kpi__value text-xl font-semibold tracking-tight mt-1 mb-2 ${hasOutstandingAmount ? 'text-amber-700' : 'text-slate-500'}`}>
              {financialOutstanding}
            </div>
            <span className={`text-xs font-medium mt-auto ${hasOutstandingAmount ? 'text-amber-700' : 'text-slate-500'}`}>Remaining amount due for approval or payment</span>
            {financialSummaryError && <RetryState error={financialSummaryError} stale={financialSummaryLoaded} loading={financialSummaryLoading} onRetry={onRetryFinancialSummary} />}
          </div>
          </div>
        </section>
        </div>
      </div>

      <div className="dashboard-section-grid grid grid-cols-1 gap-6 xl:grid-cols-2 items-start">
        <Card title="Upcoming Activities & Delays">
          {projectsError && <RetryState error={projectsError} stale={projectsLoaded} loading={projectsLoading} onRetry={onRetryProjects} />}
          {projectsLoaded && projects.some((project) => !Array.isArray(project?.milestones)) && (
            <p className="mb-3 text-xs text-amber-800">Some project milestone schedule data is unavailable.</p>
          )}
          {!projectsLoaded && projectsLoading ? (
            <div className="flex items-center justify-center p-6 text-sm text-slate-500">Loading scheduled activities...</div>
          ) : !projectsLoaded ? null : upcomingActivities.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-4 text-center text-xs text-slate-500 bg-slate-50/60 rounded-lg border border-slate-200/80 border-dashed py-6">
              <span className="font-semibold text-slate-700">No scheduled activities</span>
              <span className="text-[11px] text-slate-400 mt-0.5">
                {projects.some((project) => !Array.isArray(project?.milestones)) ? 'Some milestone schedule data is unavailable.' : 'Upcoming milestones will appear here'}
              </span>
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

        <Card title="Recent Activity">
          {recentActivitiesError && <RetryState error={recentActivitiesError} stale={recentActivitiesLoaded} loading={recentActivitiesLoading} onRetry={onRetryRecentActivities} />}
          {recentActivitiesLoading && !recentActivitiesLoaded ? (
            <div className="flex items-center justify-center p-6 text-sm text-slate-500">Loading recent activity...</div>
          ) : !recentActivitiesLoaded ? null : recentActivities.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-4 text-center text-xs text-slate-500 bg-slate-50/60 rounded-lg border border-slate-200/80 border-dashed py-6">
              <span className="font-semibold text-slate-700">No recent activity</span>
              <span className="text-[11px] text-slate-400 mt-0.5">Project updates will be logged here</span>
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

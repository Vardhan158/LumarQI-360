import { Card } from '../Card';
import { Button } from '../Button';
import { getOwnershipVerificationState } from '../../utils/projectWorkflowStatus';
import { getProjectMilestoneProgress, getUpcomingProjectActivities } from '../../utils/milestoneProgress';
import { MapPin, Folder, CircleCheck, Layers3, ClipboardCheck, Wallet, BadgeDollarSign, CircleDollarSign, CreditCard, ChartNoAxesCombined, ArrowRight, Building2, Handshake, AlertTriangle, CheckCircle2, Clock, ShieldAlert, UserCheck } from 'lucide-react';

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
  userName = '',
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
  onOpenProjectAction,
}) {
  const totalProjectsCount = projectsLoaded ? projects.length : null;
  const isProjectCompleted = (project) =>
    Boolean(project && ((project.completionVerified === true && project.handoverAccepted === true) || String(project.status || '').toLowerCase() === 'completed'));

  const isProjectActive = (project) => {
    if (!project) return false;
    if (isProjectCompleted(project)) return false;

    const status = String(project.status || '').toLowerCase();
    const phase = String(project.currentPhase || '').toLowerCase();
    const subStatus = String(project.submissionStatus || '').toLowerCase();
    const holds = Array.isArray(project.progressionHolds) ? project.progressionHolds : [];

    if (status === 'draft' || phase === 'onboarding' || subStatus === 'draft' || subStatus === 'changes_requested' || !project.scopeApproved) {
      return false;
    }
    if (['cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(status) || ['cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(phase)) {
      return false;
    }
    if (holds.some((h) => h.status === 'open' || h.active === true)) {
      return false;
    }

    return true;
  };

  const isProjectDraft = (project) =>
    Boolean(project && (String(project.status || '').toLowerCase() === 'draft' || String(project.submissionStatus || '').toLowerCase() === 'draft' || String(project.currentPhase || '').toLowerCase() === 'onboarding' || !project.scopeApproved));

  const completedProjectsCount = projectsLoaded ? projects.filter(isProjectCompleted).length : null;
  const activeProjectsCount = projectsLoaded ? projects.filter(isProjectActive).length : null;
  const draftProjectsCount = projectsLoaded ? projects.filter(isProjectDraft).length : null;

  const pendingApprovalsCount = approvalsLoaded ? pendingApprovals.length : null;

  const getProjectStatusInfo = (project) => {
    if (!project) return { label: 'Unavailable', badge: 'bg-slate-100 text-slate-600 border-slate-200', type: 'unavailable', summary: '' };

    const status = String(project.status || '').toLowerCase();
    const phase = String(project.currentPhase || '').toLowerCase();
    const subStatus = String(project.submissionStatus || '').toLowerCase();
    const holds = Array.isArray(project.progressionHolds) ? project.progressionHolds : [];
    const hasHolds = holds.some((h) => ['open', 'active'].includes(String(h.status || '').toLowerCase()) || h.active === true);
    const isCompleted = project.completionVerified === true && project.handoverAccepted === true;
    const ownershipState = getOwnershipVerificationState(project);
    const ownershipPending = ownershipState.isPending;
    const propertyEvidenceVerified = ownershipState.isVerified;

    if (isCompleted || status === 'completed' || phase === 'handover') {
      return {
        label: 'Completed',
        badge: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
        type: 'completed',
        summary: 'Project handed over successfully'
      };
    }

    // MANDATORY GATE: If ownership evidence is unverified/missing, Feasibility Review CANNOT be In Progress
    if (!propertyEvidenceVerified) {
      return {
        label: ownershipPending ? 'Blocked · Ownership Verification Pending' : 'Blocked · Ownership Evidence Required',
        badge: 'bg-red-50 text-red-700 border border-red-200 font-bold',
        type: ownershipPending ? 'blocked_verification_pending' : 'blocked_evidence',
        summary: ownershipPending
          ? 'Ownership evidence has been submitted and is awaiting authorized reviewer verification'
          : 'Feasibility review is blocked until property title deed is verified'
      };
    }

    if (hasHolds || subStatus === 'changes_requested') {
      const reason = subStatus === 'changes_requested'
        ? 'Feasibility review changes requested by architect'
        : (holds[0]?.reason || 'Project progression hold active');
      return {
        label: 'Hold · Action Required',
        badge: 'bg-red-50 text-red-700 border border-red-200 font-bold',
        type: 'hold',
        summary: reason
      };
    }

    if (status === 'draft' || phase === 'onboarding') {
      return {
        label: 'Draft Brief',
        badge: 'bg-amber-50 text-amber-800 border border-amber-200',
        type: 'draft',
        summary: 'Brief in progress — submit for feasibility review'
      };
    }

    if (['submitted', 'under_review'].includes(subStatus)) {
      return {
        label: 'Under Feasibility Review',
        badge: 'bg-blue-50 text-blue-700 border border-blue-200 font-bold',
        type: 'under_review',
        summary: 'LumarQI architect team is reviewing project brief'
      };
    }

    return {
      label: `In Progress · ${project.currentPhase ? project.currentPhase.charAt(0).toUpperCase() + project.currentPhase.slice(1) : 'Active'}`,
      badge: 'bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold',
      type: 'active',
      summary: 'Project on track'
    };
  };

  // Collect all active blockers & hold notices across projects
  const activeBlockers = [];
  if (projectsLoaded && Array.isArray(projects)) {
    for (const proj of projects.filter(Boolean)) {
      const subStatus = String(proj.submissionStatus || '').toLowerCase();
      const holds = Array.isArray(proj.progressionHolds) ? proj.progressionHolds : [];
      const terminalProject = ['completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(String(proj.status || '').toLowerCase());
      const ownershipBlockers = Array.isArray(proj.progressionBlockers)
        ? proj.progressionBlockers.filter((blocker) => blocker?.id === 'ownership_evidence' || blocker?.id === 'co_owner_authorization' || String(blocker?.id || '').startsWith('co_owner:'))
        : [];

      if (!terminalProject) {
        ownershipBlockers.forEach((blocker) => {
          const reviewerPending = /awaiting authorized reviewer verification|authorization is pending verification|authorization is pending review/i.test(String(blocker.message || ''));
          const isCoOwner = blocker.id !== 'ownership_evidence';
          activeBlockers.push({
            id: `${proj._id}:${blocker.id}`,
            projectId: proj._id,
            projectName: proj.name || 'Project',
            title: isCoOwner ? 'Co-owner Authorization Required' : reviewerPending ? 'Property Ownership Evidence Pending Verification' : 'Missing Property Ownership Evidence',
            description: blocker.message,
            actionOwner: reviewerPending ? 'Awaiting LumarQI Review' : 'Action Required by You',
            ownerType: reviewerPending ? 'team' : 'customer',
            actionTab: 'documents',
            actionLabel: reviewerPending ? 'View Ownership Documents' : isCoOwner ? 'Review Co-owner Authorization' : 'Upload Ownership Evidence'
          });
        });
      }

      if (subStatus === 'changes_requested') {
        activeBlockers.push({
          id: `changes-${proj._id}`,
          projectId: proj._id,
          projectName: proj.name || 'Project',
          title: 'Architect Scope Revisions Requested',
          description: 'LumarQI architect requested scope changes before project feasibility can be approved.',
          actionOwner: 'Action Required by You',
          ownerType: 'customer',
          actionTab: 'requirements',
          actionLabel: 'Review Scope Revisions'
        });
      }

      const currentBlockerIds = new Set(Array.isArray(proj.progressionBlockers) ? proj.progressionBlockers.map((blocker) => blocker?.id) : []);
      holds.filter((h) => (['open', 'active'].includes(String(h.status || '').toLowerCase()) || h.active === true) && !currentBlockerIds.has(h.id)).forEach((h, idx) => {
        activeBlockers.push({
          id: `hold-${proj._id}-${idx}`,
          projectId: proj._id,
          projectName: proj.name || 'Project',
          title: `Hold Placed: ${h.reason || 'Progression Hold'}`,
          description: h.description || 'Project progression is currently paused on this hold notice.',
          actionOwner: 'Action Required by You',
          ownerType: 'customer',
          actionTab: 'overview',
          actionLabel: 'Resolve Hold'
        });
      });
    }
  }

  // Combine all pending action items with clear ownership (deduplicated against top activeBlockers banner)
  const pendingActionItemsById = new Map();
  activeBlockers.filter((blocker) => blocker.ownerType === 'customer' && (blocker.id.endsWith(':ownership_evidence') || blocker.id.includes(':co_owner'))).forEach((blocker) => {
    pendingActionItemsById.set(blocker.id, {
      id: blocker.id,
      projectId: blocker.projectId,
      projectName: blocker.projectName,
      title: blocker.title,
      subtitle: blocker.description,
      ownerLabel: blocker.actionOwner,
      isCustomerAction: true,
      actionLabel: blocker.actionLabel,
      actionTab: blocker.actionTab,
    });
  });
  activeBlockers.filter((blocker) => blocker.ownerType === 'team' && (blocker.id.endsWith(':ownership_evidence') || blocker.id.includes(':co_owner'))).forEach((blocker) => {
    pendingActionItemsById.set(blocker.id, {
      id: blocker.id,
      projectId: blocker.projectId,
      projectName: blocker.projectName,
      title: blocker.title,
      subtitle: blocker.description,
      ownerLabel: blocker.actionOwner,
      isCustomerAction: false,
      actionLabel: blocker.actionLabel,
      actionTab: blocker.actionTab,
    });
  });

  if (Array.isArray(pendingApprovals)) {
    pendingApprovals.forEach(app => {
      const appId = app.id || app._id;
      if (!pendingActionItemsById.has(appId)) {
        pendingActionItemsById.set(appId, {
          id: appId,
          projectId: app.projectId,
          projectName: app.projectName || 'Project',
          title: app.approvalType || 'Approval Required',
          subtitle: `Status: ${app.status || 'Pending your review'}`,
          ownerLabel: 'Action Required by You',
          isCustomerAction: true,
          actionLabel: 'Open Approval',
          approvalObj: app
        });
      }
    });
  }

  if (projectsLoaded && Array.isArray(projects)) {
    projects.filter(Boolean).forEach(proj => {
      const subStatus = String(proj.submissionStatus || '').toLowerCase();
      if (['submitted', 'under_review'].includes(subStatus)) {
        const teamReviewId = `team-review-${proj._id}`;
        if (pendingActionItemsById.has(teamReviewId)) return;
        pendingActionItemsById.set(teamReviewId, {
          id: `team-review-${proj._id}`,
          projectId: proj._id,
          projectName: proj.name || 'Project',
          title: 'Feasibility Review in Progress',
          subtitle: 'LumarQI architect team is reviewing your project brief and site details.',
          ownerLabel: 'Awaiting LumarQI Team',
          isCustomerAction: false,
          actionLabel: 'View Status',
          actionTab: 'requirements'
        });
      }
    });
  }
  const allPendingActionItems = [...pendingActionItemsById.values()];
  const reviewerActionPendingOnly = activeBlockers.length > 0 && activeBlockers.every((blocker) => blocker.ownerType === 'team');
  const reviewerAndCustomerActionsPending = activeBlockers.some((blocker) => blocker.ownerType === 'team')
    && activeBlockers.some((blocker) => blocker.ownerType === 'customer');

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
    const symbol = code === 'INR' ? String.fromCharCode(8377) : `${code} `;
    try {
      const formattedNumber = new Intl.NumberFormat('en-IN', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(num);
      return `${symbol}${formattedNumber}`;
    } catch {
      return `${symbol}${num.toLocaleString('en-IN')}`;
    }
  };
  const formatTotals = (totals, emptyLabel = '—') => {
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
      ? formatTotals(financialSummary.paidByCurrency, `${String.fromCharCode(8377)}0`)
      : 'Unavailable';
  const financialOutstanding = financialSummaryLoading && !financialSummaryLoaded
    ? 'Loading...'
    : financialSummaryLoaded && Array.isArray(financialSummary?.outstandingByCurrency)
      ? formatTotals(financialSummary.outstandingByCurrency, `${String.fromCharCode(8377)}0`)
      : 'Unavailable';
  const hasFinancialAmount = (entries) => Array.isArray(entries)
    && entries.some((entry) => entry?.amount !== null && entry?.amount !== undefined && entry.amount !== '' && Number.isFinite(Number(entry.amount)));
  const hasPaidAmount = financialSummaryLoaded && hasFinancialAmount(financialSummary?.paidByCurrency);
  const hasOutstandingAmount = financialSummaryLoaded && hasFinancialAmount(financialSummary?.outstandingByCurrency);
  const hasEstimatedBudget = projectsLoaded && estimatedBudgetByCurrency.size > 0;
  const hasApprovedCost = projectsLoaded && approvedCostByCurrency.size > 0;

  if (projectsLoaded && Array.isArray(projects) && projects.length === 0) {
    const firstName = userName.trim().split(/\s+/)[0];
    const setupSteps = [
      { icon: Building2, label: 'Create a project' },
      { icon: Handshake, label: 'Invite professionals' },
      { icon: ClipboardCheck, label: 'Track milestones and payments' },
    ];

    return (
      <div className="customer-dashboard-view mx-auto flex w-full max-w-4xl flex-col gap-4">
        {projectsError && <RetryState error={projectsError} stale={true} loading={projectsLoading} onRetry={onRetryProjects} />}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8" aria-labelledby="first-project-heading">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Getting started</p>
          <h2 id="first-project-heading" className="mt-2 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Welcome{firstName ? `, ${firstName}` : ''}. Let&apos;s set up your first project.
          </h2>
          <ol className="mt-7 grid gap-3 md:grid-cols-3">
            {setupSteps.map(({ icon: Icon, label }, index) => (
              <li key={label} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:flex-col md:items-start">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                  <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span className="text-sm font-medium text-slate-800">
                  <span className="mr-1.5 text-xs font-semibold text-slate-400">0{index + 1}</span>{label}
                </span>
              </li>
            ))}
          </ol>
          <Button variant="primary" size="medium" onClick={onOpenCreateModal} className="mt-7 !h-11 !px-5 !text-sm !font-semibold">
            Create project
          </Button>
        </section>
      </div>
    );
  }

  return (
    <div className="customer-dashboard-view flex flex-col gap-5">
      {/* Elevate Active Holds & Blocker Notices (Above the Fold) */}
      {activeBlockers.length > 0 && (
        <div
          className={`${reviewerActionPendingOnly ? 'bg-amber-50/90 border-amber-200/90' : 'bg-red-50/90 border-red-200/90'} border rounded-2xl shadow-xs text-xs space-y-4`}
          style={{ padding: '24px' }}
        >
          {/* Header */}
          <div className={`flex flex-wrap items-center justify-between gap-3 border-b pb-3.5 ${reviewerActionPendingOnly ? 'border-amber-200/80' : 'border-red-200/70'}`}>
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-bold border ${reviewerActionPendingOnly ? 'bg-amber-100 text-amber-800 border-amber-200' : 'bg-red-100 text-red-700 border-red-200'}`}>
                {reviewerActionPendingOnly ? <Clock size={18} /> : <AlertTriangle size={18} />}
              </div>
              <div>
                <h3 className={`font-bold text-sm leading-tight ${reviewerActionPendingOnly ? 'text-amber-950' : 'text-red-950'}`}>{reviewerActionPendingOnly ? 'Project Progression On Hold' : `Attention Required: ${activeBlockers.length} Active Hold & Action Item(s)`}</h3>
                <p className={`text-xs mt-0.5 ${reviewerActionPendingOnly ? 'text-amber-800' : 'text-red-700'}`}>
                  {reviewerActionPendingOnly
                    ? 'Project progression is on hold pending authorized reviewer verification.'
                    : reviewerAndCustomerActionsPending
                      ? 'Some project progression items are awaiting authorized review; others require your action.'
                      : 'Critical project progression items require your resolution to continue.'}
                </p>
              </div>
            </div>
            <span className={`px-3 py-1 font-bold rounded-lg uppercase tracking-wider text-[10px] border shrink-0 ${reviewerActionPendingOnly ? 'bg-amber-100 text-amber-900 border-amber-200' : 'bg-red-100 text-red-800 border-red-200'}`}>
              {reviewerActionPendingOnly ? 'Awaiting Reviewer' : reviewerAndCustomerActionsPending ? 'Review & Action Required' : 'Action Required'}
            </span>
          </div>

          {/* Items List */}
          <div className={activeBlockers.length === 1 ? 'space-y-3' : 'grid grid-cols-1 md:grid-cols-2 gap-4'}>
            {activeBlockers.map((b) => (
              <div
                key={b.id}
                style={{ padding: '16px 20px' }}
                className={`bg-white rounded-xl border ${reviewerActionPendingOnly ? 'border-amber-200/90' : 'border-red-200/80'} shadow-2xs flex ${
                  activeBlockers.length === 1
                    ? 'flex-col sm:flex-row sm:items-center justify-between gap-4'
                    : 'flex-col justify-between gap-3'
                }`}
              >
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 bg-amber-100 text-amber-900 font-bold text-[9px] rounded uppercase tracking-wider shrink-0">
                      {b.actionOwner}
                    </span>
                    <span className="font-bold text-slate-900 text-xs truncate">{b.projectName}</span>
                  </div>
                  <h4 className={`font-bold text-xs ${reviewerActionPendingOnly ? 'text-amber-950' : 'text-red-900'}`}>{b.title}</h4>
                  <p className="text-slate-600 text-[11px] leading-relaxed">{b.description}</p>
                </div>
                <Button
                  size="small"
                  variant={reviewerActionPendingOnly ? 'primary' : 'danger'}
                  className={`${activeBlockers.length === 1 ? 'px-5 whitespace-nowrap shrink-0 self-end sm:self-center' : 'w-full text-xs min-h-[36px]'}`}
                  onClick={() => {
                    onOpenProjectAction?.(b.projectId, b.actionTab);
                  }}
                >
                  <span className="flex items-center gap-1.5">
                    <span>{b.actionLabel}</span>
                    <ArrowRight size={12} className="shrink-0" />
                  </span>
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="dashboard-section-grid grid grid-cols-1 gap-5 xl:grid-cols-3 items-start">
        {/* My Projects Section */}
        <div className="xl:col-span-2">
          <Card title="My Projects">
            {projectsError && <RetryState error={projectsError} stale={projectsLoaded} loading={projectsLoading} onRetry={onRetryProjects} />}
            {!projectsLoaded && projectsLoading ? (
              <div className="flex items-center justify-center p-6 text-sm text-slate-500">Loading projects...</div>
            ) : !projectsLoaded ? null : projects.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-6 text-center text-slate-500 space-y-1 bg-slate-50/60 rounded-xl border border-slate-200/80 border-dashed">
                <p className="font-semibold text-slate-700 text-sm">No projects created yet</p>
                <p className="text-xs text-slate-600 max-w-sm">Create a project to start defining your property requirements.</p>
                <Button size="small" variant="primary" className="mt-3" onClick={onOpenCreateModal}>
                  + Create Project
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {projects.map((p) => {
                  const isSelected = activeProject?._id === p._id;
                  const statusInfo = getProjectStatusInfo(p);
                  const isDraft = statusInfo.type === 'draft' || statusInfo.type === 'draft_action';

                  return (
                    <div
                      key={p._id}
                      style={{ padding: '20px' }}
                      className={`rounded-xl border bg-white transition-all flex flex-col gap-4 shadow-sm hover:shadow-md ${
                        isSelected ? 'border-blue-600 ring-1 ring-blue-600/20' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {/* Title & Single Primary Status Badge */}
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
                              <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${statusInfo.badge}`}>
                                {statusInfo.label}
                              </span>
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
                          {statusInfo.summary}
                        </span>
                        <Button
                          variant={isDraft || statusInfo.type === 'hold' ? 'primary' : isSelected ? 'primary' : 'outline'}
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

        {/* Pending Actions & Decision Hub Section */}
        <div>
          <Card title="Pending Actions & Decision Hub">
            {approvalsError && <RetryState error={approvalsError} stale={approvalsLoaded} loading={approvalsLoading} onRetry={onRetryApprovals} />}
            {approvalsLoading && !approvalsLoaded ? (
              <div className="flex items-center justify-center p-4 text-slate-500 text-xs font-medium">Loading actions...</div>
            ) : !approvalsLoaded ? null : allPendingActionItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-4 text-center text-xs text-slate-500 bg-slate-50/60 rounded-lg border border-slate-200/80 border-dashed py-6">
                <span className="font-semibold text-slate-700">No pending actions</span>
                <span className="text-[11px] text-slate-400 mt-0.5">All customer and team tasks are up to date</span>
              </div>
            ) : (
              <div className="max-h-[320px] overflow-y-auto pr-1 space-y-2.5 text-xs">
                {allPendingActionItems.map((item) => (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border flex flex-col items-stretch gap-3 transition-all ${
                      item.isCustomerAction
                        ? 'bg-amber-50/70 border-amber-200/80 hover:bg-amber-50'
                        : 'bg-blue-50/40 border-blue-200/60 hover:bg-blue-50'
                    }`}
                  >
                    <div className="min-w-0 w-full space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={`px-1.5 py-0.5 text-[9px] font-bold rounded uppercase tracking-wider ${
                          item.isCustomerAction ? 'bg-amber-200/80 text-amber-900' : 'bg-blue-200/70 text-blue-900'
                        }`}>
                          {item.isCustomerAction ? 'Your Action' : 'Team Task'}
                        </span>
                        <span className="min-w-0 font-bold text-slate-600 text-[11px] leading-snug break-words">{item.projectName}</span>
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm leading-snug break-words">{item.title}</h4>
                      {item.subtitle && <p className="text-slate-600 text-xs leading-relaxed break-words">{item.subtitle}</p>}
                    </div>

                    <div className="flex w-full justify-start sm:justify-end">
                      <Button
                        size="small"
                        variant={item.isCustomerAction ? 'primary' : 'outline'}
                        className="min-h-[36px] max-w-full whitespace-normal text-xs px-4"
                        onClick={() => {
                          if (item.approvalObj) {
                            onOpenApproval(item.approvalObj);
                          } else {
                            onOpenProjectAction?.(item.projectId, item.actionTab);
                          }
                        }}
                      >
                        <span className="inline-flex items-center gap-1">
                          <span>{item.actionLabel}</span>
                          <ArrowRight size={12} className="shrink-0" />
                        </span>
                      </Button>
                    </div>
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
          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-xs" style={{ padding: '24px' }}>
            <KpiLabel icon={Folder} colorClass="bg-slate-100 text-slate-700">Active Projects</KpiLabel>
            <div className="dashboard-kpi__value text-2xl font-semibold tracking-tight text-slate-900 mt-1 mb-2">{activeProjectsCount ?? 'Unavailable'}</div>
            <span className="text-xs text-slate-500 font-medium mt-auto">Projects currently in progress</span>
          </div>

          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-xs" style={{ padding: '24px' }}>
            <KpiLabel icon={CircleCheck} colorClass="bg-slate-100 text-slate-700">Completed Projects</KpiLabel>
            <div className="dashboard-kpi__value text-2xl font-semibold tracking-tight text-slate-900 mt-1 mb-2">{completedProjectsCount ?? 'Unavailable'}</div>
            <span className="text-xs text-slate-500 font-medium mt-auto">Projects through handover</span>
          </div>

          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-xs" style={{ padding: '24px' }}>
            <KpiLabel icon={Building2} colorClass="bg-slate-100 text-slate-700">Draft Projects</KpiLabel>
            <div className="dashboard-kpi__value text-2xl font-semibold tracking-tight text-amber-700 mt-1 mb-2">{draftProjectsCount ?? 'Unavailable'}</div>
            <span className="text-xs text-slate-500 font-medium mt-auto">Projects pending brief submission</span>
          </div>

          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-xs" style={{ padding: '24px' }}>
            <KpiLabel icon={Layers3} colorClass="bg-slate-100 text-slate-700">Total Projects</KpiLabel>
            <div className="dashboard-kpi__value text-2xl font-semibold tracking-tight text-slate-900 mt-1 mb-2">{totalProjectsCount ?? 'Unavailable'}</div>
            <span className="text-xs text-slate-500 font-medium mt-auto">All your projects</span>
          </div>

          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-xs" style={{ padding: '24px' }}>
            <KpiLabel icon={ClipboardCheck} colorClass={approvalsLoaded && pendingApprovalsCount > 0 ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-700'}>Pending Approvals</KpiLabel>
            <div className={`dashboard-kpi__value text-2xl font-semibold tracking-tight mt-1 mb-2 ${approvalsLoaded && pendingApprovalsCount > 0 ? 'text-amber-600' : 'text-slate-900'}`}>{approvalsLoaded ? pendingApprovalsCount : 'Unavailable'}</div>
            <span className={`text-xs font-medium mt-auto ${approvalsLoaded && pendingApprovalsCount > 0 ? 'text-amber-700' : 'text-slate-500'}`}>{!approvalsLoaded ? 'Approval status unavailable' : pendingApprovalsCount === 0 ? 'No approvals to review' : 'Requires owner sign-off'}</span>
          </div>

          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-xs" style={{ padding: '24px' }}>
            <KpiLabel icon={AlertTriangle} colorClass={activeBlockers.length > 0 ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700'}>Open Issues & Holds</KpiLabel>
            <div className={`dashboard-kpi__value text-2xl font-semibold tracking-tight mt-1 mb-2 ${activeBlockers.length > 0 ? 'text-red-700' : 'text-slate-900'}`}>{projectsLoaded ? activeBlockers.length : 'Unavailable'}</div>
            <span className={`text-xs font-medium mt-auto ${activeBlockers.length > 0 ? 'text-red-700 font-bold' : 'text-slate-500'}`}>{!projectsLoaded ? 'Status unavailable' : activeBlockers.length === 0 ? 'No active progression holds' : `${activeBlockers.length} active hold(s) requiring action`}</span>
          </div>

          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-xs md:col-span-2 xl:col-span-3" style={{ padding: '24px' }}>
            <KpiLabel icon={ChartNoAxesCombined} colorClass={overallProgress != null ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'}>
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
          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-xs" style={{ padding: '24px' }}>
            <KpiLabel icon={Wallet} colorClass="bg-slate-100 text-slate-700">Initial Estimated Budget</KpiLabel>
            <div className={`dashboard-kpi__value whitespace-nowrap text-xl font-semibold tracking-tight mt-1 mb-2 ${hasEstimatedBudget ? 'text-slate-900' : 'text-slate-500'}`}>{projectDataUnavailable ? 'Unavailable' : formatTotals(estimatedBudgetByCurrency, String.fromCharCode(0x2014))}</div>
            <span className="text-xs text-slate-500 font-medium mt-auto">{hasEstimatedBudget ? 'Estimated project budget' : 'No estimate added yet'}</span>
          </div>

          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-xs" style={{ padding: '24px' }}>
            <KpiLabel icon={BadgeDollarSign} colorClass="bg-slate-100 text-slate-700">Approved Project Cost</KpiLabel>
            <div className={`dashboard-kpi__value whitespace-nowrap text-xl font-semibold tracking-tight mt-1 mb-2 ${hasApprovedCost ? 'text-slate-900' : 'text-slate-500'}`}>{projectDataUnavailable ? 'Unavailable' : formatTotals(approvedCostByCurrency, String.fromCharCode(0x2014))}</div>
            <span className="text-xs text-slate-500 font-medium mt-auto">{hasApprovedCost ? 'Approved contractor cost' : 'No approved cost yet'}</span>
          </div>

          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-xs" style={{ padding: '24px' }}>
            <KpiLabel icon={CircleDollarSign} colorClass="bg-slate-100 text-slate-700">Total Paid</KpiLabel>
            <div className={`dashboard-kpi__value whitespace-nowrap text-xl font-semibold tracking-tight mt-1 mb-2 ${hasPaidAmount ? 'text-emerald-600' : 'text-slate-500'}`}>
              {financialPaid}
            </div>
            <span className={`text-xs font-medium mt-auto ${hasPaidAmount ? 'text-emerald-700' : 'text-slate-500'}`}>Total payments completed to date</span>
            {financialSummaryError && <RetryState error={financialSummaryError} stale={financialSummaryLoaded} loading={financialSummaryLoading} onRetry={onRetryFinancialSummary} />}
          </div>

          <div className="dashboard-kpi min-w-0 min-h-[120px] bg-white rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-xs" style={{ padding: '24px' }}>
            <KpiLabel icon={CreditCard} colorClass="bg-slate-100 text-slate-700">Outstanding Amount</KpiLabel>
            <div className={`dashboard-kpi__value whitespace-nowrap text-xl font-semibold tracking-tight mt-1 mb-2 ${hasOutstandingAmount ? 'text-amber-700' : 'text-slate-500'}`}>
              {financialOutstanding}
            </div>
            <span className={`text-xs font-medium mt-auto ${hasOutstandingAmount ? 'text-amber-700' : 'text-slate-500'}`}>Remaining amount due for approval or payment</span>
            {financialSummaryError && <RetryState error={financialSummaryError} stale={financialSummaryLoaded} loading={financialSummaryLoading} onRetry={onRetryFinancialSummary} />}
          </div>
          </div>
        </section>
        </div>
      </div>

      <div className="dashboard-section-grid grid grid-cols-1 gap-5 xl:grid-cols-2 items-start">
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
            <div className="max-h-[360px] overflow-y-auto pr-1 space-y-2.5">
              {upcomingActivities.map((activity) => (
                <div key={activity.id} style={{ padding: '12px 16px' }} className="bg-slate-50/70 border border-slate-200/80 rounded-xl text-xs flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-slate-900 text-xs truncate">{activity.title}</h4>
                      <span className="text-[10px] text-slate-400 font-medium truncate">· {activity.projectName}</span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {activity.revisedDueDate ? `Original: ${activity.dueDate || 'n/a'} · Revised: ${activity.revisedDueDate}` : `Scheduled: ${activity.dueDate || 'n/a'}`}
                    </p>
                    {activity.delayReason && <p className="text-[11px] text-amber-800 font-medium">Delay reason: {activity.delayReason}</p>}
                  </div>
                  <div className="flex items-start gap-2 shrink-0">
                    <span className="text-[11px] text-slate-600 capitalize">{typeof activity.status === 'string' ? activity.status.replaceAll('_', ' ') : 'Status unavailable'}</span>
                    {(activity.isOverdue || activity.isDelayed) && (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold uppercase tracking-wider">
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
              <span className="text-[11px] text-slate-600 mt-0.5">Project updates will be logged here</span>
            </div>
          ) : (
            <div className="max-h-[360px] overflow-y-auto pr-1 space-y-2.5">
              {recentActivities.filter(Boolean).map((activity, index) => {
                const timestampValueIsSupported = typeof activity.timestamp === 'string' || typeof activity.timestamp === 'number';
                const rawTimestamp = timestampValueIsSupported && activity.timestamp !== '' ? new Date(activity.timestamp) : null;
                const timestampValid = rawTimestamp && !Number.isNaN(rawTimestamp.getTime());
                return (
                  <div key={activity.id || `activity-${index}`} style={{ padding: '12px 16px' }} className="bg-slate-50/70 border border-slate-200/80 rounded-xl text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 text-xs truncate">{activity.projectName || 'Project'}</span>
                      {timestampValid ? (
                        <time className="text-[10px] font-medium text-slate-400 shrink-0" dateTime={rawTimestamp.toISOString()}>
                          {rawTimestamp.toLocaleDateString()} · {rawTimestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </time>
                      ) : <span className="text-[10px] text-slate-400">Time n/a</span>}
                    </div>
                    <p className="text-slate-800 font-semibold text-xs leading-snug">{activity.action || 'Activity details'}</p>
                    {activity.description && activity.description !== activity.action && (
                      <p className="text-slate-500 text-[11px] truncate">{activity.description}</p>
                    )}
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

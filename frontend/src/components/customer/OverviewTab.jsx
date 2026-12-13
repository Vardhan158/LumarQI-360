import { getProjectMilestoneProgress } from '../../utils/milestoneProgress';
import { MapPin, Wallet, Building2, Landmark, HardHat, Zap, Check, ClipboardCheck, Handshake, Folder, CreditCard, ArrowRight } from 'lucide-react';
import { formatCustomerDate } from '../../utils/formatCustomerDate';
import { getOwnershipVerificationState } from '../../utils/projectWorkflowStatus';

export function OverviewTab({ project, onNavigateTab, onEditProjectDetails, onRequestProjectDetailsRevision }) {
  if (!project) return null;

  const paymentMilestones = Array.isArray(project.paymentMilestones) ? project.paymentMilestones.filter(Boolean) : null;
  const outstandingPaymentCount = paymentMilestones?.filter((milestone) => ['pending', 'partially_paid', 'overdue'].includes(String(milestone.status || '').toLowerCase())).length ?? null;
  const unknownPaymentStatusCount = paymentMilestones?.filter((milestone) => !['pending', 'partially_paid', 'overdue', 'paid', 'cancelled', 'void'].includes(String(milestone.status || '').toLowerCase())).length ?? 0;
  const architects = Array.isArray(project.architects) ? project.architects.filter(Boolean) : [];
  const contractors = Array.isArray(project.contractors) ? project.contractors.filter(Boolean) : [];
  const permits = Array.isArray(project.permits) ? project.permits.filter(Boolean) : null;
  const dailyLogs = Array.isArray(project.dailyLogs) ? project.dailyLogs.filter(Boolean) : null;

  const submittedProposalCount = [...architects, ...contractors].filter((proposal) =>
    ['submitted', 'shortlisted', 'accepted', 'selected'].includes(String(proposal.status || '').toLowerCase())
  ).length;
  const scopeApproval = String(project.scopeApprovalStatus || '').toLowerCase();
  const submission = String(project.submissionStatus || '').toLowerCase();
  const ownershipState = getOwnershipVerificationState(project);
  const hasBeenSubmitted = Boolean(project.submittedAt || Number(project.submittedRequirementsVersion || 0) > 0 || ['submitted', 'under_review', 'reviewed', 'changes_requested'].includes(submission));
  const scopeShortcutStatus = project.scopeApproved || scopeApproval === 'approved'
    ? { label: 'Approved', tone: 'green' }
    : submission === 'changes_requested' || scopeApproval === 'changes_requested'
      ? { label: 'Changes Requested', tone: 'amber' }
      : ownershipState.isBlocked && hasBeenSubmitted
        ? { label: ownershipState.label, tone: ownershipState.isPending ? 'amber' : 'red' }
      : ['submitted', 'under_review'].includes(submission) || project.feasibilityStatus === 'pending_review'
        ? { label: 'Under Review', tone: 'blue' }
        : submission === 'draft' || project.status === 'draft'
          ? { label: 'Draft', tone: 'slate' }
          : { label: 'Pending', tone: 'amber' };
  const bidsShortcutStatus = project.selectedContractorId
    ? { label: 'Contractor Selected', tone: 'green' }
    : project.selectedArchitectId
      ? { label: 'Architect Selected', tone: 'green' }
      : submittedProposalCount > 0
        ? { label: `${submittedProposalCount} Proposal${submittedProposalCount === 1 ? '' : 's'}`, tone: 'blue' }
        : !project.scopeApproved
          ? { label: 'Awaiting Scope Approval', tone: 'slate' }
          : { label: 'No Proposals Yet', tone: 'slate' };
  const contractApproval = String(project.contractApprovalStatus || '').toLowerCase();
  const contractShortcutStatus = project.contractSigned
    ? { label: 'Contract Signed', tone: 'green' }
    : project.selectedContractorId && contractApproval === 'pending'
      ? { label: 'Awaiting Signature', tone: 'amber' }
      : project.selectedContractorId && contractApproval
        ? { label: contractApproval.replaceAll('_', ' '), tone: 'blue' }
        : project.selectedContractorId
          ? { label: 'Signature Status Unavailable', tone: 'slate' }
          : { label: 'Not Started', tone: 'slate' };
  const approvedPermitCount = permits?.filter((permit) => String(permit.status || '').toLowerCase() === 'approved').length ?? null;
  const pendingPermitCount = permits?.filter((permit) => ['submitted', 'in_review'].includes(String(permit.status || '').toLowerCase())).length ?? null;
  const heldPermitCount = permits?.filter((permit) => String(permit.status || '').toLowerCase() === 'stop_work').length ?? null;
  const permitShortcutStatus = permits === null
    ? 'Permit records unavailable'
    : permits.length === 0
      ? 'No permits submitted'
      : `${approvedPermitCount} Approved · ${pendingPermitCount} In Review`;
  const unclassifiedPermitCount = permits?.filter((permit) => !['approved', 'submitted', 'in_review', 'stop_work'].includes(String(permit.status || '').toLowerCase())).length ?? 0;
  const permitDisplayStatus = permits && unclassifiedPermitCount > 0
    ? `${permits.length} Permit Record${permits.length === 1 ? '' : 's'}`
    : heldPermitCount > 0
      ? `${permitShortcutStatus} · ${heldPermitCount} On Hold`
      : permitShortcutStatus;
  const permitShortcutTone = approvedPermitCount > 0
    ? 'green'
    : pendingPermitCount > 0
      ? 'amber'
      : 'slate';
  const dailyLogShortcutStatus = dailyLogs === null
    ? 'Log records unavailable'
    : dailyLogs.length === 0
      ? 'No site logs yet'
      : `${dailyLogs.length} Daily Log${dailyLogs.length === 1 ? '' : 's'}`;
  const paymentShortcutStatus = paymentMilestones === null
    ? 'Payment records unavailable'
    : paymentMilestones.length === 0
      ? 'No payment milestones yet'
      : unknownPaymentStatusCount > 0
        ? 'Payment status unavailable'
        : outstandingPaymentCount > 0
          ? `${outstandingPaymentCount} Outstanding Payment${outstandingPaymentCount === 1 ? '' : 's'}`
          : 'No Outstanding Payments';
  const paymentShortcutTone = outstandingPaymentCount > 0 ? 'amber' : 'slate';

  const shortcutToneClass = {
    green: 'bg-emerald-100 text-emerald-800',
    blue: 'bg-blue-100 text-blue-800',
    amber: 'bg-amber-100 text-amber-800',
    red: 'bg-red-100 text-red-800',
    slate: 'bg-slate-100 text-slate-700',
  };
  const shortcutBadge = (status) => (
    <span className={`inline-block text-[10px] px-2.5 py-1 rounded-md font-bold uppercase tracking-wider ${shortcutToneClass[status.tone]}`}>
      {status.label}
    </span>
  );

  const overallProgress = getProjectMilestoneProgress(project);
  const formatCurrency = (amount, currency) => {
    if (amount == null || !Number.isFinite(Number(amount))) return 'Amount unavailable';
    const num = Number(amount);
    const code = (currency && typeof currency === 'string') ? currency.toUpperCase() : 'INR';
    const symbol = code === 'INR' ? '₹' : `${code} `;
    try {
      return `${symbol}${new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num)}`;
    } catch {
      return `${symbol}${num.toLocaleString('en-IN')}`;
    }
  };

  const address = project.address && typeof project.address === 'object' ? project.address : {};
  const countryLabels = { IN: 'India', US: 'United States', CA: 'Canada', GB: 'United Kingdom', AU: 'Australia' };
  const addressParts = [address.addressLine1 || 'Address Line 1 unavailable', address.addressLine2 || null, address.city || 'City unavailable', address.stateProvince || 'State / Province unavailable', address.postalCode || 'Postal code unavailable', address.country ? countryLabels[address.country] || address.country : 'Country unavailable'].filter(Boolean);
  const displayedArea = project.totalPlotArea != null && Number.isFinite(Number(project.totalPlotArea))
    ? `${Number(project.totalPlotArea).toLocaleString()} ${project.areaUnit || 'Area unit unavailable'}`
    : project.plotSizeSqFt != null && Number.isFinite(Number(project.plotSizeSqFt))
      ? `${Number(project.plotSizeSqFt).toLocaleString()} Square Feet`
      : 'Not provided';

  const phases = [
    { key: 'onboarding', label: 'Onboarding & Scope', done: project.scopeApproved },
    { key: 'design', label: 'Design & Drawings', done: !!project.selectedArchitectId },
    { key: 'contracting', label: 'Contractor & Contract', done: project.contractSigned },
    { key: 'approvals', label: 'Govt Approvals', done: Array.isArray(project.permits) && project.permits.some((permit) => permit?.status === 'approved') },
    { key: 'procurement', label: 'Materials', done: Array.isArray(project.materialRequisitions) && project.materialRequisitions.some((material) => material?.status === 'delivered') },
    { key: 'construction', label: 'Execution & Quality', done: overallProgress != null && overallProgress > 50 },
    { key: 'handover', label: 'Interior & Handover', done: project.handoverAccepted },
  ];

  return (
    <div className="space-y-6">
      {/* Premium White Project Summary Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        {/* Header Title & Actions */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="inline-block bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase mb-2">
              Property Owner Portal
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{project.name}</h2>
            <p className="flex items-center gap-2 text-sm text-slate-500 mt-1 font-medium">
              <MapPin size={16} className="shrink-0 text-slate-400" />
              <span>{addressParts.join(', ')}</span>
            </p>
            {!project.address && project.location && (
              <p className="text-xs text-slate-400 mt-1">Location record: {project.location}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {onEditProjectDetails && (
              <button
                type="button"
                onClick={onEditProjectDetails}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                Edit Project Details
              </button>
            )}
            {onRequestProjectDetailsRevision && (
              <button
                type="button"
                onClick={onRequestProjectDetailsRevision}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition-colors cursor-pointer"
              >
                Request Revision
              </button>
            )}
          </div>
        </div>

        {/* Structured Grid for Project Details */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 gap-x-6 p-5 bg-slate-50/90 rounded-xl border border-slate-200/80 text-xs">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Property Type</span>
            <span className="font-bold text-slate-900 text-xs leading-snug">{project.propertyType || 'Not provided'}</span>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Intended Use</span>
            <span className="font-bold text-slate-900 text-xs leading-snug">{project.intendedUse || 'Not provided'}</span>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Plot Shape & Size</span>
            <span className="font-bold text-slate-900 text-xs leading-snug">{project.plotShape || 'Shape n/a'} ({displayedArea})</span>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Ownership</span>
            <span className="font-bold text-slate-900 text-xs leading-snug">{project.ownershipType || 'Not provided'}</span>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Expected Start</span>
            <span className="font-bold text-slate-900 text-xs leading-snug">{formatCustomerDate(project.expectedStartDate)}</span>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Expected Completion</span>
            <span className="font-bold text-slate-900 text-xs leading-snug">{formatCustomerDate(project.expectedCompletionDate)}</span>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Estimated Duration</span>
            <span className="font-bold text-slate-900 text-xs leading-snug">
              {project.estimatedDurationDays != null ? `${project.estimatedDurationDays} calendar days` : 'Not provided'}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Current Phase</span>
            <span className="font-bold text-blue-700 capitalize text-xs leading-snug">{project.currentPhase || 'Not provided'}</span>
          </div>
        </div>

        {/* Phase Progress Bar */}
        <div className="pt-2">
          <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">Lifecycle Progress Tracker</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
            {phases.map((ph, idx) => (
              <div
                key={ph.key}
                className={`flex flex-col items-center text-center gap-1.5 p-2.5 rounded-xl border ${
                  ph.done
                    ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
                    : project.currentPhase === ph.key
                    ? 'bg-amber-50/50 border-amber-200 text-amber-900 font-bold'
                    : 'bg-slate-50 border-slate-200/60 text-slate-400'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                    ph.done
                      ? 'bg-emerald-600 text-white'
                      : project.currentPhase === ph.key
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {ph.done ? <Check size={14} /> : idx + 1}
                </div>
                <span className="text-[10px] font-semibold leading-tight">{ph.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="text-blue-600 bg-slate-50 p-3 rounded-xl border border-slate-100"><Wallet size={24} /></div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Initial Estimated Budget</span>
            <div className="text-xl font-extrabold text-slate-900">{formatCurrency(project.totalBudget, project.currency)}</div>
            <span className="text-xs text-slate-500 font-semibold">Approved project cost: {project.approvedBaseCost != null ? formatCurrency(project.approvedBaseCost, project.currency) : 'Not yet approved'}</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="text-blue-600 bg-slate-50 p-3 rounded-xl border border-slate-100"><Building2 size={24} /></div>
          <div className="flex-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Execution Progress</span>
            {overallProgress == null ? (
              <div className="text-sm font-semibold text-slate-500 mt-2">
                {!Array.isArray(project.milestones) ? 'Milestone data unavailable' : project.milestones.length ? 'Milestone progress unavailable' : 'No milestone records yet'}
              </div>
            ) : (
              <>
                <div className="text-xl font-extrabold text-slate-900">{overallProgress}%</div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-1">
                  <div className="bg-blue-600 h-full rounded-full transition-all duration-500" style={{ width: `${overallProgress}%` }}></div>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="text-blue-600 bg-slate-50 p-3 rounded-xl border border-slate-100"><Landmark size={24} /></div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Architect</span>
            <div className="text-base font-extrabold text-slate-900 truncate max-w-[160px]">
              {project.selectedArchitectId
                ? (architects.find((architect) => architect.id === project.selectedArchitectId)?.name || 'Architect assigned')
                : 'Not assigned'}
            </div>
            <span className="text-xs text-slate-500">Architect Selection</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="text-blue-600 bg-slate-50 p-3 rounded-xl border border-slate-100"><HardHat size={24} /></div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Contractor</span>
            <div className="text-base font-extrabold text-slate-900 truncate max-w-[160px]">
              {project.selectedContractorId
                ? (contractors.find((contractor) => contractor.id === project.selectedContractorId)?.name || 'Contractor assigned')
                : 'Not assigned'}
            </div>
            <span className="text-xs text-slate-500">Contractor Selection</span>
          </div>
        </div>
      </div>

      {/* Shortcuts Grid */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs" style={{ padding: '24px' }}>
        <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Zap size={18} className="text-amber-500 shrink-0" />
          <span>Customer Action Items & Module Shortcuts</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div
            style={{ padding: '20px' }}
            className="group bg-slate-50/70 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between hover:-translate-y-0.5"
            onClick={() => onNavigateTab('requirements')}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Scope & Brief</span>
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                  <ClipboardCheck size={14} />
                </div>
              </div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">Scope & Feasibility Approval</h4>
              <p className="text-xs text-slate-500 mt-1 mb-4">Review site survey title evidence and approve brief {project.scopeVersion}.</p>
            </div>
            <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between">
              {shortcutBadge(scopeShortcutStatus)}
              <span className="text-xs font-bold text-blue-600 group-hover:translate-x-1 transition-transform flex items-center gap-1">
                Open <ArrowRight size={12} className="shrink-0" />
              </span>
            </div>
          </div>

          <div
            style={{ padding: '20px' }}
            className="group bg-slate-50/70 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between hover:-translate-y-0.5"
            onClick={() => onNavigateTab('bidding')}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Service Bids</span>
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                  <Handshake size={14} />
                </div>
              </div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">Architect & Contractor Bids</h4>
              <p className="text-xs text-slate-500 mt-1 mb-4">Compare proposals, insurance & rates for master engagement.</p>
            </div>
            <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between">
              {shortcutBadge(bidsShortcutStatus)}
              <span className="text-xs font-bold text-blue-600 group-hover:translate-x-1 transition-transform flex items-center gap-1">
                Open <ArrowRight size={12} className="shrink-0" />
              </span>
            </div>
          </div>

          <div
            style={{ padding: '20px' }}
            className="group bg-slate-50/70 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between hover:-translate-y-0.5"
            onClick={() => onNavigateTab('plans')}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Plans & Contract</span>
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                  <Folder size={14} />
                </div>
              </div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">Plans, BOQ & Contract Sign-off</h4>
              <p className="text-xs text-slate-500 mt-1 mb-4">Review drawings, RFIs, BOQ cost breakdown and execute contract.</p>
            </div>
            <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between">
              {shortcutBadge(contractShortcutStatus)}
              <span className="text-xs font-bold text-blue-600 group-hover:translate-x-1 transition-transform flex items-center gap-1">
                Open <ArrowRight size={12} className="shrink-0" />
              </span>
            </div>
          </div>

          <div
            style={{ padding: '20px' }}
            className="group bg-slate-50/70 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between hover:-translate-y-0.5"
            onClick={() => onNavigateTab('approvals')}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Permits & Materials</span>
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                  <HardHat size={14} />
                </div>
              </div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">Government Permits & Materials</h4>
              <p className="text-xs text-slate-500 mt-1 mb-4">Track municipal building approvals & approve material orders.</p>
            </div>
            <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between">
              <span className={`inline-block text-[10px] px-2.5 py-1 rounded-md font-bold uppercase tracking-wider ${shortcutToneClass[permitShortcutTone]}`}>
                {permitDisplayStatus}
              </span>
              <span className="text-xs font-bold text-blue-600 group-hover:translate-x-1 transition-transform flex items-center gap-1">
                Open <ArrowRight size={12} className="shrink-0" />
              </span>
            </div>
          </div>

          <div
            style={{ padding: '20px' }}
            className="group bg-slate-50/70 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between hover:-translate-y-0.5"
            onClick={() => onNavigateTab('execution')}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Construction & QA</span>
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                  <Building2 size={14} />
                </div>
              </div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">Construction Logs & QA/QC</h4>
              <p className="text-xs text-slate-500 mt-1 mb-4">Inspect daily site reports, milestone progression & Non-Conformance certs.</p>
            </div>
            <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between">
              <span className="inline-block text-[10px] px-2.5 py-1 rounded-md font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
                {dailyLogShortcutStatus}
              </span>
              <span className="text-xs font-bold text-blue-600 group-hover:translate-x-1 transition-transform flex items-center gap-1">
                Open <ArrowRight size={12} className="shrink-0" />
              </span>
            </div>
          </div>

          <div
            style={{ padding: '20px' }}
            className="group bg-slate-50/70 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between hover:-translate-y-0.5"
            onClick={() => onNavigateTab('financials')}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Payments & Invoices</span>
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                  <CreditCard size={14} />
                </div>
              </div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">Milestone Billing & Payments</h4>
              <p className="text-xs text-slate-500 mt-1 mb-4">Reconcile financial billing events and execute payments.</p>
            </div>
            <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between">
              <span className={`inline-block text-[10px] px-2.5 py-1 rounded-md font-bold uppercase tracking-wider ${shortcutToneClass[paymentShortcutTone]}`}>
                {paymentShortcutStatus}
              </span>
              <span className="text-xs font-bold text-blue-600 group-hover:translate-x-1 transition-transform flex items-center gap-1">
                Open <ArrowRight size={12} className="shrink-0" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

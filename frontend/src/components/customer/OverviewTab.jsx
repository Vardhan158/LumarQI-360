import { getProjectMilestoneProgress } from '../../utils/milestoneProgress';
import { MapPin, Wallet, Building2, Landmark, HardHat, Zap, Check } from 'lucide-react';

export function OverviewTab({ project, onNavigateTab, onEditProjectDetails, onRequestProjectDetailsRevision }) {
  if (!project) return null;

  const paymentMilestones = Array.isArray(project.paymentMilestones) ? project.paymentMilestones.filter(Boolean) : null;
  const pendingMilestonePayments = paymentMilestones?.filter((milestone) => milestone.status === 'pending') || [];

  const pendingPayments = !paymentMilestones || pendingMilestonePayments.some((milestone) => milestone.amount === null || milestone.amount === undefined || !Number.isFinite(Number(milestone.amount)))
    ? null
    : pendingMilestonePayments.reduce((acc, milestone) => acc + Number(milestone.amount), 0);
  const architects = Array.isArray(project.architects) ? project.architects.filter(Boolean) : [];
  const contractors = Array.isArray(project.contractors) ? project.contractors.filter(Boolean) : [];

  const overallProgress = getProjectMilestoneProgress(project);
  const address = project.address && typeof project.address === 'object' ? project.address : {};
  const countryLabels = { IN: 'India', US: 'United States', CA: 'Canada', GB: 'United Kingdom', AU: 'Australia' };
  const addressParts = [address.addressLine1 || 'Address Line 1 unavailable', address.addressLine2 || null, address.city || 'City unavailable', address.stateProvince || 'State / Province unavailable', address.postalCode || 'Postal code unavailable', address.country ? countryLabels[address.country] || address.country : 'Country unavailable'].filter(Boolean);
  const displayedArea = project.totalPlotArea != null && Number.isFinite(Number(project.totalPlotArea))
    ? `${Number(project.totalPlotArea).toLocaleString()} ${project.areaUnit || 'Area unit unavailable'}`
    : project.plotSizeSqFt != null && Number.isFinite(Number(project.plotSizeSqFt))
      ? `${Number(project.plotSizeSqFt).toLocaleString()} Square Feet`
      : 'Not provided';

  const phases = [
    { key: 'onboarding', label: 'M01/M02 Onboarding & Scope', done: project.scopeApproved },
    { key: 'design', label: 'M03/M05 Design & Drawings', done: !!project.selectedArchitectId },
    { key: 'contracting', label: 'M04/M06 Contractor & Contract', done: project.contractSigned },
    { key: 'approvals', label: 'M07 Govt Approvals', done: Array.isArray(project.permits) && project.permits.some((permit) => permit?.status === 'approved') },
    { key: 'procurement', label: 'M08 Materials', done: Array.isArray(project.materialRequisitions) && project.materialRequisitions.some((material) => material?.status === 'delivered') },
    { key: 'construction', label: 'M09/M10 Execution & Quality', done: overallProgress != null && overallProgress > 50 },
    { key: 'handover', label: 'M11-M13 Interior & Handover', done: project.handoverAccepted },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner Card */}
      <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white rounded-2xl p-6 sm:p-8 shadow-lg">
        <div className="inline-block bg-white/15 backdrop-blur-md px-3 py-1 rounded-full text-xs font-semibold tracking-wide uppercase mb-3">
          Role R01 • Property Owner Portal
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-1">{project.name}</h2>
        <div className="text-blue-100 text-sm sm:text-base mb-6">
          <p className="flex items-start gap-2"><MapPin size={16} className="mt-0.5 shrink-0" />{addressParts.join(', ')}</p>
          {!project.address && project.location && <p className="mt-1">Legacy location on record: {project.location}</p>}
          <p className="mt-1">Plot shape: {project.plotShape || 'Not provided'} · Length: {project.plotLength != null && Number.isFinite(Number(project.plotLength)) ? `${Number(project.plotLength).toLocaleString()} ${project.dimensionUnit || 'Unit unavailable'}` : 'Not provided'} · Width: {project.plotWidth != null && Number.isFinite(Number(project.plotWidth)) ? `${Number(project.plotWidth).toLocaleString()} ${project.dimensionUnit || 'Unit unavailable'}` : 'Not provided'} · Area: {displayedArea}</p>
          <p className="mt-1">Property type: {project.propertyType || 'Not provided'} · Intended use: {project.intendedUse || 'Not provided'}</p>
          <p className="mt-1">Expected start: {project.expectedStartDate || 'Not provided'} · Expected completion: {project.expectedCompletionDate || 'Not provided'} · Estimated duration: {project.estimatedDurationDays != null ? `${project.estimatedDurationDays} calendar days` : 'Not provided'}</p>
          {onEditProjectDetails && <button type="button" onClick={onEditProjectDetails} className="mt-2 underline underline-offset-2 hover:text-white">Edit Project Details</button>}
          {onRequestProjectDetailsRevision && <button type="button" onClick={onRequestProjectDetailsRevision} className="mt-2 underline underline-offset-2 hover:text-white">Request Project Details Revision</button>}
        </div>

        <div className="pt-4 border-t border-white/20 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
          {phases.map((ph, idx) => (
            <div
              key={ph.key}
              className={`flex flex-col items-center text-center gap-1.5 ${
                ph.done || project.currentPhase === ph.key ? 'opacity-100' : 'opacity-40'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs border-2 ${
                  ph.done
                    ? 'bg-emerald-500 border-emerald-400 text-white'
                    : project.currentPhase === ph.key
                    ? 'bg-amber-500 border-amber-400 text-white'
                    : 'bg-white/10 border-white/40 text-white'
                }`}
              >
                {ph.done ? <Check size={14} /> : idx + 1}
              </div>
              <span className="text-[11px] font-medium leading-tight">{ph.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="text-blue-600 bg-slate-50 p-3 rounded-xl border border-slate-100"><Wallet size={24} /></div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Initial Estimated Budget</span>
            <div className="text-xl font-extrabold text-slate-900">{project.totalBudget != null && Number.isFinite(Number(project.totalBudget)) ? `${Number(project.totalBudget).toLocaleString()} ${project.currency || '(currency unavailable)'}` : 'Amount unavailable'}</div>
            <span className="text-xs text-slate-500 font-semibold">Approved project cost: {project.approvedBaseCost != null && Number.isFinite(Number(project.approvedBaseCost)) ? `${Number(project.approvedBaseCost).toLocaleString()} ${project.currency || '(currency unavailable)'}` : 'Not yet approved'}</span>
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
              {architects.find((architect) => architect.id === project.selectedArchitectId)?.name || 'Unavailable'}
            </div>
            <span className="text-xs text-slate-500">M03 Architect Selection</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="text-blue-600 bg-slate-50 p-3 rounded-xl border border-slate-100"><HardHat size={24} /></div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Contractor</span>
            <div className="text-base font-extrabold text-slate-900 truncate max-w-[160px]">
              {contractors.find((contractor) => contractor.id === project.selectedContractorId)?.name || 'Unavailable'}
            </div>
            <span className="text-xs text-slate-500">M04 Contractor Selection</span>
          </div>
        </div>
      </div>

      {/* Shortcuts Grid */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2"><Zap size={18} className="text-amber-500" />Customer Action Items & Module Shortcuts</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div
            className="p-4 bg-slate-50 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
            onClick={() => onNavigateTab('requirements')}
          >
            <div>
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">M01 - M02</span>
              <h4 className="text-sm font-bold text-slate-900 mt-1">Scope & Feasibility Approval</h4>
              <p className="text-xs text-slate-500 mt-1 mb-3">Review site survey title evidence and approve brief {project.scopeVersion}.</p>
            </div>
            <div>
              <span className={`inline-block text-xs px-2.5 py-1 rounded-md font-semibold ${project.scopeApproved ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                {project.scopeApproved ? 'Approved' : 'Action Required'}
              </span>
            </div>
          </div>

          <div
            className="p-4 bg-slate-50 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
            onClick={() => onNavigateTab('bidding')}
          >
            <div>
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">M03 - M04</span>
              <h4 className="text-sm font-bold text-slate-900 mt-1">Architect & Contractor Bids</h4>
              <p className="text-xs text-slate-500 mt-1 mb-3">Compare proposals, insurance & rates for master engagement.</p>
            </div>
            <div>
              <span className="inline-block text-xs px-2.5 py-1 rounded-md font-semibold bg-blue-100 text-blue-800">
                {project.selectedContractorId ? 'Contractor Assigned' : 'Bids Available'}
              </span>
            </div>
          </div>

          <div
            className="p-4 bg-slate-50 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
            onClick={() => onNavigateTab('plans')}
          >
            <div>
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">M05 - M06</span>
              <h4 className="text-sm font-bold text-slate-900 mt-1">Plans, BOQ & Contract Sign-off</h4>
              <p className="text-xs text-slate-500 mt-1 mb-3">Review drawings, RFIs, BOQ cost breakdown and execute contract.</p>
            </div>
            <div>
              <span className={`inline-block text-xs px-2.5 py-1 rounded-md font-semibold ${project.contractSigned ? 'bg-emerald-100 text-emerald-800' : 'bg-purple-100 text-purple-800'}`}>
                {project.contractSigned ? 'Contract Signed' : 'Sign Pending'}
              </span>
            </div>
          </div>

          <div
            className="p-4 bg-slate-50 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
            onClick={() => onNavigateTab('approvals')}
          >
            <div>
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">M07 - M08</span>
              <h4 className="text-sm font-bold text-slate-900 mt-1">Government Permits & Materials</h4>
              <p className="text-xs text-slate-500 mt-1 mb-3">Track municipal building approvals & approve material orders.</p>
            </div>
            <div>
              <span className="inline-block text-xs px-2.5 py-1 rounded-md font-semibold bg-teal-100 text-teal-800">
                {(Array.isArray(project.permits) ? project.permits.filter((permit) => permit?.status === 'approved').length : 'Unavailable')} Permits Approved
              </span>
            </div>
          </div>

          <div
            className="p-4 bg-slate-50 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
            onClick={() => onNavigateTab('execution')}
          >
            <div>
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">M09 - M10</span>
              <h4 className="text-sm font-bold text-slate-900 mt-1">Construction Logs & QA/QC</h4>
              <p className="text-xs text-slate-500 mt-1 mb-3">Inspect daily site reports, milestone progression & Non-Conformance certs.</p>
            </div>
            <div>
              <span className="inline-block text-xs px-2.5 py-1 rounded-md font-semibold bg-indigo-100 text-indigo-800">
                {project.dailyLogs?.length || 0} Daily Logs
              </span>
            </div>
          </div>

          <div
            className="p-4 bg-slate-50 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-white hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
            onClick={() => onNavigateTab('financials')}
          >
            <div>
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">M12</span>
              <h4 className="text-sm font-bold text-slate-900 mt-1">Milestone Billing & Payments</h4>
              <p className="text-xs text-slate-500 mt-1 mb-3">Reconcile financial billing events and execute payments.</p>
            </div>
            <div>
              <span className="inline-block text-xs px-2.5 py-1 rounded-md font-bold bg-amber-100 text-amber-800">
                {pendingPayments == null ? 'Pending amount unavailable' : `${pendingPayments.toLocaleString()} Pending`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

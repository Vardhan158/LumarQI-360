import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Card } from './Card';
import { Button } from './Button';
import { InputField } from './InputField';
import {
  Landmark,
  ShieldCheck,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Building2,
  LogOut,
  Bell,
  BarChart3,
  Layers,
  MapPin,
  UserCheck,
  CheckSquare,
  AlertTriangle,
  FolderCheck,
  Receipt,
  Eye,
  CalendarDays,
  X,
  HelpCircle,
  FolderKanban
} from 'lucide-react';

export function GovernmentAssistantDashboard({ activeTab = 'applications' }) {
  const { user, logout } = useAuth();
  const [selectedTab, setSelectedTab] = useState(activeTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [selectedProjectWorkspace, setSelectedProjectWorkspace] = useState(null);
  const [projSubTab, setProjSubTab] = useState('overview');

  useEffect(() => {
    if (activeTab) setSelectedTab(activeTab);
  }, [activeTab]);

  // Mock Government Statutory Clearance Applications
  const [applications, setApplications] = useState([
    {
      id: 'APP-2026-001',
      permitType: 'Municipal Building Plan Sanction',
      projectTitle: 'Green Valley Residential Villa (G+2)',
      projectCode: 'PRJ-2026-001',
      applicantName: 'Ar. Rajesh Sharma (Reg #CA/2012/55489)',
      ownerName: 'Authorized Property Owner',
      location: 'Plot 42, Green Valley Enclave, Phase 2, Bengaluru',
      submissionDate: '2026-03-10',
      farRatio: '1.75 (Permissible: 2.00)',
      setbackFront: '3.0m (Compliant)',
      status: 'under_review',
      feeStatus: 'paid',
      feeAmount: '₹45,000',
      permitNumber: '',
      conditions: [],
    },
    {
      id: 'APP-2026-002',
      permitType: 'Fire & Emergency Services NOC',
      projectTitle: 'Apex Commercial Complex (B+G+4)',
      projectCode: 'PRJ-2026-002',
      applicantName: 'Vikram Singh (Apex Civil Infra)',
      ownerName: 'Apex Commercial Holdings',
      location: 'Outer Ring Road, Marathahalli, Bengaluru',
      submissionDate: '2026-03-12',
      farRatio: '2.50',
      setbackFront: '4.5m',
      status: 'pending_fee',
      feeStatus: 'unpaid',
      feeAmount: '₹78,500',
      permitNumber: '',
      conditions: [],
    },
    {
      id: 'APP-2026-003',
      permitType: 'BWSSB Water & Sewerage Clearance',
      projectTitle: 'LumarQI Eco-Heights Residential Apartment',
      projectCode: 'PRJ-2026-003',
      applicantName: 'Ar. Ananya Roy',
      ownerName: 'Eco-Heights Developers',
      location: 'Whitefield Main Road, Bengaluru',
      submissionDate: '2026-02-28',
      farRatio: '2.10',
      setbackFront: '5.0m',
      status: 'approved',
      feeStatus: 'paid',
      feeAmount: '₹32,000',
      permitNumber: 'BWSSB-NOC-2026-9912',
      conditions: ['Rainwater harvesting unit mandatory', 'Sewage treatment plant operational before OC'],
    },
  ]);

  // Documents Register
  const [documents] = useState([
    { title: 'Registered Sale Deed / Title Deed', type: 'Property Ownership', status: 'VERIFIED', verifiedBy: 'Town Planning Registrar' },
    { title: 'Encumbrance Certificate (15-Year Form 15)', type: 'Property Legal', status: 'VERIFIED', verifiedBy: 'Sub-Registrar Office' },
    { title: 'Property Khata Certificate (A-Khata)', type: 'Municipal Record', status: 'VERIFIED', verifiedBy: 'BBMP Revenue Dept' },
    { title: 'Architect CAD Plan Blueprint (v1.2)', type: 'Architectural Blueprint', status: 'VERIFIED', verifiedBy: 'Chief Architect' },
    { title: 'Structural Stability Certificate & Calculation', type: 'Engineering Report', status: 'VERIFIED', verifiedBy: 'Structural Engineer' },
    { title: 'Soil Test & Geotechnical Investigation', type: 'Site Assessment', status: 'VERIFIED', verifiedBy: 'Geo-Tech Lab' },
  ]);

  // Inspections Schedule
  const [inspections] = useState([
    { id: 'INSP-101', project: 'Green Valley Villa', inspector: 'Insp. Ramesh Rao', date: '2026-03-20', type: 'Pre-Sanction Site Verification', status: 'SCHEDULED' },
    { id: 'INSP-102', project: 'Apex Commercial Complex', inspector: 'Insp. S. K. Nair', date: '2026-03-22', type: 'Fire Safety Equipment Inspection', status: 'PENDING' },
  ]);

  const [selectedApp, setSelectedApp] = useState(null);
  const [sanctionForm, setSanctionForm] = useState({
    permitNumber: '',
    conditions: '',
    validityYears: '3',
  });

  const handleApprovePlan = (app) => {
    setSelectedApp(app);
    setSanctionForm({
      permitNumber: `GHMC-SANCTION-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      conditions: 'Adhere to approved setbacks; Rainwater harvesting mandatory; Construction allowed 08:00 to 18:00.',
      validityYears: '3',
    });
  };

  const handleConfirmSanction = (e) => {
    e.preventDefault();
    if (!selectedApp) return;

    setApplications((prev) =>
      prev.map((a) =>
        a.id === selectedApp.id
          ? {
              ...a,
              status: 'approved',
              permitNumber: sanctionForm.permitNumber,
              conditions: sanctionForm.conditions.split(';').map((s) => s.trim()).filter(Boolean),
            }
          : a
      )
    );

    setSuccessMsg(`Building Plan Sanction ${sanctionForm.permitNumber} successfully issued! Construction Work-Hold lifted.`);
    setSelectedApp(null);
  };

  const handleRejectPlan = (appId) => {
    const reason = window.prompt('Enter official grounds for rejection / correction request:');
    if (!reason) return;

    setApplications((prev) =>
      prev.map((a) => (a.id === appId ? { ...a, status: 'correction_requested', rejectionReason: reason } : a))
    );
    setSuccessMsg('Correction request issued to architect and project owner.');
  };

  const filteredApplications = applications.filter(
    (a) =>
      a.permitType.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.projectTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.applicantName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-800 font-sans flex flex-col md:flex-row w-full text-left">
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-slate-900 text-slate-300 shrink-0 border-r border-slate-800 flex flex-col justify-between">
        <div>
          {/* Header Branding */}
          <div className="p-5 border-b border-slate-800">
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 block">LumarQI Build360</span>
            <h2 className="text-base font-black text-white tracking-tight mt-0.5 flex items-center gap-2">
              <Landmark className="w-5 h-5 text-indigo-400" /> TOWN PLANNING DEPT
            </h2>
            <p className="text-[11px] text-slate-400 mt-1">Government Assistant / Statutory Clearance Authority</p>
          </div>

          {/* Navigation Items */}
          <nav className="p-3 space-y-1">
            {[
              { id: 'applications', label: 'Plan Sanctions Queue', icon: FileText, count: applications.filter((a) => a.status === 'under_review').length },
              { id: 'documents', label: 'Property & Title Verification', icon: FolderCheck },
              { id: 'fees', label: 'Statutory Fee Records', icon: Receipt },
              { id: 'inspections', label: 'Site Inspection Schedules', icon: CalendarDays },
              { id: 'oc-cc', label: 'Completion & OC Certs', icon: ShieldCheck },
              { id: 'checklist', label: 'Statutory Zoning Rules', icon: CheckSquare },
              { id: 'work-holds', label: 'Work-Hold & Construction NOC', icon: Landmark },
              { id: 'analytics', label: 'Clearance Analytics', icon: BarChart3 },
              { id: 'profile', label: 'Official Profile & Seal', icon: UserCheck },
            ].map((item) => {
              const IconComp = item.icon;
              const isActive = selectedTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSelectedTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                    isActive ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <IconComp size={16} className={isActive ? 'text-white' : 'text-slate-400'} />
                    <span>{item.label}</span>
                  </div>
                  {item.count > 0 && (
                    <span className="px-1.5 py-0.5 bg-amber-500 text-slate-950 font-black rounded-full text-[10px]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Footer */}
        <div className="p-4 border-t border-slate-800 flex items-center justify-between bg-slate-950/50">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-extrabold flex items-center justify-center text-xs shrink-0">
              {user?.name?.[0] || 'G'}
            </div>
            <div className="overflow-hidden text-xs">
              <span className="font-extrabold text-white block truncate">{user?.name || 'Shri K. V. Raman'}</span>
              <span className="text-[10px] text-indigo-300 block truncate">BBMP Town Planning Authority</span>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign Out"
            className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg transition cursor-pointer"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Top Header Banner */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 bg-indigo-50 text-indigo-700 font-extrabold rounded text-[10px] tracking-wider uppercase">
                STATUTORY COMPLIANCE &amp; MUNICIPAL CLEARANCE WORKSPACE
              </span>
              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-bold rounded text-[10px]">
                OFFICER VERIFIED
              </span>
            </div>
            <h1 className="text-xl font-black text-slate-900 mt-1">Government Approval Assistant Dashboard</h1>
            <p className="text-xs text-slate-500">
              Inspect building plan sanctions, zoning compliance reports, setback calculations, and issue statutory NOC permits.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
            <UserCheck className="w-4 h-4 text-indigo-600" />
            <div>
              <span className="block font-black text-slate-900">{user?.name || 'Shri K. V. Raman'}</span>
              <span className="block text-[10px] text-slate-400">Seal Reg #GOV-TPO-99201</span>
            </div>
          </div>
        </div>

        {/* Feedback Banners */}
        {successMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold flex justify-between items-center">
            <span>✓ {successMsg}</span>
            <button onClick={() => setSuccessMsg('')} className="text-emerald-500 hover:text-emerald-700 font-black cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* 1. APPLICATIONS QUEUE TAB */}
        {selectedTab === 'applications' && (
          <div className="space-y-6">
            {/* Search and Filters */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search applications, architects, or permits..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-semibold">Status Filter:</span>
                <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 font-bold rounded-lg border border-indigo-200">
                  All ({applications.length})
                </span>
                <span className="px-2.5 py-1 bg-amber-50 text-amber-700 font-bold rounded-lg border border-amber-200">
                  Under Review ({applications.filter((a) => a.status === 'under_review').length})
                </span>
              </div>
            </div>

            {/* Applications List */}
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Landmark className="w-5 h-5 text-indigo-600" /> Pending Municipal Plan Sanction Applications
              </h3>

              {filteredApplications.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                  No matching statutory applications found in the queue.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredApplications.map((app) => (
                    <div
                      key={app.id}
                      className="p-5 bg-slate-50 rounded-xl border border-slate-200 hover:border-indigo-200 transition-colors space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-200 pb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-black text-xs text-slate-900">{app.id}</span>
                            <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 font-extrabold rounded text-[10px]">
                              {app.permitType}
                            </span>
                            <span
                              className={`px-2 py-0.5 font-extrabold rounded text-[10px] ${
                                app.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : app.status === 'correction_requested'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {app.status.replace('_', ' ').toUpperCase()}
                            </span>
                          </div>
                          <h4 className="text-sm font-extrabold text-slate-900 mt-1">{app.projectTitle}</h4>
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" /> {app.location}
                          </p>
                        </div>

                        <div className="text-right text-xs">
                          <span className="text-slate-400 block text-[11px]">Submitted on {app.submissionDate}</span>
                          <span className="font-bold text-slate-700 block">Assessed Fee: {app.feeAmount} ({app.feeStatus.toUpperCase()})</span>
                        </div>
                      </div>

                      {/* Technical Details Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-white p-3 rounded-lg border border-slate-200">
                        <div>
                          <span className="text-slate-400 block text-[10px]">Architect / Applicant</span>
                          <span className="font-extrabold text-slate-900">{app.applicantName}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">FAR Ratio &amp; Coverage</span>
                          <span className="font-bold text-emerald-700">{app.farRatio}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[10px]">Mandatory Front Setback</span>
                          <span className="font-bold text-indigo-700">{app.setbackFront}</span>
                        </div>
                      </div>

                      {app.permitNumber && (
                        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs space-y-1">
                          <span className="font-extrabold text-emerald-900 block">✓ Issued Permit: {app.permitNumber}</span>
                          {app.conditions.map((cond, i) => (
                            <span key={i} className="text-emerald-700 block text-[11px]">• Condition: {cond}</span>
                          ))}
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="flex justify-end gap-2 pt-2">
                        <Button size="small" variant="primary" onClick={() => { setSelectedProjectWorkspace(app); setProjSubTab('overview'); }}>
                          Open Project Workspace
                        </Button>
                        {app.status !== 'approved' && (
                          <>
                            <Button size="small" variant="outline" onClick={() => handleRejectPlan(app.id)}>
                              Request Revision
                            </Button>
                            <Button size="small" variant="outline" onClick={() => handleApprovePlan(app)}>
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Issue Plan Sanction &amp; Permit
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* 14-Tab Dedicated Project Regulatory Workspace Modal */}
            {selectedProjectWorkspace && (
              <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
                <div className="bg-white rounded-2xl max-w-5xl w-full p-6 space-y-5 shadow-2xl border border-slate-200 my-8">
                  {/* Modal Header */}
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-base text-slate-900">{selectedProjectWorkspace.projectTitle}</span>
                        <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-800 font-extrabold rounded text-xs">
                          {selectedProjectWorkspace.projectCode || 'PRJ-2026-001'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Owner: <strong>{selectedProjectWorkspace.ownerName}</strong> • Architect: <strong>{selectedProjectWorkspace.applicantName}</strong>
                      </p>
                    </div>

                    <button onClick={() => setSelectedProjectWorkspace(null)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer">
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* 14 Project Sub-Tabs Navigation Strip */}
                  <div className="flex items-center gap-1 border-b border-slate-200 pb-2 overflow-x-auto text-xs font-bold no-scrollbar">
                    {[
                      ['overview', '1. Overview'],
                      ['prop-docs', '2. Property Documents'],
                      ['checklist', '3. Regulatory Checklist'],
                      ['cad-plans', '4. Architectural Plans'],
                      ['applications', '5. Applications'],
                      ['nocs', '6. NOCs'],
                      ['permits', '7. Permits'],
                      ['queries', '8. Queries'],
                      ['inspections', '9. Inspections'],
                      ['compliance', '10. Compliance'],
                      ['fees', '11. Fees'],
                      ['cc-oc', '12. CC & OC'],
                      ['handover', '13. Handover'],
                      ['history', '14. Activity History'],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setProjSubTab(id)}
                        className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition cursor-pointer ${
                          projSubTab === id ? 'bg-indigo-600 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Sub-Tab View Content */}
                  <div className="min-h-[240px] text-xs text-slate-700 space-y-3">
                    {projSubTab === 'overview' && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-center">
                          <div className="p-3 bg-blue-50 rounded-xl border border-blue-200">
                            <span className="text-slate-500 block">Applicable Approvals</span>
                            <span className="text-xl font-black text-slate-900">8 Approvals</span>
                          </div>
                          <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                            <span className="text-slate-500 block">Completed Clearances</span>
                            <span className="text-xl font-black text-emerald-900">5 Issued</span>
                          </div>
                          <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                            <span className="text-slate-500 block">Pending Clearances</span>
                            <span className="text-xl font-black text-amber-900">3 Pending</span>
                          </div>
                          <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-200">
                            <span className="text-slate-500 block">Regulatory Readiness</span>
                            <span className="text-xl font-black text-indigo-900">62.5%</span>
                          </div>
                        </div>

                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                          <span className="font-extrabold text-slate-900 block">Project Location &amp; Classification</span>
                          <p className="text-slate-600">{selectedProjectWorkspace.location}</p>
                          <p className="text-slate-500 text-[11px]">FAR: {selectedProjectWorkspace.farRatio} • Setback: {selectedProjectWorkspace.setbackFront}</p>
                        </div>
                      </div>
                    )}

                    {projSubTab === 'prop-docs' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Verified Property Ownership Documents</div>
                        <p className="text-slate-600">• Registered Sale Deed (Doc #2024-8891) — Verified</p>
                        <p className="text-slate-600">• Encumbrance Certificate (15-Year Form 15) — Verified</p>
                        <p className="text-slate-600">• BBMP A-Khata Certificate &amp; Tax Paid Receipt — Verified</p>
                      </div>
                    )}

                    {projSubTab === 'checklist' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Statutory Approval Checklist</div>
                        <p className="text-slate-600">✓ Property Documentation (Mandatory) — Satisfied</p>
                        <p className="text-slate-600">✓ Municipal Building Plan Sanction (Mandatory) — Under Review</p>
                        <p className="text-slate-600">✓ BWSSB Water Supply NOC (Mandatory) — Satisfied</p>
                      </div>
                    )}

                    {projSubTab === 'cad-plans' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Architectural &amp; Structural Blueprints</div>
                        <p className="text-slate-600">• CAD Site Layout Plan v1.2 (Signed by Ar. Rajesh Sharma)</p>
                        <p className="text-slate-600">• Structural Load Calculation &amp; Stability Certificate (Er. V. K. Patel)</p>
                      </div>
                    )}

                    {projSubTab === 'applications' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Submitted Government Applications</div>
                        <p className="text-slate-600">• App #{selectedProjectWorkspace.id} ({selectedProjectWorkspace.permitType}) — Submitted on {selectedProjectWorkspace.submissionDate}</p>
                      </div>
                    )}

                    {projSubTab === 'nocs' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Departmental NOC Clearances</div>
                        <p className="text-slate-600">• Fire Safety NOC #FIRE-2026-8812 — Approved</p>
                        <p className="text-slate-600">• Water Board NOC #BWSSB-2026-9912 — Approved</p>
                      </div>
                    )}

                    {projSubTab === 'permits' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Issued Permits &amp; Plan Sanctions</div>
                        <p className="text-slate-600">• Sanction #{selectedProjectWorkspace.permitNumber || 'GHMC-SANCTION-2026-9912'} (Valid 3 Years)</p>
                      </div>
                    )}

                    {projSubTab === 'queries' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Government Queries &amp; Objections</div>
                        <p className="text-slate-600">• Query #QRY-2026-01: Setback boundary clarification resolved on 2026-03-12.</p>
                      </div>
                    )}

                    {projSubTab === 'inspections' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Statutory Site Inspections</div>
                        <p className="text-slate-600">• Inspection #INSP-101 (Pre-Sanction Site Verification) — Passed</p>
                      </div>
                    )}

                    {projSubTab === 'compliance' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Construction Compliance &amp; Work-Hold</div>
                        <p className="text-emerald-700 font-bold">✓ Construction Work-Hold Lifted: Authorized to proceed with building framing.</p>
                      </div>
                    )}

                    {projSubTab === 'fees' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Statutory Fees &amp; Treasury Receipts</div>
                        <p className="text-slate-600">• Total Assessed Statutory Fees: {selectedProjectWorkspace.feeAmount} (Challan Paid)</p>
                      </div>
                    )}

                    {projSubTab === 'cc-oc' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Completion (CC) &amp; Occupancy Certificate (OC)</div>
                        <p className="text-slate-600">• Completion Certificate #CC-2026-9912 (Issued)</p>
                      </div>
                    )}

                    {projSubTab === 'handover' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-900">Final Regulatory Handover Dossier</div>
                        <p className="text-slate-600">• Complete 9-part statutory compliance handover package compiled for property owner.</p>
                      </div>
                    )}

                    {projSubTab === 'history' && (
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-[11px] text-slate-500">
                        <div className="font-bold text-slate-900 text-xs mb-1">Timestamped Activity History</div>
                        <p>[2026-03-10] Application APP-2026-001 submitted to Town Planning Dept.</p>
                        <p>[2026-03-12] Statutory fee ₹45,000 paid and receipt attached.</p>
                        <p>[2026-03-15] Pre-sanction site verification completed by Insp. Ramesh Rao.</p>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-3 border-t border-slate-200">
                    <Button variant="outline" onClick={() => setSelectedProjectWorkspace(null)}>
                      Close Workspace
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Approval Modal */}
            {selectedApp && (
              <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200">
                  <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-emerald-600" /> Issue Municipal Building Plan Sanction
                    </h3>
                    <button onClick={() => setSelectedApp(null)} className="text-slate-400 hover:text-slate-600">
                      ✕
                    </button>
                  </div>

                  <form onSubmit={handleConfirmSanction} className="space-y-4 text-xs">
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                      <span className="font-extrabold text-slate-900 block">{selectedApp.projectTitle}</span>
                      <span className="text-slate-500 block">{selectedApp.applicantName}</span>
                    </div>

                    <InputField
                      label="Official Permit / Sanction Code"
                      value={sanctionForm.permitNumber}
                      onChange={(e) => setSanctionForm({ ...sanctionForm, permitNumber: e.target.value })}
                    />

                    <InputField
                      label="Mandatory Permit Conditions (Semicolon Separated)"
                      value={sanctionForm.conditions}
                      onChange={(e) => setSanctionForm({ ...sanctionForm, conditions: e.target.value })}
                    />

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                      <Button variant="outline" type="button" onClick={() => setSelectedApp(null)}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary">
                        Sign &amp; Issue Official Sanction
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. PROPERTY DOCUMENTS VERIFICATION TAB */}
        {selectedTab === 'documents' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <FolderCheck className="w-5 h-5 text-indigo-600" /> Property Title &amp; Statutory Document Repository
            </h3>

            <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden text-xs">
              {documents.map((doc, idx) => (
                <div key={idx} className="p-4 flex justify-between items-center hover:bg-slate-50">
                  <div>
                    <span className="font-extrabold text-slate-900 block">{doc.title}</span>
                    <span className="text-slate-500 text-[11px]">{doc.type} • Verified by: {doc.verifiedBy}</span>
                  </div>
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-black rounded-lg text-[10px]">
                    ✓ {doc.status}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* 3. STATUTORY FEES TAB */}
        {selectedTab === 'fees' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-indigo-600" /> Statutory Fee Assessments &amp; Treasury Receipts
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-900 font-bold">
                  <tr>
                    <th className="p-3">Application Ref</th>
                    <th className="p-3">Permit Type</th>
                    <th className="p-3">Assessed Fee</th>
                    <th className="p-3">Payment Status</th>
                    <th className="p-3 text-right">Receipt Evidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applications.map((app) => (
                    <tr key={app.id} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-slate-900">{app.id}</td>
                      <td className="p-3">{app.permitType}</td>
                      <td className="p-3 font-bold text-slate-900">{app.feeAmount}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 font-bold rounded text-[11px] ${app.feeStatus === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {app.feeStatus.toUpperCase()}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <span className="text-blue-600 hover:underline cursor-pointer font-semibold">View Challan Receipt →</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* 4. SITE INSPECTION SCHEDULES TAB */}
        {selectedTab === 'inspections' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-indigo-600" /> Statutory Site Inspection Schedules
            </h3>

            <div className="space-y-3 text-xs">
              {inspections.map((insp) => (
                <div key={insp.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center">
                  <div>
                    <span className="font-black text-slate-900 text-xs block">{insp.id} • {insp.type}</span>
                    <span className="text-slate-500 text-[11px]">Project: {insp.project} • Assigned Inspector: {insp.inspector}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-slate-900 block">{insp.date}</span>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">{insp.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* 5. OCCUPANCY CERTIFICATE (OC/CC) TAB */}
        {selectedTab === 'oc-cc' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" /> Completion Certificate (CC) &amp; Occupancy Certificate (OC)
            </h3>

            <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3 text-xs">
              <div className="font-black text-emerald-900 text-sm">Official Occupancy Certificate Clearance</div>
              <p className="text-emerald-800 text-[11px]">
                Upon satisfactory site inspection and verification of as-built architectural CAD drawings, the statutory authority issues final Occupancy &amp; Completion Certificates allowing legal building occupancy.
              </p>
              <div className="flex justify-end">
                <Button size="small" variant="primary" onClick={() => setSuccessMsg('Occupancy Certificate OC-2026-9912 successfully issued!')}>
                  Issue Occupancy Certificate (OC)
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* 6. ZONING CHECKLIST TAB */}
        {selectedTab === 'checklist' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-indigo-600" /> Statutory Zoning &amp; Master Plan Verification Rules
            </h3>

            <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden text-xs">
              {[
                { rule: 'Master Plan Zoning Classification', requirement: 'Residential R1 / R2 Zone Permissible', status: 'COMPLIANT' },
                { rule: 'Maximum Permissible Floor Area Ratio (FAR)', requirement: 'FAR <= 2.25 based on road width >= 12m', status: 'COMPLIANT' },
                { rule: 'Setback Requirements (Front, Rear, Sides)', requirement: 'Front: 3.0m, Sides: 1.5m, Rear: 2.0m', status: 'COMPLIANT' },
                { rule: 'Height Restriction & Airport NOC', requirement: 'Building Height <= 15m; No AAI NOC required', status: 'COMPLIANT' },
                { rule: 'Rainwater Harvesting & Solar Water Tank', requirement: 'Mandatory for plot area >= 2400 sq.ft', status: 'VERIFIED' },
              ].map((item, idx) => (
                <div key={idx} className="p-4 flex justify-between items-center hover:bg-slate-50">
                  <div>
                    <span className="font-extrabold text-slate-900 block">{item.rule}</span>
                    <span className="text-slate-500 text-[11px]">{item.requirement}</span>
                  </div>
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-black rounded-lg text-[10px]">
                    ✓ {item.status}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* 7. WORK-HOLDS TAB */}
        {selectedTab === 'work-holds' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Landmark className="w-5 h-5 text-emerald-600" /> Construction Work-Hold Status &amp; Statutory Lift
            </h3>

            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Construction Activity Work-Hold Status: AUTHORIZED
              </div>
              <p className="text-emerald-800 text-[11px]">
                All mandatory municipal plan sanctions, water board NOCs, and environmental clearances are verified. The property owner and contractor are legally authorized to proceed with construction activities under approved blueprints.
              </p>
            </div>
          </Card>
        )}

        {/* 8. ANALYTICS TAB */}
        {selectedTab === 'analytics' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <Card className="p-4 bg-white border border-slate-200 rounded-2xl text-center space-y-1">
              <span className="text-slate-500 font-semibold block">Average Plan Approval Days</span>
              <span className="text-2xl font-black text-slate-900 block">14 Days</span>
              <span className="text-emerald-600 text-[11px]">↓ 3 days faster than SLA benchmark</span>
            </Card>
            <Card className="p-4 bg-white border border-slate-200 rounded-2xl text-center space-y-1">
              <span className="text-slate-500 font-semibold block">Total Permits Issued</span>
              <span className="text-2xl font-black text-indigo-600 block">45 Permits</span>
              <span className="text-slate-400 text-[11px]">Across BBMP &amp; GHMC Jurisdictions</span>
            </Card>
            <Card className="p-4 bg-white border border-slate-200 rounded-2xl text-center space-y-1">
              <span className="text-slate-500 font-semibold block">Compliance Success Rate</span>
              <span className="text-2xl font-black text-emerald-600 block">96%</span>
              <span className="text-emerald-600 text-[11px]">High statutory compliance accuracy</span>
            </Card>
          </div>
        )}

        {/* 9. OFFICIAL PROFILE TAB */}
        {selectedTab === 'profile' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-indigo-600" /> Official Officer Accreditation &amp; Seal Configuration
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="font-extrabold text-slate-900 block">Officer Identity &amp; Designation</span>
                <p><strong>Name:</strong> {user?.name || 'Shri K. V. Raman'}</p>
                <p><strong>Department:</strong> Town Planning &amp; Municipal Clearances Dept</p>
                <p><strong>Official Seal Code:</strong> GOV-TPO-99201</p>
                <p><strong>Jurisdiction Coverage:</strong> Bengaluru Urban, GHMC, DDA</p>
              </div>

              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 space-y-2">
                <span className="font-extrabold text-emerald-900 block">Verification &amp; Accreditation Status</span>
                <p className="text-emerald-800">✓ Official Government Authority Verified</p>
                <p className="text-emerald-800">✓ Digital Signature &amp; Stamp Active</p>
                <p className="text-emerald-800">✓ Authorized for Plan Sanctions &amp; Occupancy Certificates</p>
              </div>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}

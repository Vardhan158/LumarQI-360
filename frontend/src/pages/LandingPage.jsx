import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Building2, ShieldCheck, FileCheck, Layers, ArrowRight, CheckCircle2, Zap, Sparkles, HardHat, Landmark, CreditCard, Ruler, Compass, Hammer, Truck, Activity, CheckCircle, GitFork } from 'lucide-react';

const checkpoints = [
  { id: 'CP-01', title: 'Registration & Login', desc: 'Secure login, mobile OTP verification & role setup.', category: 'Onboarding' },
  { id: 'CP-02', title: 'Customer Profile & Brief', desc: 'Property brief definition, plot dimensions & owner identity setup.', category: 'Onboarding' },
  { id: 'CP-03', title: 'Requirements & Feasibility', desc: 'Land title deed verification, co-owner authorization & feasibility check.', category: 'Scope' },
  { id: 'CP-04', title: 'Architect Selection', desc: 'Architect credentials review, proposal comparison & engagement signoff.', category: 'Selection' },
  { id: 'CP-05', title: 'Contractor Selection', desc: 'General contractor bidding, rate comparison & construction contracts.', category: 'Selection' },
  { id: 'CP-06', title: 'Consultation & Planning', desc: 'Site survey, initial consultation appointments & planning alignment.', category: 'Planning' },
  { id: 'CP-07', title: '3D Design & Scope Lock', desc: 'Architectural CAD blueprints, technical design reviews & scope finalization.', category: 'Design' },
  { id: 'CP-08', title: 'Govt Approvals & Permits', desc: 'Municipal building plan approvals, NOC clearances & statutory work-holds.', category: 'Permits' },
  { id: 'CP-09', title: 'Budget & Cost Approval', desc: 'Bill of Quantities (itemized material/cost breakdown) & budget lock.', category: 'Commercial' },
  { id: 'CP-10', title: 'Material Procurement', desc: 'Material requisitions, purchase orders, quality substitution approvals & receipts.', category: 'Procurement' },
  { id: 'CP-11', title: 'Construction Monitoring', desc: 'Work breakdown activity schedule, daily site logs & milestone progress.', category: 'Execution' },
  { id: 'CP-12', title: 'Quality & Defect Control', desc: 'Independent inspection checklists, defect issue reporting & rectifications.', category: 'Quality' },
  { id: 'CP-13', title: 'Interior Design & Finish', desc: 'Room-by-room architectural specifications, finish selection & snagging.', category: 'Interior' },
  { id: 'CP-14', title: 'Payments & Reconciliation', desc: 'Milestone escrow billing, tax invoices, dispute holds & payment records.', category: 'Finance' },
  { id: 'CP-15', title: 'Completion & Handover', desc: 'Final occupancy certificates, property transfer & digital twin handover.', category: 'Handover' },
  { id: 'CP-16', title: 'Warranty & Support', desc: 'Post-handover warranty defect claims, engineering support & audit.', category: 'Warranty' },
];

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="w-full min-h-[calc(100vh-64px)] bg-slate-950 text-slate-100 font-[Poppins] flex flex-col selection:bg-blue-600 selection:text-white relative overflow-x-hidden">
      {/* Construction Blueprint Grid Pattern */}
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:3rem_3rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-40 pointer-events-none z-0"></div>

      {/* Background Decorative Glows */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[1100px] h-[500px] bg-gradient-to-b from-blue-600/25 via-indigo-600/10 to-transparent rounded-full blur-3xl opacity-80"></div>
        <div className="absolute top-1/3 -left-40 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-10 -right-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl"></div>
      </div>

      {/* Main Content Viewport */}
      <div className="relative z-10 flex-1 flex flex-col justify-between max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 gap-12 sm:gap-16">

        {/* Top Hero Section */}
        <section className="flex flex-col items-center text-center pt-6 sm:pt-10 max-w-5xl mx-auto space-y-6">
          {/* Construction Announcement Badge */}
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs sm:text-sm font-bold tracking-wide backdrop-blur-md shadow-xs">
            <HardHat size={16} className="text-amber-400" />
            <span>Enterprise Construction & Turnkey Project Platform</span>
            <span className="hidden sm:inline-block px-2 py-0.5 bg-blue-500/20 text-blue-300 text-[10px] uppercase rounded-md font-bold">Build360 v2.0</span>
          </div>

          {/* Main Construction Headline */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.15] max-w-4xl mx-auto">
            Turnkey Construction & <span className="bg-gradient-to-r from-blue-400 via-indigo-200 to-sky-400 bg-clip-text text-transparent">Digital Quality Control</span>
          </h1>

          {/* Subtitle */}
          <p className="text-sm sm:text-lg text-slate-300 max-w-2xl font-normal leading-relaxed">
            Architectural 3D blueprint review, municipal building permits, itemized budget tracking (BOQ), and independent site quality checks — all in one simple portal for property owners.
          </p>

          {/* Call to Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4 w-full sm:w-auto">
            <Button
              variant="primary"
              size="large"
              onClick={() => navigate('/login')}
              className="w-full sm:w-auto min-w-[200px] shadow-lg shadow-blue-600/30 text-base py-3.5"
            >
              <span className="flex items-center justify-center gap-2 font-bold">
                <span>Sign In to Portal</span>
                <ArrowRight size={18} />
              </span>
            </Button>
            <Button
              variant="outline"
              size="large"
              onClick={() => navigate('/register')}
              className="w-full sm:w-auto min-w-[200px] border-slate-700 text-slate-200 hover:bg-slate-900/80 hover:text-white text-base py-3.5"
            >
              Create Account
            </Button>
          </div>

          {/* Construction Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-8 pt-8 border-t border-slate-800/80 w-full text-left sm:text-center text-xs sm:text-sm">
            <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl sm:text-2xl font-black text-white flex items-center sm:justify-center gap-1">
                <Landmark size={20} className="text-blue-400 shrink-0" />
                <span>100%</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5">Government Permits</div>
            </div>
            <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl sm:text-2xl font-black text-white flex items-center sm:justify-center gap-1">
                <Ruler size={20} className="text-blue-400 shrink-0" />
                <span>Transparent</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5">Itemized BOQ Estimates</div>
            </div>
            <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl sm:text-2xl font-black text-white flex items-center sm:justify-center gap-1">
                <ShieldCheck size={20} className="text-emerald-400 shrink-0" />
                <span>Zero-Defect</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5">Verified Quality Checks</div>
            </div>
            <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl sm:text-2xl font-black text-white flex items-center sm:justify-center gap-1">
                <Building2 size={20} className="text-indigo-400 shrink-0" />
                <span>16 Steps</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5">Turnkey Project Journey</div>
            </div>
          </div>
        </section>

        {/* 16-Checkpoint Customer Journey Atlas Section */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold text-blue-400 uppercase tracking-wider mb-1">
                <GitFork size={16} />
                <span>Module Implementation Sequence</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">16-Checkpoint End-to-End Customer Journey Atlas</h2>
            </div>
            <span className="text-xs text-slate-400 max-w-sm text-right hidden md:block">
              Sequential module pipeline with parallel activity execution & cross-cutting governance services.
            </span>
          </div>

          {/* Cross-cutting banner */}
          <div className="p-4 bg-blue-950/40 border border-blue-800/60 rounded-xl text-xs text-blue-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Zap size={16} className="text-blue-400 shrink-0" />
              <span><strong>Cross-Cutting Functions:</strong> Payments, Quality Inspections, Municipal Approvals, System Notifications, and Document Vault operate continuously across all checkpoints.</span>
            </div>
            <span className="px-2.5 py-1 bg-blue-500/20 text-blue-300 font-bold rounded text-[10px] uppercase shrink-0">
              Parallel Execution Supported
            </span>
          </div>

          {/* 16 Checkpoints Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {checkpoints.map((cp) => (
              <div
                key={cp.id}
                className="p-4 bg-slate-900/70 rounded-xl border border-slate-800/90 hover:border-blue-500/60 transition-all duration-200 group flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2 py-0.5 bg-blue-500/20 text-blue-300 font-bold text-[10px] rounded uppercase tracking-wider">
                      {cp.id}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      {cp.category}
                    </span>
                  </div>
                  <h4 className="font-bold text-white text-xs group-hover:text-blue-400 transition-colors leading-snug">{cp.title}</h4>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{cp.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Live Construction BIM & Blueprint Showcase Card */}
        <section className="bg-slate-900/90 rounded-2xl border border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold border border-blue-500/30">
                <Compass size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-white leading-tight">Construction Lifecycle Execution & Quality Engine</h3>
                <p className="text-xs text-slate-400 mt-0.5">Autonomous compliance gates across civil engineering, architectural design & contractor billing</p>
              </div>
            </div>
            <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs font-bold rounded-lg flex items-center gap-1.5">
              <Activity size={14} className="animate-pulse" />
              <span>Engine Active</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between text-slate-400 font-medium">
                <span>3D Blueprints</span>
                <span className="text-emerald-400 font-bold">Approved</span>
              </div>
              <h4 className="font-bold text-white text-sm">Architectural & Structural Drawings</h4>
              <p className="text-slate-400 text-[11px]">Architectural floor plans, 3D design models, and electrical/plumbing layouts verified by licensed professionals.</p>
            </div>

            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between text-slate-400 font-medium">
                <span>Quality Checkpoints</span>
                <span className="text-emerald-400 font-bold">Verified</span>
              </div>
              <h4 className="font-bold text-white text-sm">Site Inspections & Defect Resolution</h4>
              <p className="text-slate-400 text-[11px]">Independent QA/QC site inspection checklists, concrete strength tests, and verified defect fixes.</p>
            </div>

            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between text-slate-400 font-medium">
                <span>Municipal Clearances</span>
                <span className="text-blue-400 font-bold">Approved</span>
              </div>
              <h4 className="font-bold text-white text-sm">Building Permits & Government Clearances</h4>
              <p className="text-slate-400 text-[11px]">Municipal building plan sanctions, environmental NOCs, and statutory safety certificates on record.</p>
            </div>
          </div>
        </section>

        {/* Role-Based Platform Governance Cards */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <Building2 size={20} className="text-blue-400" />
              <span>Multi-Role Construction Collaboration</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="p-5 bg-slate-900/60 rounded-xl border border-slate-800/80 space-y-2">
              <span className="px-2.5 py-0.5 bg-blue-500/20 text-blue-300 font-bold rounded text-[10px] uppercase">R01 • Property Owners</span>
              <h4 className="font-bold text-white text-sm">Scope & Project Control</h4>
              <p className="text-slate-400 leading-relaxed">Define property requirements, upload ownership evidence, approve scope versions & track overall budget.</p>
            </div>

            <div className="p-5 bg-slate-900/60 rounded-xl border border-slate-800/80 space-y-2">
              <span className="px-2.5 py-0.5 bg-amber-500/20 text-amber-300 font-bold rounded text-[10px] uppercase">R02 • Architects</span>
              <h4 className="font-bold text-white text-sm">Feasibility & Design</h4>
              <p className="text-slate-400 leading-relaxed">Conduct site surveys, record feasibility decisions, upload 3D design packages & issue structural sign-offs.</p>
            </div>

            <div className="p-5 bg-slate-900/60 rounded-xl border border-slate-800/80 space-y-2">
              <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 font-bold rounded text-[10px] uppercase">R03 • Contractors</span>
              <h4 className="font-bold text-white text-sm">Site Execution & Billing</h4>
              <p className="text-slate-400 leading-relaxed">Submit competitive bids, post daily site logs, track milestone progress & submit milestone billing invoices.</p>
            </div>

            <div className="p-5 bg-slate-900/60 rounded-xl border border-slate-800/80 space-y-2">
              <span className="px-2.5 py-0.5 bg-purple-500/20 text-purple-300 font-bold rounded text-[10px] uppercase">R04 • Admins & Regulators</span>
              <h4 className="font-bold text-white text-sm">Statutory Audit & Permitting</h4>
              <p className="text-slate-400 leading-relaxed">Enforce municipal work-holds, audit verification queues, manage platform credentials & issue permits.</p>
            </div>
          </div>
        </section>

        {/* Footer Bar */}
        <footer className="pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 font-medium">
          <div className="flex items-center gap-2">
            <Building2 size={16} className="text-blue-500" />
            <span>LumarQI Build360 Enterprise Construction Platform</span>
          </div>
          <div>© 2026 LumarQI Technologies Inc. • All Rights Reserved</div>
        </footer>

      </div>
    </div>
  );
}

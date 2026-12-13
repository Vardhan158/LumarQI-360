import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Footer } from '../components/Footer';
import { Building2, ShieldCheck, ArrowRight, CheckCircle2, Zap, HardHat, Landmark, Ruler, Compass, GitFork, Users, FileCheck } from 'lucide-react';

const projectPhases = [
  {
    phase: '01',
    title: 'Project Brief & Scope Lock',
    category: 'Onboarding & Scope',
    desc: 'Property requirements definition, plot dimension setup, land deed verification & architect feasibility gate.',
    steps: ['Account & Profile Setup', 'Title Deed Verification', 'Architect Feasibility Signoff'],
  },
  {
    phase: '02',
    title: 'Professional Team Selection',
    category: 'Selection & Bidding',
    desc: 'Compare licensed architect proposals, review general contractor bids & finalize legally binding contracts.',
    steps: ['Architect Directory & Offers', 'General Contractor Bidding', 'Engagement Contracts'],
  },
  {
    phase: '03',
    title: 'Design & Permit Clearances',
    category: 'Design & Permits',
    desc: 'Review 3D architectural CAD blueprints, conduct site surveys & secure municipal building plan approvals.',
    steps: ['Site Survey & Consultations', '3D Blueprint Approval', 'Government Permits'],
  },
  {
    phase: '04',
    title: 'Budget & Procurement',
    category: 'Commercial & Supplies',
    desc: 'Approve itemized Bill of Quantities (BOQ), manage material requisitions & track delivery receipts.',
    steps: ['BOQ Cost Approval', 'Material Requisitions', 'Supplier POs & Deliveries'],
  },
  {
    phase: '05',
    title: 'Site Execution & Quality Control',
    category: 'Execution & Quality',
    desc: 'Track daily site logs, monitor construction WBS schedule & enforce independent QA/QC defect checks.',
    steps: ['Daily Site Logs', 'S-Curve Schedule Tracking', 'Defect & NCR Inspections'],
  },
  {
    phase: '06',
    title: 'Interior, Handover & Warranty',
    category: 'Handover & Warranty',
    desc: 'Select room interior finishes, complete final 12-condition handover checklist & manage asset warranties.',
    steps: ['Interior Design Specs', 'Turnkey Property Handover', 'Post-Handover Support'],
  },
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
      <div className="relative z-10 flex-1 flex flex-col justify-between max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 gap-12 sm:gap-16 lg:gap-20">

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
            <div className="p-3.5 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl sm:text-2xl font-black text-white flex items-center sm:justify-center gap-1.5">
                <Landmark size={20} className="text-blue-400 shrink-0" />
                <span>Statutory</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5">Permit & Clearance Tracking</div>
            </div>
            <div className="p-3.5 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl sm:text-2xl font-black text-white flex items-center sm:justify-center gap-1.5">
                <Ruler size={20} className="text-blue-400 shrink-0" />
                <span>Transparent</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5">BOQ & Milestone Billing</div>
            </div>
            <div className="p-3.5 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl sm:text-2xl font-black text-white flex items-center sm:justify-center gap-1.5">
                <ShieldCheck size={20} className="text-emerald-400 shrink-0" />
                <span>QA / QC</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5">Site Quality Inspections</div>
            </div>
            <div className="p-3.5 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl sm:text-2xl font-black text-white flex items-center sm:justify-center gap-1.5">
                <Building2 size={20} className="text-indigo-400 shrink-0" />
                <span>End-to-End</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5">Turnkey Construction OS</div>
            </div>
          </div>
        </section>

        {/* Section 1: Turnkey Construction Process & Milestones */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center font-bold shrink-0 mt-0.5">
                <GitFork size={20} />
              </div>
              <div>
                <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block mb-0.5">Turnkey Project Sequence</span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Turnkey Construction Process & Milestones</h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">Structured 6-phase project lifecycle with parallel activity execution & statutory governance.</p>
              </div>
            </div>
            <span className="px-3 py-1 bg-blue-500/10 text-blue-300 border border-blue-500/20 text-xs font-bold rounded-lg shrink-0">
              6 Phases Integrated
            </span>
          </div>

          {/* Cross-cutting banner */}
          <div className="p-4 bg-blue-950/40 border border-blue-800/60 rounded-xl text-xs text-blue-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Zap size={16} className="text-blue-400 shrink-0" />
              <span><strong>Cross-Cutting Functions:</strong> Payments, Quality Inspections, Municipal Approvals, System Notifications, and Document Vault operate continuously across all construction stages.</span>
            </div>
            <span className="px-2.5 py-1 bg-blue-500/20 text-blue-300 font-bold rounded text-[10px] uppercase shrink-0">
              Parallel Execution
            </span>
          </div>

          {/* 6 Key Project Phases Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projectPhases.map((phase) => (
              <div
                key={phase.phase}
                className="p-6 bg-slate-900/80 rounded-2xl border border-slate-800 hover:border-blue-500/60 transition-all duration-200 group flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-8 h-8 rounded-xl bg-blue-600/20 text-blue-400 font-extrabold text-xs flex items-center justify-center border border-blue-500/30">
                      {phase.phase}
                    </span>
                    <span className="text-[10px] font-bold text-blue-300 uppercase tracking-wider px-2.5 py-1 bg-blue-500/10 rounded-md border border-blue-500/20">
                      {phase.category}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-white text-base group-hover:text-blue-400 transition-colors leading-snug">
                    {phase.title}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {phase.desc}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-800/80 space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Key Deliverables:</span>
                  {phase.steps.map((step, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-slate-300">
                      <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 2: Automated Construction Governance Controls */}
        <section className="p-6 sm:p-8 bg-slate-900/80 rounded-2xl border border-slate-800 shadow-2xl space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center font-bold shrink-0 mt-0.5">
                <Compass size={20} />
              </div>
              <div>
                <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block mb-0.5">Quality &amp; Compliance</span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Automated Construction Governance Controls</h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">Strict compliance rules across civil engineering, architectural design & contractor billing.</p>
              </div>
            </div>
            <span className="px-3 py-1 bg-blue-500/10 text-blue-300 border border-blue-500/20 text-xs font-bold rounded-lg shrink-0">
              Automated Gates
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <div className="p-5 bg-slate-950/60 rounded-xl border border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between text-slate-400 font-medium">
                <span className="text-blue-400 font-bold uppercase text-[10px] tracking-wider">Architectural CAD</span>
                <span className="px-2 py-0.5 bg-blue-500/10 text-blue-300 font-bold rounded text-[10px]">Licensed Sign-off</span>
              </div>
              <h4 className="font-bold text-white text-sm">Architectural & Structural Drawings</h4>
              <p className="text-slate-400 text-xs leading-relaxed">Architectural floor plans, 3D design models, and electrical/plumbing layouts require licensed professional sign-offs before scope lock.</p>
            </div>

            <div className="p-5 bg-slate-950/60 rounded-xl border border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between text-slate-400 font-medium">
                <span className="text-blue-400 font-bold uppercase text-[10px] tracking-wider">Independent QA / QC</span>
                <span className="px-2 py-0.5 bg-blue-500/10 text-blue-300 font-bold rounded text-[10px]">Site Audits</span>
              </div>
              <h4 className="font-bold text-white text-sm">Site Inspections & Defect Resolution</h4>
              <p className="text-slate-400 text-xs leading-relaxed">Independent QA/QC inspection checklists, concrete strength testing, and non-conformance report (NCR) verification required before payment release.</p>
            </div>

            <div className="p-5 bg-slate-950/60 rounded-xl border border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between text-slate-400 font-medium">
                <span className="text-blue-400 font-bold uppercase text-[10px] tracking-wider">Municipal Permitting</span>
                <span className="px-2 py-0.5 bg-blue-500/10 text-blue-300 font-bold rounded text-[10px]">Statutory Work-Holds</span>
              </div>
              <h4 className="font-bold text-white text-sm">Building Permits & Government Clearances</h4>
              <p className="text-slate-400 text-xs leading-relaxed">Automated municipal work-holds enforce building plan sanctions, environmental NOCs, and safety clearances before site execution.</p>
            </div>
          </div>
        </section>

        {/* Section 3: Role-Based Platform Governance */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center font-bold shrink-0 mt-0.5">
                <Users size={20} />
              </div>
              <div>
                <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block mb-0.5">Role-Based Access Control</span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">8-Role Integrated Construction Ecosystem</h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">Project-scoped authorization & cross-role collaboration defined by PRD role master.</p>
              </div>
            </div>
            <span className="px-3 py-1 bg-blue-500/10 text-blue-300 border border-blue-500/20 text-xs font-bold rounded-lg shrink-0">
              8 Roles Integrated
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
            <div className="p-5 bg-slate-900/80 rounded-2xl border border-slate-800 space-y-2.5">
              <span className="px-2.5 py-0.5 bg-blue-500/20 text-blue-300 font-bold rounded text-[10px] uppercase">R01 • Property Owners</span>
              <h4 className="font-bold text-white text-sm">Scope & Project Control</h4>
              <p className="text-slate-400 leading-relaxed">Define property requirements, upload ownership evidence, approve scope versions & track overall budget.</p>
            </div>

            <div className="p-5 bg-slate-900/80 rounded-2xl border border-slate-800 space-y-2.5">
              <span className="px-2.5 py-0.5 bg-amber-500/20 text-amber-300 font-bold rounded text-[10px] uppercase">R02 • Architects</span>
              <h4 className="font-bold text-white text-sm">Feasibility & Design</h4>
              <p className="text-slate-400 leading-relaxed">Conduct site surveys, record feasibility decisions, upload 3D design packages & issue structural sign-offs.</p>
            </div>

            <div className="p-5 bg-slate-900/80 rounded-2xl border border-slate-800 space-y-2.5">
              <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 font-bold rounded text-[10px] uppercase">R03 • Contractors</span>
              <h4 className="font-bold text-white text-sm">Site Execution & Billing</h4>
              <p className="text-slate-400 leading-relaxed">Submit competitive bids, post daily site logs, track milestone progress & submit milestone billing invoices.</p>
            </div>

            <div className="p-5 bg-slate-900/80 rounded-2xl border border-slate-800 space-y-2.5">
              <span className="px-2.5 py-0.5 bg-purple-500/20 text-purple-300 font-bold rounded text-[10px] uppercase">R04 • Platform Admins</span>
              <h4 className="font-bold text-white text-sm">Statutory Audit & Review</h4>
              <p className="text-slate-400 leading-relaxed">Audit ownership title deeds, review project briefs, resolve disputes & enforce platform governance.</p>
            </div>

            <div className="p-5 bg-slate-900/80 rounded-2xl border border-slate-800 space-y-2.5">
              <span className="px-2.5 py-0.5 bg-sky-500/20 text-sky-300 font-bold rounded text-[10px] uppercase">R05 • Govt Assistants</span>
              <h4 className="font-bold text-white text-sm">Permit Clearances</h4>
              <p className="text-slate-400 leading-relaxed">Facilitate municipal building plan sanctions, environmental NOCs & statutory work-hold clearances.</p>
            </div>

            <div className="p-5 bg-slate-900/80 rounded-2xl border border-slate-800 space-y-2.5">
              <span className="px-2.5 py-0.5 bg-rose-500/20 text-rose-300 font-bold rounded text-[10px] uppercase">R06 • Quality Inspectors</span>
              <h4 className="font-bold text-white text-sm">QA / QC Site Audits</h4>
              <p className="text-slate-400 leading-relaxed">Conduct structured site inspections, verify concrete strength, issue NCRs & certify quality compliance.</p>
            </div>

            <div className="p-5 bg-slate-900/80 rounded-2xl border border-slate-800 space-y-2.5">
              <span className="px-2.5 py-0.5 bg-teal-500/20 text-teal-300 font-bold rounded text-[10px] uppercase">R07 • Material Suppliers</span>
              <h4 className="font-bold text-white text-sm">Procurement & Delivery</h4>
              <p className="text-slate-400 leading-relaxed">Submit material unit quotes, process purchase orders & log verified site delivery receipts.</p>
            </div>

            <div className="p-5 bg-slate-900/80 rounded-2xl border border-slate-800 space-y-2.5">
              <span className="px-2.5 py-0.5 bg-indigo-500/20 text-indigo-300 font-bold rounded text-[10px] uppercase">R08 • Interior Designers</span>
              <h4 className="font-bold text-white text-sm">Interior Concepts & Fit-Out</h4>
              <p className="text-slate-400 leading-relaxed">Develop room-by-room interior specifications, 3D finish concepts & resolve snagging lists.</p>
            </div>
          </div>
        </section>

        {/* Enterprise Footer */}
        <Footer variant="dark" />

      </div>
    </div>
  );
}

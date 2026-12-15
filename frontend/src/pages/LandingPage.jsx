import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '../components/Button';
import { Footer } from '../components/Footer';
import { ProductVisualsPreview } from '../components/ProductVisualsPreview';
import { BookDemoModal } from '../components/BookDemoModal';
import { Building2, ShieldCheck, ArrowRight, CheckCircle2, Zap, HardHat, Landmark, Ruler, Compass, GitFork, Users, Award, Lock, FileText, TrendingUp, Check, FileCheck, Calendar, ArrowUpRight, Clock } from 'lucide-react';

const sixStageCustomerJourney = [
  {
    stage: '01',
    title: 'Plan Your Project',
    category: 'Brief & Scope',
    desc: 'Define plot dimensions, land title deeds, and initial architectural feasibility.',
    deliverables: ['Account & Profile Setup', 'Land Deed Verification', 'Architect Feasibility Check'],
  },
  {
    stage: '02',
    title: 'Find Professionals',
    category: 'Team Bidding',
    desc: 'Compare licensed architect proposals, contractor rate bids, and binding contracts.',
    deliverables: ['Architect Directory & Offers', 'Contractor Rate Comparison', 'Binding Engagement Contracts'],
  },
  {
    stage: '03',
    title: 'Design & Approvals',
    category: 'CAD & Permits',
    desc: 'Review 3D CAD blueprints, site surveys, and municipal building plan approvals.',
    deliverables: ['Site Survey & Consultations', '3D Blueprint Approvals', 'Government Building Permits'],
  },
  {
    stage: '04',
    title: 'Budget & Procurement',
    category: 'BOQ & Supplies',
    desc: 'Approve itemized BOQ budgets, material requisitions, and delivery receipts.',
    deliverables: ['Itemized BOQ Approval', 'Material Requisitions', 'Supplier POs & Delivery Receipts'],
  },
  {
    stage: '05',
    title: 'Construction & Quality',
    category: 'Site Logs & QA',
    desc: 'Track daily site progress logs, WBS schedules, and QA/QC inspection sign-offs.',
    deliverables: ['Daily Site Logs', 'S-Curve Schedule Tracking', 'Defect & NCR Inspections'],
  },
  {
    stage: '06',
    title: 'Handover & Warranty',
    category: 'Completion',
    desc: 'Select interior finishes, complete 12-point handover, and post-construction warranties.',
    deliverables: ['Interior Design Specs', 'Turnkey Property Handover', 'Post-Handover Support Claims'],
  },
];

const constructionTeamRoles = [
  {
    title: 'Property Owners',
    category: 'Project Owner',
    desc: 'Define requirements, land titles, scope baselines, and project budgets.',
    badgeStyle: 'bg-blue-500/10 text-blue-300 border-blue-500/30',
  },
  {
    title: 'Licensed Architects',
    category: 'Feasibility & Design',
    desc: 'Conduct site surveys, upload 3D design CAD packages, and issue structural sign-offs.',
    badgeStyle: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  },
  {
    title: 'General Contractors',
    category: 'Execution & Bidding',
    desc: 'Submit rate bids, post daily site logs, manage activity schedules, and invoice milestones.',
    badgeStyle: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  },
  {
    title: 'Project Reviewers & Compliance',
    category: 'Statutory Audit',
    desc: 'Audit title deeds, review project briefs, resolve disputes, and enforce platform compliance.',
    badgeStyle: 'bg-purple-500/10 text-purple-300 border-purple-500/30',
  },
  {
    title: 'Permit Consultants',
    category: 'Permit Clearances',
    desc: 'Facilitate municipal building plan sanctions, environmental NOCs, and permit clearances.',
    badgeStyle: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
  },
  {
    title: 'Quality Inspectors',
    category: 'QA / QC Site Audits',
    desc: 'Conduct site inspections, verify concrete strength, issue NCRs, and certify quality.',
    badgeStyle: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
  },
  {
    title: 'Material Suppliers',
    category: 'Procurement & POs',
    desc: 'Submit material unit quotations, process purchase orders, and log delivery receipts.',
    badgeStyle: 'bg-teal-500/10 text-teal-300 border-teal-500/30',
  },
  {
    title: 'Interior Designers',
    category: 'Concepts & Fit-Out',
    desc: 'Develop interior specifications, 3D finish concepts, and resolve snagging lists.',
    badgeStyle: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30',
  },
];

const caseStudies = [
  {
    title: 'G+2 Residential Luxury Villa Complex',
    metric: '18% BOQ Cost Savings',
    outcome: 'Saved ₹14.2 Lakhs via multi-supplier material rate bidding & BOQ reconciliation.',
    detail: '14 verified QA/QC concrete crushing & structural tie inspection logs completed with zero defect rejections.',
    badge: 'Residential Property Case Study',
  },
  {
    title: 'Turnkey Commercial Office Space Fit-Out',
    metric: '0 Days Permit Delay',
    outcome: 'Completed on-time with automated municipal work-hold tracking & statutory NOC clearances.',
    detail: 'All environmental NOCs & municipal building plan sanctions recorded in document vault.',
    badge: 'Commercial Property Case Study',
  },
  {
    title: 'Multi-State Architectural Studio Project',
    metric: '4-Day CAD Approval',
    outcome: 'Reduced CAD drawing revision cycle time from 3 weeks to 4 days via customer sign-off portals.',
    detail: 'Versioned 3D drawings with audit-backed structural engineer sign-offs.',
    badge: 'Architectural Firm Case Study',
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeRolePersona, setActiveRolePersona] = useState('client');
  const [showDemoModal, setShowDemoModal] = useState(false);

  useEffect(() => {
    if (location.search.includes('demo=true')) {
      setShowDemoModal(true);
    }
  }, [location.search]);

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

      {/* Centered Main Content Container (Max-Width ~1440px) */}
      <div className="relative z-10 flex-1 flex flex-col justify-between max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-12 sm:pb-16 lg:pb-20 gap-12 sm:gap-16 lg:gap-20">

        {/* Hero Section (2-Column Side-by-Side Grid - Preview Immediately Visible Above Fold) */}
        <section className="pt-2 sm:pt-4 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">

            {/* Left Column: Hero Text & Role Selector (6 Columns on desktop) */}
            <div className="lg:col-span-6 space-y-6 text-left">
              {/* Platform Badge */}
              <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs sm:text-sm font-bold tracking-wide backdrop-blur-md shadow-xs">
                <HardHat size={16} className="text-amber-400" />
                <span>Turnkey Construction Platform for Property Owners</span>
                <span className="hidden sm:inline-block px-2 py-0.5 bg-blue-500/20 text-blue-300 text-[10px] uppercase rounded-md font-bold">Build360 v2.0</span>
              </div>

              {/* Main Hero Headline */}
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.15]">
                From Your Vision to Your <span className="bg-gradient-to-r from-blue-400 via-indigo-200 to-sky-400 bg-clip-text text-transparent">Completed Property.</span>
              </h1>

              {/* Description */}
              <p className="text-sm sm:text-base text-slate-300 font-normal leading-relaxed">
                Plan your construction, connect with licensed professionals, manage your BOQ budget, and track every stage in one unified platform.
              </p>

              {/* Role Persona Audience Split Selector (Using Lucide Line Icons) */}
              <div className="space-y-3 pt-1">
                <div className="p-1.5 bg-slate-900/90 rounded-2xl border border-slate-800 flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setActiveRolePersona('client')}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl transition-all cursor-pointer ${
                      activeRolePersona === 'client' ? 'bg-blue-600 text-white font-bold shadow-xs' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    <Building2 size={15} />
                    <span>For Property Owners</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRolePersona('architect')}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl transition-all cursor-pointer ${
                      activeRolePersona === 'architect' ? 'bg-blue-600 text-white font-bold shadow-xs' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    <Compass size={15} />
                    <span>For Architects</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRolePersona('contractor')}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl transition-all cursor-pointer ${
                      activeRolePersona === 'contractor' ? 'bg-blue-600 text-white font-bold shadow-xs' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    <HardHat size={15} />
                    <span>For Contractors</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRolePersona('inspector')}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl transition-all cursor-pointer ${
                      activeRolePersona === 'inspector' ? 'bg-blue-600 text-white font-bold shadow-xs' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    <ShieldCheck size={15} />
                    <span>For Inspectors</span>
                  </button>
                </div>

                {/* Persona Value Statement */}
                <div className="p-3.5 bg-slate-900/60 rounded-xl border border-slate-800/80 text-xs text-slate-300 leading-relaxed font-normal">
                  {activeRolePersona === 'client' && (
                    <span><strong>Property Owner Workspace:</strong> Plan your construction, compare contractor bids, review 3D floor plans, approve BOQ line items, and track construction progress.</span>
                  )}
                  {activeRolePersona === 'architect' && (
                    <span><strong>Architect Studio Portal:</strong> Conduct site surveys, upload versioned 3D CAD blueprints, issue structural engineer sign-offs, and manage client reviews.</span>
                  )}
                  {activeRolePersona === 'contractor' && (
                    <span><strong>General Contractor Desk:</strong> Submit competitive rate proposals, post daily site progress logs, manage activity S-curves, and invoice milestones.</span>
                  )}
                  {activeRolePersona === 'inspector' && (
                    <span><strong>Quality Inspector Desk:</strong> Execute structured site QA/QC inspection checklists, verify concrete cube crushing tests, and log NCR reports.</span>
                  )}
                </div>
              </div>

              {/* Action Buttons (Removed Sign In from Hero to eliminate duplicate navbar CTAs) */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  variant="primary"
                  size="large"
                  onClick={() => navigate(`/register?role=${activeRolePersona}`)}
                  className="shadow-lg shadow-blue-600/30 text-sm py-3 px-6 font-bold"
                >
                  <span className="flex items-center gap-2">
                    <span>Start Your Project</span>
                    <ArrowRight size={16} />
                  </span>
                </Button>
                <button
                  type="button"
                  onClick={() => setShowDemoModal(true)}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 font-bold text-sm rounded-xl border border-blue-500/30 transition-all cursor-pointer shadow-xs"
                >
                  <Calendar size={16} className="text-blue-400" />
                  <span>Book a Demo</span>
                </button>
              </div>
            </div>

            {/* Right Column: Interactive Product Visual Preview (6 Columns on desktop) */}
            <div className="lg:col-span-6 w-full">
              <ProductVisualsPreview />
            </div>

          </div>

          {/* Real Outcome & Benchmark Results Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 pt-10 border-t border-slate-800/80 w-full mt-10 text-left sm:text-center text-xs sm:text-sm">
            <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl sm:text-2xl font-black text-emerald-400 flex items-center sm:justify-center gap-1.5">
                <TrendingUp size={20} className="text-emerald-400 shrink-0" />
                <span>18%</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5">BOQ Cost Savings Benchmark</div>
            </div>
            <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl sm:text-2xl font-black text-blue-400 flex items-center sm:justify-center gap-1.5">
                <Clock size={20} className="text-blue-400 shrink-0" />
                <span>0 Days</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5">Municipal Clearance Delay</div>
            </div>
            <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl sm:text-2xl font-black text-indigo-400 flex items-center sm:justify-center gap-1.5">
                <ShieldCheck size={20} className="text-indigo-400 shrink-0" />
                <span>100%</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5">QA/QC Audit Pass Rate</div>
            </div>
            <div className="p-4 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl sm:text-2xl font-black text-amber-400 flex items-center sm:justify-center gap-1.5">
                <FileText size={20} className="text-amber-400 shrink-0" />
                <span>4 Days</span>
              </div>
              <div className="text-slate-400 text-xs mt-0.5">CAD Blueprint Sign-Off Time</div>
            </div>
          </div>
        </section>

        {/* Enterprise Client Partners Bar */}
        <section className="p-6 bg-slate-900/60 rounded-2xl border border-slate-800 space-y-4">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider text-center block">
            Sample Enterprise Partner Workflows &amp; System Integrations
          </span>
          <div className="flex flex-wrap items-center justify-around gap-6 opacity-75 grayscale hover:grayscale-0 transition-all text-xs font-bold text-slate-300">
            <div className="flex items-center gap-2">
              <Building2 size={18} className="text-blue-400" />
              <span>Apex Real Estate Developers</span>
            </div>
            <div className="flex items-center gap-2">
              <Compass size={18} className="text-indigo-400" />
              <span>Zenith Architecture Studios</span>
            </div>
            <div className="flex items-center gap-2">
              <HardHat size={18} className="text-amber-400" />
              <span>Horizon Civil Infra</span>
            </div>
            <div className="flex items-center gap-2">
              <FileCheck size={18} className="text-emerald-400" />
              <span>Blueprint Design Council</span>
            </div>
          </div>
        </section>

        {/* SECTION 1: Six-Stage Customer Journey */}
        <section id="process" className="p-6 sm:p-8 bg-slate-900/90 rounded-3xl border border-slate-800 space-y-8 scroll-mt-24">
          <div className="border-b border-slate-800 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center font-bold shrink-0 mt-0.5">
                <GitFork size={20} />
              </div>
              <div>
                <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block mb-0.5">Customer Journey</span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Simple Six-Stage Customer Journey</h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">Guided end-to-end property owner workflow from initial brief to post-construction warranty.</p>
              </div>
            </div>
          </div>

          {/* Essential Services Banner */}
          <div className="p-4 bg-blue-950/60 border border-blue-800/80 rounded-2xl text-xs text-blue-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Zap size={16} className="text-blue-400 shrink-0" />
              <span><strong>Essential Services:</strong> Payments, Quality Inspections, Municipal Approvals, System Notifications, and Document Vault operate continuously across all stages.</span>
            </div>
            <span className="px-2.5 py-1 bg-blue-500/20 text-blue-300 font-bold rounded text-[10px] uppercase shrink-0">
              Integrated Services
            </span>
          </div>

          {/* 6 Connected Stage Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 relative">
            {sixStageCustomerJourney.map((stage) => (
              <div
                key={stage.stage}
                className="p-6 bg-slate-950/80 rounded-2xl border border-slate-800/90 hover:border-blue-500/60 transition-all duration-200 group flex flex-col justify-between gap-4 relative overflow-hidden"
              >
                {/* Top Number & Badge Row */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-black text-sm flex items-center justify-center shadow-md shadow-blue-600/20">
                      {stage.stage}
                    </span>
                    <span className="text-[10px] font-bold text-blue-300 uppercase tracking-wider px-2.5 py-1 bg-blue-500/10 rounded-md border border-blue-500/20">
                      {stage.category}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-white text-base sm:text-lg group-hover:text-blue-400 transition-colors leading-snug">
                    {stage.title}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal">
                    {stage.desc}
                  </p>
                </div>

                {/* Key Deliverables List */}
                <div className="pt-3 border-t border-slate-800/80 space-y-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Key Deliverables:</span>
                  {stage.deliverables.map((item, dIdx) => (
                    <div key={dIdx} className="flex items-center gap-2 text-xs sm:text-sm text-slate-300">
                      <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 2: Verified Case Studies */}
        <section className="space-y-6">
          <div className="border-b border-slate-800/80 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center font-bold shrink-0 mt-0.5">
                <Award size={20} />
              </div>
              <div>
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block mb-0.5">Benchmark Case Studies</span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Benchmark Construction Case Studies</h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">Illustrative performance benchmarks delivered across residential &amp; commercial project scenarios.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            {/* Left Main Featured Case Study (With Real Project Photo Showcase) */}
            <div className="lg:col-span-7 p-6 sm:p-8 bg-gradient-to-br from-slate-900 via-slate-900/90 to-blue-950/40 rounded-3xl border border-blue-900/50 space-y-6 flex flex-col justify-between shadow-xl">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 font-extrabold text-xs uppercase tracking-wider rounded-lg border border-emerald-500/30">
                    {caseStudies[0].metric}
                  </span>
                  <span className="text-xs font-bold text-blue-300">{caseStudies[0].badge}</span>
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-white leading-snug">
                  {caseStudies[0].title}
                </h3>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal">
                  {caseStudies[0].outcome}
                </p>
              </div>

              {/* Project Photo Showcase */}
              <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden relative group">
                <img
                  src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&auto=format&fit=crop&q=80"
                  alt="Luxury Residential Villa Construction Project"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent flex items-end p-3">
                  <span className="px-2.5 py-1 bg-slate-900/90 text-emerald-400 font-bold text-xs rounded border border-emerald-500/30 flex items-center gap-1.5">
                    <ShieldCheck size={14} /> 14/14 QA/QC Site Inspection Audits Passed
                  </span>
                </div>
              </div>

              <div className="p-4 bg-slate-950/70 rounded-2xl border border-slate-800 space-y-2">
                <span className="font-bold text-white text-xs flex items-center gap-1.5">
                  <ShieldCheck size={16} className="text-emerald-400" />
                  <span>Quality &amp; Inspection Audit Result:</span>
                </span>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{caseStudies[0].detail}</p>
              </div>
            </div>

            {/* Right Stacked Secondary Case Studies */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              {caseStudies.slice(1).map((cs, idx) => (
                <div key={idx} className="p-6 bg-slate-900/80 rounded-3xl border border-slate-800 space-y-3 flex flex-col justify-between flex-1">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider px-2.5 py-1 bg-emerald-500/10 rounded-md border border-emerald-500/20">
                        {cs.metric}
                      </span>
                      <span className="text-[10px] text-slate-400">{cs.badge}</span>
                    </div>
                    <h4 className="font-extrabold text-white text-base leading-snug">{cs.title}</h4>
                    <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal">{cs.outcome}</p>
                  </div>
                  <div className="pt-3 border-t border-slate-800/80 text-xs text-slate-400 space-y-1">
                    <span className="font-bold text-slate-300 block">Quality Result:</span>
                    <p className="leading-normal text-xs sm:text-sm">{cs.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 3: Automated Construction Governance Controls */}
        <section id="quality" className="p-6 sm:p-8 bg-slate-950 rounded-3xl border border-blue-900/40 shadow-2xl space-y-8 scroll-mt-24">
          <div className="border-b border-slate-800/80 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center font-bold shrink-0 mt-0.5">
                <Compass size={20} />
              </div>
              <div>
                <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block mb-0.5">Quality &amp; Compliance</span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Automated Construction Governance Controls</h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">Strict compliance rules across civil engineering, architectural design &amp; contractor billing.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 bg-slate-900/90 rounded-2xl border border-blue-900/60 space-y-3">
              <div className="flex items-center justify-between text-slate-400 font-medium">
                <span className="text-blue-400 font-bold uppercase text-[10px] tracking-wider">Architectural CAD</span>
                <span className="px-2.5 py-1 bg-blue-500/10 text-blue-300 font-bold rounded text-[10px] border border-blue-500/20">Licensed Sign-off</span>
              </div>
              <h4 className="font-bold text-white text-base sm:text-lg">Architectural &amp; Structural Drawings</h4>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal">Architectural floor plans and 3D CAD design models require licensed professional sign-offs before scope lock.</p>
            </div>

            <div className="p-6 bg-slate-900/90 rounded-2xl border border-emerald-900/60 space-y-3">
              <div className="flex items-center justify-between text-slate-400 font-medium">
                <span className="text-emerald-400 font-bold uppercase text-[10px] tracking-wider">Independent QA / QC</span>
                <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-300 font-bold rounded text-[10px] border border-emerald-500/20">Site Audits</span>
              </div>
              <h4 className="font-bold text-white text-base sm:text-lg">Site Inspections &amp; Defect Resolution</h4>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal">Independent QA/QC site inspection checklists and concrete strength verification required before payment release.</p>
            </div>

            <div className="p-6 bg-slate-900/90 rounded-2xl border border-sky-900/60 space-y-3">
              <div className="flex items-center justify-between text-slate-400 font-medium">
                <span className="text-sky-400 font-bold uppercase text-[10px] tracking-wider">Municipal Permitting</span>
                <span className="px-2.5 py-1 bg-sky-500/10 text-sky-300 font-bold rounded text-[10px] border border-sky-500/20">Statutory Work-Holds</span>
              </div>
              <h4 className="font-bold text-white text-base sm:text-lg">Building Permits &amp; Government Clearances</h4>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal">Automated municipal work-holds enforce plan sanctions, environmental NOCs, and safety clearances.</p>
            </div>
          </div>
        </section>

        {/* SECTION 4: Meet Your Construction Team */}
        <section id="team" className="p-6 sm:p-8 bg-slate-900/70 rounded-3xl border border-slate-800 space-y-6 scroll-mt-24">
          <div className="border-b border-slate-800/80 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center font-bold shrink-0 mt-0.5">
                <Users size={20} />
              </div>
              <div>
                <span className="text-xs font-bold text-blue-400 uppercase tracking-wider block mb-0.5">Multi-Role Collaboration</span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Meet Your Construction Team</h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">Cross-role collaboration across licensed professionals and statutory project members.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {constructionTeamRoles.map((role, idx) => (
              <div key={idx} className="p-6 bg-slate-950/80 rounded-2xl border border-slate-800 flex flex-col justify-between hover:border-slate-700 transition-colors">
                <div>
                  <span className={`px-2.5 py-1 font-bold rounded text-[10px] uppercase border inline-block mb-3 ${role.badgeStyle}`}>
                    {role.category}
                  </span>
                  <h4 className="font-bold text-white text-base mb-2">{role.title}</h4>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal">{role.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 5: Final Call-To-Action Banner Before Footer */}
        <section className="p-8 sm:p-12 bg-gradient-to-r from-blue-950/80 via-slate-900 to-indigo-950/80 rounded-3xl border border-blue-600/40 text-center space-y-6 relative overflow-hidden shadow-2xl">
          <div className="absolute -top-24 -right-24 w-80 h-80 bg-blue-600/20 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none"></div>

          <div className="max-w-3xl mx-auto space-y-4 relative z-10">
            <span className="px-3.5 py-1 bg-blue-500/10 text-blue-300 font-extrabold text-xs uppercase tracking-wider rounded-full border border-blue-500/30 inline-block">
              Start Building Today
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight">
              Ready to Turn Your Construction Vision into a <span className="bg-gradient-to-r from-blue-400 via-indigo-200 to-sky-400 bg-clip-text text-transparent">Completed Property?</span>
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto leading-relaxed">
              Join property owners, licensed architects, and general contractors managing turnkey construction projects with 100% financial transparency and quality compliance.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2 relative z-10">
            <Button
              variant="primary"
              size="large"
              onClick={() => navigate(`/register?role=${activeRolePersona}`)}
              className="w-full sm:w-auto min-w-[200px] shadow-lg shadow-blue-600/30 text-base py-3.5 font-bold"
            >
              <span className="flex items-center justify-center gap-2">
                <span>Start Your Project Now</span>
                <ArrowRight size={18} />
              </span>
            </Button>
            <button
              type="button"
              onClick={() => setShowDemoModal(true)}
              className="w-full sm:w-auto min-w-[200px] inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 font-bold text-base rounded-xl border border-blue-500/30 transition-all cursor-pointer shadow-xs"
            >
              <Calendar size={18} className="text-blue-400" />
              <span>Book an Enterprise Demo</span>
            </button>
          </div>
        </section>

      </div>

      {/* Full-Width Enterprise Footer Flush With Bottom */}
      <Footer variant="dark" />

      {/* Book a Demo Interactive Enterprise Modal */}
      <BookDemoModal isOpen={showDemoModal} onClose={() => setShowDemoModal(false)} />
    </div>
  );
}

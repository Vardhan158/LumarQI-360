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
    badgeStyle: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    title: 'Licensed Architects',
    category: 'Feasibility & Design',
    desc: 'Conduct site surveys, upload 3D design CAD packages, and issue structural sign-offs.',
    badgeStyle: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    title: 'General Contractors',
    category: 'Execution & Bidding',
    desc: 'Submit rate bids, post daily site logs, manage activity schedules, and invoice milestones.',
    badgeStyle: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    title: 'Project Reviewers & Compliance',
    category: 'Statutory Audit',
    desc: 'Audit title deeds, review project briefs, resolve disputes, and enforce platform compliance.',
    badgeStyle: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  {
    title: 'Permit Consultants',
    category: 'Permit Clearances',
    desc: 'Facilitate municipal building plan sanctions, environmental NOCs, and permit clearances.',
    badgeStyle: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  {
    title: 'Quality Inspectors',
    category: 'QA / QC Site Audits',
    desc: 'Conduct site inspections, verify concrete strength, issue NCRs, and certify quality.',
    badgeStyle: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  {
    title: 'Material Suppliers',
    category: 'Procurement & POs',
    desc: 'Submit material unit quotations, process purchase orders, and log delivery receipts.',
    badgeStyle: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  {
    title: 'Interior Designers',
    category: 'Concepts & Fit-Out',
    desc: 'Develop interior specifications, 3D finish concepts, and resolve snagging lists.',
    badgeStyle: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
];

const caseStudies = [
  {
    title: 'G+2 Residential Luxury Villa Complex',
    metric: '18% BOQ Cost Savings',
    outcome: 'Saved ₹14.2 Lakhs via multi-supplier material rate bidding & BOQ reconciliation.',
    detail: '14 verified QA/QC concrete crushing & structural tie inspection logs completed with zero defect rejections.',
    badge: 'Residential Property Case Study',
    image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&auto=format&fit=crop&q=80',
  },
  {
    title: 'Turnkey Commercial Office Space Fit-Out',
    metric: '0 Days Permit Delay',
    outcome: 'Completed on-time with automated municipal work-hold tracking & statutory NOC clearances.',
    detail: 'All environmental NOCs & municipal building plan sanctions recorded in document vault.',
    badge: 'Commercial Property Case Study',
    image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=600&auto=format&fit=crop&q=80',
  },
  {
    title: 'Multi-State Architectural Studio Project',
    metric: '4-Day CAD Approval',
    outcome: 'Reduced CAD drawing revision cycle time from 3 weeks to 4 days via customer sign-off portals.',
    detail: 'Versioned 3D drawings with audit-backed structural engineer sign-offs.',
    badge: 'Architectural Firm Case Study',
    image: 'https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=600&auto=format&fit=crop&q=80',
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
    <div className="w-full min-h-[calc(100vh-64px)] bg-white text-slate-900 font-[Poppins] flex flex-col selection:bg-blue-600 selection:text-white relative overflow-x-hidden">

      {/* BAND 1: HERO SECTION (Full-Width White Background Band) */}
      <section className="w-full bg-white py-8 sm:py-12 border-b border-slate-100">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">

            {/* Left Column: Hero Text & Role Selector */}
            <div className="lg:col-span-6 space-y-6 text-left">
              {/* Construction Orange Accent Badge */}
              <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-orange-50 border border-orange-200 text-orange-700 text-xs sm:text-sm font-bold tracking-wide shadow-xs">
                <HardHat size={16} className="text-orange-600" />
                <span>Turnkey Construction Platform for Property Owners</span>
                <span className="hidden sm:inline-block px-2 py-0.5 bg-orange-100 text-orange-800 text-[10px] uppercase rounded-md font-bold">Build360 v2.0</span>
              </div>

              {/* Main Hero Headline */}
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.15]">
                From Your Vision to Your <span className="bg-gradient-to-r from-blue-700 via-indigo-600 to-sky-700 bg-clip-text text-transparent">Completed Property.</span>
              </h1>

              {/* Description Subtitle (Widened to 720px for clean typography without widows) */}
              <p className="text-sm sm:text-base text-slate-600 font-normal leading-relaxed max-w-[720px]">
                Plan your construction, connect with licensed professionals, manage your BOQ budget, and track every stage in one unified platform.
              </p>

              {/* Role Persona Audience Split Selector */}
              <div className="space-y-3 pt-1">
                <div className="p-1.5 bg-slate-100 rounded-2xl border border-slate-200 flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setActiveRolePersona('client')}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                      activeRolePersona === 'client' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                  >
                    <Building2 size={15} />
                    <span>For Property Owners</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRolePersona('architect')}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                      activeRolePersona === 'architect' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                  >
                    <Compass size={15} />
                    <span>For Architects</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRolePersona('contractor')}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                      activeRolePersona === 'contractor' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                  >
                    <HardHat size={15} />
                    <span>For Contractors</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveRolePersona('inspector')}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                      activeRolePersona === 'inspector' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                  >
                    <ShieldCheck size={15} />
                    <span>For Inspectors</span>
                  </button>
                </div>

                {/* Persona Value Statement */}
                <div className="p-3.5 bg-blue-50/70 rounded-xl border border-blue-200 text-xs text-slate-700 leading-relaxed font-normal max-w-[720px]">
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

              {/* Hero Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  variant="primary"
                  size="large"
                  onClick={() => navigate(`/register?role=${activeRolePersona}`)}
                  className="shadow-md shadow-blue-600/20 text-sm py-3 px-6 font-bold bg-blue-700 hover:bg-blue-800"
                >
                  <span className="flex items-center gap-2">
                    <span>Start Your Project</span>
                    <ArrowRight size={16} />
                  </span>
                </Button>
                <button
                  type="button"
                  onClick={() => setShowDemoModal(true)}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-sm rounded-xl border border-blue-200 transition-all cursor-pointer shadow-xs"
                >
                  <Calendar size={16} className="text-blue-700" />
                  <span>Book a Demo</span>
                </button>
              </div>
            </div>

            {/* Right Column: Interactive Light Product Visual Preview */}
            <div className="lg:col-span-6 w-full">
              <ProductVisualsPreview />
            </div>

          </div>
        </div>
      </section>

      {/* BAND 2: SAMPLE PROJECT BENCHMARK METRICS (Full-Width #F6F7F9 Alternating Band) */}
      <section className="w-full bg-[#F6F7F9] py-10 border-b border-slate-200">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider text-center block">
            Sample Project Benchmark Metrics
          </span>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 text-left sm:text-center text-xs sm:text-sm">
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
              <div className="text-xl sm:text-2xl font-black text-emerald-700 flex items-center sm:justify-center gap-1.5">
                <TrendingUp size={20} className="text-emerald-700 shrink-0" />
                <span>18%</span>
              </div>
              <div className="text-slate-600 text-xs mt-0.5 font-medium">BOQ Cost Savings Benchmark</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
              <div className="text-xl sm:text-2xl font-black text-blue-700 flex items-center sm:justify-center gap-1.5">
                <Clock size={20} className="text-blue-700 shrink-0" />
                <span>0 Days</span>
              </div>
              <div className="text-slate-600 text-xs mt-0.5 font-medium">Municipal Clearance Delay</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
              <div className="text-xl sm:text-2xl font-black text-indigo-700 flex items-center sm:justify-center gap-1.5">
                <ShieldCheck size={20} className="text-indigo-700 shrink-0" />
                <span>100%</span>
              </div>
              <div className="text-slate-600 text-xs mt-0.5 font-medium">QA/QC Audit Pass Rate</div>
            </div>
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
              <div className="text-xl sm:text-2xl font-black text-amber-700 flex items-center sm:justify-center gap-1.5">
                <FileText size={20} className="text-amber-700 shrink-0" />
                <span>4 Days</span>
              </div>
              <div className="text-slate-600 text-xs mt-0.5 font-medium">CAD Blueprint Sign-Off Time</div>
            </div>
          </div>
        </div>
      </section>

      {/* BAND 3: SECTION 1: Six-Stage Customer Journey (Full-Width White Band) */}
      <section id="process" className="w-full bg-white py-12 sm:py-16 border-b border-slate-100 scroll-mt-16">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="border-b border-slate-200 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center font-bold shrink-0 mt-0.5">
                <GitFork size={20} />
              </div>
              <div>
                <span className="text-xs font-bold text-blue-700 uppercase tracking-wider block mb-0.5">Customer Journey</span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">Simple Six-Stage Customer Journey</h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-[720px]">Guided end-to-end property owner workflow from initial brief to post-construction warranty.</p>
              </div>
            </div>
          </div>

          {/* Essential Services Banner */}
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl text-xs text-blue-900 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2">
              <Zap size={16} className="text-blue-700 shrink-0" />
              <span><strong>Essential Services:</strong> Payments, Quality Inspections, Municipal Approvals, System Notifications, and Document Vault operate continuously across all stages.</span>
            </div>
            <span className="px-2.5 py-1 bg-blue-100 text-blue-800 font-bold rounded text-[10px] uppercase shrink-0">
              Integrated Services
            </span>
          </div>

          {/* 6 Connected Stage Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sixStageCustomerJourney.map((stage) => (
              <div
                key={stage.stage}
                className="p-6 bg-[#F6F7F9] rounded-2xl border border-slate-200 shadow-sm hover:border-blue-500/50 transition-all duration-200 group flex flex-col justify-between gap-4"
              >
                {/* Top Number & Badge Row */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-700 to-indigo-700 text-white font-black text-sm flex items-center justify-center shadow-xs">
                      {stage.stage}
                    </span>
                    <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider px-2.5 py-1 bg-blue-50 rounded-md border border-blue-200">
                      {stage.category}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-slate-900 text-base sm:text-lg group-hover:text-blue-700 transition-colors leading-snug">
                    {stage.title}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">
                    {stage.desc}
                  </p>
                </div>

                {/* Key Deliverables List */}
                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Key Deliverables:</span>
                  {stage.deliverables.map((item, dIdx) => (
                    <div key={dIdx} className="flex items-center gap-2 text-xs sm:text-sm text-slate-700">
                      <CheckCircle2 size={14} className="text-emerald-700 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BAND 4: SECTION 2: Benchmark Case Studies (Full-Width #F6F7F9 Alternating Band) */}
      <section className="w-full bg-[#F6F7F9] py-12 sm:py-16 border-b border-slate-200">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="border-b border-slate-200 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-bold shrink-0 mt-0.5">
                <Award size={20} />
              </div>
              <div>
                <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider block mb-0.5">Benchmark Case Studies</span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">Benchmark Construction Case Studies</h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-[720px]">Illustrative performance benchmarks delivered across residential &amp; commercial project scenarios.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            {/* Left Main Featured Case Study (With Real Villa Photo Showcase) */}
            <div className="lg:col-span-7 p-6 sm:p-8 bg-white rounded-3xl border border-slate-200 space-y-6 flex flex-col justify-between shadow-sm">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-3 py-1 bg-emerald-100 text-emerald-800 font-extrabold text-xs uppercase tracking-wider rounded-lg border border-emerald-300">
                    {caseStudies[0].metric}
                  </span>
                  <span className="text-xs font-bold text-blue-700">{caseStudies[0].badge}</span>
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                  {caseStudies[0].title}
                </h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">
                  {caseStudies[0].outcome}
                </p>
              </div>

              {/* Project Photo Showcase 1 */}
              <div className="w-full h-44 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden relative group">
                <img
                  src={caseStudies[0].image}
                  alt="Luxury Residential Villa Construction Project"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-slate-900/10 to-transparent flex items-end p-3">
                  <span className="px-2.5 py-1 bg-white/95 text-emerald-800 font-bold text-xs rounded border border-emerald-300 flex items-center gap-1.5 shadow-xs">
                    <ShieldCheck size={14} className="text-emerald-700" /> 14/14 QA/QC Site Inspection Audits Passed
                  </span>
                </div>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                  <ShieldCheck size={16} className="text-emerald-700" />
                  <span>Quality &amp; Inspection Audit Result:</span>
                </span>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{caseStudies[0].detail}</p>
              </div>
            </div>

            {/* Right Stacked Secondary Case Studies (With Real Construction Photos) */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              {caseStudies.slice(1).map((cs, idx) => (
                <div key={idx} className="p-6 bg-white rounded-3xl border border-slate-200 space-y-4 flex flex-col justify-between flex-1 shadow-sm">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider px-2.5 py-1 bg-emerald-100 rounded-md border border-emerald-300">
                        {cs.metric}
                      </span>
                      <span className="text-[10px] text-slate-500">{cs.badge}</span>
                    </div>
                    <h4 className="font-extrabold text-slate-900 text-base leading-snug">{cs.title}</h4>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">{cs.outcome}</p>
                  </div>

                  {/* Project Real Photo 2 & 3 */}
                  <div className="w-full h-32 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src={cs.image}
                      alt={cs.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                    <span className="font-bold text-slate-800 block">Quality Result:</span>
                    <p className="leading-normal text-xs sm:text-sm">{cs.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* BAND 5: SECTION 3: Automated Construction Governance Controls (Full-Width White Band) */}
      <section id="quality" className="w-full bg-white py-12 sm:py-16 border-b border-slate-100 scroll-mt-16">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="border-b border-slate-200 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center font-bold shrink-0 mt-0.5">
                <Compass size={20} />
              </div>
              <div>
                <span className="text-xs font-bold text-blue-700 uppercase tracking-wider block mb-0.5">Quality &amp; Compliance</span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">Automated Construction Governance Controls</h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-[720px]">Strict compliance rules across civil engineering, architectural design &amp; contractor billing.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 bg-[#F6F7F9] rounded-2xl border border-blue-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between text-slate-600 font-medium">
                <span className="text-blue-700 font-bold uppercase text-[10px] tracking-wider">Architectural CAD</span>
                <span className="px-2.5 py-1 bg-blue-50 text-blue-800 font-bold rounded text-[10px] border border-blue-200">Licensed Sign-off</span>
              </div>
              <h4 className="font-bold text-slate-900 text-base sm:text-lg">Architectural &amp; Structural Drawings</h4>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">Architectural floor plans and 3D CAD design models require licensed professional sign-offs before scope lock.</p>
            </div>

            <div className="p-6 bg-[#F6F7F9] rounded-2xl border border-emerald-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between text-slate-600 font-medium">
                <span className="text-emerald-700 font-bold uppercase text-[10px] tracking-wider">Independent QA / QC</span>
                <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 font-bold rounded text-[10px] border border-emerald-200">Site Audits</span>
              </div>
              <h4 className="font-bold text-slate-900 text-base sm:text-lg">Site Inspections &amp; Defect Resolution</h4>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">Independent QA/QC site inspection checklists and concrete strength verification required before payment release.</p>
            </div>

            <div className="p-6 bg-[#F6F7F9] rounded-2xl border border-sky-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between text-slate-600 font-medium">
                <span className="text-sky-700 font-bold uppercase text-[10px] tracking-wider">Municipal Permitting</span>
                <span className="px-2.5 py-1 bg-sky-50 text-sky-800 font-bold rounded text-[10px] border border-sky-200">Statutory Work-Holds</span>
              </div>
              <h4 className="font-bold text-slate-900 text-base sm:text-lg">Building Permits &amp; Government Clearances</h4>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">Automated municipal work-holds enforce plan sanctions, environmental NOCs, and safety clearances.</p>
            </div>
          </div>
        </div>
      </section>

      {/* BAND 6: SECTION 4: Meet Your Construction Team (Full-Width #F6F7F9 Alternating Band) */}
      <section id="team" className="w-full bg-[#F6F7F9] py-12 sm:py-16 border-b border-slate-200 scroll-mt-16">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="border-b border-slate-200 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center font-bold shrink-0 mt-0.5">
                <Users size={20} />
              </div>
              <div>
                <span className="text-xs font-bold text-blue-700 uppercase tracking-wider block mb-0.5">Multi-Role Collaboration</span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">Meet Your Construction Team</h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-[720px]">Cross-role collaboration across licensed professionals and statutory project members.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {constructionTeamRoles.map((role, idx) => (
              <div key={idx} className="p-6 bg-white rounded-2xl border border-slate-200 flex flex-col justify-between hover:border-slate-300 transition-colors shadow-sm">
                <div>
                  <span className={`px-2.5 py-1 font-bold rounded text-[10px] uppercase border inline-block mb-3 ${role.badgeStyle}`}>
                    {role.category}
                  </span>
                  <h4 className="font-bold text-slate-900 text-base mb-2">{role.title}</h4>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">{role.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BAND 7: SECTION 5: Final Call-To-Action Banner (Pale Blue Background with Dark Blue Buttons) */}
      <section className="w-full bg-[#EFF6FF] py-12 sm:py-16 border-b border-[#BFDBFE]">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8">
          <div className="p-8 sm:p-12 bg-white rounded-3xl border border-[#BFDBFE] text-center space-y-6 shadow-md relative overflow-hidden">
            <div className="max-w-[720px] mx-auto space-y-4 relative z-10">
              <span className="px-3.5 py-1 bg-blue-50 text-[#1D4ED8] font-extrabold text-xs uppercase tracking-wider rounded-full border border-blue-200 inline-block">
                Start Building Today
              </span>
              <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight leading-tight">
                Ready to Turn Your Construction Vision into a <span className="text-[#1D4ED8]">Completed Property?</span>
              </h2>
              <p className="text-sm sm:text-base text-slate-600 max-w-[720px] mx-auto leading-relaxed font-normal">
                Join property owners, licensed architects, and general contractors managing turnkey construction projects with clear, itemised costs and quality compliance.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2 relative z-10">
              <button
                type="button"
                onClick={() => navigate(`/register?role=${activeRolePersona}`)}
                className="w-full sm:w-auto min-w-[200px] inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#1D4ED8] hover:bg-blue-800 text-white font-bold text-base rounded-xl transition-all cursor-pointer shadow-md shadow-blue-600/20 border-none"
              >
                <span>Start Your Project Now</span>
                <ArrowRight size={18} className="text-white" />
              </button>
              <button
                type="button"
                onClick={() => setShowDemoModal(true)}
                className="w-full sm:w-auto min-w-[200px] inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-white hover:bg-blue-50 text-[#1D4ED8] font-bold text-base rounded-xl border border-[#BFDBFE] transition-all cursor-pointer shadow-xs"
              >
                <Calendar size={18} className="text-[#1D4ED8]" />
                <span>Book an Enterprise Demo</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width Light Theme Footer Flush With Bottom */}
      <Footer variant="light" />

      {/* Book a Demo Interactive Enterprise Modal */}
      <BookDemoModal isOpen={showDemoModal} onClose={() => setShowDemoModal(false)} />
    </div>
  );
}

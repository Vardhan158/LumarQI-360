import { useState } from 'react';
import {
  LayoutDashboard,
  BarChart3,
  Table,
  Image as ImageIcon,
  CheckCircle2,
  Building2,
  ShieldCheck,
  Clock,
  TrendingUp,
  Activity,
  UserCheck,
  FileText
} from 'lucide-react';

export function ProductVisualsPreview() {
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'gantt' | 'boq' | 'drawings'

  return (
    <div className="w-full bg-slate-900/90 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden font-sans text-left">
      {/* Top Browser / Application Frame Header */}
      <div className="bg-slate-950/80 px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-left">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-rose-500/80 inline-block"></span>
            <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block"></span>
            <span className="w-3 h-3 rounded-full bg-emerald-500/80 inline-block"></span>
          </div>
          <span className="text-[11px] font-mono text-slate-400 ml-2 hidden sm:inline-block">
            build360.lumarqi.com/projects/PRJ-2026-0892
          </span>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center bg-slate-900 rounded-xl p-1 border border-slate-800 text-xs font-semibold overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'dashboard'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard size={14} />
            <span>Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('gantt')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'gantt'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <BarChart3 size={14} />
            <span>Gantt &amp; S-Curve</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('boq')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'boq'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Table size={14} />
            <span>BOQ Breakdown</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('drawings')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'drawings'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <ImageIcon size={14} />
            <span>CAD &amp; Site Photos</span>
          </button>
        </div>
      </div>

      {/* Main Visual Display Content (Fixed Height Container Eliminates Page Layout Shift) */}
      <div className="p-4 sm:p-6 text-slate-100 min-h-[380px] sm:min-h-[400px] h-[400px] sm:h-[420px] overflow-y-auto text-left">

        {/* Tab 1: Executive Project Dashboard Visual */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6 text-left">
            {/* Project Header Summary Bar */}
            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-4 text-left">
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <h4 className="text-base font-extrabold text-white text-left">Serene Heights Luxury Villa</h4>
                  <span className="px-2.5 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold rounded uppercase">
                    Phase 5 • Construction Active
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5 text-left">Plot #42, Horizon Heights Layout • Residential Villa (G+2)</p>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <div className="text-right">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Approved Budget</span>
                  <span className="font-black text-white text-sm">₹75,00,000</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">S-Curve Progress</span>
                  <span className="font-black text-emerald-400 text-sm">68.4%</span>
                </div>
              </div>
            </div>

            {/* KPI Cards Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-left">
              <div className="p-4 bg-slate-950/50 rounded-xl border border-slate-800 space-y-2 text-left">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="font-medium text-[11px]">Budget Utilization</span>
                  <TrendingUp size={16} className="text-blue-400" />
                </div>
                <div className="text-lg font-black text-white">₹48,50,000</div>
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div className="bg-blue-500 h-full rounded-full" style={{ width: '64.7%' }}></div>
                </div>
                <span className="text-[10px] text-slate-400 block text-left">64.7% of committed budget spent</span>
              </div>

              <div className="p-4 bg-slate-950/50 rounded-xl border border-slate-800 space-y-2 text-left">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="font-medium text-[11px]">Quality Audits</span>
                  <ShieldCheck size={16} className="text-emerald-400" />
                </div>
                <div className="text-lg font-black text-white">14 / 14 Passed</div>
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full" style={{ width: '100%' }}></div>
                </div>
                <span className="text-[10px] text-emerald-400 font-semibold block text-left">100% QA/QC Pass Rate</span>
              </div>

              <div className="p-4 bg-slate-950/50 rounded-xl border border-slate-800 space-y-2 text-left">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="font-medium text-[11px]">Active Work Packages</span>
                  <Building2 size={16} className="text-indigo-400" />
                </div>
                <div className="text-lg font-black text-white">3 On-Going</div>
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div className="bg-indigo-500 h-full rounded-full" style={{ width: '75%' }}></div>
                </div>
                <span className="text-[10px] text-slate-400 block text-left">First Floor Slab &amp; MEP</span>
              </div>

              <div className="p-4 bg-slate-950/50 rounded-xl border border-slate-800 space-y-2 text-left">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="font-medium text-[11px]">Govt Sanctions</span>
                  <CheckCircle2 size={16} className="text-blue-400" />
                </div>
                <div className="text-lg font-black text-white">Sanctioned</div>
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div className="bg-blue-500 h-full rounded-full" style={{ width: '100%' }}></div>
                </div>
                <span className="text-[10px] text-blue-300 font-semibold block text-left">Municipal Permits Recorded</span>
              </div>
            </div>

            {/* Milestones Horizontal Tracker (Synchronized 6-Stage Customer Journey) */}
            <div className="p-4 bg-slate-950/50 rounded-xl border border-slate-800 space-y-3 text-left">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block text-left">
                Construction Lifecycle Milestone Progression (6 Stages)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs text-left">
                <div className="p-2 bg-emerald-950/40 border border-emerald-800/60 rounded-lg text-emerald-300 font-semibold flex items-center gap-1.5 text-[11px]">
                  <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                  <span>1. Brief &amp; Scope</span>
                </div>
                <div className="p-2 bg-emerald-950/40 border border-emerald-800/60 rounded-lg text-emerald-300 font-semibold flex items-center gap-1.5 text-[11px]">
                  <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                  <span>2. Team Hiring</span>
                </div>
                <div className="p-2 bg-emerald-950/40 border border-emerald-800/60 rounded-lg text-emerald-300 font-semibold flex items-center gap-1.5 text-[11px]">
                  <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                  <span>3. CAD &amp; Permits</span>
                </div>
                <div className="p-2 bg-emerald-950/40 border border-emerald-800/60 rounded-lg text-emerald-300 font-semibold flex items-center gap-1.5 text-[11px]">
                  <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                  <span>4. BOQ Supplies</span>
                </div>
                <div className="p-2 bg-blue-950/60 border border-blue-600 rounded-lg text-blue-200 font-bold flex items-center gap-1.5 text-[11px]">
                  <Activity size={13} className="text-blue-400 shrink-0 animate-pulse" />
                  <span>5. Site Execution</span>
                </div>
                <div className="p-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-500 font-medium flex items-center gap-1.5 text-[11px]">
                  <Clock size={13} className="shrink-0" />
                  <span>6. Handover</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Gantt Chart & S-Curve Schedule Visual */}
        {activeTab === 'gantt' && (
          <div className="space-y-6 text-xs text-left">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-800 text-left">
              <div className="text-left">
                <h4 className="font-extrabold text-white text-sm text-left">Interactive Construction Gantt &amp; S-Curve Schedule</h4>
                <p className="text-slate-400 text-xs mt-0.5 text-left">Real-time baseline schedule comparison across work breakdown structure (WBS) activities.</p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-blue-400">
                  <span className="w-3 h-1.5 bg-blue-500 rounded-full inline-block"></span>
                  Baseline Planned
                </span>
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="w-3 h-1.5 bg-emerald-500 rounded-full inline-block"></span>
                  Actual Verified Progress
                </span>
              </div>
            </div>

            {/* Gantt Bars Visual Simulation (Dual Progress Bars: Planned vs Actual) */}
            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 space-y-4 overflow-x-auto text-left">
              {/* Timeline Header */}
              <div className="grid grid-cols-12 gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-800 pb-2 min-w-[500px] text-left">
                <div className="col-span-4 text-left">WBS Task Description</div>
                <div className="col-span-2 text-left">Duration</div>
                <div className="col-span-6 text-left">Schedule Timeline (Months M1 – M6)</div>
              </div>

              {/* Task Row 1: Site Excavation & Footings */}
              <div className="grid grid-cols-12 gap-2 items-center text-xs min-w-[500px]">
                <div className="col-span-4 font-bold text-white flex items-center gap-2 text-left">
                  <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                  <span>Site Excavation &amp; Footings</span>
                </div>
                <div className="col-span-2 text-slate-400 text-left">Month 1 (30 Days)</div>
                <div className="col-span-6 bg-slate-900 rounded-lg p-1.5 space-y-1">
                  <div className="w-[20%] bg-blue-500 h-1.5 rounded-full" title="Planned: M1"></div>
                  <div className="w-[20%] bg-emerald-500 h-1.5 rounded-full" title="Actual: M1 Completed"></div>
                </div>
              </div>

              {/* Task Row 2: RCC Columns & Plinth Beam */}
              <div className="grid grid-cols-12 gap-2 items-center text-xs min-w-[500px]">
                <div className="col-span-4 font-bold text-white flex items-center gap-2 text-left">
                  <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                  <span>RCC Columns &amp; Plinth Beam</span>
                </div>
                <div className="col-span-2 text-slate-400 text-left">Month 2 (25 Days)</div>
                <div className="col-span-6 bg-slate-900 rounded-lg p-1.5 space-y-1">
                  <div className="w-[20%] ml-[20%] bg-blue-500 h-1.5 rounded-full" title="Planned: M2"></div>
                  <div className="w-[20%] ml-[20%] bg-emerald-500 h-1.5 rounded-full" title="Actual: M2 Completed"></div>
                </div>
              </div>

              {/* Task Row 3: First Floor Slab & Masonry (In Progress M3-M4) */}
              <div className="grid grid-cols-12 gap-2 items-center text-xs min-w-[500px]">
                <div className="col-span-4 font-bold text-white flex items-center gap-2 text-left">
                  <Activity size={13} className="text-blue-400 animate-pulse shrink-0" />
                  <span>First Floor Slab &amp; Masonry</span>
                </div>
                <div className="col-span-2 text-slate-400 text-left">Months 3–4 (35 Days)</div>
                <div className="col-span-6 bg-slate-900 rounded-lg p-1.5 space-y-1">
                  <div className="w-[30%] ml-[40%] bg-blue-500 h-1.5 rounded-full" title="Planned: M3-M4"></div>
                  <div className="w-[20%] ml-[40%] bg-emerald-500 h-1.5 rounded-full" title="Actual: M3 Active"></div>
                </div>
              </div>

              {/* Task Row 4: Electrical & Plumbing Rough-In */}
              <div className="grid grid-cols-12 gap-2 items-center text-xs min-w-[500px]">
                <div className="col-span-4 font-semibold text-slate-400 flex items-center gap-2 text-left">
                  <Clock size={13} className="text-slate-600 shrink-0" />
                  <span>Electrical &amp; Plumbing Rough-In</span>
                </div>
                <div className="col-span-2 text-slate-400 text-left">Month 4 (20 Days)</div>
                <div className="col-span-6 bg-slate-900 rounded-lg p-1.5 space-y-1">
                  <div className="w-[25%] ml-[60%] bg-blue-500/70 h-1.5 rounded-full" title="Planned: M4"></div>
                  <div className="w-[5%] ml-[60%] bg-slate-700 h-1.5 rounded-full" title="Actual: Upcoming"></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Itemized BOQ & Cost Table Visual */}
        {activeTab === 'boq' && (
          <div className="space-y-4 text-xs text-left">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-800 text-left">
              <div className="text-left">
                <h4 className="font-extrabold text-white text-sm text-left">Itemized Bill of Quantities (BOQ) Breakdown</h4>
                <p className="text-slate-400 text-xs mt-0.5 text-left">Line-item unit rate estimates, approved specifications &amp; commercial reconciliation.</p>
              </div>
              <span className="px-2.5 py-1 bg-blue-500/10 text-blue-300 font-bold rounded text-[10px] uppercase border border-blue-500/20">
                Transparent Line Items
              </span>
            </div>

            {/* BOQ Table Visual Simulation */}
            <div className="p-2 bg-slate-950/60 rounded-xl border border-slate-800 overflow-x-auto text-left">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900 text-slate-400 text-[10px] font-bold uppercase tracking-wider border-b border-slate-800 text-left">
                    <th className="p-3 text-left">BOQ Item Description</th>
                    <th className="p-3 text-left">Specification / Grade</th>
                    <th className="p-3 text-left">Quantity</th>
                    <th className="p-3 text-left">Unit Rate</th>
                    <th className="p-3 text-right">Total Cost</th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 font-medium text-left">
                  <tr>
                    <td className="p-3 text-white font-bold text-left">Fe550D TMT Reinforcement Steel</td>
                    <td className="p-3 text-slate-400 text-left">Tata Tiscon / JSPL High Ductile</td>
                    <td className="p-3 text-slate-300 text-left">18.5 Metric Ton</td>
                    <td className="p-3 text-slate-300 text-left">₹64,500 / Ton</td>
                    <td className="p-3 text-right font-extrabold text-white">₹11,93,250</td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 font-bold rounded text-[10px]">Approved</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 text-white font-bold text-left">M30 Ready-Mix Concrete (RMC)</td>
                    <td className="p-3 text-slate-400 text-left">Ultratech 43 Grade Cement</td>
                    <td className="p-3 text-slate-300 text-left">140 Cubic Metres</td>
                    <td className="p-3 text-slate-300 text-left">₹5,200 / Cu.M</td>
                    <td className="p-3 text-right font-extrabold text-white">₹7,28,000</td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 font-bold rounded text-[10px]">Approved</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 text-white font-bold text-left">AAC Masonry Blocks (6 inch)</td>
                    <td className="p-3 text-slate-400 text-left">Thermal Insulated High Strength</td>
                    <td className="p-3 text-slate-300 text-left">4,200 Units</td>
                    <td className="p-3 text-slate-300 text-left">₹72 / Unit</td>
                    <td className="p-3 text-right font-extrabold text-white">₹3,02,400</td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-0.5 bg-blue-500/10 text-blue-300 font-bold rounded text-[10px]">Delivered</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 text-white font-bold text-left">Glazed Vitrified Floor Tiles</td>
                    <td className="p-3 text-slate-400 text-left">Kajaria 4ft x 2ft Premium Satin</td>
                    <td className="p-3 text-slate-300 text-left">2,800 Sq.Ft</td>
                    <td className="p-3 text-slate-300 text-left">₹145 / Sq.Ft</td>
                    <td className="p-3 text-right font-extrabold text-white">₹4,06,000</td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-0.5 bg-amber-500/10 text-amber-300 font-bold rounded text-[10px]">Requisitioned</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 4: CAD Drawings & Site Inspection Photos Visual (With Real Inspection Site Image Renders) */}
        {activeTab === 'drawings' && (
          <div className="space-y-6 text-xs text-left">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-800 text-left">
              <div className="text-left">
                <h4 className="font-extrabold text-white text-sm text-left">Architectural CAD Drawings &amp; Site Inspection Photos</h4>
                <p className="text-slate-400 text-xs mt-0.5 text-left">3D design blueprint renders, verified site inspection logs &amp; QA/QC evidence.</p>
              </div>
              <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 font-bold rounded text-[10px] uppercase border border-emerald-500/20">
                Verified Site Logs
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
              {/* CAD Blueprint Render Card */}
              <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 space-y-3 text-left">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white flex items-center gap-1.5 text-left">
                    <FileText size={14} className="text-blue-400" />
                    <span>Architectural Floor Plan CAD v2.4</span>
                  </span>
                  <span className="px-2 py-0.5 bg-blue-500/10 text-blue-300 font-bold rounded text-[10px]">Signed by Architect</span>
                </div>
                <div className="w-full h-44 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center relative overflow-hidden group">
                  <img
                    src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=600&auto=format&fit=crop&q=80"
                    alt="Architectural CAD Blueprint"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-slate-950/40 flex items-end p-3">
                    <span className="px-2 py-1 bg-slate-900/90 text-blue-300 text-[10px] font-bold rounded border border-blue-500/30">
                      📐 3D Architectural Blueprint Layout
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 text-left">Architectural floor layout, 3D structural beam positioning &amp; MEP clearance sign-offs.</p>
              </div>

              {/* Real Concrete Pouring Inspection Site Photo Card */}
              <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 space-y-3 text-left">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white flex items-center gap-1.5 text-left">
                    <ShieldCheck size={14} className="text-emerald-400" />
                    <span>Concrete Pouring Site Inspection Log</span>
                  </span>
                  <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 font-bold rounded text-[10px]">QA/QC Passed</span>
                </div>
                <div className="w-full h-44 rounded-lg bg-slate-900 border border-slate-800 flex flex-col justify-between relative overflow-hidden group">
                  <img
                    src="https://images.unsplash.com/photo-1541888946425-d0fbb186a5b3?w=600&auto=format&fit=crop&q=80"
                    alt="Concrete Pouring Site Inspection Photo"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-slate-950/60 flex flex-col justify-between p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">First Floor Slab Pouring #04</span>
                      <span className="text-[10px] font-bold text-emerald-300 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/30">M30 Concrete Passed</span>
                    </div>
                    <div className="space-y-1 bg-slate-900/90 p-2.5 rounded-lg border border-slate-700/80">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-slate-300 font-semibold">Cube Strength: 32.5 N/mm²</span>
                        <span className="font-bold text-emerald-400 flex items-center gap-1">
                          <UserCheck size={12} /> Verified by Senior QC
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 text-left">Independent site inspection log with timestamped cube test evidence.</p>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

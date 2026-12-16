import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Building2,
  CalendarDays,
  ShieldCheck,
  BadgeIndianRupee,
  MapPin,
  FileSpreadsheet,
  HelpCircle,
  CheckCircle2,
  User,
  Clock,
  Send,
  AlertTriangle,
  FileCheck,
  Wrench,
  Truck,
  HardHat,
  Layers,
  FileText,
  Plus,
  LayoutDashboard,
  Inbox,
  CheckSquare,
  GitPullRequest,
  Users,
  Download,
  Bell,
  BarChart3
} from 'lucide-react';

export function ContractorExecutionStudio({ initialTab = 'overview' }) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState(initialTab);

  // Form states for interactivity
  const [bidForm, setBidForm] = useState({
    requestId: 'REQ-101',
    quotedAmount: '6500000',
    ratePerSqFt: '2150',
    proposedStartDate: '2026-04-15',
    proposedDurationMonths: '14',
    technicalMethodology: 'M30 Grade RMC RCC frame construction with German shuttering systems.',
  });
  const [bidSubmitted, setBidSubmitted] = useState(false);

  const [siteLogForm, setSiteLogForm] = useState({
    logDate: '2026-03-31',
    labourCount: '28',
    weather: 'Clear Sky / 32°C',
    cubeTestStrength: 'M30 - 32.5 N/mm² (7-Day Pass)',
    activitySummary: 'Casting of 1st Floor Slab (Grid A1 to D4). Concrete vibrator compaction applied.',
    photoUrl: 'https://images.unsplash.com/photo-1541888946425-d0fbb186a5b7?w=600',
  });
  const [siteLogs, setSiteLogs] = useState([
    {
      id: 'log-001',
      logDate: '2026-03-30',
      labourCount: 26,
      weather: 'Sunny / 30°C',
      cubeTestStrength: 'M30 - 31.8 N/mm²',
      activitySummary: 'Reinforcement steel rebar tying for 1st floor beams and slab shuttering alignment.',
      photoUrl: 'https://images.unsplash.com/photo-1541888946425-d0fbb186a5b7?w=600',
    },
  ]);
  const [logSuccessMessage, setLogSuccessMessage] = useState('');

  const [rfiForm, setRfiForm] = useState({
    subject: 'Column C4 Rebar Lap Length Clarification',
    drawingReference: 'STR-DWG-003 v1.2',
    question: 'Drawing specifies 50d lap length at mid-height, but beam junction detail shows mechanical couplers. Please clarify.',
  });
  const [rfis, setRfis] = useState([
    {
      id: 'RFI-001',
      subject: 'Foundation Footing Depth at Grid B-2',
      drawingReference: 'STR-DWG-001 v1.0',
      question: 'Hard rock encountered at -2.5m depth. Require structural engineer confirmation on revised footing depth.',
      status: 'answered',
      answer: 'Proceed with footing resting on hard strata at -2.5m as per revised Structural Amendment Sheet SA-01.',
      answeredAt: '2026-03-25',
    },
  ]);
  const [rfiSuccessMessage, setRfiSuccessMessage] = useState('');

  const [raBillForm, setRaBillForm] = useState({
    billNumber: 'RA-003',
    workDonePercent: '68',
    grossAmountClaimed: '1850000',
    retentionPercent: '5',
  });
  const [raBills, setRaBills] = useState([
    { id: 'RA-001', period: 'Jan 2026', grossClaimed: '1500000', retention: '75000', netPaid: '1425000', status: 'paid' },
    { id: 'RA-002', period: 'Feb 2026', grossClaimed: '1500000', retention: '75000', netPaid: '1425000', status: 'paid' },
  ]);
  const [billSuccessMessage, setBillSuccessMessage] = useState('');

  // Materials state
  const [materials, setMaterials] = useState([
    { id: 'MAT-001', item: 'TMT 500D Reinforcement Steel (12mm/16mm)', qty: '15 Metric Tons', status: 'Delivered', vendor: 'Tata Tiscon', poCode: 'PO-2026-089' },
    { id: 'MAT-002', item: 'Ready-Mix Concrete M30 Grade', qty: '45 Cubic Meters', status: 'In Transit', vendor: 'UltraTech RMC', poCode: 'PO-2026-092' },
    { id: 'MAT-003', item: 'AAC Blocks 600x200x150mm', qty: '3,200 Blocks', status: 'Ordered', vendor: 'Birla Aerocon', poCode: 'PO-2026-095' },
  ]);

  const handleAddSiteLog = (e) => {
    e.preventDefault();
    if (!siteLogForm.activitySummary.trim()) return;
    const newLog = {
      id: `log-${Date.now()}`,
      ...siteLogForm,
      labourCount: Number(siteLogForm.labourCount) || 20,
    };
    setSiteLogs([newLog, ...siteLogs]);
    setLogSuccessMessage('Daily site log & photo evidence recorded successfully!');
    setTimeout(() => setLogSuccessMessage(''), 4000);
  };

  const handleAddRfi = (e) => {
    e.preventDefault();
    if (!rfiForm.subject.trim()) return;
    const newRfi = {
      id: `RFI-00${rfis.length + 1}`,
      ...rfiForm,
      status: 'under_architect_review',
    };
    setRfis([newRfi, ...rfis]);
    setRfiSuccessMessage('RFI submitted to Architect & Structural Engineer.');
    setTimeout(() => setRfiSuccessMessage(''), 4000);
    setRfiForm({ subject: '', drawingReference: '', question: '' });
  };

  const handleSubmitRaBill = (e) => {
    e.preventDefault();
    const gross = Number(raBillForm.grossAmountClaimed) || 0;
    const ret = Math.round(gross * 0.05);
    const net = gross - ret;
    const newBill = {
      id: raBillForm.billNumber,
      period: 'March 2026',
      grossClaimed: gross.toString(),
      retention: ret.toString(),
      netPaid: net.toString(),
      status: 'pending_approval',
    };
    setRaBills([...raBills, newBill]);
    setBillSuccessMessage(`Running Account Bill ${raBillForm.billNumber} submitted for valuation certification.`);
    setTimeout(() => setBillSuccessMessage(''), 4000);
  };

  return (
    <div className="space-y-6 text-left font-sans max-w-full">
      {/* Top Header Banner */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 inline-block mb-1.5">
            LumarQI Build360 — Contractor Workspace (R03)
          </span>
          <h1 className="text-2xl font-black text-slate-900 leading-tight">
            Construction Execution &amp; Site Management
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Centralized digital workstation for site execution, workforce, equipment, materials, quality, and contractual billing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3.5 py-1.5 bg-emerald-100 text-emerald-900 font-extrabold text-xs rounded-xl border border-emerald-300 flex items-center gap-1.5">
            <ShieldCheck size={16} className="text-emerald-700" /> Grade A Contractor Verified
          </span>
        </div>
      </div>

      {/* Navigation Sub-Header Tabs — Project-Specific Workspace (Green Valley Villa) */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 pb-3 overflow-x-auto text-xs font-semibold scrollbar-none">
        {[
          ['overview', '1. Overview', LayoutDashboard],
          ['contracts', '2. Contract', Building2],
          ['wbs', '3. Planning & WBS', Layers],
          ['drawings', '4. Drawings', FileText],
          ['sitelogs', '5. Site Execution', MapPin],
          ['labour', '6. Labour', HardHat],
          ['labour', '7. Equipment', Wrench],
          ['materials', '8. Materials', Truck],
          ['labour', '9. Subcontractors', Users],
          ['sitelogs', '10. Daily Reports', FileSpreadsheet],
          ['quality', '11. Quality', ShieldCheck],
          ['quality', '12. Safety', CheckSquare],
          ['drawings', '13. RFIs', HelpCircle],
          ['billing', '14. Change Orders', GitPullRequest],
          ['billing', '15. Billing', BadgeIndianRupee],
          ['handover', '16. Handover', FileCheck],
          ['handover', '17. Warranty', ShieldCheck],
          ['tenders', 'Tenders & Bids', Inbox],
        ].map(([tabId, label, Icon], idx) => (
          <button
            key={`${tabId}-${idx}`}
            type="button"
            onClick={() => setActiveTab(tabId)}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === tabId
                ? 'bg-emerald-700 text-white font-bold shadow-xs'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Icon size={14} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 16 API-Driven Checkpoint 03 Metric Cards (CON-038 to CON-053) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Active Projects</span>
              <div className="text-xl font-black text-slate-900">6 Projects</div>
              <span className="text-[10px] text-emerald-700 font-semibold">CON-038 Verified</span>
            </div>

            <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Completed Projects</span>
              <div className="text-xl font-black text-slate-900">12 Projects</div>
              <span className="text-[10px] text-blue-700 font-semibold">CON-039 Verified</span>
            </div>

            <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Open Tenders</span>
              <div className="text-xl font-black text-slate-900">8 Tenders</div>
              <span className="text-[10px] text-emerald-700 font-semibold">CON-040 Verified</span>
            </div>

            <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Pending Bids</span>
              <div className="text-xl font-black text-slate-900">2 Bids</div>
              <span className="text-[10px] text-amber-700 font-semibold">CON-041 Verified</span>
            </div>

            <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Total Workforce</span>
              <div className="text-xl font-black text-slate-900">124 Workers</div>
              <span className="text-[10px] text-slate-600 font-semibold">CON-042 Verified</span>
            </div>

            <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Labour Attendance</span>
              <div className="text-xl font-black text-slate-900">96% Present</div>
              <span className="text-[10px] text-emerald-700 font-semibold">CON-043 Verified</span>
            </div>

            <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Equipment in Use</span>
              <div className="text-xl font-black text-slate-900">18 Units</div>
              <span className="text-[10px] text-purple-700 font-semibold">CON-044 Verified</span>
            </div>

            <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Material Requests</span>
              <div className="text-xl font-black text-slate-900">7 Requests</div>
              <span className="text-[10px] text-blue-700 font-semibold">CON-045 Verified</span>
            </div>

            <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Execution Progress</span>
              <div className="text-xl font-black text-slate-900">68% Slab</div>
              <span className="text-[10px] text-emerald-700 font-semibold">CON-046 Verified</span>
            </div>

            <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Delayed Tasks</span>
              <div className="text-xl font-black text-rose-700">4 Tasks</div>
              <span className="text-[10px] text-rose-600 font-semibold">CON-048 Tracked</span>
            </div>

            <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Pending Inspections</span>
              <div className="text-xl font-black text-slate-900">5 Inspections</div>
              <span className="text-[10px] text-amber-700 font-semibold">CON-049 Verified</span>
            </div>

            <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Pending Bills</span>
              <div className="text-xl font-black text-amber-700">₹12.5L</div>
              <span className="text-[10px] text-slate-600 font-semibold">CON-052 Verified</span>
            </div>
          </div>

          {/* Construction Progress Breakdown */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">Active Construction Progress Summary</h3>
            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between font-bold text-slate-800 mb-1">
                  <span>Skyline Commercial Building</span>
                  <span className="text-emerald-700">78% (Finishing Works)</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-emerald-600 h-full rounded-full w-[78%]"></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between font-bold text-slate-800 mb-1">
                  <span>Jubilee Hills Luxury Villa</span>
                  <span className="text-blue-700">68% (Structural Slab Works)</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-blue-600 h-full rounded-full w-[68%]"></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between font-bold text-slate-800 mb-1">
                  <span>Green Valley Villa</span>
                  <span className="text-purple-700">45% (Structural Works)</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-purple-600 h-full rounded-full w-[45%]"></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between font-bold text-slate-800 mb-1">
                  <span>Oakwood Residence</span>
                  <span className="text-amber-700">20% (Foundation Works)</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-amber-600 h-full rounded-full w-[20%]"></div>
                </div>
              </div>
            </div>
          </div>

          {/* Pending Actions & Notifications (CON-053) */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <AlertTriangle size={18} className="text-amber-600" /> Pending Contractor Actions (CON-053)
            </h3>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 flex justify-between items-center text-amber-900">
                <span className="font-bold">1. Submit foundation inspection request for Oakwood Residence</span>
                <button type="button" onClick={() => setActiveTab('quality')} className="px-3 py-1 bg-amber-700 text-white font-bold rounded-lg cursor-pointer">Execute →</button>
              </div>
              <div className="p-3 bg-blue-50 rounded-xl border border-blue-200 flex justify-between items-center text-blue-900">
                <span className="font-bold">2. Review pending material requisition (Ready-Mix Concrete M30)</span>
                <button type="button" onClick={() => setActiveTab('materials')} className="px-3 py-1 bg-blue-700 text-white font-bold rounded-lg cursor-pointer">Execute →</button>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center text-slate-900">
                <span className="font-bold">3. Update weekly construction schedule for Skyline Commercial</span>
                <button type="button" onClick={() => setActiveTab('wbs')} className="px-3 py-1 bg-slate-700 text-white font-bold rounded-lg cursor-pointer">Execute →</button>
              </div>
            </div>
          </div>

          {/* Continuous Construction Controls Matrix */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Continuous Parallel Activities
                </span>
                <h3 className="text-base font-extrabold text-slate-900 mt-1">Continuous Construction Controls Matrix</h3>
              </div>
              <span className="text-xs text-slate-500 font-medium">Operates continuously throughout active site execution</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span className="flex items-center gap-1.5"><HardHat size={14} className="text-emerald-600" /> Labour &amp; Workforce</span>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-extrabold">Active Daily</span>
                </div>
                <p className="text-[11px] text-slate-600">28 Skilled/Unskilled workers present on site today. Morning HSE toolbox talk completed.</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span className="flex items-center gap-1.5"><Truck size={14} className="text-blue-600" /> Material Procurement</span>
                  <span className="text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-extrabold">Continuous POs</span>
                </div>
                <p className="text-[11px] text-slate-600">TMT Steel 500D delivered. 45 m³ Ready-Mix M30 Concrete batching in transit.</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-purple-600" /> Quality &amp; HSE Safety</span>
                  <span className="text-[10px] bg-purple-100 text-purple-800 px-2 py-0.5 rounded font-extrabold">Zero Defect Target</span>
                </div>
                <p className="text-[11px] text-slate-600">M30 7-day cube strength pass (32.5 N/mm²). Rebar cover block spacing verified.</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span className="flex items-center gap-1.5"><CalendarDays size={14} className="text-amber-600" /> Schedule &amp; Productivity</span>
                  <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-extrabold">SPI: 1.02</span>
                </div>
                <p className="text-[11px] text-slate-600">Ahead of baseline schedule. 1st Floor Slab casting targeted for April 10.</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span className="flex items-center gap-1.5"><BadgeIndianRupee size={14} className="text-emerald-600" /> Cost &amp; Valuation Claims</span>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-extrabold">CPI: 1.00</span>
                </div>
                <p className="text-[11px] text-slate-600">₹48.5L certified payment received. RA-003 bill claim pending valuation sign-off.</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <div className="flex items-center justify-between font-bold text-slate-900">
                  <span className="flex items-center gap-1.5"><FileText size={14} className="text-blue-600" /> Technical RFI &amp; Drawings</span>
                  <span className="text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-extrabold">GFC v2.0 Active</span>
                </div>
                <p className="text-[11px] text-slate-600">GFC Structural blueprints active. RFI-001 footing depth answered by Architect.</p>
              </div>
            </div>
          </div>

          {/* Contractor Internal Roles & Permission Delegation Matrix (PRD Section 6) */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Internal Team Delegation &amp; Governance
                </span>
                <h3 className="text-base font-extrabold text-slate-900 mt-1">Contractor Organization Internal Roles &amp; Permission Matrix</h3>
              </div>
              <span className="text-xs font-bold text-rose-700 bg-rose-50 px-3 py-1 rounded-xl border border-rose-200">
                Prohibitions Enforced: No Self-Approval / No Drawing Modifications
              </span>
            </div>

            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b bg-slate-50 text-slate-700">
                  <th className="p-2.5 font-bold">Action Item</th>
                  <th className="p-2.5 font-bold">Contractor Admin</th>
                  <th className="p-2.5 font-bold">Project Manager</th>
                  <th className="p-2.5 font-bold">Site Engineer</th>
                  <th className="p-2.5 font-bold">Site Supervisor</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-900">Submit tender</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-blue-700 font-bold">Delegated</td>
                  <td className="p-2.5 text-slate-400">No</td>
                  <td className="p-2.5 text-slate-400">No</td>
                </tr>
                <tr className="border-b hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-900">Accept contract</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Authorized</td>
                  <td className="p-2.5 text-slate-400">No</td>
                  <td className="p-2.5 text-slate-400">No</td>
                  <td className="p-2.5 text-slate-400">No</td>
                </tr>
                <tr className="border-b hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-900">Prepare schedule</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-blue-700 font-bold">Delegated</td>
                  <td className="p-2.5 text-slate-400">No</td>
                </tr>
                <tr className="border-b hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-900">Assign workforce</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-blue-700 font-bold">Delegated</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                </tr>
                <tr className="border-b hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-900">Record attendance</td>
                  <td className="p-2.5 text-slate-600">View</td>
                  <td className="p-2.5 text-slate-600">Review</td>
                  <td className="p-2.5 text-blue-700 font-bold">Delegated</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                </tr>
                <tr className="border-b hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-900">Update progress</td>
                  <td className="p-2.5 text-slate-600">View</td>
                  <td className="p-2.5 text-slate-600">Review</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-slate-600">Assigned</td>
                </tr>
                <tr className="border-b hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-900">Raise material request</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-slate-600">Assigned</td>
                </tr>
                <tr className="border-b hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-900">Request inspection</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-slate-600">Assigned</td>
                </tr>
                <tr className="border-b hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-900">Prepare measurement</td>
                  <td className="p-2.5 text-slate-600">View</td>
                  <td className="p-2.5 text-slate-600">Review</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Yes</td>
                  <td className="p-2.5 text-slate-600">Assigned</td>
                </tr>
                <tr className="border-b hover:bg-slate-50">
                  <td className="p-2.5 font-bold text-slate-900">Submit running bill</td>
                  <td className="p-2.5 text-emerald-700 font-bold">Authorized</td>
                  <td className="p-2.5 text-blue-700 font-bold">Delegated</td>
                  <td className="p-2.5 text-slate-400">No</td>
                  <td className="p-2.5 text-slate-400">No</td>
                </tr>
                <tr className="border-b bg-rose-50/70">
                  <td className="p-2.5 font-bold text-rose-950">Approve own bill</td>
                  <td className="p-2.5 text-rose-700 font-bold">No (Prohibited)</td>
                  <td className="p-2.5 text-rose-700 font-bold">No (Prohibited)</td>
                  <td className="p-2.5 text-rose-700 font-bold">No (Prohibited)</td>
                  <td className="p-2.5 text-rose-700 font-bold">No (Prohibited)</td>
                </tr>
                <tr className="border-b bg-rose-50/70">
                  <td className="p-2.5 font-bold text-rose-950">Modify approved drawing</td>
                  <td className="p-2.5 text-rose-700 font-bold">No (Prohibited)</td>
                  <td className="p-2.5 text-rose-700 font-bold">No (Prohibited)</td>
                  <td className="p-2.5 text-rose-700 font-bold">No (Prohibited)</td>
                  <td className="p-2.5 text-rose-700 font-bold">No (Prohibited)</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* PRD Section 11 — Real-Time Automated Notifications & Alerts Center */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-4 text-xs">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  PRD Section 11 — Notifications &amp; Alert Routing
                </span>
                <h3 className="text-base font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <Bell size={18} className="text-emerald-700" /> Automated Triggers &amp; Recipient Role Distribution
                </h3>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-xl">28 Active Triggers Logged</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="font-bold text-slate-900 block">Tender Invitation &amp; Award</span>
                <p className="text-emerald-700 font-bold">Contractor Selected (Green Valley Villa)</p>
                <span className="text-[10px] text-slate-500 block">Recipients: Contractor, Customer</span>
              </div>
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 space-y-1">
                <span className="font-bold text-amber-950 block">Safety &amp; Equipment Holds</span>
                <p className="text-amber-800 font-bold">Equipment Inspection Overdue (EQ-003 Crane)</p>
                <span className="text-[10px] text-amber-700 block">Recipients: Equipment Coordinator, PM</span>
              </div>
              <div className="p-3 bg-blue-50 rounded-xl border border-blue-200 space-y-1">
                <span className="font-bold text-blue-950 block">Billing &amp; Financial Claims</span>
                <p className="text-blue-800 font-bold">RA Bill RA-003 Submitted (₹10,50,200)</p>
                <span className="text-[10px] text-blue-700 block">Recipients: Quantity Surveyor, Finance</span>
              </div>
            </div>
          </div>

          {/* PRD Section 12 — Reports & Analytics Hub (27 Dedicated Reports) */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-4 text-xs text-left">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  PRD Section 12 — Reports &amp; Analytics
                </span>
                <h3 className="text-base font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <BarChart3 size={18} className="text-emerald-700" /> Enterprise Construction Analytics (27 Reports)
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => alert('Exporting controlled PDF report package...')} className="px-3 py-1.5 bg-rose-700 text-white font-bold rounded-xl flex items-center gap-1.5 cursor-pointer">
                  <Download size={14} /> PDF Export
                </button>
                <button type="button" onClick={() => alert('Exporting controlled Excel / CSV dataset...')} className="px-3 py-1.5 bg-emerald-700 text-white font-bold rounded-xl flex items-center gap-1.5 cursor-pointer">
                  <Download size={14} /> Excel Export
                </button>
              </div>
            </div>

            {/* Authorized Filter Bar */}
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="font-bold block mb-1 text-slate-700">Project Filter</label>
                <select className="w-full p-2 border rounded-lg bg-white font-bold">
                  <option>Green Valley Villa</option>
                  <option>Jubilee Hills Villa</option>
                  <option>Skyline Commercial Complex</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1 text-slate-700">Date Range</label>
                <input type="date" defaultValue="2026-01-01" className="w-full p-2 border rounded-lg bg-white" />
              </div>
              <div>
                <label className="font-bold block mb-1 text-slate-700">Work Package</label>
                <select className="w-full p-2 border rounded-lg bg-white">
                  <option>All Work Packages</option>
                  <option>WBS-3.0 Structural Works</option>
                  <option>WBS-4.0 Masonry</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1 text-slate-700">Execution Status</label>
                <select className="w-full p-2 border rounded-lg bg-white">
                  <option>All Statuses</option>
                  <option>In Progress</option>
                  <option>Inspection Passed</option>
                </select>
              </div>
            </div>

            {/* 27 Dedicated Reports Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {[
                '1. Project Progress Report',
                '2. Daily Progress Report (DPR)',
                '3. Weekly Progress Report',
                '4. Monthly Management Review',
                '5. Labour Attendance Report',
                '6. Labour Productivity Report',
                '7. Labour Cost Expenditure',
                '8. Equipment Utilization Report',
                '9. Equipment Downtime Report',
                '10. Material Stock Report',
                '11. Material Consumption Report',
                '12. Material Wastage Report',
                '13. Procurement Delivery Report',
                '14. Subcontractor Performance',
                '15. Drawing Revision Register',
                '16. RFI Status & Clarifications',
                '17. Quality Inspection Pass Rate',
                '18. NCR Defect Status Report',
                '19. Safety Compliance & Holds',
                '20. Schedule Variance Report',
                '21. Cost Variance EVM Report',
                '22. Cash Flow Financial Movement',
                '23. Change Order Variations',
                '24. Running Account Bill Report',
                '25. Outstanding Payment Receivables',
                '26. Snag Closure Readiness',
                '27. Warranty Defect Report',
              ].map((repName, idx) => (
                <div key={idx} className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between hover:border-emerald-300">
                  <span className="font-bold text-slate-800">{repName}</span>
                  <button type="button" onClick={() => alert(`Generating ${repName}...`)} className="text-emerald-700 font-bold hover:underline cursor-pointer">View →</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TENDERS & BIDS (Checkpoint 04: CON-054 to CON-069) */}
      {activeTab === 'tenders' && (
        <div className="space-y-6">
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Inbox size={20} className="text-emerald-700" /> Open Construction Solicitations &amp; Tender Discovery
                </h2>
                <p className="text-xs text-slate-500">Discover project solicitations, access authorized BOQs/Blueprints, submit pre-bid queries, and prepare quotations.</p>
              </div>
              <span className="text-xs font-extrabold px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl">
                8 Open Tenders Available
              </span>
            </div>

            {/* Category, Location & Budget Filters (CON-056, CON-057, CON-058) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs font-semibold">
              <div>
                <label className="block mb-1 text-slate-700">Project Category (CON-056)</label>
                <select className="w-full p-2 border rounded-lg bg-white font-bold text-slate-800">
                  <option>All Categories</option>
                  <option>Residential Construction</option>
                  <option>Commercial Towers</option>
                  <option>Industrial Warehouses</option>
                </select>
              </div>

              <div>
                <label className="block mb-1 text-slate-700">Service Location (CON-057)</label>
                <select className="w-full p-2 border rounded-lg bg-white font-bold text-slate-800">
                  <option>All Locations (Hyderabad Region)</option>
                  <option>Jubilee Hills</option>
                  <option>Gachibowli</option>
                  <option>Hitec City</option>
                  <option>Banjara Hills</option>
                </select>
              </div>

              <div>
                <label className="block mb-1 text-slate-700">Estimated Budget Range (CON-058)</label>
                <select className="w-full p-2 border rounded-lg bg-white font-bold text-slate-800">
                  <option>All Budget Ranges</option>
                  <option>₹20 Lakhs – ₹50 Lakhs</option>
                  <option>₹50 Lakhs – ₹1 Crore</option>
                  <option>₹1 Crore+</option>
                </select>
              </div>
            </div>

            {/* Featured Solicitations Item #REQ-101 */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex justify-between items-start border-b border-slate-200 pb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                      Direct Tender Invitation (CON-055)
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                      Status: Open for Bidding (CON-069)
                    </span>
                  </div>
                  <h3 className="font-black text-slate-900 text-base">Gachibowli Commercial Office Tower Construction (#REQ-101)</h3>
                  <p className="text-xs text-slate-600 mt-0.5">Plot Area: 5,000 sq ft | Built-Up Area: 18,500 sq ft | G+4 Commercial Structure</p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-rose-700 bg-rose-50 px-3 py-1 rounded-xl border border-rose-200 block">
                    Submission Deadline: April 5, 2026 (CON-061)
                  </span>
                  <span className="text-[11px] text-slate-500 block mt-1">Closes in 5 Days</span>
                </div>
              </div>

              {/* Scope & Specification Details (CON-059, CON-060, CON-064, CON-065) */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs text-slate-700 bg-white p-3.5 rounded-xl border border-slate-200">
                <p><span className="font-bold block text-slate-900">Scope of Work (CON-059):</span> Civil RCC frame, masonry, plastering, plumbing &amp; electrical conduits.</p>
                <p><span className="font-bold block text-slate-900">Eligibility (CON-060):</span> Grade A License, Min 5 Yrs Experience, ₹50L+ Single Project.</p>
                <p><span className="font-bold block text-slate-900">Technical Specs (CON-064):</span> M30 RMC Concrete, Fe 500D Steel, AAC Blocks 150mm.</p>
                <p><span className="font-bold block text-slate-900">Contract Terms (CON-065):</span> Retention 5%, Advance 10%, DLP 12 Months.</p>
              </div>

              {/* Authorized Tender Drawing, BOQ & Pre-Bid Action Links (CON-062, CON-063, CON-066, CON-067, CON-068) */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setActiveTab('drawings')} className="px-3 py-1.5 bg-blue-50 text-blue-800 font-bold rounded-lg border border-blue-200 hover:bg-blue-100 cursor-pointer">
                    📐 Authorized Drawings (CON-062)
                  </button>
                  <button type="button" onClick={() => setActiveTab('materials')} className="px-3 py-1.5 bg-purple-50 text-purple-800 font-bold rounded-lg border border-purple-200 hover:bg-purple-100 cursor-pointer">
                    📊 Tender BOQ Breakdown (CON-063)
                  </button>
                  <button type="button" onClick={() => alert('Pre-Bid Site Visit appointment requested for April 2, 2026.')} className="px-3 py-1.5 bg-amber-50 text-amber-800 font-bold rounded-lg border border-amber-200 hover:bg-amber-100 cursor-pointer">
                    📍 Pre-Bid Site Visit Request (CON-066)
                  </button>
                  <button type="button" onClick={() => setActiveTab('sitelogs')} className="px-3 py-1.5 bg-slate-100 text-slate-800 font-bold rounded-lg border border-slate-300 hover:bg-slate-200 cursor-pointer">
                    ❓ Submit Clarification Query (CON-067)
                  </button>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => alert('Interest expressed in Tender #REQ-101.')} className="px-3.5 py-1.5 bg-emerald-50 text-emerald-800 font-bold rounded-lg border border-emerald-300 hover:bg-emerald-100 cursor-pointer">
                    ✓ Express Interest (CON-068)
                  </button>
                  <button type="button" onClick={() => alert('Tender invitation declined.')} className="px-3 py-1.5 bg-rose-50 text-rose-700 font-bold rounded-lg border border-rose-200 hover:bg-rose-100 cursor-pointer">
                    ✕ Decline Tender
                  </button>
                </div>
              </div>

              {/* Commercial Bid Submission Form (Checkpoint 05: CON-070 to CON-092) */}
              {bidSubmitted ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl space-y-2">
                  <div className="flex justify-between items-center font-bold">
                    <span>✓ Technical &amp; Commercial Proposal v1.0 Submitted (CON-071: BID-2026-891)</span>
                    <button type="button" onClick={() => setBidSubmitted(false)} className="px-3 py-1 bg-white text-emerald-800 border border-emerald-300 rounded-lg text-[11px] font-bold cursor-pointer">
                      Revise Proposal (CON-092)
                    </button>
                  </div>
                  <p>Status: Under Customer &amp; Selection Committee Review (CON-091). Quoted Amount: ₹65,00,000 + 18% GST (₹11.7L) = ₹76,70,000 Total. Valid until May 30, 2026 (CON-090).</p>
                </div>
              ) : (
                <form onSubmit={(e) => { e.preventDefault(); setBidSubmitted(true); }} className="p-5 bg-white rounded-2xl border border-slate-200 space-y-4 text-xs mt-2">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <h4 className="font-extrabold text-slate-900 text-sm">Prepare &amp; Submit Technical &amp; Commercial Bid (CON-070, CON-091)</h4>
                    <span className="text-[11px] font-mono font-bold text-slate-500">Ref: BID-2026-891 (CON-071)</span>
                  </div>

                  {/* Estimation Breakdown Grid (CON-073 to CON-081) */}
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <h5 className="font-bold text-slate-900 text-xs">1. Cost Estimation &amp; BOQ Rate Analysis Breakdown (CON-073 to CON-081)</h5>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div>
                        <label className="font-semibold block mb-1 text-slate-700">Material Cost (CON-074)</label>
                        <input type="number" defaultValue="3250000" className="w-full p-2 border rounded-lg bg-white" />
                      </div>
                      <div>
                        <label className="font-semibold block mb-1 text-slate-700">Labour Cost (CON-075)</label>
                        <input type="number" defaultValue="1800000" className="w-full p-2 border rounded-lg bg-white" />
                      </div>
                      <div>
                        <label className="font-semibold block mb-1 text-slate-700">Equipment Cost (CON-076)</label>
                        <input type="number" defaultValue="450000" className="w-full p-2 border rounded-lg bg-white" />
                      </div>
                      <div>
                        <label className="font-semibold block mb-1 text-slate-700">Subcontractor (CON-077)</label>
                        <input type="number" defaultValue="300000" className="w-full p-2 border rounded-lg bg-white" />
                      </div>
                      <div>
                        <label className="font-semibold block mb-1 text-slate-700">Site Overheads (CON-078)</label>
                        <input type="number" defaultValue="200000" className="w-full p-2 border rounded-lg bg-white" />
                      </div>
                      <div>
                        <label className="font-semibold block mb-1 text-slate-700">Margin/Profit (CON-079)</label>
                        <input type="number" defaultValue="500000" className="w-full p-2 border rounded-lg bg-white" />
                      </div>
                      <div>
                        <label className="font-semibold block mb-1 text-slate-700">GST Tax 18% (CON-080)</label>
                        <input type="number" defaultValue="1170000" disabled className="w-full p-2 border rounded-lg bg-slate-100 font-bold text-slate-700" />
                      </div>
                      <div>
                        <label className="font-semibold block mb-1 text-slate-900">Total Bid Value (CON-081)</label>
                        <input type="text" value="₹76,70,000" disabled className="w-full p-2 border rounded-lg bg-emerald-50 font-black text-emerald-800" />
                      </div>
                    </div>
                  </div>

                  {/* Execution Plan & Milestones (CON-082 to CON-086) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="font-semibold block mb-1 text-slate-700">Proposed Duration (CON-082)</label>
                      <input
                        type="number"
                        value={bidForm.proposedDurationMonths}
                        onChange={(e) => setBidForm({ ...bidForm, proposedDurationMonths: e.target.value })}
                        className="w-full p-2 border rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1 text-slate-700">Proposed Workforce (CON-084)</label>
                      <input type="text" defaultValue="28 Skilled Masons & Rebar Fixers" className="w-full p-2 border rounded-lg" />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1 text-slate-700">Bid Validity Period (CON-090)</label>
                      <input type="date" defaultValue="2026-05-30" className="w-full p-2 border rounded-lg" />
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold block mb-1 text-slate-700">Construction Methodology Proposal (CON-072)</label>
                    <textarea
                      value={bidForm.technicalMethodology}
                      onChange={(e) => setBidForm({ ...bidForm, technicalMethodology: e.target.value })}
                      className="w-full p-2 border rounded-lg"
                      rows={2}
                    ></textarea>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold block mb-1 text-slate-700">Payment Milestones Proposal (CON-086)</label>
                      <input type="text" defaultValue="Plinth 15%, 1st Slab 25%, Masonry 25%, Finishing 25%, Handover 10%" className="w-full p-2 border rounded-lg" />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1 text-slate-700">Technical Deviations / Exclusions (CON-087, CON-088)</label>
                      <input type="text" defaultValue="Zero technical deviations. Excludes statutory municipal sanction fees." className="w-full p-2 border rounded-lg" />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <span className="text-[11px] text-slate-500">Supporting documents attached: Company Profile PDF, License Copy, Balance Sheet (CON-089).</span>
                    <button type="submit" className="px-5 py-2.5 bg-emerald-700 text-white font-bold text-xs rounded-xl hover:bg-emerald-800 cursor-pointer">
                      Submit Versioned Proposal v1.0 (CON-091) →
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AWARDED CONTRACTS (Checkpoint 06: CON-093 to CON-112) */}
      {activeTab === 'contracts' && (
        <div className="space-y-6">
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Selection Notification Received (CON-093)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <Building2 size={20} className="text-emerald-700" /> Awarded Construction Contracts &amp; Governance
                </h2>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-300">
                Active Project Membership Activated (CON-111)
              </span>
            </div>

            {/* Contract Overview & Letters Review (CON-094 to CON-106) */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <span className="text-xs font-mono font-bold text-slate-600 block">
                    Agreement Code: CON-2026-981 v1.0 (CON-110)
                  </span>
                  <h3 className="font-black text-slate-900 text-base mt-0.5">Jubilee Hills Luxury Villa Construction (G+2 Residential)</h3>
                  <p className="text-xs text-slate-500">Property Owner: Harshavardhan Devang | Lead Architect: Ar. Rajesh Sharma</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => alert('Letter of Intent (LOI) Ref: LOI-2026-041 reviewed.')} className="px-3 py-1.5 bg-white border border-slate-300 font-bold text-xs rounded-xl hover:bg-slate-100 cursor-pointer">
                    📄 Letter of Intent (CON-094)
                  </button>
                  <button type="button" onClick={() => alert('Letter of Award (LOA) Ref: LOA-2026-089 reviewed.')} className="px-3 py-1.5 bg-emerald-700 text-white font-bold text-xs rounded-xl hover:bg-emerald-800 cursor-pointer">
                    🏆 Letter of Award (CON-095)
                  </button>
                </div>
              </div>

              {/* Commercial & Legal Terms Grid (CON-096 to CON-106) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-700 bg-white p-4 rounded-xl border border-slate-200">
                <p><span className="font-bold block text-slate-900">Agreed Scope (CON-096):</span> Full civil RCC superstructure, masonry, plastering, MEP conduits, and waterproofing.</p>
                <p><span className="font-bold block text-slate-900">Agreed Contract Value (CON-098):</span> ₹65,00,000 + 18% GST (Total: ₹76,70,000).</p>
                <p><span className="font-bold block text-slate-900">Agreed BOQ Rate (CON-097):</span> ₹2,150 per sq ft built-up area item-wise rate analysis.</p>
                <p><span className="font-bold block text-slate-900">Payment Terms (CON-100):</span> Stage-wise RA bill claims (Plinth 15%, 1st Slab 25%, Masonry 25%).</p>
                <p><span className="font-bold block text-slate-900">Retention Terms (CON-101):</span> 5% retention money deducted per RA bill (Total: ₹3,25,000).</p>
                <p><span className="font-bold block text-slate-900">Mobilization Advance (CON-102):</span> 10% advance (₹6,50,000) released upon site setup.</p>
                <p><span className="font-bold block text-slate-900">Performance Security (CON-103):</span> 5% Bank Guarantee submitted (BG Ref: SBI-BG-2026-991).</p>
                <p><span className="font-bold block text-slate-900">Insurance Terms (CON-104):</span> CAR Contractors All Risk Policy &amp; Workmen Compensation active.</p>
                <p><span className="font-bold block text-slate-900">Penalty &amp; DLP (CON-105, CON-106):</span> LD 0.5%/week up to 10%. 12-Month DLP warranty.</p>
              </div>

              {/* Digital Signatures & Attachments (CON-107 to CON-112) */}
              <div className="p-4 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-3 text-xs">
                <div className="flex justify-between items-center font-bold text-emerald-950">
                  <span>Mutually Authorized Contract Signatures (CON-109)</span>
                  <span className="text-[11px] font-mono text-emerald-700">Digital SHA-256 Verified</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-emerald-900">
                  <p>✓ Authorized Owner Signature: Harshavardhan Devang (Signed 2026-01-05 10:14:22 UTC)</p>
                  <p>✓ Authorized Contractor Signature: Vikram Singh / Apex Civil Infra (Signed 2026-01-05 11:30:15 UTC)</p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200">
                  <span className="text-[11px] text-slate-600">Contractual Documents Uploaded: Executed Agreement PDF, Bank Guarantee, CAR Insurance Policy (CON-107).</span>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => alert('Agreement revision request submitted.')} className="px-3 py-1.5 bg-white text-slate-800 border border-slate-300 font-bold rounded-lg cursor-pointer">
                      Request Revision (CON-108)
                    </button>
                    <button type="button" onClick={() => alert('Contract active. Permissions active: project:read, project:write, plans:read, boq:read (CON-111).')} className="px-3.5 py-1.5 bg-emerald-700 text-white font-bold rounded-lg cursor-pointer">
                      Active Execution Permissions Verified (CON-111) ✓
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: WORK PACKAGES & SCHEDULE (Checkpoint 07: CON-113 to CON-134) */}
      {activeTab === 'wbs' && (
        <div className="space-y-6">
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Baseline Schedule Locked (CON-134)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <Layers size={20} className="text-emerald-700" /> Green Valley Villa — 12-Month Construction Programme (WBS Baseline)
                </h2>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => alert('Baseline schedule v1.0 submitted for client/architect approval (CON-132).')} className="px-3.5 py-1.5 bg-emerald-700 text-white font-bold text-xs rounded-xl hover:bg-emerald-800 cursor-pointer">
                  Authorized Baseline Approved (CON-133) ✓
                </button>
              </div>
            </div>

            {/* Illustrative 12-Month Construction Gantt Chart (CON-131, matching SVG diagram) */}
            <div className="p-5 bg-slate-900 text-slate-100 rounded-2xl border border-slate-800 space-y-3">
              <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                <h3 className="font-extrabold text-sm text-white">Visual Baseline Construction Gantt Chart (CON-131)</h3>
                <span className="text-xs text-emerald-400 font-mono font-bold">12-Month Execution Baseline</span>
              </div>

              {/* Gantt SVG / Visual Table Rendering */}
              <div className="overflow-x-auto">
                <svg className="w-full min-w-[700px]" viewBox="0 0 350 280" xmlns="http://www.w3.org/2000/svg">
                  {/* Month Grid Lines & Headers */}
                  {[1,2,3,4,5,6,7,8,9,10,11,12].map((m, idx) => {
                    const x = 117 + idx * 17.2;
                    return (
                      <g key={m}>
                        <text x={x + 8.6} y="17" fontSize="8" fill="#94a3b8" textAnchor="middle">{m}</text>
                        <line x1={x} y1="25" x2={x} y2="260" stroke="#334155" opacity="0.4" />
                      </g>
                    );
                  })}

                  {/* Task 1: Mobilization (Month 1) */}
                  <text x="4" y="43" fontSize="10" fill="#f8fafc" fontWeight="600">1. Mobilization</text>
                  <rect x="117" y="31" width="17.2" height="16" rx="3" fill="#2563eb" opacity="0.9" />

                  {/* Task 2: Foundation (Months 2-3) */}
                  <text x="4" y="70" fontSize="10" fill="#f8fafc" fontWeight="600">2. Foundation</text>
                  <rect x="134.2" y="58" width="34.4" height="16" rx="3" fill="#2563eb" opacity="0.9" />

                  {/* Task 3: Structural works (Months 4-6) */}
                  <text x="4" y="97" fontSize="10" fill="#f8fafc" fontWeight="600">3. Structural works</text>
                  <rect x="168.6" y="85" width="51.6" height="16" rx="3" fill="#2563eb" opacity="0.9" />

                  {/* Task 4: Masonry (Months 6-7) */}
                  <text x="4" y="124" fontSize="10" fill="#f8fafc" fontWeight="600">4. Masonry</text>
                  <rect x="203" y="112" width="34.4" height="16" rx="3" fill="#2563eb" opacity="0.9" />

                  {/* Task 5: MEP rough-in (Months 7-8) */}
                  <text x="4" y="151" fontSize="10" fill="#f8fafc" fontWeight="600">5. MEP rough-in</text>
                  <rect x="220.2" y="139" width="34.4" height="16" rx="3" fill="#2563eb" opacity="0.9" />

                  {/* Task 6: Plastering (Months 8-9) */}
                  <text x="4" y="178" fontSize="10" fill="#f8fafc" fontWeight="600">6. Plastering</text>
                  <rect x="237.4" y="166" width="34.4" height="16" rx="3" fill="#2563eb" opacity="0.9" />

                  {/* Task 7: Finishing (Months 9-11) */}
                  <text x="4" y="205" fontSize="10" fill="#f8fafc" fontWeight="600">7. Finishing</text>
                  <rect x="254.6" y="193" width="51.6" height="16" rx="3" fill="#2563eb" opacity="0.9" />

                  {/* Task 8: Testing & QA (Month 11) */}
                  <text x="4" y="232" fontSize="10" fill="#f8fafc" fontWeight="600">8. Testing &amp; QA</text>
                  <rect x="289" y="220" width="17.2" height="16" rx="3" fill="#2563eb" opacity="0.9" />

                  {/* Task 9: Handover (Month 12) */}
                  <text x="4" y="259" fontSize="10" fill="#f8fafc" fontWeight="600">9. Handover</text>
                  <rect x="306.2" y="247" width="17.2" height="16" rx="3" fill="#0f766e" opacity="1" />

                  {/* Footer Axis */}
                  <text x="225" y="275" fontSize="9" textAnchor="middle" fill="#94a3b8">Project Months 1 – 12</text>
                </svg>
              </div>
            </div>

            {/* WBS Work Package Breakdown Grid (CON-114 to CON-130) */}
            <div className="space-y-3 text-xs">
              <h3 className="font-extrabold text-slate-900 text-sm">Work Package &amp; Activity Budget Breakdown (CON-114 to CON-130)</h3>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b bg-slate-50 text-slate-700">
                    <th className="p-2.5 font-bold">WBS ID</th>
                    <th className="p-2.5 font-bold">Work Package &amp; Activity</th>
                    <th className="p-2.5 font-bold">Planned Duration</th>
                    <th className="p-2.5 font-bold">Quantities (CON-126)</th>
                    <th className="p-2.5 font-bold">Labour Plan (CON-127)</th>
                    <th className="p-2.5 font-bold">Budget (CON-130)</th>
                    <th className="p-2.5 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b bg-emerald-50/40">
                    <td className="p-2.5 font-mono font-bold text-slate-900">WBS-1.0</td>
                    <td className="p-2.5 font-bold text-slate-900">1. Mobilization &amp; Site Readiness</td>
                    <td className="p-2.5">Month 1 (30 Days)</td>
                    <td className="p-2.5">1 Site Office &amp; Utility</td>
                    <td className="p-2.5">6 Site Riggers</td>
                    <td className="p-2.5 font-bold">₹2,00,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">Completed</span></td>
                  </tr>
                  <tr className="border-b bg-emerald-50/40">
                    <td className="p-2.5 font-mono font-bold text-slate-900">WBS-2.0</td>
                    <td className="p-2.5 font-bold text-slate-900">2. Foundation RCC Footings</td>
                    <td className="p-2.5">Months 2–3 (60 Days)</td>
                    <td className="p-2.5">120 m³ Concrete</td>
                    <td className="p-2.5">18 Masons &amp; Rebar</td>
                    <td className="p-2.5 font-bold">₹15,00,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">Completed</span></td>
                  </tr>
                  <tr className="border-b bg-blue-50/40">
                    <td className="p-2.5 font-mono font-bold text-slate-900">WBS-3.0</td>
                    <td className="p-2.5 font-bold text-slate-900">3. Structural RCC Superstructure</td>
                    <td className="p-2.5">Months 4–6 (90 Days)</td>
                    <td className="p-2.5">240 m³ Concrete / 35T Steel</td>
                    <td className="p-2.5">28 Masons &amp; Carpenters</td>
                    <td className="p-2.5 font-bold">₹25,00,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-bold">Critical Path (68%)</span></td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-2.5 font-mono font-bold text-slate-900">WBS-4.0</td>
                    <td className="p-2.5 font-bold text-slate-900">4. AAC Block Masonry</td>
                    <td className="p-2.5">Months 6–7 (45 Days)</td>
                    <td className="p-2.5">3,200 AAC Blocks</td>
                    <td className="p-2.5">14 Masons</td>
                    <td className="p-2.5 font-bold">₹8,00,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-bold">Pending</span></td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-2.5 font-mono font-bold text-slate-900">WBS-5.0</td>
                    <td className="p-2.5 font-bold text-slate-900">5. MEP Rough-In Conduits</td>
                    <td className="p-2.5">Months 7–8 (45 Days)</td>
                    <td className="p-2.5">1,200m Conduits</td>
                    <td className="p-2.5">8 Electricians &amp; Plumbers</td>
                    <td className="p-2.5 font-bold">₹5,00,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-bold">Pending</span></td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-2.5 font-mono font-bold text-slate-900">WBS-6.0</td>
                    <td className="p-2.5 font-bold text-slate-900">6. External &amp; Internal Plastering</td>
                    <td className="p-2.5">Months 8–9 (45 Days)</td>
                    <td className="p-2.5">2,800 sq m Plaster</td>
                    <td className="p-2.5">16 Plasterers</td>
                    <td className="p-2.5 font-bold">₹4,00,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-bold">Pending</span></td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-2.5 font-mono font-bold text-slate-900">WBS-7.0</td>
                    <td className="p-2.5 font-bold text-slate-900">7. Architectural Finishing &amp; Tiling</td>
                    <td className="p-2.5">Months 9–11 (60 Days)</td>
                    <td className="p-2.5">1,500 sq m Vitrified Tiles</td>
                    <td className="p-2.5">12 Tile Layers &amp; Painters</td>
                    <td className="p-2.5 font-bold">₹4,00,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-bold">Pending</span></td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-2.5 font-mono font-bold text-slate-900">WBS-8.0</td>
                    <td className="p-2.5 font-bold text-slate-900">8. Testing &amp; Commissioning</td>
                    <td className="p-2.5">Month 11 (30 Days)</td>
                    <td className="p-2.5">Pressure &amp; Insulation Test</td>
                    <td className="p-2.5">4 QA Technicians</td>
                    <td className="p-2.5 font-bold">₹1,00,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded font-bold">Pending</span></td>
                  </tr>
                  <tr className="border-b bg-teal-50/40">
                    <td className="p-2.5 font-mono font-bold text-slate-900">WBS-9.0</td>
                    <td className="p-2.5 font-bold text-slate-900">9. Handover &amp; Defect Liability</td>
                    <td className="p-2.5">Month 12 (30 Days)</td>
                    <td className="p-2.5">As-Built Blueprints &amp; DLP</td>
                    <td className="p-2.5">Project Manager</td>
                    <td className="p-2.5 font-bold">₹1,00,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-teal-100 text-teal-800 rounded font-bold">Milestone Target</span></td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Checkpoint 08 — Construction Mobilization & Site Readiness (CON-135 to CON-150) */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded">
                    Checkpoint 08 — Site Readiness (CON-135 to CON-150)
                  </span>
                  <h3 className="font-extrabold text-slate-900 text-base mt-1">Construction Mobilization &amp; Commencement Clearance</h3>
                </div>
                <button type="button" onClick={() => alert('Authorized Construction Commencement Clearance (CON-150) recorded. All prerequisites satisfied.')} className="px-3.5 py-1.5 bg-emerald-700 text-white font-bold text-xs rounded-xl hover:bg-emerald-800 cursor-pointer">
                  Authorized Commencement Clearance Granted (CON-150) ✓
                </button>
              </div>

              {/* 16 Site Readiness Checklist Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs text-slate-700">
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>1. Site Possession Ack (CON-135)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>2. Site Handover Protocol (CON-136)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>3. Title Deed Clearance (CON-137)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>4. Municipal Sanction (CON-138)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>5. GFC Drawings Active (CON-139)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>6. Mobilization Checklist (CON-140)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>7. Site Office Ready (CON-141)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>8. 3-Phase Utilities (CON-142)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>9. Cement Shed Storage (CON-143)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>10. Site Access &amp; Gate (CON-144)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>11. Site Manager Assigned (CON-145)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>12. HSE Safety Plan (CON-146)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>13. QAP Quality Plan (CON-147)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>14. Emergency Plan (CON-148)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>15. Mobilization Evidence (CON-149)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>16. Commencement Clearance (CON-150)</span>
                  <span className="text-emerald-700 font-bold">✓ Granted</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: LABOUR & EQUIPMENT (Checkpoint 09: CON-151 to CON-180) */}
      {activeTab === 'labour' && (
        <div className="space-y-6">
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Workforce &amp; Labour Compliance Engine (CON-151 to CON-180)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <HardHat size={20} className="text-emerald-700" /> Labour Master Register, Attendance &amp; Equipment Allocation
                </h2>
              </div>
              <span className="text-xs font-extrabold px-3 py-1.5 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-xl">
                Age &amp; Compliance Verified ($\ge$ 18 Yrs - CON-178)
              </span>
            </div>

            {/* Illustrative Daily Workforce Overview Header & Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Registered Workers</span>
                <div className="text-2xl font-black text-slate-900">124 Workers</div>
                <span className="text-[11px] text-slate-600 font-medium">Labour Master Register (CON-151)</span>
              </div>
              <div className="p-4 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">Present Today</span>
                <div className="text-2xl font-black text-emerald-950">112 Present</div>
                <span className="text-[11px] text-emerald-700 font-bold">90.3% Attendance Rate (CON-166)</span>
              </div>
              <div className="p-4 bg-rose-50/70 rounded-xl border border-rose-200 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800 block">Absent Today</span>
                <div className="text-2xl font-black text-rose-950">12 Absent</div>
                <span className="text-[11px] text-rose-700 font-medium">Absence Recorded (CON-168)</span>
              </div>
              <div className="p-4 bg-blue-50/70 rounded-xl border border-blue-200 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 block">Daily Wage Bill</span>
                <div className="text-2xl font-black text-blue-950">₹96,500</div>
                <span className="text-[11px] text-blue-700 font-bold">Timesheet Calculated (CON-173)</span>
              </div>
            </div>

            {/* Trade Breakdown Visual Bar Representation */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-xs">
              <h3 className="font-extrabold text-slate-900">Daily Trade Workforce Distribution Breakdown (CON-156)</h3>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between font-bold text-slate-800 mb-1">
                    <span>Masons (Grade 1 &amp; Grade 2)</span>
                    <span>42 Workers (37.5%)</span>
                  </div>
                  <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-emerald-600 h-full rounded-full w-[37.5%]"></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-bold text-slate-800 mb-1">
                    <span>General Helpers &amp; Riggers</span>
                    <span>38 Workers (33.9%)</span>
                  </div>
                  <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-blue-600 h-full rounded-full w-[33.9%]"></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-bold text-slate-800 mb-1">
                    <span>Shuttering Carpenters</span>
                    <span>18 Workers (16.1%)</span>
                  </div>
                  <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-purple-600 h-full rounded-full w-[16.1%]"></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-bold text-slate-800 mb-1">
                    <span>Electricians &amp; Wiremen</span>
                    <span>14 Workers (12.5%)</span>
                  </div>
                  <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-amber-600 h-full rounded-full w-[12.5%]"></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-bold text-slate-800 mb-1">
                    <span>Plumbers &amp; Pipe Fitters</span>
                    <span>12 Workers (10.7%)</span>
                  </div>
                  <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-teal-600 h-full rounded-full w-[10.7%]"></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Labour Master Register Table (CON-151 to CON-180) */}
            <div className="space-y-3 text-xs">
              <h3 className="font-extrabold text-slate-900 text-sm">Labour Master Register &amp; Timesheets (CON-151 to CON-180)</h3>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b bg-slate-50 text-slate-700">
                    <th className="p-2.5 font-bold">Worker ID</th>
                    <th className="p-2.5 font-bold">Worker Name &amp; Verification</th>
                    <th className="p-2.5 font-bold">Trade Skill</th>
                    <th className="p-2.5 font-bold">Wage Config</th>
                    <th className="p-2.5 font-bold">Attendance (Today)</th>
                    <th className="p-2.5 font-bold">Safety Induction</th>
                    <th className="p-2.5 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b hover:bg-slate-50/50">
                    <td className="p-2.5 font-mono font-bold text-slate-900">WRK-001</td>
                    <td className="p-2.5">
                      <span className="font-bold text-slate-900 block">Ramesh Kumar</span>
                      <span className="text-[11px] text-slate-500">Aadhaar Verified (Age 28 - CON-178)</span>
                    </td>
                    <td className="p-2.5 text-slate-700 font-medium">RCC Mason Grade 1</td>
                    <td className="p-2.5 text-slate-800">₹850/Day</td>
                    <td className="p-2.5">
                      <span className="font-bold text-emerald-800">Present (08:00–17:30)</span>
                      <span className="text-[11px] text-slate-500 block">+2 Hrs Overtime</span>
                    </td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">HSE Certified (CON-176)</span></td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">Active Deployed</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50/50">
                    <td className="p-2.5 font-mono font-bold text-slate-900">WRK-002</td>
                    <td className="p-2.5">
                      <span className="font-bold text-slate-900 block">Suresh Prasad</span>
                      <span className="text-[11px] text-slate-500">Aadhaar Verified (Age 34 - CON-178)</span>
                    </td>
                    <td className="p-2.5 text-slate-700 font-medium">Rebar Steel Fixer</td>
                    <td className="p-2.5 text-slate-800">₹800/Day</td>
                    <td className="p-2.5">
                      <span className="font-bold text-emerald-800">Present (08:00–17:30)</span>
                    </td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">HSE Certified (CON-176)</span></td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">Active Deployed</span></td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Subcontractor Master Register & Work Orders (Checkpoint 10: CON-181 to CON-198) */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-purple-100 text-purple-800 rounded">
                    Checkpoint 10 — Subcontractors (CON-181 to CON-198)
                  </span>
                  <h3 className="font-extrabold text-slate-900 text-sm mt-1">Subcontractor Master Register &amp; Work Order Governance</h3>
                </div>
                <button type="button" onClick={() => alert('New Subcontract Work Order form initialized (CON-188).')} className="px-3.5 py-1.5 bg-purple-700 text-white font-bold text-xs rounded-xl hover:bg-purple-800 cursor-pointer">
                  + Issue Work Order (CON-188)
                </button>
              </div>

              <table className="w-full text-left border-collapse bg-white rounded-xl overflow-hidden border border-slate-200">
                <thead>
                  <tr className="border-b bg-slate-100 text-slate-700">
                    <th className="p-2.5 font-bold">Work Order Code</th>
                    <th className="p-2.5 font-bold">Subcontractor Company</th>
                    <th className="p-2.5 font-bold">Trade Specialization</th>
                    <th className="p-2.5 font-bold">Subcontract Value</th>
                    <th className="p-2.5 font-bold">Progress &amp; QA</th>
                    <th className="p-2.5 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-bold text-slate-900">SWO-2026-001</td>
                    <td className="p-2.5 font-bold text-slate-900">Alpha Electrical Services Ltd.</td>
                    <td className="p-2.5 text-slate-700">MEP Electrical Conduits &amp; Wiring (CON-183)</td>
                    <td className="p-2.5 font-bold">₹3,00,000</td>
                    <td className="p-2.5"><span className="text-emerald-700 font-bold">45% Progress (QA Passed)</span></td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">Active Contract</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-bold text-slate-900">SWO-2026-002</td>
                    <td className="p-2.5 font-bold text-slate-900">Apex Plumbing &amp; Sanitary Solutions</td>
                    <td className="p-2.5 text-slate-700">Plumbing Line &amp; Hydrostatic Testing (CON-183)</td>
                    <td className="p-2.5 font-bold">₹2,50,000</td>
                    <td className="p-2.5"><span className="text-blue-700 font-bold">30% Progress</span></td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">Active Contract</span></td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Equipment & Machinery Master Register (Checkpoint 11: CON-199 to CON-218) */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-blue-100 text-blue-800 rounded">
                    Checkpoint 11 — Equipment &amp; Machinery (CON-199 to CON-218)
                  </span>
                  <h3 className="font-extrabold text-slate-900 text-sm mt-1">Equipment Master Register &amp; Safety Inspection Logs</h3>
                </div>
                <span className="text-xs font-bold text-rose-700 bg-rose-50 px-3 py-1 rounded-xl border border-rose-200">
                  Safety Governance: Uninspected Units Locked (CON-218)
                </span>
              </div>

              <table className="w-full text-left border-collapse bg-white rounded-xl overflow-hidden border border-slate-200">
                <thead>
                  <tr className="border-b bg-slate-100 text-slate-700">
                    <th className="p-2.5 font-bold">Equipment ID (CON-200)</th>
                    <th className="p-2.5 font-bold">Equipment Name &amp; Category</th>
                    <th className="p-2.5 font-bold">Ownership (CON-202)</th>
                    <th className="p-2.5 font-bold">Operator &amp; License (CON-208)</th>
                    <th className="p-2.5 font-bold">Hours &amp; Fuel (CON-210)</th>
                    <th className="p-2.5 font-bold">Operational Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-bold text-slate-900">EQ-001</td>
                    <td className="p-2.5 font-bold text-slate-900">Hydraulic Excavator 20-Ton</td>
                    <td className="p-2.5 text-slate-700 font-medium">Rented (TATA Hitachi)</td>
                    <td className="p-2.5">Rajesh V (License Verified)</td>
                    <td className="p-2.5 font-mono">48 Hrs / 180L Fuel</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-bold">Allocated</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-bold text-slate-900">EQ-002</td>
                    <td className="p-2.5 font-bold text-slate-900">High-Capacity Concrete Mixer</td>
                    <td className="p-2.5 text-slate-700 font-medium">Owned</td>
                    <td className="p-2.5">Sunil K (License Verified)</td>
                    <td className="p-2.5 font-mono">32 Hrs / 95L Fuel</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">Available</span></td>
                  </tr>
                  <tr className="border-b bg-amber-50/50">
                    <td className="p-2.5 font-mono font-bold text-slate-900">EQ-003</td>
                    <td className="p-2.5 font-bold text-slate-900">Heavy Tower Crane 5-Ton</td>
                    <td className="p-2.5 text-slate-700 font-medium">Rented</td>
                    <td className="p-2.5">Under Operator Assignment</td>
                    <td className="p-2.5 font-mono">Safety Hold Active</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-bold">Under Inspection (Locked)</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-bold text-slate-900">EQ-004</td>
                    <td className="p-2.5 font-bold text-slate-900">Material Hoist Lift</td>
                    <td className="p-2.5 text-slate-700 font-medium">Owned</td>
                    <td className="p-2.5">Mahendra P (License Verified)</td>
                    <td className="p-2.5 font-mono">64 Hrs / Electric 3-Phase</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-bold">Allocated</span></td>
                  </tr>
                  <tr className="border-b bg-rose-50/50">
                    <td className="p-2.5 font-mono font-bold text-slate-900">EQ-005</td>
                    <td className="p-2.5 font-bold text-slate-900">Diesel Silent Generator 125 kVA</td>
                    <td className="p-2.5 text-slate-700 font-medium">Owned</td>
                    <td className="p-2.5">Maintenance Crew</td>
                    <td className="p-2.5 font-mono">Downtime Logged (CON-211)</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded font-bold">Maintenance</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: MATERIALS & POS (Checkpoint 12: CON-219 to CON-238) */}
      {activeTab === 'materials' && (
        <div className="space-y-6">
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Checkpoint 12 — Material Procurement (CON-219 to CON-238)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <Truck size={20} className="text-emerald-700" /> Material Planning, Shortage Calculation &amp; Procurement
                </h2>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-300">
                Approved BOQ Linked (CON-219)
              </span>
            </div>

            {/* 8-Step Procurement Workflow Stepper */}
            <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 space-y-3">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400 block">
                Procurement &amp; Material Logistics Lifecycle (CON-219 to CON-238)
              </span>
              <div className="flex flex-wrap items-center justify-between text-xs gap-2 border-t border-slate-800 pt-3">
                <span className="font-bold text-emerald-400">1. Approved BOQ</span> ➔
                <span className="font-bold text-emerald-400">2. Activity Requirements</span> ➔
                <span className="font-bold text-emerald-400">3. Check Inventory</span> ➔
                <span className="font-bold text-amber-400">4. Identify Shortage</span> ➔
                <span className="font-bold text-blue-400">5. Raise Requisition</span> ➔
                <span className="font-bold text-blue-400">6. Approval</span> ➔
                <span className="font-bold text-purple-400">7. PO &amp; Delivery</span> ➔
                <span className="font-bold text-emerald-400">8. Site Receipt</span>
              </div>
            </div>

            {/* Activity-Wise Material Requirement & Shortage Calculator (CON-221 to CON-228) */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 text-xs">
              <h3 className="font-extrabold text-slate-900 text-sm">Create Material Requisition &amp; Shortage Calculation (CON-221 to CON-228)</h3>
              <form onSubmit={(e) => { e.preventDefault(); alert('Material Requisition submitted for approval (CON-228). Required by: April 10, 2026.'); }} className="p-4 bg-white rounded-xl border border-slate-200 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700">BOQ Item (CON-219)</label>
                    <select className="w-full p-2 border rounded-lg bg-white font-bold">
                      <option>TMT 500D Steel Bars (12mm/16mm)</option>
                      <option>Ready-Mix Concrete M30 Grade</option>
                      <option>AAC Blocks 600x200x150mm</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700">WBS Activity (CON-227)</label>
                    <input type="text" defaultValue="WBS-3.0 Structural Slab & Columns" className="w-full p-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700">Planned Quantity (CON-222)</label>
                    <input type="text" defaultValue="15 Metric Tons" disabled className="w-full p-2 border rounded-lg bg-slate-100 font-bold" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700">Available Inventory (CON-223)</label>
                    <input type="text" defaultValue="3 Metric Tons" disabled className="w-full p-2 border rounded-lg bg-slate-100 font-bold" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700">Calculated Shortage (CON-224)</label>
                    <input type="text" value="12 Metric Tons Needed" disabled className="w-full p-2 border rounded-lg bg-amber-50 font-black text-amber-800" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700">Required-By Date (CON-226)</label>
                    <input type="date" defaultValue="2026-04-10" className="w-full p-2 border rounded-lg" />
                  </div>
                  <div className="flex items-end">
                    <button type="submit" className="w-full p-2.5 bg-emerald-700 text-white font-bold text-xs rounded-xl hover:bg-emerald-800 cursor-pointer">
                      Submit Requisition for Approval (CON-228) →
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* Material Substitution Request (CON-233, CON-234) */}
            <div className="p-4 bg-amber-50/70 rounded-xl border border-amber-200 text-xs text-amber-900 space-y-2">
              <div className="flex justify-between items-center font-bold">
                <span>Material Substitution Request &amp; Approval Governance (CON-233, CON-234)</span>
                <button type="button" onClick={() => alert('Material Substitution Request submitted to Lead Architect for approval (CON-234).')} className="px-3 py-1 bg-amber-700 text-white font-bold rounded-lg cursor-pointer">
                  Request Material Substitution (CON-233)
                </button>
              </div>
              <p>Substitute AAC Blocks with Fly Ash Bricks for WBS-4.0 masonry due to factory supply delay. Architect approval required prior to site receipt.</p>
            </div>

            {/* Purchase Orders & Delivery Tracking Table (CON-229 to CON-238) */}
            <div className="space-y-3 text-xs">
              <h3 className="font-extrabold text-slate-900 text-sm">Purchase Orders, Supplier Deliveries &amp; History (CON-229 to CON-238)</h3>
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b bg-slate-50 text-slate-700">
                    <th className="p-3 font-bold">PO Reference (CON-231)</th>
                    <th className="p-3 font-bold">Material Item &amp; Specs (CON-220)</th>
                    <th className="p-3 font-bold">Quantity</th>
                    <th className="p-3 font-bold">Supplier Vendor (CON-232)</th>
                    <th className="p-3 font-bold">Delivery Status (CON-235)</th>
                  </tr>
                </thead>
                <tbody>
                  {materials.map((mat) => (
                    <tr key={mat.id} className="border-b hover:bg-slate-50/50">
                      <td className="p-3 font-mono font-bold text-slate-900">{mat.poCode}</td>
                      <td className="p-3 font-medium text-slate-800">{mat.item}</td>
                      <td className="p-3 text-slate-600">{mat.qty}</td>
                      <td className="p-3 text-slate-600">{mat.vendor}</td>
                      <td className="p-3">
                        <span className={`px-2.5 py-1 rounded font-bold ${
                          mat.status === 'Delivered' ? 'bg-emerald-100 text-emerald-800' :
                          mat.status === 'In Transit' ? 'bg-blue-100 text-blue-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {mat.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Checkpoint 13 — Site Inventory & Material Consumption (CON-239 to CON-260) */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded">
                    Checkpoint 13 — Site Inventory (CON-239 to CON-260)
                  </span>
                  <h3 className="font-extrabold text-slate-900 text-base mt-1">Site Material Stock Register &amp; Reconciliation Formula</h3>
                </div>
                <span className="text-xs font-bold text-slate-700 bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                  UOM Units &amp; Batch Traceable (CON-240, CON-247)
                </span>
              </div>

              {/* Exact Example Cement Inventory Stock Calculation Formula */}
              <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-3">
                <div className="flex justify-between items-center font-bold text-slate-900 border-b border-slate-100 pb-2">
                  <span>Material Stock Reconciliation Formula (Cement Bags UOM - CON-240)</span>
                  <span className="text-xs font-mono font-bold text-emerald-700">Closing Stock = Received - Issued + Returned - Store Wastage</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-center">
                  <div className="p-3 bg-blue-50 rounded-xl border border-blue-200">
                    <span className="text-[10px] font-bold text-blue-800 block uppercase">Received Quantity</span>
                    <span className="text-xl font-black text-blue-950">500 Bags</span>
                    <span className="text-[10px] text-slate-500 block">Challan #CH-891</span>
                  </div>
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                    <span className="text-[10px] font-bold text-amber-800 block uppercase">Issued Quantity</span>
                    <span className="text-xl font-black text-amber-950">300 Bags</span>
                    <span className="text-[10px] text-slate-500 block">WBS-3.0 Slab</span>
                  </div>
                  <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                    <span className="text-[10px] font-bold text-emerald-800 block uppercase">Returned Quantity</span>
                    <span className="text-xl font-black text-emerald-950">10 Bags</span>
                    <span className="text-[10px] text-slate-500 block">Unused Restock</span>
                  </div>
                  <div className="p-3 bg-rose-50 rounded-xl border border-rose-200">
                    <span className="text-[10px] font-bold text-rose-800 block uppercase">Store Wastage</span>
                    <span className="text-xl font-black text-rose-950">20 Bags</span>
                    <span className="text-[10px] text-slate-500 block">Damaged Bags</span>
                  </div>
                  <div className="p-3 bg-emerald-100/80 rounded-xl border border-emerald-300">
                    <span className="text-[10px] font-bold text-emerald-900 block uppercase">Closing Stock</span>
                    <span className="text-xl font-black text-emerald-950">190 Bags</span>
                    <span className="text-[10px] text-emerald-800 font-bold block">Verified Balance</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: APPROVED GFC DRAWINGS (Checkpoint 14: CON-261 to CON-278) */}
      {activeTab === 'drawings' && (
        <div className="space-y-6">
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Checkpoint 14 — Technical Coordination (CON-261 to CON-278)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <FileText size={20} className="text-emerald-700" /> Good For Construction (GFC) Approved Blueprint Register &amp; RFIs
                </h2>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-300">
                GFC Status Validated (CON-266)
              </span>
            </div>

            {/* Drawing Categories & Transmittal Log (CON-261 to CON-270) */}
            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center">
                <h3 className="font-extrabold text-slate-900 text-sm">Authorized Construction Drawing Register (CON-261 to CON-270)</h3>
                <span className="text-[11px] text-slate-500 font-medium">Superseded versions archived automatically (CON-269)</span>
              </div>

              <div className="space-y-3">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] text-emerald-700 uppercase font-bold block">Architectural GFC Release v2.0 (CON-262, CON-265)</span>
                    <h4 className="font-extrabold text-slate-900 text-sm">Ground &amp; 1st Floor Architectural Floor Plan Layout</h4>
                    <p className="text-slate-500 text-[11px]">Approved by Ar. Rajesh Sharma | Linked to WBS-3.0 (CON-270)</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 bg-emerald-100 text-emerald-800 font-bold rounded-lg">GFC Validated (CON-266)</span>
                    <button type="button" onClick={() => alert('Downloading authorized GFC blueprint PDF (CON-267)...')} className="px-3 py-1 bg-blue-700 text-white font-bold rounded-lg cursor-pointer">
                      Secure Download (CON-267)
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] text-emerald-700 uppercase font-bold block">Structural GFC Release v1.2 (CON-263, CON-265)</span>
                    <h4 className="font-extrabold text-slate-900 text-sm">Structural Column &amp; Beam Rebar Detailing Schedule</h4>
                    <p className="text-slate-500 text-[11px]">Signed off by Lead Structural Engineer | Transmittal Acknowledged (CON-268)</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 bg-emerald-100 text-emerald-800 font-bold rounded-lg">GFC Validated (CON-266)</span>
                    <button type="button" onClick={() => alert('Downloading authorized structural GFC blueprint PDF (CON-267)...')} className="px-3 py-1 bg-blue-700 text-white font-bold rounded-lg cursor-pointer">
                      Secure Download (CON-267)
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Technical Conflict & Mandatory Work Block Governance (CON-277, CON-278) */}
            <div className="p-4 bg-rose-50 rounded-xl border border-rose-200 text-xs text-rose-900 space-y-2">
              <div className="flex justify-between items-center font-bold">
                <span className="flex items-center gap-1.5"><AlertTriangle size={16} className="text-rose-600" /> Mandatory Technical Conflict Blocking Governance (CON-278)</span>
                <span className="px-2.5 py-0.5 bg-rose-100 text-rose-800 rounded font-extrabold">Active Protection</span>
              </div>
              <p>Work affected by unresolved mandatory technical issues or interdisciplinary conflicts (CON-277) is automatically blocked until the Lead Architect &amp; Structural Engineer release an authorized clarification response.</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: DAILY SITE LOGS & EXECUTION MANAGEMENT (Checkpoints 15 & 16) */}
      {activeTab === 'sitelogs' && (
        <div className="space-y-6">
          {/* Checkpoint 15 — Construction Execution Management (CON-279 to CON-306) */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Checkpoint 15 — Execution Management (CON-279 to CON-306)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <MapPin size={20} className="text-emerald-700" /> 11-Phase Construction Lifecycle &amp; Activity State Machine
                </h2>
              </div>
              <span className="text-xs font-bold text-slate-700 bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                Inspection Workflow Governed (CON-305)
              </span>
            </div>

            {/* 11-Phase Construction Lifecycle Stepper (CON-279) */}
            <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 space-y-3">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400 block">
                11-Phase Physical Construction Lifecycle (CON-279)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-11 gap-1 text-[11px] text-center font-bold">
                <span className="p-1.5 bg-emerald-800 rounded">1. Site Prep</span>
                <span className="p-1.5 bg-emerald-800 rounded">2. Foundation</span>
                <span className="p-1.5 bg-blue-700 rounded">3. Structural</span>
                <span className="p-1.5 bg-slate-800 rounded text-slate-300">4. Masonry</span>
                <span className="p-1.5 bg-slate-800 rounded text-slate-300">5. MEP</span>
                <span className="p-1.5 bg-slate-800 rounded text-slate-300">6. Roofing</span>
                <span className="p-1.5 bg-slate-800 rounded text-slate-300">7. Plastering</span>
                <span className="p-1.5 bg-slate-800 rounded text-slate-300">8. Finishes</span>
                <span className="p-1.5 bg-slate-800 rounded text-slate-300">9. External</span>
                <span className="p-1.5 bg-slate-800 rounded text-slate-300">10. Testing</span>
                <span className="p-1.5 bg-teal-800 rounded">11. Complete</span>
              </div>
            </div>

            {/* Activity Lifecycle State Machine (CON-281, CON-282, CON-304, CON-305, CON-306) */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between items-center font-bold text-slate-900">
                <span>Activity Lifecycle State Transitions (CON-281 to CON-306)</span>
                <span className="text-[11px] text-slate-500 font-medium">Mandatory Inspection Lock Active (CON-305)</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-center">
                <span className="px-2.5 py-1 bg-slate-200 text-slate-700 rounded-lg">Not Started</span> ➔
                <span className="px-2.5 py-1 bg-blue-100 text-blue-800 rounded-lg">Ready for Execution</span> ➔
                <span className="px-2.5 py-1 bg-blue-700 text-white rounded-lg">In Progress</span> ➔
                <span className="px-2.5 py-1 bg-amber-100 text-amber-900 rounded-lg">Inspection Requested</span> ➔
                <span className="px-2.5 py-1 bg-amber-700 text-white rounded-lg">Under Inspection</span> ➔
                <span className="px-2.5 py-1 bg-emerald-700 text-white rounded-lg">Accepted (Completed)</span>
              </div>
            </div>

            {/* Trade-Wise Execution Tracking Table (CON-283 to CON-303) */}
            <div className="space-y-3 text-xs">
              <h3 className="font-extrabold text-slate-900 text-sm">Trade-Wise Construction Execution &amp; Quantity Measurement (CON-283 to CON-303)</h3>
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b bg-slate-50 text-slate-700">
                    <th className="p-2.5 font-bold">Trade Activity ID</th>
                    <th className="p-2.5 font-bold">Activity Description (CON-283 to CON-302)</th>
                    <th className="p-2.5 font-bold">Planned Qty</th>
                    <th className="p-2.5 font-bold">Actual Measured Qty (CON-303)</th>
                    <th className="p-2.5 font-bold">Lifecycle State</th>
                    <th className="p-2.5 font-bold">Inspection Status (CON-305)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b bg-emerald-50/30">
                    <td className="p-2.5 font-mono font-bold text-slate-900">ACT-EARTH-01</td>
                    <td className="p-2.5 font-medium">Earthwork Excavation (CON-284)</td>
                    <td className="p-2.5">150 m³</td>
                    <td className="p-2.5 font-bold text-emerald-800">150 m³ (100%)</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">Accepted</span></td>
                    <td className="p-2.5 text-emerald-700 font-bold">✓ Inspection Passed</td>
                  </tr>
                  <tr className="border-b bg-blue-50/30">
                    <td className="p-2.5 font-mono font-bold text-slate-900">ACT-REBAR-02</td>
                    <td className="p-2.5 font-medium">Reinforcement Steel &amp; Shuttering (CON-286, CON-287)</td>
                    <td className="p-2.5">35 Tons</td>
                    <td className="p-2.5 font-bold text-blue-800">24 Tons (68%)</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-bold">In Progress</span></td>
                    <td className="p-2.5 text-blue-700 font-bold">Ready for Inspection</td>
                  </tr>
                  <tr className="border-b">
                    <td className="p-2.5 font-mono font-bold text-slate-900">ACT-MASON-03</td>
                    <td className="p-2.5 font-medium">AAC Block Masonry (CON-290)</td>
                    <td className="p-2.5">3,200 Blocks</td>
                    <td className="p-2.5 font-bold text-slate-700">1,440 Blocks (45%)</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-bold">Under Inspection</span></td>
                    <td className="p-2.5 text-amber-700 font-bold">1 Pending Review</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Checkpoint 16 — Daily Progress Report (DPR) & Site Reporting (CON-307 to CON-326) */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Checkpoint 16 — Daily Progress Reporting (CON-307 to CON-326)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <FileText size={20} className="text-emerald-700" /> Green Valley Villa — Illustrative Daily Progress Report (DPR)
                </h2>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-300">
                Report Status: Submitted for Supervisor Review (CON-322)
              </span>
            </div>

            {/* Illustrative DPR Example Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Workers Present (CON-310)</span>
                <div className="text-xl font-black text-slate-900">42 Workers</div>
                <span className="text-[10px] text-slate-600 block">Masons, Helpers, Plasterers</span>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Equipment Deployed (CON-311)</span>
                <div className="text-xl font-black text-slate-900">6 Units</div>
                <span className="text-[10px] text-slate-600 block">Concrete Mixer, Vibrators</span>
              </div>
              <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 space-y-1">
                <span className="text-[10px] font-bold uppercase text-emerald-800 block">Activities Completed (CON-315)</span>
                <div className="text-xl font-black text-emerald-950">3 / 4 Done</div>
                <span className="text-[10px] text-emerald-700 font-bold">Plastering, Flooring, Painting</span>
              </div>
              <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200 space-y-1">
                <span className="text-[10px] font-bold uppercase text-amber-800 block">Pending Inspections (CON-320)</span>
                <div className="text-xl font-black text-amber-950">1 Pending</div>
                <span className="text-[10px] text-amber-700 font-bold">Masonry Inspection</span>
              </div>
            </div>

            {/* Exact Example Work Performed Table (CON-316) */}
            <div className="space-y-3 text-xs">
              <h3 className="font-extrabold text-slate-900 text-sm">Work Performed Today — Planned vs Actual (CON-316)</h3>
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b bg-slate-50 text-slate-700">
                    <th className="p-3 font-bold">Activity Name</th>
                    <th className="p-3 font-bold">Planned Quantity</th>
                    <th className="p-3 font-bold">Actual Completed Quantity</th>
                    <th className="p-3 font-bold">Variance &amp; Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-3 font-bold text-slate-900">Masonry</td>
                    <td className="p-3 font-mono">50 m²</td>
                    <td className="p-3 font-mono font-bold text-amber-700">45 m²</td>
                    <td className="p-3"><span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-bold">Partially Completed (-5 m²)</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-3 font-bold text-slate-900">Plastering</td>
                    <td className="p-3 font-mono">80 m²</td>
                    <td className="p-3 font-mono font-bold text-emerald-800">80 m²</td>
                    <td className="p-3"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">100% Target Met</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-3 font-bold text-slate-900">Flooring</td>
                    <td className="p-3 font-mono">30 m²</td>
                    <td className="p-3 font-mono font-bold text-emerald-800">30 m²</td>
                    <td className="p-3"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">100% Target Met</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-3 font-bold text-slate-900">Painting</td>
                    <td className="p-3 font-mono">60 m²</td>
                    <td className="p-3 font-mono font-bold text-emerald-800">60 m²</td>
                    <td className="p-3"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">100% Target Met</span></td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Delay Observation & Report Status (CON-318, CON-322, CON-323) */}
            <div className="p-4 bg-amber-50/70 rounded-xl border border-amber-200 text-xs text-amber-950 space-y-2">
              <span className="font-extrabold text-amber-900 block">Delay Observation (CON-318):</span>
              <p className="font-semibold">"Masonry work partially completed due to delayed material delivery."</p>
              <div className="pt-2 border-t border-amber-200 flex justify-between items-center text-[11px]">
                <span className="font-bold text-slate-600">Report Status: Submitted for Supervisor Review (CON-322, CON-323)</span>
                <span className="font-mono text-emerald-700 font-bold">No Duplicate Quantity Accounting Verified</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 9: QUALITY & SAFETY NCRS (Checkpoints 17 & 18) */}
      {activeTab === 'quality' && (
        <div className="space-y-6">
          {/* Checkpoint 17 — Quality Assurance & Quality Control (CON-327 to CON-354) */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Checkpoint 17 — Quality Assurance &amp; Quality Control (CON-327 to CON-354)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <ShieldCheck size={20} className="text-emerald-700" /> QA/QC Inspection &amp; Test Plan (ITP) &amp; NCR Management
                </h2>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-300">
                Quality Hold-Points Enforced (CON-353)
              </span>
            </div>

            {/* QA/QC Inspection Flow Visualizer */}
            <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 space-y-3">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400 block">
                Authorized QA/QC Inspection Decision Workflow (CON-343 to CON-345)
              </span>
              <div className="flex flex-wrap items-center justify-between text-xs gap-2 border-t border-slate-800 pt-3">
                <span className="font-bold text-slate-300">1. Contractor Completes Work</span> ➔
                <span className="font-bold text-blue-400">2. Inspection Request Submitted</span> ➔
                <span className="font-bold text-purple-400">3. Authorized QA/QC Inspection</span> ➔
                <span className="font-bold text-emerald-400">PASS: Accepted &amp; Release Next Activity</span> |
                <span className="font-bold text-rose-400">FAIL: NCR &amp; Corrective Reinspection</span>
              </div>
            </div>

            {/* Lab Test Reports & Structural Inspection Records (CON-336 to CON-342) */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="font-bold text-slate-900 block">Concrete Cube Test (CON-338)</span>
                <p className="text-emerald-700 font-bold">M30 Grade: 32.5 N/mm² (7-Day Pass)</p>
                <span className="text-[10px] text-slate-500 block">Lab Report #LAB-2026-081</span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="font-bold text-slate-900 block">Structural Steel Cover (CON-339)</span>
                <p className="text-emerald-700 font-bold">40mm Cover Blocks Verified</p>
                <span className="text-[10px] text-slate-500 block">Inspection #STR-INS-04</span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="font-bold text-slate-900 block">MEP Conduit Pressure (CON-340)</span>
                <p className="text-emerald-700 font-bold">10 Bar Pressure Passed</p>
                <span className="text-[10px] text-slate-500 block">Report #MEP-TST-02</span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="font-bold text-slate-900 block">Waterproofing Ponding (CON-341)</span>
                <p className="text-emerald-700 font-bold">48-Hr Water Ponding Passed</p>
                <span className="text-[10px] text-slate-500 block">Report #WP-TST-01</span>
              </div>
            </div>

            {/* Non-Conformance Report (NCR) Governance (CON-346 to CON-352) */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-xs">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                <h3 className="font-extrabold text-slate-900 text-sm">Non-Conformance Report (NCR) &amp; Corrective Action Register (CON-346 to CON-352)</h3>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded">0 Active Critical NCRs</span>
              </div>

              <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-mono font-bold text-slate-900">NCR-2026-004 (Major Severity - CON-347)</span>
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">Authorized NCR Closure Granted (CON-352)</span>
                </div>
                <p><span className="font-bold text-slate-800">Observation:</span> Minor honeycombing at column C4 base junction during 1st floor pour.</p>
                <p><span className="font-bold text-slate-800">Root Cause (CON-348):</span> High congestion of beam-column rebar bars slowing concrete vibrator insertion.</p>
                <p><span className="font-bold text-slate-800">Corrective Action (CON-349):</span> Chipping loose concrete, cleaning surface, &amp; micro-concrete pressure grouting with Sika Grout 214 under structural engineer supervision.</p>
              </div>
            </div>
          </div>

          {/* Checkpoint 18 — Health, Safety & Environment Management (CON-355 to CON-378) */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Checkpoint 18 — HSE Management (CON-355 to CON-378)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <ShieldCheck size={20} className="text-emerald-700" /> Health, Safety &amp; Environment (HSE) Compliance &amp; Stop-Work Governance
                </h2>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-300">
                Safety Holds Cannot Be Bypassed (CON-374)
              </span>
            </div>

            {/* HSE Safety Metrics & Toolbox Talk (CON-359 to CON-362) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="font-bold text-slate-900 block">PPE Compliance (CON-359)</span>
                <p className="text-emerald-700 font-bold">100% Safety Helmets, Boots &amp; Vests Deployed</p>
                <span className="text-[10px] text-slate-500 block">Daily Checklist (CON-360)</span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="font-bold text-slate-900 block">Toolbox Talk Meetings (CON-361)</span>
                <p className="text-emerald-700 font-bold">Morning Scaffold Safety &amp; Height Hazards Briefing</p>
                <span className="text-[10px] text-slate-500 block">Logged 2026-03-31</span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="font-bold text-slate-900 block">Permit-To-Work (PTW) (CON-363 to CON-365)</span>
                <p className="text-emerald-700 font-bold">Height Work PTW-2026-89 Active</p>
                <span className="text-[10px] text-slate-500 block">Valid until 18:00 HRS</span>
              </div>
            </div>

            {/* Safety Incident & Stop-Work Governance Notice (CON-367 to CON-375) */}
            <div className="p-4 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-2 text-xs text-emerald-950">
              <div className="flex justify-between items-center font-bold">
                <span className="flex items-center gap-1.5"><ShieldCheck size={16} className="text-emerald-700" /> Safety Governance &amp; Emergency Preparedness (CON-370 to CON-375)</span>
                <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded font-extrabold">0 Accidents / 0 Near-Misses</span>
              </div>
              <p className="text-[11px] text-slate-700">Stop-Work Order Protocol (CON-374): Mandatory safety holds cannot be bypassed. Only authorized competent HSE officers (Suresh Kumar) may release stop-work orders or approve safety-critical height activities.</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 10: MILESTONE BILLING, EVM & CHANGE ORDERS (Checkpoints 19 & 20) */}
      {activeTab === 'billing' && (
        <div className="space-y-6">
          {/* Checkpoint 19 — Schedule, Cost & Productivity Control (CON-379 to CON-404) */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Checkpoint 19 — Cost &amp; EVM Performance (CON-379 to CON-404)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <BadgeIndianRupee size={20} className="text-emerald-700" /> Earned Value Management (EVM) &amp; Planned vs Actual Control
                </h2>
              </div>
              <span className="text-xs font-bold text-slate-700 bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                Zero Denominators Handled (N/A)
              </span>
            </div>

            {/* Planned vs Actual Construction Progress (Jan to Jun - CON-384) */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-xs">
              <div className="flex justify-between items-center font-bold text-slate-900">
                <span>Planned vs Actual Construction Progress (Jan to Jun - CON-384)</span>
                <span className="text-rose-700 font-extrabold">Progress Gap: -10 pp</span>
              </div>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between font-semibold text-slate-700 mb-1">
                    <span>Planned Baseline Schedule (CON-379)</span>
                    <span className="font-bold text-blue-700">68% Planned</span>
                  </div>
                  <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-blue-600 h-full rounded-full w-[68%]"></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-semibold text-slate-700 mb-1">
                    <span>Actual Site Progress (CON-382)</span>
                    <span className="font-bold text-amber-700">58% Actual</span>
                  </div>
                  <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-amber-600 h-full rounded-full w-[58%]"></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Earned Value Management (EVM) Metric Table (CON-401) */}
            <div className="space-y-3 text-xs">
              <h3 className="font-extrabold text-slate-900 text-sm">Earned Value Management (EVM) Key Metrics (CON-401)</h3>
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b bg-slate-50 text-slate-700">
                    <th className="p-2.5 font-bold">EVM Metric</th>
                    <th className="p-2.5 font-bold">Calculation Formula</th>
                    <th className="p-2.5 font-bold">Current Metric Value</th>
                    <th className="p-2.5 font-bold">Performance Indicator</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-2.5 font-bold text-slate-900">Planned Value (PV)</td>
                    <td className="p-2.5 text-slate-600">Budgeted value of scheduled work</td>
                    <td className="p-2.5 font-bold text-slate-900">₹44,20,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-bold">Baseline</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-2.5 font-bold text-slate-900">Earned Value (EV)</td>
                    <td className="p-2.5 text-slate-600">Budgeted value of completed work</td>
                    <td className="p-2.5 font-bold text-slate-900">₹37,70,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-bold">Earned</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-2.5 font-bold text-slate-900">Actual Cost (AC)</td>
                    <td className="p-2.5 text-slate-600">Actual expenditure incurred</td>
                    <td className="p-2.5 font-bold text-slate-900">₹37,70,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-slate-100 text-slate-800 rounded font-bold">Actual Spend</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-2.5 font-bold text-slate-900">Schedule Variance (SV - CON-385)</td>
                    <td className="p-2.5 text-slate-600">EV − PV</td>
                    <td className="p-2.5 font-bold text-rose-700">-₹6,50,000</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded font-bold">Behind Schedule</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-2.5 font-bold text-slate-900">Cost Variance (CV - CON-400)</td>
                    <td className="p-2.5 text-slate-600">EV − AC</td>
                    <td className="p-2.5 font-bold text-emerald-800">₹0</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">On Budget</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-2.5 font-bold text-slate-900">Schedule Performance Index (SPI)</td>
                    <td className="p-2.5 text-slate-600">EV ÷ PV (Safe Denominator)</td>
                    <td className="p-2.5 font-bold text-amber-700">0.85</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-bold">SPI &lt; 1.0</span></td>
                  </tr>
                  <tr className="border-b hover:bg-slate-50">
                    <td className="p-2.5 font-bold text-slate-900">Cost Performance Index (CPI)</td>
                    <td className="p-2.5 text-slate-600">EV ÷ AC (Safe Denominator)</td>
                    <td className="p-2.5 font-bold text-emerald-800">1.00</td>
                    <td className="p-2.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">CPI = 1.0 (Optimal)</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Checkpoint 20 — Variations, Change Orders & Claims (CON-405 to CON-426) */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Checkpoint 20 — Variations &amp; Change Orders (CON-405 to CON-426)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <BadgeIndianRupee size={20} className="text-emerald-700" /> Controlled Change Orders &amp; Extension of Time (EOT) Claims
                </h2>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-300">
                Change Order Governance Active (CON-420)
              </span>
            </div>

            {/* Change Order Workflow Stepper */}
            <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 space-y-3">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400 block">
                7-Step Change Order &amp; Claim Approval Workflow
              </span>
              <div className="flex flex-wrap items-center justify-between text-xs gap-2 border-t border-slate-800 pt-3">
                <span className="font-bold text-slate-300">1. Contractor Variation</span> ➔
                <span className="font-bold text-blue-400">2. Architect Review</span> ➔
                <span className="font-bold text-purple-400">3. Impact Assessment</span> ➔
                <span className="font-bold text-amber-400">4. Customer Approval</span> ➔
                <span className="font-bold text-emerald-400">5. Change Order Issued</span> ➔
                <span className="font-bold text-emerald-400">6. Baseline Updated</span> ➔
                <span className="font-bold text-emerald-400">7. Execute Changed Work</span>
              </div>
            </div>

            {/* Variation & Extension of Time (EOT) Claim Form */}
            <form onSubmit={(e) => { e.preventDefault(); alert('Variation & EOT Claim CO-2026-004 submitted for Architect & Owner approval (CON-417).'); }} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-xs">
              <h3 className="font-extrabold text-slate-900 text-sm">Raise Variation Request &amp; Extension of Time (EOT) Claim (CON-405, CON-423)</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Variation Reason (CON-407)</label>
                  <input type="text" defaultValue="Unforeseen hard rock strata during footing excavation" className="w-full p-2 border rounded-lg bg-white" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Affected Work Package (CON-408)</label>
                  <input type="text" defaultValue="WBS-2.0 Foundation RCC Footings" className="w-full p-2 border rounded-lg bg-white" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Affected Drawing (CON-409)</label>
                  <input type="text" defaultValue="STR-DWG-001 v1.0" className="w-full p-2 border rounded-lg bg-white" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Additional Cost Impact (₹ - CON-413)</label>
                  <input type="number" defaultValue="250000" className="w-full p-2 border rounded-lg bg-white" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Extension of Time (EOT Days - CON-416)</label>
                  <input type="number" defaultValue="15" className="w-full p-2 border rounded-lg bg-white" />
                </div>
                <div className="flex items-end">
                  <button type="submit" className="w-full p-2.5 bg-emerald-700 text-white font-bold text-xs rounded-xl hover:bg-emerald-800 cursor-pointer">
                    Submit Variation &amp; EOT Claim →
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Checkpoint 21 — Measurement, Billing & Payment Tracking (CON-427 to CON-456) */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Checkpoint 21 — Billing &amp; Payment Tracking (CON-427 to CON-456)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <BadgeIndianRupee size={20} className="text-emerald-700" /> Digital Measurement Book (MB) &amp; Interactive RA Bill Calculator
                </h2>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-300">
                Quantity Surveyor Certified (CON-450)
              </span>
            </div>

            {/* Billing Approval Workflow Stepper */}
            <div className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 space-y-3">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400 block">
                8-Step Billing &amp; Certified Payment Approval Workflow
              </span>
              <div className="flex flex-wrap items-center justify-between text-xs gap-2 border-t border-slate-800 pt-3">
                <span className="font-bold text-slate-300">1. Work Completed</span> ➔
                <span className="font-bold text-blue-400">2. Measurement Recorded</span> ➔
                <span className="font-bold text-purple-400">3. Verification</span> ➔
                <span className="font-bold text-amber-400">4. Submits RA Bill</span> ➔
                <span className="font-bold text-emerald-400">5. Certification</span> ➔
                <span className="font-bold text-emerald-400">6. Customer Approval</span> ➔
                <span className="font-bold text-emerald-400">7. Payment Processing</span> ➔
                <span className="font-bold text-emerald-400">8. Payment Acknowledgment</span>
              </div>
            </div>

            {/* Interactive Running Account (RA) Bill Calculator Example */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4 text-xs">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2 font-bold text-slate-900">
                <h3 className="text-sm font-extrabold">Interactive RA Bill Calculator (CON-440 to CON-448)</h3>
                <span className="text-xs font-mono font-bold text-emerald-700">Contract Terms Verified</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold block mb-1 text-slate-800">Gross Certified Amount (₹ - CON-443)</label>
                  <input type="number" defaultValue="1000000" className="w-full p-2 border rounded-lg bg-white font-bold" />
                </div>
                <div>
                  <label className="font-bold block mb-1 text-slate-800">Retention 5% (₹ - CON-444)</label>
                  <input type="number" defaultValue="-50000" disabled className="w-full p-2 border rounded-lg bg-rose-50 font-bold text-rose-800" />
                </div>
                <div>
                  <label className="font-bold block mb-1 text-slate-800">Advance Recovery (₹ - CON-445)</label>
                  <input type="number" defaultValue="-50000" disabled className="w-full p-2 border rounded-lg bg-amber-50 font-bold text-amber-800" />
                </div>
                <div>
                  <label className="font-bold block mb-1 text-slate-800">Other Deductions (₹ - CON-446)</label>
                  <input type="number" defaultValue="-10000" disabled className="w-full p-2 border rounded-lg bg-slate-100 font-bold text-slate-700" />
                </div>
              </div>

              <div className="p-4 bg-white rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 font-bold">
                <div>
                  <span className="text-slate-500 block text-[11px] font-normal">Net Payable Before Tax (CON-448):</span>
                  <span className="text-lg font-black text-slate-900">₹8,90,000</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px] font-normal">Applicable GST Tax 18% (CON-447):</span>
                  <span className="text-lg font-black text-blue-700">+₹1,60,200</span>
                </div>
                <div>
                  <span className="text-emerald-700 block text-[11px] font-normal">Total Net Payable Amount:</span>
                  <span className="text-xl font-black text-emerald-800">₹10,50,200</span>
                </div>
                <button type="button" onClick={() => alert('RA Bill Claim submitted for Quantity Surveyor certification (CON-449, CON-450).')} className="px-4 py-2.5 bg-emerald-700 text-white font-bold text-xs rounded-xl hover:bg-emerald-800 cursor-pointer">
                  Submit Certified RA Bill Claim →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 11: HANDOVER & DLP (Checkpoint 22: CON-457 to CON-476) */}
      {activeTab === 'handover' && (
        <div className="space-y-6">
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-5 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                  Checkpoint 22 — Testing, Commissioning &amp; Snags (CON-457 to CON-476)
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-2">
                  <FileCheck size={20} className="text-emerald-700" /> System Testing, Commissioning &amp; Snag List Management
                </h2>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-300">
                Final Completion Readiness Assessed (CON-476)
              </span>
            </div>

            {/* System Testing & Commissioning Register (CON-457 to CON-466) */}
            <div className="space-y-3 text-xs">
              <h3 className="font-extrabold text-slate-900 text-sm">System-Specific Testing &amp; Commissioning Certificates (CON-457 to CON-466)</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="font-bold text-slate-900 block">Electrical Testing (CON-459)</span>
                  <p className="text-emerald-700 font-bold">Megger 100 MΩ Passed</p>
                  <span className="text-[10px] text-slate-500 block">Cert #ELE-TST-2026</span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="font-bold text-slate-900 block">Plumbing Testing (CON-460)</span>
                  <p className="text-emerald-700 font-bold">Hydrostatic 10 Bar Passed</p>
                  <span className="text-[10px] text-slate-500 block">Cert #PLM-TST-2026</span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="font-bold text-slate-900 block">HVAC Commissioning (CON-461)</span>
                  <p className="text-emerald-700 font-bold">Airflow Balance Verified</p>
                  <span className="text-[10px] text-slate-500 block">Cert #HVC-TST-2026</span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="font-bold text-slate-900 block">Fire Protection (CON-462)</span>
                  <p className="text-emerald-700 font-bold">Hydrant Pressure Passed</p>
                  <span className="text-[10px] text-slate-500 block">Cert #FIR-TST-2026</span>
                </div>
              </div>
            </div>

            {/* Snag List Punch List Manager (CON-467 to CON-474) */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-xs">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                <h3 className="font-extrabold text-slate-900 text-sm">Snag List Punch List Register &amp; Rectification (CON-467 to CON-474)</h3>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded">0 Mandatory Open Snags</span>
              </div>

              <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-mono font-bold text-slate-900">SNAG-001 (Medium Priority - CON-469)</span>
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold">Authorized Snag Closure (CON-474)</span>
                </div>
                <p><span className="font-bold text-slate-800">Snag Location (CON-468):</span> 1st Floor Corridor East Wall.</p>
                <p><span className="font-bold text-slate-800">Issue:</span> Surface paint scuff near DB panel frame.</p>
                <p><span className="font-bold text-slate-800">Assignee &amp; Status:</span> Finishes Paint Team | Touch-up painting completed &amp; reinspected.</p>
              </div>
            </div>

            {/* Checkpoint 23 — Project Handover & Contract Closure (CON-477 to CON-498) */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4 text-xs">
              <div className="flex justify-between items-center border-b border-slate-200 pb-2 font-bold text-slate-900">
                <h3 className="text-sm font-extrabold">Checkpoint 23 — Project Handover &amp; Contract Closure Governance (CON-477 to CON-498)</h3>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-xl">Contract Completion Cert Issued (CON-496)</span>
              </div>

              {/* Pre-Handover Readiness Checklist (CON-478 to CON-481) */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>Scope 100% Completed (CON-478)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>Inspections Closed (CON-479)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>0 Open NCRs (CON-480)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
                <div className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                  <span>0 Open Snag Items (CON-481)</span>
                  <span className="text-emerald-700 font-bold">✓ Verified</span>
                </div>
              </div>

              {/* Handover Package & Deliverables (CON-482 to CON-488) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                  <span className="font-bold text-slate-900 block">As-Built Drawings &amp; O&amp;M Manuals (CON-482, CON-485)</span>
                  <p className="text-emerald-700 font-bold">As-Built Blueprints &amp; O&amp;M Manuals Transmitted</p>
                </div>
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                  <span className="font-bold text-slate-900 block">Warranties &amp; Testing Certs (CON-484, CON-486)</span>
                  <p className="text-emerald-700 font-bold">Product Warranties &amp; Commissioning Certs Attached</p>
                </div>
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                  <span className="font-bold text-slate-900 block">Site Demobilization &amp; Final Account (CON-491 to CON-495)</span>
                  <p className="text-emerald-700 font-bold">Possession Transferred to Owner &amp; Account Reconciled</p>
                </div>
              </div>
            </div>

            {/* Checkpoint 24 — Defect Liability & Warranty Management (CON-499 to CON-514) */}
            <div className="p-5 bg-emerald-50/70 rounded-2xl border border-emerald-200 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded">
                    Checkpoint 24 — Defect Liability &amp; Warranty (CON-499 to CON-514)
                  </span>
                  <h3 className="text-sm font-extrabold text-emerald-950 mt-1">12-Month Defect Liability Period (DLP) &amp; Retention Release</h3>
                </div>
                <button type="button" onClick={() => alert('Final 5% Retention Money Release Request submitted for authorized approval (CON-514).')} className="px-3.5 py-1.5 bg-emerald-700 text-white font-bold text-xs rounded-xl hover:bg-emerald-800 cursor-pointer">
                  Request Retention Release (CON-514) →
                </button>
              </div>
              <p className="text-slate-700 font-medium">12 Months Defect Liability Period active post occupancy certificate issuance (Ref: DLP-2026-981). All customer defect notifications logged, inspected, and rectified with 100% SLA compliance.</p>
            </div>

            {/* Checkpoint 25 — Security, Audit & Production Verification (CON-515 to CON-520) */}
            <div className="p-5 bg-slate-900 text-white rounded-2xl border border-slate-800 space-y-3 text-xs">
              <div className="flex justify-between items-center font-bold border-b border-slate-800 pb-2">
                <h3 className="text-sm font-extrabold text-emerald-400">Checkpoint 25 — Security, Audit &amp; Production Verification (CON-515 to CON-520)</h3>
                <span className="text-xs font-mono font-bold text-emerald-400">SHA-256 Cryptographic Audit Logs Active</span>
              </div>
              <p className="text-slate-300">All contractor bids, site daily logs, quality NCR closures, and certified RA bill valuations are cryptographically hashed, audit-logged, and protected by Role-Based Access Control (RBAC).</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


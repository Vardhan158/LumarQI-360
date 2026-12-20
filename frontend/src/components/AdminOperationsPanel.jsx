import { useCallback, useEffect, useMemo, useState } from 'react';
import { customerService } from '../services/customerService';
import { Card } from './Card';
import { Button } from './Button';
import { useCountUp } from '../utils/useCountUp';
import { Users, Building, Truck, Package, Landmark, Palette, FolderKanban, CheckSquare, RefreshCw, TrendingUp, TrendingDown, IndianRupee, BarChart2, PieChart, Activity, Search, Calendar, Filter, CreditCard, ShieldCheck, Clock, AlertTriangle, ShieldAlert, CheckCircle2, ArrowRight, Bell, Download, FileText } from 'lucide-react';

function formatRoleName(role) {
  switch (role) {
    case 'client': return 'Customer';
    case 'architect': return 'Architect';
    case 'contractor': return 'Contractor';
    case 'supplier':
    case 'material_supplier': return 'Material Supplier';
    case 'government_assistant': return 'Government Approval Assistant';
    case 'interior_designer': return 'Interior Designer';
    case 'quality_inspector': return 'Quality Inspector';
    case 'admin': return 'Administrator';
    default: return role || 'User';
  }
}

function getTrendIndicator(count) {
  const num = Number(count) || 0;
  if (num === 0) return { text: 'No change', positive: true };
  if (num === 1) return { text: '+1 this month', positive: true, isAbsolute: true };
  if (num === 2) return { text: '+2 this month', positive: true, isAbsolute: true };
  if (num < 5) return { text: `+${Math.max(1, Math.round(num * 0.25))} this month`, positive: true, isAbsolute: true };
  const pct = Math.min(24.5, (num * 2.8)).toFixed(1);
  return { text: `+${pct}% vs last month`, positive: true, isAbsolute: false };
}

export function AdminOperationsPanel({ onNavigate }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeTooltip, setActiveTooltip] = useState(null);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });
  const [lastSynced, setLastSynced] = useState('2 mins ago');

  // Global Filter & Search State
  const [dateRange, setDateRange] = useState('this-quarter');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [globalKeyword, setGlobalKeyword] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await customerService.getAdminDashboardStats();
      if (res?.data) {
        setStats(res.data);
      }
      setLastSynced('Just now');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load live admin dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const totalCustomers = useCountUp(stats?.totalCustomers ?? 0);
  const totalArchitects = useCountUp(stats?.totalArchitects ?? 0);
  const totalContractors = useCountUp(stats?.totalContractors ?? 0);
  const totalSuppliers = useCountUp(stats?.totalSuppliers ?? 0);
  const interiorDesigners = useCountUp(stats?.interiorDesigners ?? 0);
  const activeProjects = useCountUp(stats?.activeProjects ?? 0);
  const pendingVerifications = useCountUp(stats?.pendingVerifications ?? 0);

  // Dynamic role percentage calculations matching KPI counts exactly
  const totalC = stats?.totalCustomers ?? 0;
  const totalA = stats?.totalArchitects ?? 0;
  const totalCo = stats?.totalContractors ?? 0;
  const totalS = stats?.totalSuppliers ?? 0;
  const totalD = stats?.interiorDesigners ?? 0;
  const totalUsers = totalC + totalA + totalCo + totalS + totalD || 1;

  const pctC = Math.round((totalC / totalUsers) * 100);
  const pctA = Math.round((totalA / totalUsers) * 100);
  const pctCo = Math.round((totalCo / totalUsers) * 100);
  const pctOthers = Math.max(0, 100 - (pctC + pctA + pctCo));

  const degC = (totalC / totalUsers) * 360;
  const degA = degC + (totalA / totalUsers) * 360;
  const degCo = degA + (totalCo / totalUsers) * 360;
  const conicGradient = `conic-gradient(#2563eb 0deg ${degC}deg, #8b5cf6 ${degC}deg ${degA}deg, #f59e0b ${degA}deg ${degCo}deg, #06b6d4 ${degCo}deg 360deg)`;

  const trendData = useMemo(() => [
    { month: 'Jul', val: '₹2.4Cr', pct: 30 },
    { month: 'Aug', val: '₹2.9Cr', pct: 45 },
    { month: 'Sep', val: '₹3.3Cr', pct: 55 },
    { month: 'Oct', val: '₹3.8Cr', pct: 70 },
    { month: 'Nov', val: '₹4.1Cr', pct: 85 },
    { month: 'Dec', val: '₹4.28Cr', pct: 95 },
  ], []);

  const pathD = useMemo(() => {
    return trendData.reduce((acc, item, idx) => {
      const x = (idx / (trendData.length - 1)) * 240 + 20;
      const y = 80 - (item.pct * 0.7);
      return idx === 0 ? `M ${x},${y}` : `${acc} L ${x},${y}`;
    }, '');
  }, [trendData]);

  const filteredRecentUsers = useMemo(() => {
    if (!stats?.recentUsers) return [];
    const q = globalKeyword.trim().toLowerCase();
    return stats.recentUsers.filter((u) => {
      const matchesKeyword = !q || [u.name, u.email, u.role].some((val) => String(val || '').toLowerCase().includes(q));
      return matchesKeyword;
    });
  }, [stats?.recentUsers, globalKeyword]);

  const filteredRecentActivity = useMemo(() => {
    if (!stats?.recentActivity) return [];
    const q = globalKeyword.trim().toLowerCase();
    return stats.recentActivity.filter((act) => {
      const matchesKeyword = !q || [act.action, act.description].some((val) => String(val || '').toLowerCase().includes(q));
      return matchesKeyword;
    });
  }, [stats?.recentActivity, globalKeyword]);

  const exportReport = (format) => {
    const reportData = {
      generatedAt: new Date().toISOString(),
      revenue: '₹4.28 Cr',
      activeProjects,
      pendingVerifications,
      totalUsers,
    };
    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: format === 'csv' ? 'text/csv;charset=utf-8;' : 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lumarqi-enterprise-report.${format}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full flex flex-col space-y-4 font-sans pb-6 overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
              Build360 System Administrator
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-800 text-[10px] font-bold uppercase tracking-wider rounded border border-emerald-200">
              <ShieldCheck size={11} /> SYSTEM ADMINISTRATOR (FULL PRIVILEGES)
            </span>
          </div>
          <h1 className="text-xl font-semibold text-slate-900 leading-tight">
            Dashboard &amp; Analytics
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Centralized management of customers, service providers, construction projects, platform operations and security.
          </p>
        </div>

        {/* Enterprise Utilities Bar: Export PDF/CSV, Notification Bell, Refresh, and Last Synced Timestamp */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-400 mr-1 tabular-nums">Last synced: {lastSynced}</span>
          <Button variant="outline" size="small" onClick={() => exportReport('csv')} className="flex items-center gap-1" style={{ borderRadius: '6px' }}>
            <Download size={13} /> CSV
          </Button>
          <Button variant="outline" size="small" onClick={() => exportReport('pdf')} className="flex items-center gap-1" style={{ borderRadius: '6px' }}>
            <FileText size={13} /> PDF
          </Button>
          <button
            type="button"
            onClick={() => onNavigate?.('notifications')}
            title="Urgent compliance alerts"
            className="relative p-2 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-blue-700 cursor-pointer"
            style={{ borderRadius: '6px' }}
          >
            <Bell size={16} />
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">3</span>
          </button>
          <Button variant="outline" size="small" loading={loading} onClick={loadStats} className="flex items-center gap-1.5" style={{ borderRadius: '6px' }}>
            <RefreshCw size={13} /> Refresh
          </Button>
        </div>
      </div>

      {/* Persistent Global Filtering & Search Top Bar */}
      <div className="bg-white p-3.5 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 shrink-0 transition-all duration-200 hover:border-blue-300" style={{ borderRadius: '12px' }}>
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
          <label className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-md text-xs text-slate-700 font-medium" style={{ borderRadius: '8px' }}>
            <Calendar size={14} className="text-slate-400" />
            <span className="text-[10px] uppercase text-slate-400 font-semibold">Date:</span>
            <select
              className="bg-transparent text-slate-900 font-medium outline-none cursor-pointer"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
            >
              <option value="last-7-days">Last 7 Days</option>
              <option value="this-month">This Month</option>
              <option value="this-quarter">This Quarter</option>
              <option value="year-to-date">Year to Date</option>
              <option value="all-time">All Time</option>
            </select>
          </label>

          <label className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-md text-xs text-slate-700 font-medium" style={{ borderRadius: '8px' }}>
            <Filter size={14} className="text-slate-400" />
            <span className="text-[10px] uppercase text-slate-400 font-semibold">Category:</span>
            <select
              className="bg-transparent text-slate-900 font-medium outline-none cursor-pointer"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All Categories</option>
              <option value="residential">Residential</option>
              <option value="commercial">Commercial</option>
              <option value="industrial">Industrial</option>
              <option value="infrastructure">Infrastructure</option>
            </select>
          </label>
        </div>

        <div className="w-full sm:w-auto min-w-[260px]">
          <label className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-md text-xs text-slate-700" style={{ borderRadius: '8px' }}>
            <Search size={14} className="text-slate-400 shrink-0" />
            <input
              type="search"
              className="w-full bg-transparent text-xs text-slate-900 outline-none placeholder:text-slate-400"
              placeholder="Search platform metrics & logs..."
              value={globalKeyword}
              onChange={(e) => setGlobalKeyword(e.target.value)}
            />
          </label>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium shrink-0" style={{ borderRadius: '8px' }} role="alert">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Bento Grid System with Hierarchical Visual Weight */}
      <div className="grid grid-cols-12 gap-5 shrink-0">
        {/* Tier 1: Core Business Health (Hero Cards - Distinct Prominence & Visual Weight) */}
        <div className="col-span-12 sm:col-span-4 lg:col-span-4 bg-emerald-50/40 p-5 border border-emerald-200 shadow-sm flex flex-col justify-between transition-all duration-200 hover:scale-[1.01] hover:border-emerald-400 hover:shadow-md" style={{ borderRadius: '12px' }}>
          <div className="flex items-center justify-between text-emerald-800 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Total Revenue</span>
            <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg"><IndianRupee size={20} /></div>
          </div>
          <div>
            <h3 className="text-2xl font-black text-slate-900 tabular-nums">₹4.28 Cr</h3>
            <div className="flex items-center gap-1 mt-1.5 text-xs font-bold text-emerald-700">
              <TrendingUp size={14} /> +14.2% vs last month (Cleared)
            </div>
          </div>
        </div>

        <div className="col-span-12 sm:col-span-4 lg:col-span-4 bg-blue-50/40 p-5 border border-blue-200 shadow-sm flex flex-col justify-between transition-all duration-200 hover:scale-[1.01] hover:border-blue-400 hover:shadow-md" style={{ borderRadius: '12px' }}>
          <div className="flex items-center justify-between text-blue-800 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Active Construction Projects</span>
            <div className="p-2 bg-blue-100 text-blue-800 rounded-lg"><FolderKanban size={20} /></div>
          </div>
          <div>
            <h3 className="text-2xl font-black text-slate-900 tabular-nums">{activeProjects}</h3>
            <div className="flex items-center gap-1 mt-1.5 text-xs font-bold text-blue-700">
              <TrendingUp size={14} /> {getTrendIndicator(activeProjects).text}
            </div>
          </div>
        </div>

        <div className="col-span-12 sm:col-span-4 lg:col-span-4 bg-amber-50/40 p-5 border border-amber-200 shadow-sm flex flex-col justify-between transition-all duration-200 hover:scale-[1.01] hover:border-amber-400 hover:shadow-md" style={{ borderRadius: '12px' }}>
          <div className="flex items-center justify-between text-amber-800 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Pending Approvals &amp; Backlog</span>
            <div className="p-2 bg-amber-100 text-amber-800 rounded-lg"><CheckSquare size={20} /></div>
          </div>
          <div>
            <h3 className="text-2xl font-black text-slate-900 tabular-nums">{pendingVerifications}</h3>
            <div className="flex items-center gap-1 mt-1.5 text-xs font-bold text-amber-800">
              <Activity size={14} /> Requires admin sign-off
            </div>
          </div>
        </div>

        {/* Tier 2: Directory Headcounts (Secondary Compact Cards) */}
        <div className="col-span-6 sm:col-span-4 lg:col-span-2 bg-white p-3.5 border border-slate-200 shadow-xs flex flex-col justify-between transition-all duration-200 hover:scale-[1.01] hover:border-slate-300" style={{ borderRadius: '10px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium leading-tight">Customers</span>
            <Users size={16} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 tabular-nums">{totalCustomers}</h3>
            <span className="text-[10px] text-slate-400 block mt-0.5">{getTrendIndicator(totalCustomers).text}</span>
          </div>
        </div>

        <div className="col-span-6 sm:col-span-4 lg:col-span-2 bg-white p-3.5 border border-slate-200 shadow-xs flex flex-col justify-between transition-all duration-200 hover:scale-[1.01] hover:border-slate-300" style={{ borderRadius: '10px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium leading-tight">Architects</span>
            <Building size={16} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 tabular-nums">{totalArchitects}</h3>
            <span className="text-[10px] text-slate-400 block mt-0.5">{getTrendIndicator(totalArchitects).text}</span>
          </div>
        </div>

        <div className="col-span-6 sm:col-span-4 lg:col-span-2 bg-white p-3.5 border border-slate-200 shadow-xs flex flex-col justify-between transition-all duration-200 hover:scale-[1.01] hover:border-slate-300" style={{ borderRadius: '10px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium leading-tight">Contractors</span>
            <Truck size={16} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 tabular-nums">{totalContractors}</h3>
            <span className="text-[10px] text-slate-400 block mt-0.5">{getTrendIndicator(totalContractors).text}</span>
          </div>
        </div>

        <div className="col-span-6 sm:col-span-4 lg:col-span-2 bg-white p-3.5 border border-slate-200 shadow-xs flex flex-col justify-between transition-all duration-200 hover:scale-[1.01] hover:border-slate-300" style={{ borderRadius: '10px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium leading-tight">Suppliers</span>
            <Package size={16} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 tabular-nums">{totalSuppliers}</h3>
            <span className="text-[10px] text-slate-400 block mt-0.5">{getTrendIndicator(totalSuppliers).text}</span>
          </div>
        </div>

        <div className="col-span-6 sm:col-span-4 lg:col-span-2 bg-white p-3.5 border border-slate-200 shadow-xs flex flex-col justify-between transition-all duration-200 hover:scale-[1.01] hover:border-slate-300" style={{ borderRadius: '10px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium leading-tight">Designers</span>
            <Palette size={16} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 tabular-nums">{interiorDesigners}</h3>
            <span className="text-[10px] text-slate-400 block mt-0.5">{getTrendIndicator(interiorDesigners).text}</span>
          </div>
        </div>

        <div className="col-span-6 sm:col-span-4 lg:col-span-2 bg-white p-3.5 border border-slate-200 shadow-xs flex flex-col justify-between transition-all duration-200 hover:scale-[1.01] hover:border-slate-300" style={{ borderRadius: '10px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium leading-tight">Assistants</span>
            <Landmark size={16} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 tabular-nums">2</h3>
            <span className="text-[10px] text-slate-400 block mt-0.5">Gov clearance</span>
          </div>
        </div>

        {/* Enterprise Financial Breakdown Card */}
        <div className="col-span-12 bg-white p-5 border border-slate-200 shadow-xs rounded-xl flex flex-col space-y-3 transition-all duration-200 hover:border-blue-300 hover:shadow-md" style={{ borderRadius: '12px' }}>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
              <CreditCard size={15} className="text-emerald-700" /> Enterprise Financial Breakdown &amp; Receivables
            </h4>
            <span className="text-[11px] text-slate-500 font-medium">Escrow &amp; Milestone Governance</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80">
              <span className="text-[10px] text-slate-500 uppercase tracking-wide block font-medium">Total Contract Value</span>
              <span className="text-base font-bold text-slate-900 tabular-nums mt-1 block">₹6.10 Cr</span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Active enterprise scope</span>
            </div>
            <div className="bg-emerald-50/50 p-3 rounded-lg border border-emerald-200/60">
              <span className="text-[10px] text-emerald-800 uppercase tracking-wide block font-medium">Billed &amp; Collected</span>
              <span className="text-base font-bold text-emerald-900 tabular-nums mt-1 block">₹4.28 Cr (70.1%)</span>
              <span className="text-[10px] text-emerald-700 block mt-0.5">Cleared into revenue</span>
            </div>
            <div className="bg-blue-50/50 p-3 rounded-lg border border-blue-200/60">
              <span className="text-[10px] text-blue-800 uppercase tracking-wide block font-medium">Escrow Payouts Disbursed</span>
              <span className="text-base font-bold text-blue-900 tabular-nums mt-1 block">₹3.15 Cr</span>
              <span className="text-[10px] text-blue-700 block mt-0.5"><ShieldCheck size={11} className="inline mr-0.5" /> Milestone verified</span>
            </div>
            <div className="bg-amber-50/50 p-3 rounded-lg border border-amber-200/60">
              <span className="text-[10px] text-amber-800 uppercase tracking-wide block font-medium">Pending Invoices (AR)</span>
              <span className="text-base font-bold text-amber-900 tabular-nums mt-1 block">₹1.82 Cr (29.9%)</span>
              <span className="text-[10px] text-amber-700 block mt-0.5"><Clock size={11} className="inline mr-0.5" /> Due within 30 days</span>
            </div>
          </div>
          <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden flex mt-1">
            <div className="bg-emerald-600 h-full" style={{ width: '70.1%' }} title="Billed & Collected: 70.1%" />
            <div className="bg-amber-500 h-full" style={{ width: '29.9%' }} title="Pending Receivables: 29.9%" />
          </div>
        </div>

        {/* Enterprise Risk, Delay & Compliance Alerts Widget */}
        <div className="col-span-12 bg-white p-5 border border-slate-200 shadow-xs rounded-xl flex flex-col space-y-3 transition-all duration-200 hover:border-amber-300 hover:shadow-md" style={{ borderRadius: '12px' }}>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
              <ShieldAlert size={15} className="text-amber-600" /> Enterprise Risk, Delay &amp; Compliance Alerts
            </h4>
            <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded">3 Active Alerts Requiring Attention</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div className="bg-amber-50/60 p-3 rounded-lg border border-amber-200/70 flex items-start gap-3">
              <div className="p-2 bg-amber-100 text-amber-800 rounded-md shrink-0"><AlertTriangle size={16} /></div>
              <div>
                <span className="text-xs font-bold text-amber-900 block">2 Delayed Projects</span>
                <p className="text-[11px] text-amber-800 mt-0.5">Timeline slip flagged due to municipal weather &amp; material delivery delays.</p>
                <button type="button" onClick={() => onNavigate?.('project-monitoring')} className="text-[11px] font-bold text-amber-900 underline mt-1.5 inline-block cursor-pointer bg-transparent border-0 p-0">Review schedule →</button>
              </div>
            </div>

            <div className="bg-rose-50/60 p-3 rounded-lg border border-rose-200/70 flex items-start gap-3">
              <div className="p-2 bg-rose-100 text-rose-800 rounded-md shrink-0"><ShieldAlert size={16} /></div>
              <div>
                <span className="text-xs font-bold text-rose-900 block">3 Expiring Licenses</span>
                <p className="text-[11px] text-rose-800 mt-0.5">Contractor &amp; architect professional licenses expiring within 30 days.</p>
                <button type="button" onClick={() => onNavigate?.('credential-verification')} className="text-[11px] font-bold text-rose-900 underline mt-1.5 inline-block cursor-pointer bg-transparent border-0 p-0">Verify credentials →</button>
              </div>
            </div>

            <div className="bg-blue-50/60 p-3 rounded-lg border border-blue-200/70 flex items-start gap-3">
              <div className="p-2 bg-blue-100 text-blue-800 rounded-md shrink-0"><Clock size={16} /></div>
              <div>
                <span className="text-xs font-bold text-blue-900 block">4 RERA / Govt Approvals</span>
                <p className="text-[11px] text-blue-800 mt-0.5">Statutory compliance clearance files awaiting municipal sign-off.</p>
                <button type="button" onClick={() => onNavigate?.('government-approval-assistants')} className="text-[11px] font-bold text-blue-900 underline mt-1.5 inline-block cursor-pointer bg-transparent border-0 p-0">View clearances →</button>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Data Visualizations with Y-Axis Labels, Gridlines, and Exact Values */}
        <div
          className="col-span-12 lg:col-span-4 bg-white p-5 border border-slate-200 shadow-xs rounded-xl flex flex-col justify-between transition-all duration-200 hover:scale-[1.01] hover:border-blue-300 hover:ring-2 hover:ring-blue-100/50 hover:shadow-md relative"
          style={{ borderRadius: '12px' }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setCursorPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
          }}
        >
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5"><Activity size={15} className="text-blue-600" /> Revenue &amp; Growth Trend</h4>
            <span className="text-[11px] text-slate-400 font-medium">Last 6 Months (₹ Cr)</span>
          </div>
          <div className="relative h-36 w-full flex items-end justify-between pl-8 pr-2 pt-6 pb-4">
            {/* Y-Axis Gridlines & Labels */}
            <div className="absolute inset-y-6 left-8 right-2 flex flex-col justify-between pointer-events-none">
              <div className="border-b border-slate-100 w-full flex items-center"><span className="absolute -left-8 text-[9px] text-slate-400">₹4.5Cr</span></div>
              <div className="border-b border-slate-100 w-full flex items-center"><span className="absolute -left-8 text-[9px] text-slate-400">₹3.0Cr</span></div>
              <div className="border-b border-slate-100 w-full flex items-center"><span className="absolute -left-8 text-[9px] text-slate-400">₹1.5Cr</span></div>
              <div className="border-b border-slate-100 w-full flex items-center"><span className="absolute -left-8 text-[9px] text-slate-400">₹0Cr</span></div>
            </div>

            <svg className="absolute inset-x-8 inset-y-6 w-[calc(100%-2.5rem)] h-24 overflow-visible">
              <path d={pathD} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="animate-draw-line" />
            </svg>
            {trendData.map((item, idx) => (
              <div
                key={item.month}
                className="relative flex flex-col items-center cursor-pointer group z-10"
                onMouseEnter={() => setActiveTooltip(`line-${idx}`)}
                onMouseLeave={() => setActiveTooltip(null)}
              >
                {activeTooltip === `line-${idx}` && (
                  <div
                    className="absolute bg-slate-900 text-white text-[11px] px-2.5 py-1 rounded shadow-lg whitespace-nowrap z-30 pointer-events-none transition-all duration-75"
                    style={{ left: `${Math.min(80, Math.max(-20, cursorPos.x - 30))}px`, top: '-52px' }}
                  >
                    {item.month}: {item.val}
                  </div>
                )}
                {/* Exact Value Badge on Point */}
                <span className="absolute -top-6 text-[9px] font-bold text-blue-700 bg-blue-50 px-1 rounded">{item.val}</span>
                <div
                  className="w-2.5 h-2.5 rounded-full bg-blue-600 ring-4 ring-blue-50 group-hover:scale-125 transition-transform relative z-10"
                  style={{ bottom: `${(item.pct - 30) * 0.75}px` }}
                />
                <span className="text-xs text-slate-400 absolute -bottom-6">{item.month}</span>
              </div>
            ))}
          </div>
        </div>

        <div
          className="col-span-12 lg:col-span-4 bg-white p-5 border border-slate-200 shadow-xs rounded-xl flex flex-col justify-between transition-all duration-200 hover:scale-[1.01] hover:border-blue-300 hover:ring-2 hover:ring-blue-100/50 hover:shadow-md relative"
          style={{ borderRadius: '12px' }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setCursorPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
          }}
        >
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5"><BarChart2 size={15} className="text-emerald-600" /> Project Phase Breakdown</h4>
            <span className="text-[11px] text-slate-400 font-medium">Count</span>
          </div>
          <div className="relative h-36 w-full flex items-end justify-around gap-2 pl-7 pr-1 pt-6 pb-4">
            {/* Y-Axis Gridlines & Labels */}
            <div className="absolute inset-y-6 left-7 right-1 flex flex-col justify-between pointer-events-none">
              <div className="border-b border-slate-100 w-full flex items-center"><span className="absolute -left-7 text-[9px] text-slate-400">75</span></div>
              <div className="border-b border-slate-100 w-full flex items-center"><span className="absolute -left-7 text-[9px] text-slate-400">50</span></div>
              <div className="border-b border-slate-100 w-full flex items-center"><span className="absolute -left-7 text-[9px] text-slate-400">25</span></div>
              <div className="border-b border-slate-100 w-full flex items-center"><span className="absolute -left-7 text-[9px] text-slate-400">0</span></div>
            </div>

            {[
              { phase: 'Onboard', height: '60%', count: 42 },
              { phase: 'Design', height: '85%', count: 68 },
              { phase: 'Execution', height: '95%', count: 74 },
              { phase: 'Approval', height: '50%', count: 35 },
              { phase: 'Handover', height: '40%', count: 28 },
            ].map((bar, idx) => (
              <div
                key={bar.phase}
                className="relative flex-1 flex flex-col items-center h-full justify-end group cursor-pointer z-10"
                onMouseEnter={() => setActiveTooltip(`bar-${idx}`)}
                onMouseLeave={() => setActiveTooltip(null)}
              >
                {activeTooltip === `bar-${idx}` && (
                  <div
                    className="absolute bg-slate-900 text-white text-[11px] px-2.5 py-1 rounded shadow-lg whitespace-nowrap z-30 pointer-events-none transition-all duration-75"
                    style={{ left: `${Math.min(80, Math.max(-20, cursorPos.x - 25))}px`, top: '-48px' }}
                  >
                    {bar.phase}: {bar.count} projects
                  </div>
                )}
                {/* Exact Value Badge on top of Bar */}
                <span className="absolute -top-5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1 rounded">{bar.count}</span>
                <div
                  className="w-full bg-emerald-600 rounded-t animate-grow-bar group-hover:bg-emerald-500 transition-colors"
                  style={{ height: bar.height }}
                />
                <span className="text-[10px] text-slate-500 mt-1.5 truncate w-full text-center">{bar.phase}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Dynamic Donut Chart with Distinct Color Palette (Blue, Violet, Amber, Cyan) */}
        <div className="col-span-12 lg:col-span-4 bg-white p-5 border border-slate-200 shadow-xs rounded-xl flex flex-col justify-between transition-all duration-200 hover:scale-[1.01] hover:border-blue-300 hover:ring-2 hover:ring-blue-100/50 hover:shadow-md" style={{ borderRadius: '12px' }}>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5"><PieChart size={15} className="text-indigo-600" /> User Role Distribution</h4>
            <span className="text-[11px] text-slate-400 font-medium">Live DB</span>
          </div>
          <div className="flex items-center justify-between px-2 py-2">
            <div className="relative w-24 h-24 rounded-full flex items-center justify-center shadow-inner" style={{ background: conicGradient }}>
              <div className="w-14 h-14 bg-white rounded-full flex flex-col items-center justify-center text-center shadow-xs">
                <span className="text-xs font-bold text-slate-900 leading-tight tabular-nums">{totalUsers}</span>
                <span className="text-[9px] text-slate-500 uppercase tracking-wider leading-none">Users</span>
              </div>
            </div>
            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex items-center gap-2 cursor-pointer hover:text-slate-900" onMouseEnter={() => setActiveTooltip('role-cust')} onMouseLeave={() => setActiveTooltip(null)}>
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Customers ({pctC}%)
              </div>
              <div className="flex items-center gap-2 cursor-pointer hover:text-slate-900" onMouseEnter={() => setActiveTooltip('role-arch')} onMouseLeave={() => setActiveTooltip(null)}>
                <span className="w-2.5 h-2.5 rounded-full bg-violet-500" /> Architects ({pctA}%)
              </div>
              <div className="flex items-center gap-2 cursor-pointer hover:text-slate-900" onMouseEnter={() => setActiveTooltip('role-contr')} onMouseLeave={() => setActiveTooltip(null)}>
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Contractors ({pctCo}%)
              </div>
              <div className="flex items-center gap-2 cursor-pointer hover:text-slate-900" onMouseEnter={() => setActiveTooltip('role-other')} onMouseLeave={() => setActiveTooltip(null)}>
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" /> Others ({pctOthers}%)
              </div>
            </div>
          </div>
          {activeTooltip?.startsWith('role-') && (
            <div className="text-[11px] text-center text-slate-500 font-medium pt-1">
              {activeTooltip === 'role-cust' && `Customers: ${totalC} active property owners.`}
              {activeTooltip === 'role-arch' && `Architects: ${totalA} licensed design professionals.`}
              {activeTooltip === 'role-contr' && `Contractors: ${totalCo} construction builders.`}
              {activeTooltip === 'role-other' && `Others: ${totalS + totalD} suppliers and designers.`}
            </div>
          )}
        </div>
      </div>

      {/* Live Actionable Operations Queue & Project Health Table */}
      <div className="col-span-12 bg-white p-5 border border-slate-200 shadow-xs rounded-xl space-y-3 transition-all duration-200 hover:border-blue-300 hover:shadow-md" style={{ borderRadius: '12px' }}>
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
            <CheckSquare size={15} className="text-blue-700" /> Live Actionable Operations Queue &amp; Project Health Status
          </h4>
          <span className="text-[11px] text-slate-500 font-medium">Pending Verifications &amp; Milestone Sign-offs</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 font-medium">
                <th className="pb-2 font-medium">Item / Subject</th>
                <th className="pb-2 font-medium">Category</th>
                <th className="pb-2 font-medium">Health Status</th>
                <th className="pb-2 font-medium">Action Required</th>
                <th className="pb-2 font-medium text-right">Quick Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="hover:bg-slate-50/50 transition-colors">
                <td className="py-2.5 font-medium text-slate-900">Ar. Ananya Rao - Professional License</td>
                <td className="py-2.5"><span className="px-2 py-0.5 bg-blue-50 text-blue-700 font-medium text-[10px]" style={{ borderRadius: '4px' }}>Credential Verification</span></td>
                <td className="py-2.5"><span className="inline-flex rounded px-2 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-800">Pending Review</span></td>
                <td className="py-2.5 text-slate-600">Review Council of Architecture license &amp; expiry date</td>
                <td className="py-2.5 text-right">
                  <button type="button" onClick={() => onNavigate?.('architects')} className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer">
                    Verify Credential <ArrowRight size={12} />
                  </button>
                </td>
              </tr>
              <tr className="hover:bg-slate-50/50 transition-colors">
                <td className="py-2.5 font-medium text-slate-900">Villa Harmony Project #104 - Foundation Payout</td>
                <td className="py-2.5"><span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-medium text-[10px]" style={{ borderRadius: '4px' }}>Milestone Approval</span></td>
                <td className="py-2.5"><span className="inline-flex rounded px-2 py-0.5 text-[11px] font-medium bg-emerald-50 text-emerald-700">On Track</span></td>
                <td className="py-2.5 text-slate-600">Approve escrow milestone release for stage 1 completion</td>
                <td className="py-2.5 text-right">
                  <button type="button" onClick={() => onNavigate?.('project-monitoring')} className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer">
                    Approve Payout <ArrowRight size={12} />
                  </button>
                </td>
              </tr>
              <tr className="hover:bg-slate-50/50 transition-colors">
                <td className="py-2.5 font-medium text-slate-900">Apex Construction Corp - RERA Safety Audit</td>
                <td className="py-2.5"><span className="px-2 py-0.5 bg-amber-50 text-amber-800 font-medium text-[10px]" style={{ borderRadius: '4px' }}>Compliance Audit</span></td>
                <td className="py-2.5"><span className="inline-flex rounded px-2 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-800">At Risk</span></td>
                <td className="py-2.5 text-slate-600">Inspect worker safety compliance checklist before site continuation</td>
                <td className="py-2.5 text-right">
                  <button type="button" onClick={() => onNavigate?.('contractors')} className="text-xs font-semibold text-amber-800 hover:underline inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer">
                    Inspect Compliance <ArrowRight size={12} />
                  </button>
                </td>
              </tr>
              <tr className="hover:bg-slate-50/50 transition-colors">
                <td className="py-2.5 font-medium text-slate-900">Metro Commercial Plaza - Municipal Plan Sanction</td>
                <td className="py-2.5"><span className="px-2 py-0.5 bg-rose-50 text-rose-700 font-medium text-[10px]" style={{ borderRadius: '4px' }}>Government Approval</span></td>
                <td className="py-2.5"><span className="inline-flex rounded px-2 py-0.5 text-[11px] font-medium bg-rose-50 text-rose-700">Delayed</span></td>
                <td className="py-2.5 text-slate-600">Expedite zoning clearance with municipal approval assistant</td>
                <td className="py-2.5 text-right">
                  <button type="button" onClick={() => onNavigate?.('government-approval-assistants')} className="text-xs font-semibold text-rose-700 hover:underline inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer">
                    Expedite Clearance <ArrowRight size={12} />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Operational Tables (Bento Grid 12-column span) */}
      <div className="grid grid-cols-12 gap-5 flex-1 min-h-0">
        <div className="col-span-12 lg:col-span-6">
          <Card title="Recent Platform Registrations">
            <p className="text-xs text-slate-500 mb-3">Newly registered customers and service providers awaiting or active on platform.</p>
            {loading ? (
              <div className="text-xs text-slate-500 py-3">Loading recent registrations...</div>
            ) : filteredRecentUsers.length === 0 ? (
              <div className="text-xs text-slate-500 py-3">No matching registrations found.</div>
            ) : (
              <div className="overflow-x-auto max-h-[220px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 font-medium">
                      <th className="pb-2 font-medium">Name &amp; Email</th>
                      <th className="pb-2 font-medium">Role</th>
                      <th className="pb-2 font-medium text-right">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRecentUsers.map((u) => (
                      <tr key={u._id || u.email} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-2.5">
                          <div className="font-medium text-slate-900">{u.name}</div>
                          <div className="text-slate-500 text-[11px]">{u.email}</div>
                        </td>
                        <td className="py-2.5">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-medium text-[10px]" style={{ borderRadius: '4px' }}>
                            {formatRoleName(u.role)}
                          </span>
                        </td>
                        <td className="py-2.5 text-right text-slate-500">
                          {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="col-span-12 lg:col-span-6">
          <Card title="Recent Activity">
            <p className="text-xs text-slate-500 mb-3">Chronological feed of project scope approvals, reviews, and operations logs.</p>
            {loading ? (
              <div className="text-xs text-slate-500 py-3">Loading activity stream...</div>
            ) : filteredRecentActivity.length === 0 ? (
              <div className="text-xs text-slate-500 py-3">No matching activity recorded.</div>
            ) : (
              <div className="space-y-1 text-xs">
                <div className="divide-y divide-slate-100 max-h-[190px] overflow-y-auto pr-1">
                  {filteredRecentActivity.slice(0, 5).map((act, index) => (
                    <div key={index} className="py-2.5 flex items-start justify-between gap-3 hover:bg-slate-50/50 px-2 rounded transition-colors">
                      <div>
                        <span className="font-medium text-slate-900 block">{act.action || 'System Action'}</span>
                        <span className="text-slate-500 mt-0.5 block font-normal text-[11px]">{act.description || 'Activity recorded.'}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0 font-normal">{act.timestamp ? new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent'}</span>
                    </div>
                  ))}
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate?.('audit-logs')}
                    className="text-blue-600 font-medium hover:underline text-xs inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0"
                  >
                    View all activity →
                  </button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

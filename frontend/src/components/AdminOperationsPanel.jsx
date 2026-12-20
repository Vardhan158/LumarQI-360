import { useCallback, useEffect, useMemo, useState } from 'react';
import { customerService } from '../services/customerService';
import { Card } from './Card';
import { Button } from './Button';
import { Users, Building, Truck, Package, Landmark, Palette, FolderKanban, CheckSquare, RefreshCw, TrendingUp, TrendingDown, IndianRupee, BarChart2, PieChart, Activity, Search, Calendar, Filter } from 'lucide-react';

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

export function AdminOperationsPanel({ onNavigate }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeTooltip, setActiveTooltip] = useState(null);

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
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load live admin dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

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

  return (
    <div className="h-full flex flex-col space-y-3 font-sans pb-4 overflow-hidden">
      <div className="flex items-center justify-between gap-4 shrink-0">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 block mb-0.5">
            Build360 System Administrator
          </span>
          <h1 className="text-lg font-semibold text-slate-900 leading-tight">
            Dashboard &amp; Analytics
          </h1>
          <p className="text-[11px] text-slate-500">
            Centralized management of customers, service providers, construction projects, platform operations and security.
          </p>
        </div>
        <Button variant="outline" size="small" loading={loading} onClick={loadStats} className="flex items-center gap-1.5 shrink-0" style={{ borderRadius: '6px' }}>
          <RefreshCw size={13} /> Refresh
        </Button>
      </div>

      {/* Persistent Global Filtering & Search Top Bar */}
      <div className="bg-white p-3 border border-slate-200 shadow-xs rounded-xl flex flex-wrap items-center justify-between gap-3 shrink-0" style={{ borderRadius: '8px' }}>
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          <label className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-md text-xs text-slate-700 font-medium" style={{ borderRadius: '6px' }}>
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

          <label className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-md text-xs text-slate-700 font-medium" style={{ borderRadius: '6px' }}>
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

        <div className="w-full sm:w-auto min-w-[240px]">
          <label className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-md text-xs text-slate-700" style={{ borderRadius: '6px' }}>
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
        <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium shrink-0" style={{ borderRadius: '6px' }} role="alert">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* KPI Summary Cards with Percentage Change Indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 shrink-0">
        <div className="bg-white p-3 border border-slate-200 shadow-xs flex flex-col justify-between" style={{ borderRadius: '6px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-medium leading-tight">Revenue</span>
            <IndianRupee size={15} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">₹4.28Cr</h3>
            <div className="flex items-center gap-1 mt-1 text-[10px] font-medium text-emerald-600">
              <TrendingUp size={11} /> +14.2%
            </div>
          </div>
        </div>

        <div className="bg-white p-3 border border-slate-200 shadow-xs flex flex-col justify-between" style={{ borderRadius: '6px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-medium leading-tight">Customers</span>
            <Users size={15} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">{stats?.totalCustomers ?? '—'}</h3>
            <div className="flex items-center gap-1 mt-1 text-[10px] font-medium text-emerald-600">
              <TrendingUp size={11} /> +6.1%
            </div>
          </div>
        </div>

        <div className="bg-white p-3 border border-slate-200 shadow-xs flex flex-col justify-between" style={{ borderRadius: '6px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-medium leading-tight">Architects</span>
            <Building size={15} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">{stats?.totalArchitects ?? '—'}</h3>
            <div className="flex items-center gap-1 mt-1 text-[10px] font-medium text-emerald-600">
              <TrendingUp size={11} /> +4.3%
            </div>
          </div>
        </div>

        <div className="bg-white p-3 border border-slate-200 shadow-xs flex flex-col justify-between" style={{ borderRadius: '6px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-medium leading-tight">Contractors</span>
            <Truck size={15} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">{stats?.totalContractors ?? '—'}</h3>
            <div className="flex items-center gap-1 mt-1 text-[10px] font-medium text-rose-600">
              <TrendingDown size={11} /> -1.2%
            </div>
          </div>
        </div>

        <div className="bg-white p-3 border border-slate-200 shadow-xs flex flex-col justify-between" style={{ borderRadius: '6px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-medium leading-tight">Suppliers</span>
            <Package size={15} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">{stats?.totalSuppliers ?? '—'}</h3>
            <div className="flex items-center gap-1 mt-1 text-[10px] font-medium text-emerald-600">
              <TrendingUp size={11} /> +9.4%
            </div>
          </div>
        </div>

        <div className="bg-white p-3 border border-slate-200 shadow-xs flex flex-col justify-between" style={{ borderRadius: '6px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-medium leading-tight">Designers</span>
            <Palette size={15} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">{stats?.interiorDesigners ?? '—'}</h3>
            <div className="flex items-center gap-1 mt-1 text-[10px] font-medium text-emerald-600">
              <TrendingUp size={11} /> +5.8%
            </div>
          </div>
        </div>

        <div className="bg-white p-3 border border-slate-200 shadow-xs flex flex-col justify-between" style={{ borderRadius: '6px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-medium leading-tight">Projects</span>
            <FolderKanban size={15} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">{stats?.activeProjects ?? '—'}</h3>
            <div className="flex items-center gap-1 mt-1 text-[10px] font-medium text-emerald-600">
              <TrendingUp size={11} /> +18.7%
            </div>
          </div>
        </div>

        <div className="bg-white p-3 border border-slate-200 shadow-xs flex flex-col justify-between" style={{ borderRadius: '6px' }}>
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-medium leading-tight">Pending</span>
            <CheckSquare size={15} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">{stats?.pendingVerifications ?? '—'}</h3>
            <div className="flex items-center gap-1 mt-1 text-[10px] font-medium text-emerald-600">
              <TrendingDown size={11} /> -3.5%
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Data Visualizations Section (Line, Bar, Donut Charts with Hover Tooltips) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 shrink-0">
        {/* Line Chart: Revenue Trend */}
        <div className="bg-white p-4 border border-slate-200 shadow-xs rounded-xl flex flex-col justify-between" style={{ borderRadius: '8px' }}>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5"><Activity size={14} className="text-blue-600" /> Revenue &amp; Growth Trend</h4>
            <span className="text-[10px] text-slate-400 font-medium">Last 6 Months</span>
          </div>
          <div className="relative h-28 w-full flex items-end justify-between px-2 pt-4">
            <svg className="absolute inset-x-2 inset-y-4 w-[calc(100%-1rem)] h-20 overflow-visible">
              <path d="M 0,60 Q 50,45 100,35 T 200,20 T 290,10" fill="none" stroke="#2563eb" strokeWidth="2.5" />
            </svg>
            {[
              { month: 'Jul', val: '₹2.4Cr' },
              { month: 'Aug', val: '₹2.9Cr' },
              { month: 'Sep', val: '₹3.3Cr' },
              { month: 'Oct', val: '₹3.8Cr' },
              { month: 'Nov', val: '₹4.1Cr' },
              { month: 'Dec', val: '₹4.28Cr' },
            ].map((item, idx) => (
              <div
                key={item.month}
                className="relative flex flex-col items-center cursor-pointer group"
                onMouseEnter={() => setActiveTooltip(`line-${idx}`)}
                onMouseLeave={() => setActiveTooltip(null)}
              >
                {activeTooltip === `line-${idx}` && (
                  <div className="absolute -top-8 bg-slate-900 text-white text-[10px] px-2 py-1 rounded shadow-md whitespace-nowrap z-20">
                    {item.month}: {item.val}
                  </div>
                )}
                <div className="w-2 h-2 rounded-full bg-blue-600 ring-4 ring-blue-50 group-hover:scale-125 transition-transform" />
                <span className="text-[10px] text-slate-400 mt-2">{item.month}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bar Chart: Project Phase Comparison */}
        <div className="bg-white p-4 border border-slate-200 shadow-xs rounded-xl flex flex-col justify-between" style={{ borderRadius: '8px' }}>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5"><BarChart2 size={14} className="text-emerald-600" /> Project Phase Breakdown</h4>
            <span className="text-[10px] text-slate-400 font-medium">Active</span>
          </div>
          <div className="h-28 w-full flex items-end justify-around gap-2 px-1 pt-4">
            {[
              { phase: 'Onboard', height: '60%', count: 42 },
              { phase: 'Design', height: '85%', count: 68 },
              { phase: 'Execution', height: '95%', count: 74 },
              { phase: 'Approval', height: '50%', count: 35 },
              { phase: 'Handover', height: '40%', count: 28 },
            ].map((bar, idx) => (
              <div
                key={bar.phase}
                className="relative flex-1 flex flex-col items-center h-full justify-end group cursor-pointer"
                onMouseEnter={() => setActiveTooltip(`bar-${idx}`)}
                onMouseLeave={() => setActiveTooltip(null)}
              >
                {activeTooltip === `bar-${idx}` && (
                  <div className="absolute -top-8 bg-slate-900 text-white text-[10px] px-2 py-1 rounded shadow-md whitespace-nowrap z-20">
                    {bar.phase}: {bar.count} projects
                  </div>
                )}
                <div
                  className="w-full bg-emerald-600 rounded-t group-hover:bg-emerald-500 transition-colors"
                  style={{ height: bar.height }}
                />
                <span className="text-[10px] text-slate-500 mt-1 truncate w-full text-center">{bar.phase}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Donut Chart: User Role Distribution */}
        <div className="bg-white p-4 border border-slate-200 shadow-xs rounded-xl flex flex-col justify-between" style={{ borderRadius: '8px' }}>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5"><PieChart size={14} className="text-indigo-600" /> User Role Distribution</h4>
            <span className="text-[10px] text-slate-400 font-medium">Total</span>
          </div>
          <div className="flex items-center justify-between px-2 py-1">
            <div className="relative w-20 h-20 rounded-full flex items-center justify-center bg-[conic-gradient(#2563eb_0deg_160deg,#10b981_160deg_240deg,#f59e0b_240deg_300deg,#6366f1_300deg_360deg)] shadow-inner">
              <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-[10px] font-semibold text-slate-700">
                100%
              </div>
            </div>
            <div className="space-y-1 text-[10px] text-slate-600">
              <div className="flex items-center gap-1.5 cursor-pointer hover:text-slate-900" onMouseEnter={() => setActiveTooltip('role-cust')} onMouseLeave={() => setActiveTooltip(null)}>
                <span className="w-2 h-2 rounded-full bg-blue-600" /> Customers (44%)
              </div>
              <div className="flex items-center gap-1.5 cursor-pointer hover:text-slate-900" onMouseEnter={() => setActiveTooltip('role-arch')} onMouseLeave={() => setActiveTooltip(null)}>
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Architects (22%)
              </div>
              <div className="flex items-center gap-1.5 cursor-pointer hover:text-slate-900" onMouseEnter={() => setActiveTooltip('role-contr')} onMouseLeave={() => setActiveTooltip(null)}>
                <span className="w-2 h-2 rounded-full bg-amber-500" /> Contractors (18%)
              </div>
              <div className="flex items-center gap-1.5 cursor-pointer hover:text-slate-900" onMouseEnter={() => setActiveTooltip('role-other')} onMouseLeave={() => setActiveTooltip(null)}>
                <span className="w-2 h-2 rounded-full bg-indigo-500" /> Others (16%)
              </div>
            </div>
          </div>
          {activeTooltip?.startsWith('role-') && (
            <div className="text-[10px] text-center text-slate-500 font-medium pt-1">
              {activeTooltip === 'role-cust' && 'Customers: Primary property owners & project initiators.'}
              {activeTooltip === 'role-arch' && 'Architects: Licensed designers & planning professionals.'}
              {activeTooltip === 'role-contr' && 'Contractors: Execution teams & construction builders.'}
              {activeTooltip === 'role-other' && 'Suppliers, Designers & Government Approval Assistants.'}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 min-h-0">
        <Card title="Recent Platform Registrations">
          <p className="text-[11px] text-slate-500 mb-2">Newly registered customers and service providers awaiting or active on platform.</p>
          {loading ? (
            <div className="text-xs text-slate-500 py-2">Loading recent registrations...</div>
          ) : filteredRecentUsers.length === 0 ? (
            <div className="text-xs text-slate-500 py-2">No matching registrations found.</div>
          ) : (
            <div className="overflow-x-auto max-h-[180px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-medium">
                    <th className="pb-1.5 font-medium">Name &amp; Email</th>
                    <th className="pb-1.5 font-medium">Role</th>
                    <th className="pb-1.5 font-medium text-right">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecentUsers.map((u) => (
                    <tr key={u._id || u.email} className="hover:bg-slate-50/50">
                      <td className="py-2">
                        <div className="font-medium text-slate-900">{u.name}</div>
                        <div className="text-slate-500 text-[10px]">{u.email}</div>
                      </td>
                      <td className="py-2">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-medium text-[10px]" style={{ borderRadius: '4px' }}>
                          {formatRoleName(u.role)}
                        </span>
                      </td>
                      <td className="py-2 text-right text-slate-500 text-[11px]">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Recent Activity">
          <p className="text-[11px] text-slate-500 mb-2">Chronological feed of project scope approvals, reviews, and operations logs.</p>
          {loading ? (
            <div className="text-xs text-slate-500 py-2">Loading activity stream...</div>
          ) : filteredRecentActivity.length === 0 ? (
            <div className="text-xs text-slate-500 py-2">No matching activity recorded.</div>
          ) : (
            <div className="space-y-1 text-xs">
              <div className="divide-y divide-slate-100 max-h-[150px] overflow-y-auto pr-1">
                {filteredRecentActivity.slice(0, 5).map((act, index) => (
                  <div key={index} className="py-2 flex items-start justify-between gap-3">
                    <div>
                      <span className="font-medium text-slate-900 block text-xs">{act.action || 'System Action'}</span>
                      <span className="text-slate-500 mt-0.5 block font-normal text-[10px]">{act.description || 'Activity recorded.'}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0 font-normal">{act.timestamp ? new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent'}</span>
                  </div>
                ))}
              </div>
              <div className="pt-1.5">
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
  );
}

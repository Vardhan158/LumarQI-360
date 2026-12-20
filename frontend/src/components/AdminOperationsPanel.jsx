import { useCallback, useEffect, useMemo, useState } from 'react';
import { customerService } from '../services/customerService';
import { Button } from './Button';
import { BarChart2, Calendar, CreditCard, Download, Filter, FolderKanban, Landmark, RefreshCw, Search, ShieldAlert, ShieldCheck, Users } from 'lucide-react';

const roleLabels = {
  client: 'Customers', architect: 'Architects', contractor: 'Contractors', supplier: 'Suppliers',
  material_supplier: 'Material suppliers', government_assistant: 'Government assistants',
  interior_designer: 'Interior designers', quality_inspector: 'Quality inspectors', admin: 'Administrators',
};
const roleColors = {
  client: 'bg-blue-600', architect: 'bg-violet-500', contractor: 'bg-amber-500',
  supplier: 'bg-emerald-500', material_supplier: 'bg-emerald-500',
  government_assistant: 'bg-cyan-600', interior_designer: 'bg-indigo-500',
  quality_inspector: 'bg-rose-500', admin: 'bg-slate-500', unknown: 'bg-slate-400',
};

function rangeFor(value) {
  const to = new Date();
  const from = new Date(to);
  if (value === 'last-7-days') from.setDate(from.getDate() - 6);
  else if (value === 'this-month') from.setDate(1);
  else if (value === 'this-quarter') from.setMonth(Math.floor(from.getMonth() / 3) * 3, 1);
  else if (value === 'year-to-date') from.setMonth(0, 1);
  else from.setTime(0);
  from.setHours(0, 0, 0, 0);
  to.setHours(23, 59, 59, 999);
  return { from: from.toISOString(), to: to.toISOString() };
}

function money(value, currency = 'INR') {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount)}`;
  }
}

function percent(value) {
  if (!Number.isFinite(Number(value))) return 'No previous-period baseline';
  const amount = Number(value);
  return `${amount > 0 ? '+' : ''}${amount}% vs previous period`;
}

function MetricCard({ icon: Icon, label, value, detail, tone = 'slate' }) {
  const tones = {
    slate: 'bg-white border-slate-200 text-slate-700', blue: 'bg-blue-50/50 border-blue-200 text-blue-800',
    amber: 'bg-amber-50/50 border-amber-200 text-amber-800', red: 'bg-rose-50/50 border-rose-200 text-rose-800',
  };
  return <div className={`rounded-xl border p-4 shadow-xs ${tones[tone]}`}>
    <div className="flex items-center justify-between gap-2 text-xs font-medium"><span>{label}</span><Icon size={17} /></div>
    <div className="mt-3 text-2xl font-semibold tabular-nums text-slate-900">{value}</div>
    {detail && <p className="mt-1 text-[11px] text-slate-500">{detail}</p>}
  </div>;
}

function HorizontalBars({ rows, labelFor, valueFor, colors, colorFor, emptyMessage }) {
  if (!rows.length) return <p className="py-5 text-center text-sm text-slate-500">{emptyMessage}</p>;
  const max = Math.max(...rows.map(valueFor), 1);
  return <div className="space-y-1">
    {rows.map((row, index) => {
      const value = valueFor(row);
      const barColor = colorFor?.(row) || colors?.[index % colors.length] || 'bg-blue-600';
      return <div key={labelFor(row)} className="grid grid-cols-[minmax(7rem,9.5rem)_1fr_auto] items-center gap-3 text-[11px] leading-4" title={`${labelFor(row)}: ${value}`}>
        <span className="truncate text-slate-600">{labelFor(row)}</span>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.max(0, (value / max) * 100)}%` }} /></div>
        <span className="w-10 text-right font-semibold tabular-nums text-slate-800">{value}</span>
      </div>;
    })}
  </div>;
}

export function AdminOperationsPanel({ onNavigate }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [dateRange, setDateRange] = useState('this-quarter');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [globalKeyword, setGlobalKeyword] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await customerService.getAdminDashboardStats({ ...rangeFor(dateRange), category: categoryFilter });
      setStats(res?.data || null);
    } catch (err) {
      setErrorMsg(err.message || 'Could not load dashboard records.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, dateRange]);

  useEffect(() => { loadStats(); }, [loadStats]);

  const filteredUsers = useMemo(() => {
    const query = globalKeyword.trim().toLowerCase();
    const rows = Array.isArray(stats?.recentUsers) ? stats.recentUsers : [];
    return rows.filter((row) => !query || [row.name, row.email, row.role].some((value) => String(value || '').toLowerCase().includes(query)));
  }, [globalKeyword, stats?.recentUsers]);
  const filteredActivity = useMemo(() => {
    const query = globalKeyword.trim().toLowerCase();
    const rows = Array.isArray(stats?.recentActivity) ? stats.recentActivity : [];
    return rows.filter((row) => !query || [row.projectName, row.action, row.description].some((value) => String(value || '').toLowerCase().includes(query)));
  }, [globalKeyword, stats?.recentActivity]);

  const totals = stats?.totals;
  const finances = stats?.finances;
  const roles = Array.isArray(stats?.roles) ? stats.roles : [];
  const phases = Array.isArray(stats?.phases) ? stats.phases : [];
  const trend = Array.isArray(stats?.trend) ? stats.trend : [];
  const roleTotal = roles.reduce((sum, row) => sum + Number(row.count || 0), 0);
  const phaseTotal = phases.reduce((sum, row) => sum + Number(row.count || 0), 0);
  const maxRegistration = Math.max(...trend.map((row) => Number(row.registrations || 0)), 1);
  const supplierInvoices = finances?.supplierInvoices;
  const milestoneCurrencies = Array.isArray(finances?.projectMilestones) ? finances.projectMilestones : [];
  const compliance = stats?.compliance;

  const exportReport = () => {
    if (!stats) return;
    const blob = new Blob([JSON.stringify(stats, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lumarqi-admin-overview-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const alerts = compliance ? [
    { label: 'Delayed projects', count: compliance.delayedProjects, description: 'Projects with an overdue or delayed milestone.', action: 'projects', icon: FolderKanban, tone: 'amber' },
    { label: 'Pending user verification', count: compliance.pendingVerifications, description: 'Accounts whose verification is incomplete.', action: 'verification', icon: ShieldCheck, tone: 'rose' },
    { label: 'Government applications awaiting action', count: compliance.pendingGovernmentApplications, description: 'Applications submitted, under review, or returned for correction.', action: 'approvals-compliance', icon: Landmark, tone: 'blue' },
  ] : [];

  return <div className="h-full flex flex-col gap-3 overflow-y-auto pb-6 font-sans">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-blue-700">Build360 system administrator</span>
        <h1 className="text-xl font-semibold text-slate-900">Dashboard &amp; analytics</h1>
        <p className="mt-1 text-xs text-slate-500">User and project records from the selected date range{categoryFilter ? `; project metrics filtered to ${categoryFilter}` : ''}.</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="mr-1 text-[11px] text-slate-500">{stats?.generatedAt ? `Updated ${new Date(stats.generatedAt).toLocaleString()}` : 'Not synced'}</span>
        <Button variant="outline" size="small" onClick={exportReport} disabled={!stats} className="flex items-center gap-1"><Download size={13} /> Export data</Button>
        <Button variant="outline" size="small" loading={loading} onClick={loadStats} className="flex items-center gap-1.5"><RefreshCw size={13} /> Refresh</Button>
      </div>
    </header>

    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
      <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
        <Calendar size={14} className="text-slate-500" /><span className="text-slate-500">Date</span>
        <select className="bg-transparent font-medium outline-none" value={dateRange} onChange={(event) => setDateRange(event.target.value)}>
          <option value="last-7-days">Last 7 days</option><option value="this-month">This month</option><option value="this-quarter">This quarter</option><option value="year-to-date">Year to date</option><option value="all-time">All time</option>
        </select>
      </label>
      <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
        <Filter size={14} className="text-slate-500" /><span className="text-slate-500">Project category</span>
        <select className="bg-transparent font-medium outline-none" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
          <option value="">All categories</option><option value="New Construction">New construction</option><option value="Renovation & Remodeling">Renovation &amp; remodeling</option><option value="Commercial Fit-Out">Commercial fit-out</option><option value="Turnkey Civil Execution">Turnkey civil execution</option>
        </select>
      </label>
      <label className="ml-auto flex min-w-[230px] flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 sm:max-w-sm">
        <Search size={14} className="shrink-0 text-slate-500" /><input type="search" className="w-full bg-transparent outline-none placeholder:text-slate-400" placeholder="Search recent users and activity" value={globalKeyword} onChange={(event) => setGlobalKeyword(event.target.value)} />
      </label>
    </div>

    {errorMsg && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{errorMsg}{stats && <span className="ml-1">Showing the last successful response.</span>}</div>}
    {loading && !stats ? <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading dashboard records…</div> : !stats ? <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Dashboard data is unavailable.</div> : <>
      <section aria-label="Platform metrics" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={Users} label="Users in period" value={totals.users} detail={percent(stats.growth?.registrationsPercent)} />
        <MetricCard icon={FolderKanban} label="Active projects" value={totals.activeProjects} detail={percent(stats.growth?.projectsPercent)} tone="blue" />
        <MetricCard icon={ShieldCheck} label="Pending verification" value={totals.pendingVerifications} detail="Accounts needing verification" tone={totals.pendingVerifications ? 'amber' : 'slate'} />
        <MetricCard icon={ShieldAlert} label="Delayed projects" value={totals.delayedProjects} detail="At least one overdue or delayed milestone" tone={totals.delayedProjects ? 'red' : 'slate'} />
      </section>

      <section className="grid grid-cols-1 items-stretch gap-3 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><CreditCard size={16} className="text-emerald-700" /> Supplier invoices</h2><span className="text-xs text-slate-500">{supplierInvoices?.count ?? 0} records</span></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[['Invoiced', supplierInvoices?.invoiced], ['Paid', supplierInvoices?.paid], ['Outstanding', supplierInvoices?.outstanding]].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-3"><p className="text-[11px] text-slate-500">{label}</p><p className="mt-1 text-base font-semibold tabular-nums text-slate-900">{money(value)}</p></div>)}
          </div>
          <p className="mt-3 text-[11px] text-slate-500">Non-draft, non-rejected records. Net invoice value less recorded payments is compared with stored balance due.</p>
          {Math.abs(Number(supplierInvoices?.balanceReconciliationDifference || 0)) > 0.01 && <p role="status" className="mt-2 text-xs font-medium text-amber-800">Stored invoice balances differ from calculated balances by {money(Math.abs(supplierInvoices.balanceReconciliationDifference))}.</p>}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><CreditCard size={16} className="text-blue-700" /> Project milestone billing</h2><span className="text-xs text-slate-500">From project payment milestones</span></div>
          {!milestoneCurrencies.length ? <p className="py-3 text-sm text-slate-500">No milestone billing records in this period.</p> : <div className="space-y-2">{milestoneCurrencies.map((row) => <div key={row.currency} className="grid grid-cols-4 gap-2 border-b border-slate-100 pb-2 text-xs last:border-0"><span className="font-semibold text-slate-700">{row.currency}</span><span className="text-slate-600">Billed {money(row.billed, row.currency)}</span><span className="text-slate-600">Paid {money(row.paid, row.currency)}</span><span className="text-slate-600">Due {money(row.outstanding, row.currency)}</span></div>)}</div>}
          <p className="mt-3 text-[11px] text-slate-500">Milestones on projects created in the selected period; payments count when confirmed or reconciled.</p>
        </div>
      </section>

      <section className="grid grid-cols-1 items-stretch gap-3 xl:grid-cols-3">
        <div className="h-[272px] overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-xs"><div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><BarChart2 size={16} className="text-blue-600" /> Project phases</h2><span className="text-xs text-slate-500">{phaseTotal} projects</span></div><HorizontalBars rows={phases} labelFor={(row) => row.phase.replaceAll('_', ' ')} valueFor={(row) => Number(row.count || 0)} colors={['bg-blue-600', 'bg-violet-500', 'bg-emerald-500', 'bg-amber-500', 'bg-cyan-500']} emptyMessage="No projects match the selected filters." /></div>
        <div className="h-[272px] overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-xs"><h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900"><Users size={16} className="text-violet-600" /> User roles</h2><div className="mb-3 text-xs text-slate-500">{roleTotal} of {totals.users} users in the selected period</div><HorizontalBars rows={roles} labelFor={(row) => roleLabels[row.role] || row.role.replaceAll('_', ' ')} valueFor={(row) => Number(row.count || 0)} colorFor={(row) => roleColors[row.role] || roleColors.unknown} emptyMessage="No users match the selected period." /></div>
        <div className="h-[272px] overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-xs"><h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900"><Users size={16} className="text-cyan-700" /> Monthly registrations</h2>{trend.every((row) => !row.registrations) ? <p className="py-5 text-center text-sm text-slate-500">No registrations in the displayed months.</p> : <div className="flex h-[205px] items-end gap-2 border-b border-slate-200 pb-2">{trend.map((row) => <div key={row.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${row.month}: ${row.registrations} registrations`}><span className="h-4 text-[10px] tabular-nums text-slate-600">{row.registrations || ''}</span><div className="flex min-h-0 w-full flex-1 items-end justify-center"><div className="w-full max-w-8 rounded-t bg-cyan-600" style={{ height: `${row.registrations ? Math.max(3, (row.registrations / maxRegistration) * 100) : 0}%` }} /></div><span className="h-4 text-[10px] text-slate-500">{row.month}</span></div>)}</div>}</div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900"><ShieldAlert size={16} className="text-amber-700" /> Compliance and delivery alerts</h2><span className="text-xs text-slate-500">{alerts.filter((item) => Number(item.count) > 0).length} alert categories</span></div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">{alerts.map((item) => { const Icon = item.icon; const count = Number(item.count || 0); return <div key={item.label} className={`rounded-lg border p-3 ${count ? 'border-amber-200 bg-amber-50/60' : 'border-slate-200 bg-slate-50/60'}`}><div className="flex items-center gap-2"><Icon size={16} className={count ? 'text-amber-700' : 'text-slate-500'} /><span className="text-xs font-semibold text-slate-800">{item.label}</span><span className="ml-auto text-sm font-semibold tabular-nums text-slate-900">{count}</span></div><p className="mt-1 text-[11px] text-slate-600">{item.description}</p>{count > 0 && <button type="button" onClick={() => onNavigate?.(item.action)} className="mt-2 text-[11px] font-semibold text-blue-700 hover:underline">Review records</button>}</div>; })}</div>
      </section>

      <section className="grid grid-cols-1 items-stretch gap-3 xl:grid-cols-2">
        <div className="h-[300px] overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-xs"><h2 className="mb-3 text-sm font-semibold text-slate-900">Recent registrations</h2>{!filteredUsers.length ? <p className="py-3 text-sm text-slate-500">No registrations match this search.</p> : <div className="max-h-[250px] overflow-x-auto overflow-y-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-slate-200 text-slate-500"><th className="pb-2 font-medium">User</th><th className="pb-2 font-medium">Role</th><th className="pb-2 text-right font-medium">Registered</th></tr></thead><tbody className="divide-y divide-slate-100">{filteredUsers.map((row) => <tr key={row._id || row.email}><td className="py-2"><span className="block font-medium text-slate-800">{row.name || 'Name unavailable'}</span><span className="text-slate-500">{row.email || 'Email unavailable'}</span></td><td className="py-2 text-slate-600">{roleLabels[row.role] || row.role}</td><td className="py-2 text-right text-slate-500">{row.createdAt ? new Date(row.createdAt).toLocaleDateString() : '—'}</td></tr>)}</tbody></table></div>}</div>
        <div className="h-[300px] overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-xs"><h2 className="mb-3 text-sm font-semibold text-slate-900">Recent project activity</h2>{!filteredActivity.length ? <p className="py-3 text-sm text-slate-500">No project activity matches this search.</p> : <div className="max-h-[250px] space-y-2 overflow-y-auto">{filteredActivity.map((row, index) => <div key={`${row.timestamp}-${index}`} className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-800">{row.projectName || 'Project name unavailable'} · {row.action || 'Project update'}</p>{row.description && <p className="mt-1 text-xs text-slate-600">{row.description}</p>}<p className="mt-1 text-[10px] text-slate-500">{row.timestamp ? new Date(row.timestamp).toLocaleString() : 'Timestamp unavailable'}</p></div>)}</div>}</div>
      </section>
    </>}
  </div>;
}

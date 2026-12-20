import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, Search, X, Download, ArrowUpDown } from 'lucide-react';
import { selectionService } from '../services/selectionService';
import { confirmAdminAction } from '../utils/adminConfirmation';
import { Button } from './Button';
import { TableSkeleton } from './Skeleton';

const PAGE_SIZE = 10;
const dateLabel = (value) => value ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

function StatusBadge({ children, tone = 'neutral' }) {
  const tones = {
    positive: 'bg-emerald-50 text-emerald-700',
    warning: 'bg-amber-50 text-amber-800',
    negative: 'bg-rose-50 text-rose-700',
    neutral: 'bg-slate-100 text-slate-600',
  };
  return <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>{children}</span>;
}

export function AdminCustomerManagementPanel() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [verificationFilter, setVerificationFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDirection, setSortDirection] = useState('desc');
  const [page, setPage] = useState(1);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const result = await selectionService.adminListCustomers();
      const rows = result.customers || [];
      setCustomers(rows);
      setSelectedCustomer((current) => current ? rows.find((customer) => customer.id === current.id) || null : null);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load customer management directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadCustomers(); }, [loadCustomers]);

  const filteredCustomers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = customers.filter((customer) => {
      const matchesSearch = !query || [customer.name, customer.email, customer.phone]
        .some((value) => String(value || '').toLowerCase().includes(query));
      const matchesStatus = !statusFilter || (customer.status || 'active') === statusFilter;
      const matchesVerification = !verificationFilter || (customer.isVerified ? 'verified' : 'unverified') === verificationFilter;
      return matchesSearch && matchesStatus && matchesVerification;
    });

    return list.sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];
      if (sortBy === 'projectCount') {
        valA = a.projectCount ?? a.projects?.length ?? 0;
        valB = b.projectCount ?? b.projects?.length ?? 0;
      }
      if (typeof valA === 'string') {
        return sortDirection === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortDirection === 'asc' ? (valA > valB ? 1 : -1) : (valA < valB ? 1 : -1);
    });
  }, [customers, searchQuery, statusFilter, verificationFilter, sortBy, sortDirection]);

  const pageCount = Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE));
  const visibleCustomers = filteredCustomers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const firstResult = filteredCustomers.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastResult = Math.min(page * PAGE_SIZE, filteredCustomers.length);

  useEffect(() => { setPage(1); }, [searchQuery, statusFilter, verificationFilter]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDirection('asc');
    }
  };

  const exportCustomersCsv = () => {
    if (!customers.length) return;
    const headers = ['Name', 'Email', 'Mobile', 'Projects', 'Status', 'Verification', 'Registered Date'];
    const rows = filteredCustomers.map((c) => [c.name, c.email, c.phone, c.projectCount ?? c.projects?.length ?? 0, c.status || 'active', c.isVerified ? 'Verified' : 'Unverified', c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '']);
    const csv = [headers, ...rows].map((row) => row.map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lumarqi-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAccountAction = async (customer, actionType) => {
    let reason = '';
    if (actionType === 'suspend') {
      reason = String(window.prompt('Enter mandatory suspension reason for this customer account:') || '').trim();
      if (!reason) {
        setErrorMsg('A mandatory suspension reason is required to suspend an account.');
        return;
      }
    } else {
      if (!confirmAdminAction(actionType, 'this customer account')) return;
    }

    setBusyId(customer.id);
    setFeedback('');
    setErrorMsg('');
    try {
      const endpoint = actionType === 'suspend' ? `/admin/users/${customer.id}/suspend` : `/admin/users/${customer.id}/reactivate`;
      const token = localStorage.getItem('auth_token');
      const csrfToken = decodeURIComponent(document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] || '');
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1'}${endpoint}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify(actionType === 'suspend' ? { reason } : {}),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to update account status.');
      const nextStatus = actionType === 'suspend' ? 'suspended' : 'active';
      setFeedback(data.message || `Customer account ${actionType}ed successfully.`);
      setCustomers((current) => current.map((item) => item.id === customer.id ? { ...item, status: nextStatus } : item));
      setSelectedCustomer((current) => current?.id === customer.id ? { ...current, status: nextStatus } : current);
    } catch (err) {
      setErrorMsg(err.message || 'Could not update account status.');
    } finally {
      setBusyId(null);
    }
  };

  const openCustomer = (customer) => setSelectedCustomer(customer);

  return (
    <div className="space-y-5 font-sans" data-testid="admin-customer-management">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-slate-900">Customers</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="small" onClick={exportCustomersCsv} className="flex items-center gap-1.5" style={{ borderRadius: '6px' }}>
            <Download size={14} /> Export CSV
          </Button>
          <Button variant="outline" size="small" loading={loading} onClick={loadCustomers} className="flex items-center gap-1.5" style={{ borderRadius: '6px' }}>
            <RefreshCw size={14} /> Refresh
          </Button>
        </div>
      </div>

      {feedback && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800" style={{ borderRadius: '6px' }} role="status">{feedback}</div>}
      {errorMsg && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800" style={{ borderRadius: '6px' }} role="alert">{errorMsg}</div>}

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-60 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 focus-within:border-emerald-700" style={{ borderRadius: '6px' }}>
          <Search size={16} className="shrink-0 text-slate-400" />
          <span className="sr-only">Search customers</span>
          <input
            type="search"
            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            placeholder="Search name, email or mobile"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </label>
        <label className="sr-only" htmlFor="customer-account-status">Account status</label>
        <select id="customer-account-status" className="input-control select-control min-w-36 px-3 py-2 text-sm" style={{ borderRadius: '6px' }} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">All account statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="suspended">Suspended</option>
        </select>
        <label className="sr-only" htmlFor="customer-verification-status">Verification status</label>
        <select id="customer-verification-status" className="input-control select-control min-w-36 px-3 py-2 text-sm" style={{ borderRadius: '6px' }} value={verificationFilter} onChange={(event) => setVerificationFilter(event.target.value)}>
          <option value="">All verification</option>
          <option value="verified">Verified</option>
          <option value="unverified">Unverified</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white" style={{ borderRadius: '8px' }}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3 cursor-pointer hover:bg-slate-100" onClick={() => handleSort('name')}>
                  <div className="flex items-center gap-1.5">Name <ArrowUpDown size={12} className="text-slate-400" /></div>
                </th>
                <th scope="col" className="px-4 py-3 cursor-pointer hover:bg-slate-100" onClick={() => handleSort('email')}>
                  <div className="flex items-center gap-1.5">Email <ArrowUpDown size={12} className="text-slate-400" /></div>
                </th>
                <th scope="col" className="px-4 py-3">Mobile</th>
                <th scope="col" className="px-4 py-3 cursor-pointer hover:bg-slate-100" onClick={() => handleSort('projectCount')}>
                  <div className="flex items-center gap-1.5">Projects <ArrowUpDown size={12} className="text-slate-400" /></div>
                </th>
                <th scope="col" className="px-4 py-3">Account status</th>
                <th scope="col" className="px-4 py-3">Verification</th>
                <th scope="col" className="px-4 py-3 cursor-pointer hover:bg-slate-100" onClick={() => handleSort('createdAt')}>
                  <div className="flex items-center gap-1.5">Registered date <ArrowUpDown size={12} className="text-slate-400" /></div>
                </th>
                <th scope="col" className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={5} cols={8} />
              ) : visibleCustomers.length === 0 ? (
                <tr><td colSpan="8" className="px-4 py-10 text-center text-sm text-slate-500">No customers match these filters.</td></tr>
              ) : visibleCustomers.map((customer) => (
                <tr
                  key={customer.id}
                  className="cursor-pointer text-slate-700 hover:bg-slate-50 focus-within:bg-slate-50"
                  onClick={() => openCustomer(customer)}
                  onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openCustomer(customer); } }}
                  tabIndex={0}
                  aria-label={`View ${customer.name}'s profile`}
                >
                  <td className="px-4 py-3 font-medium text-slate-900">{customer.name || '—'}</td>
                  <td className="px-4 py-3">{customer.email || '—'}</td>
                  <td className="px-4 py-3">{customer.phone || '—'}</td>
                  <td className="px-4 py-3 tabular-nums">{customer.projectCount ?? customer.projects?.length ?? 0}</td>
                  <td className="px-4 py-3"><StatusBadge tone={customer.status === 'suspended' ? 'negative' : customer.status === 'pending' ? 'warning' : 'positive'}>{customer.status || 'active'}</StatusBadge></td>
                  <td className="px-4 py-3"><StatusBadge tone={customer.isVerified ? 'positive' : 'neutral'}>{customer.isVerified ? 'Verified' : 'Unverified'}</StatusBadge></td>
                  <td className="px-4 py-3 text-slate-600">{dateLabel(customer.createdAt)}</td>
                  <td className="px-4 py-3">
                    <Button type="button" variant="outline" size="small" onClick={(event) => { event.stopPropagation(); openCustomer(customer); }} style={{ borderRadius: '6px' }}>
                      View Details
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
          <span>Showing {firstResult}–{lastResult} of {filteredCustomers.length}</span>
          <div className="flex items-center gap-2">
            <button type="button" className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-slate-700 disabled:cursor-not-allowed disabled:opacity-40" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} style={{ borderRadius: '6px' }}>
              <ChevronLeft size={14} /> Previous
            </button>
            <span className="min-w-16 text-center tabular-nums">Page {page} of {pageCount}</span>
            <button type="button" className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-slate-700 disabled:cursor-not-allowed disabled:opacity-40" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))} style={{ borderRadius: '6px' }}>
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/30" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedCustomer(null); }}>
          <aside className="flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-slate-200 bg-white shadow-xl" role="dialog" aria-modal="true" aria-labelledby="customer-drawer-title">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="customer-drawer-title" className="text-lg font-semibold text-slate-900">Customer profile</h2>
                <p className="mt-0.5 text-sm text-slate-500">{selectedCustomer.name || 'Customer'}</p>
              </div>
              <button type="button" className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Close customer profile" onClick={() => setSelectedCustomer(null)}><X size={18} /></button>
            </div>

            <div className="flex-1 space-y-6 px-5 py-5">
              <dl className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <div><dt className="text-xs text-slate-500">Name</dt><dd className="mt-1 text-sm font-medium text-slate-900">{selectedCustomer.name || '—'}</dd></div>
                <div><dt className="text-xs text-slate-500">Email</dt><dd className="mt-1 break-all text-sm text-slate-800">{selectedCustomer.email || '—'}</dd></div>
                <div><dt className="text-xs text-slate-500">Mobile</dt><dd className="mt-1 text-sm text-slate-800">{selectedCustomer.phone || '—'}</dd></div>
                <div><dt className="text-xs text-slate-500">Registered</dt><dd className="mt-1 text-sm text-slate-800">{dateLabel(selectedCustomer.createdAt)}</dd></div>
                <div><dt className="text-xs text-slate-500">Account status</dt><dd className="mt-1"><StatusBadge tone={selectedCustomer.status === 'suspended' ? 'negative' : selectedCustomer.status === 'pending' ? 'warning' : 'positive'}>{selectedCustomer.status || 'active'}</StatusBadge></dd></div>
                <div><dt className="text-xs text-slate-500">Verification</dt><dd className="mt-1"><StatusBadge tone={selectedCustomer.isVerified ? 'positive' : 'neutral'}>{selectedCustomer.isVerified ? 'Verified' : 'Unverified'}</StatusBadge></dd></div>
              </dl>

              <section aria-labelledby="customer-projects-title">
                <div className="flex items-baseline justify-between border-b border-slate-200 pb-2">
                  <h3 id="customer-projects-title" className="text-sm font-semibold text-slate-900">Associated projects</h3>
                  <span className="text-xs tabular-nums text-slate-500">{selectedCustomer.projectCount ?? selectedCustomer.projects?.length ?? 0}</span>
                </div>
                {!selectedCustomer.projects?.length ? (
                  <p className="py-4 text-sm text-slate-500">No projects are associated with this customer.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {selectedCustomer.projects.map((project) => (
                      <li key={String(project._id)} className="py-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm font-medium text-slate-900">{project.name || 'Untitled project'}</h4>
                            <p className="mt-1 text-xs text-slate-500">{project.category || 'Category not specified'} · {project.location || 'Location not recorded'}</p>
                          </div>
                          <StatusBadge>{project.status || 'active'}</StatusBadge>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">Phase: {String(project.currentPhase || 'onboarding').replaceAll('_', ' ')}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <div className="border-t border-slate-200 px-5 py-4">
              <Button
                type="button"
                variant={selectedCustomer.status === 'suspended' ? 'primary' : 'danger'}
                size="small"
                loading={busyId === selectedCustomer.id}
                onClick={() => handleAccountAction(selectedCustomer, selectedCustomer.status === 'suspended' ? 'reactivate' : 'suspend')}
                style={{ borderRadius: '6px' }}
              >
                {selectedCustomer.status === 'suspended' ? 'Reactivate account' : 'Suspend account'}
              </Button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

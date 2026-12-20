import { useCallback, useEffect, useState } from 'react';
import { selectionService } from '../services/selectionService';
import { Card } from './Card';
import { confirmAdminAction } from '../utils/adminConfirmation';
import { Button } from './Button';
import { Users, Search, ShieldCheck, ShieldAlert, FolderKanban, RefreshCw } from 'lucide-react';

export function AdminCustomerManagementPanel() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await selectionService.adminListCustomers?.() || { customers: [] };
      setCustomers(res.customers || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load customer management directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleAccountAction = async (userId, actionType) => {
    if (!confirmAdminAction(actionType, 'this customer account')) return;
    setBusyId(userId);
    setFeedback('');
    setErrorMsg('');
    try {
      const endpoint = actionType === 'suspend' ? `/admin/users/${userId}/suspend` : `/admin/users/${userId}/reactivate`;
      const token = localStorage.getItem('auth_token');
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1'}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to update account status.');
      setFeedback(data.message || `Customer account ${actionType}ed successfully.`);
      await loadCustomers();
      if (selectedCustomer && selectedCustomer.id === userId) {
        setSelectedCustomer((prev) => ({ ...prev, status: actionType === 'suspend' ? 'suspended' : 'active' }));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not update account status.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredCustomers = customers.filter((cust) => {
    const matchesSearch =
      !searchQuery ||
      cust.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cust.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = !statusFilter || cust.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 font-sans" data-testid="admin-customer-management">
      <div className="flex items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 block mb-1">
            Build360 Administrator · Customer Management
          </span>
          <h1 className="text-2xl font-black text-slate-900 leading-tight">
            Registered Customers Directory ({customers.length})
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            View customer profiles, associated construction projects, account statuses, identity verifications, and security management.
          </p>
        </div>
        <Button variant="outline" size="small" loading={loading} onClick={loadCustomers} className="flex items-center gap-1.5">
          <RefreshCw size={14} /> Refresh Directory
        </Button>
      </div>

      {feedback && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl" role="status">
          ✅ {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold rounded-xl" role="alert">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-3 min-w-[280px]">
          <Search size={18} className="text-slate-400 shrink-0" />
          <input
            type="text"
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            placeholder="Search by customer name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <select
            className="input-control select-control text-xs py-2 px-3"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </div>

      {/* Customer List & Profile Detail View */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading registered customers...</div>
          ) : filteredCustomers.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No registered customers match the filter criteria.</div>
          ) : (
            filteredCustomers.map((cust) => {
              const isSelected = selectedCustomer?.id === cust.id;
              return (
                <div
                  key={cust.id}
                  onClick={() => setSelectedCustomer(cust)}
                  className={`p-4 bg-white rounded-xl border transition-all cursor-pointer shadow-xs ${
                    isSelected ? 'border-blue-600 ring-2 ring-blue-100 bg-blue-50/20' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">{cust.name}</h3>
                      <p className="text-xs text-slate-500">{cust.email} · {cust.phone || 'No phone'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`status-pill ${cust.status === 'suspended' ? 'pill-red' : 'pill-green'}`}>
                        {cust.status || 'active'}
                      </span>
                      <span className={`status-pill ${cust.isVerified ? 'pill-blue' : 'pill-amber'}`}>
                        {cust.isVerified ? 'Verified' : 'Unverified'}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>Associated Projects: <strong>{cust.projects?.length || 0}</strong></span>
                    <span>Registered: {cust.createdAt ? new Date(cust.createdAt).toLocaleDateString() : '—'}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Customer Profile & Projects Inspector */}
        <div>
          <Card title="Customer Profile &amp; Projects">
            {!selectedCustomer ? (
              <div className="text-center py-8 text-xs text-slate-400">
                Select a customer from the directory to inspect profile details, associated projects, and perform account management.
              </div>
            ) : (
              <div className="space-y-4 text-xs text-slate-700">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="font-extrabold text-slate-900 text-sm">{selectedCustomer.name}</div>
                  <div><strong>Email:</strong> {selectedCustomer.email}</div>
                  <div><strong>Phone:</strong> {selectedCustomer.phone || '—'}</div>
                  <div><strong>Account Status:</strong> <span className={`status-pill ${selectedCustomer.status === 'suspended' ? 'pill-red' : 'pill-green'}`}>{selectedCustomer.status || 'active'}</span></div>
                  <div><strong>Verification:</strong> <span className={`status-pill ${selectedCustomer.isVerified ? 'pill-blue' : 'pill-amber'}`}>{selectedCustomer.isVerified ? 'Verified' : 'Unverified'}</span></div>
                  <div><strong>Member Since:</strong> {selectedCustomer.createdAt ? new Date(selectedCustomer.createdAt).toLocaleDateString() : '—'}</div>
                </div>

                <div className="space-y-2">
                  <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <FolderKanban size={14} className="text-blue-700" /> Associated Projects ({selectedCustomer.projects?.length || 0})
                  </h4>
                  {(!selectedCustomer.projects || selectedCustomer.projects.length === 0) ? (
                    <div className="p-3 bg-slate-50 rounded-lg text-slate-500">No projects associated with this customer.</div>
                  ) : (
                    selectedCustomer.projects.map((proj) => (
                      <div key={proj._id} className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs space-y-1">
                        <div className="font-bold text-slate-900">{proj.name}</div>
                        <div className="text-[11px] text-slate-500">
                          Category: {proj.category || 'Residential'} · Phase: {proj.currentPhase || 'onboarding'}
                        </div>
                        <div className="flex gap-2 pt-1">
                          <span className={`status-pill ${proj.scopeApproved ? 'pill-green' : 'pill-amber'}`}>
                            {proj.scopeApproved ? 'Scope Approved' : 'Scope Pending'}
                          </span>
                          <span className="status-pill pill-slate">{proj.status || 'active'}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Account Management Actions */}
                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <h4 className="font-extrabold text-slate-900">Account Management &amp; Security</h4>
                  {selectedCustomer.status === 'suspended' ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="small"
                      loading={busyId === selectedCustomer.id}
                      onClick={() => handleAccountAction(selectedCustomer.id, 'reactivate')}
                      className="w-full"
                    >
                      Reactivate Customer Account
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="danger"
                      size="small"
                      loading={busyId === selectedCustomer.id}
                      onClick={() => handleAccountAction(selectedCustomer.id, 'suspend')}
                      className="w-full"
                    >
                      Suspend Account &amp; Revoke Sessions
                    </Button>
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

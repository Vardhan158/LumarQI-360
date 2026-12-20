import { useCallback, useEffect, useState } from 'react';
import { customerService } from '../services/customerService';
import { Card } from './Card';
import { Button } from './Button';
import { Users, Building, Truck, Package, Landmark, Palette, FolderKanban, CheckSquare, RefreshCw } from 'lucide-react';

export function AdminOperationsPanel() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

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

  return (
    <div className="space-y-6 font-sans">
      <div className="flex items-center justify-between gap-4 py-2">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 block mb-1">
            Build360 System Administrator
          </span>
          <h1 className="text-xl font-semibold text-slate-900 leading-tight">
            Dashboard
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Centralized management of customers, service providers, construction projects, platform operations and security.
          </p>
        </div>
        <Button variant="outline" size="small" loading={loading} onClick={loadStats} className="flex items-center gap-1.5" style={{ borderRadius: '6px' }}>
          <RefreshCw size={14} /> Refresh Live Metrics
        </Button>
      </div>

      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium" style={{ borderRadius: '6px' }} role="alert">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Live Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Customers</span>
            <h3 className="text-2xl font-semibold text-slate-900 mt-1">{stats?.totalCustomers ?? '—'}</h3>
          </div>
          <div className="w-12 h-12 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <Users size={22} />
          </div>
        </div>

        <div className="bg-white p-5 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Architects</span>
            <h3 className="text-2xl font-semibold text-slate-900 mt-1">{stats?.totalArchitects ?? '—'}</h3>
          </div>
          <div className="w-12 h-12 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <Building size={22} />
          </div>
        </div>

        <div className="bg-white p-5 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Contractors</span>
            <h3 className="text-2xl font-semibold text-slate-900 mt-1">{stats?.totalContractors ?? '—'}</h3>
          </div>
          <div className="w-12 h-12 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <Truck size={22} />
          </div>
        </div>

        <div className="bg-white p-5 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Suppliers</span>
            <h3 className="text-2xl font-semibold text-slate-900 mt-1">{stats?.totalSuppliers ?? '—'}</h3>
          </div>
          <div className="w-12 h-12 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <Package size={22} />
          </div>
        </div>

        <div className="bg-white p-5 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Approval Assistants</span>
            <h3 className="text-2xl font-semibold text-slate-900 mt-1">{stats?.approvalAssistants ?? '—'}</h3>
          </div>
          <div className="w-12 h-12 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <Landmark size={22} />
          </div>
        </div>

        <div className="bg-white p-5 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Interior Designers</span>
            <h3 className="text-2xl font-semibold text-slate-900 mt-1">{stats?.interiorDesigners ?? '—'}</h3>
          </div>
          <div className="w-12 h-12 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <Palette size={22} />
          </div>
        </div>

        <div className="bg-white p-5 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Active Projects</span>
            <h3 className="text-2xl font-semibold text-slate-900 mt-1">{stats?.activeProjects ?? '—'}</h3>
          </div>
          <div className="w-12 h-12 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <FolderKanban size={22} />
          </div>
        </div>

        <div className="bg-white p-5 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Pending Verifications</span>
            <h3 className="text-2xl font-semibold text-slate-900 mt-1">{stats?.pendingVerifications ?? '—'}</h3>
          </div>
          <div className="w-12 h-12 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <CheckSquare size={22} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Recent Platform Registrations">
          <p className="text-xs text-slate-500 mb-3">Newly registered customers and service providers awaiting or active on platform.</p>
          {loading ? (
            <div className="text-xs text-slate-500 py-3">Loading recent registrations...</div>
          ) : !stats?.recentUsers || stats.recentUsers.length === 0 ? (
            <div className="text-xs text-slate-500 py-3">No recent registrations found.</div>
          ) : (
            <div className="space-y-2">
              {stats.recentUsers.map((u) => (
                <div key={u._id || u.email} className="p-3 bg-slate-50 border border-slate-200 text-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
                  <div>
                    <span className="font-medium text-slate-900">{u.name}</span>
                    <span className="text-slate-500 ml-2">({u.email})</span>
                  </div>
                  <span className="px-2.5 py-0.5 bg-blue-100 text-blue-800 font-semibold text-[10px] rounded uppercase">
                    {u.role}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Recent Administrative &amp; Project Activity">
          <p className="text-xs text-slate-500 mb-3">Chronological live feed of project scope approvals, reviews, and operations logs.</p>
          {loading ? (
            <div className="text-xs text-slate-500 py-3">Loading activity stream...</div>
          ) : !stats?.recentActivity || stats.recentActivity.length === 0 ? (
            <div className="text-xs text-slate-500 py-3">No recent activity recorded yet.</div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {stats.recentActivity.map((act, index) => (
                <div key={index} className="p-3 bg-slate-50 border border-slate-200 text-xs" style={{ borderRadius: '6px' }}>
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>{act.action || 'System Action'}</span>
                    <span className="text-[10px] text-slate-400 font-normal">{act.timestamp ? new Date(act.timestamp).toLocaleString() : 'Recent'}</span>
                  </div>
                  <p className="text-slate-600 mt-1 font-normal">{act.description || 'Activity recorded.'}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { customerService } from '../services/customerService';
import { Card } from './Card';
import { Button } from './Button';
import { Users, Building, Truck, Package, Landmark, Palette, FolderKanban, CheckSquare, RefreshCw } from 'lucide-react';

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
    <div className="space-y-4 font-sans pb-8">
      <div className="flex items-center justify-between gap-4 py-1">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 block mb-0.5">
            Build360 System Administrator
          </span>
          <h1 className="text-xl font-semibold text-slate-900 leading-tight">
            Dashboard
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Centralized management of customers, service providers, construction projects, platform operations and security.
          </p>
        </div>
        <Button variant="outline" size="small" loading={loading} onClick={loadStats} className="flex items-center gap-1.5" style={{ borderRadius: '6px' }}>
          <RefreshCw size={14} /> Refresh Live Metrics
        </Button>
      </div>

      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium" style={{ borderRadius: '6px' }} role="alert">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Live Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400">Total customers</span>
            <h3 className="text-xl font-semibold text-slate-900 mt-0.5">{stats?.totalCustomers ?? '—'}</h3>
          </div>
          <div className="w-10 h-10 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <Users size={20} />
          </div>
        </div>

        <div className="bg-white p-4 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400">Total architects</span>
            <h3 className="text-xl font-semibold text-slate-900 mt-0.5">{stats?.totalArchitects ?? '—'}</h3>
          </div>
          <div className="w-10 h-10 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <Building size={20} />
          </div>
        </div>

        <div className="bg-white p-4 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400">Total contractors</span>
            <h3 className="text-xl font-semibold text-slate-900 mt-0.5">{stats?.totalContractors ?? '—'}</h3>
          </div>
          <div className="w-10 h-10 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <Truck size={20} />
          </div>
        </div>

        <div className="bg-white p-4 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400">Total suppliers</span>
            <h3 className="text-xl font-semibold text-slate-900 mt-0.5">{stats?.totalSuppliers ?? '—'}</h3>
          </div>
          <div className="w-10 h-10 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <Package size={20} />
          </div>
        </div>

        <div className="bg-white p-4 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400">Approval assistants</span>
            <h3 className="text-xl font-semibold text-slate-900 mt-0.5">{stats?.approvalAssistants ?? '—'}</h3>
          </div>
          <div className="w-10 h-10 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <Landmark size={20} />
          </div>
        </div>

        <div className="bg-white p-4 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400">Interior designers</span>
            <h3 className="text-xl font-semibold text-slate-900 mt-0.5">{stats?.interiorDesigners ?? '—'}</h3>
          </div>
          <div className="w-10 h-10 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <Palette size={20} />
          </div>
        </div>

        <div className="bg-white p-4 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400">Active projects</span>
            <h3 className="text-xl font-semibold text-slate-900 mt-0.5">{stats?.activeProjects ?? '—'}</h3>
          </div>
          <div className="w-10 h-10 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <FolderKanban size={20} />
          </div>
        </div>

        <div className="bg-white p-4 border border-slate-200 shadow-xs flex items-center justify-between" style={{ borderRadius: '6px' }}>
          <div>
            <span className="text-[11px] font-medium text-slate-400">Pending verifications</span>
            <h3 className="text-xl font-semibold text-slate-900 mt-0.5">{stats?.pendingVerifications ?? '—'}</h3>
          </div>
          <div className="w-10 h-10 bg-slate-100 text-slate-700 flex items-center justify-center" style={{ borderRadius: '6px' }}>
            <CheckSquare size={20} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Recent Platform Registrations">
          <p className="text-xs text-slate-500 mb-2">Newly registered customers and service providers awaiting or active on platform.</p>
          {loading ? (
            <div className="text-xs text-slate-500 py-3">Loading recent registrations...</div>
          ) : !stats?.recentUsers || stats.recentUsers.length === 0 ? (
            <div className="text-xs text-slate-500 py-3">No recent registrations found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-medium">
                    <th className="pb-2 font-medium">Name &amp; Email</th>
                    <th className="pb-2 font-medium">Role</th>
                    <th className="pb-2 font-medium text-right">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.recentUsers.map((u) => (
                    <tr key={u._id || u.email} className="hover:bg-slate-50/50">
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

        <Card title="Recent Activity">
          <p className="text-xs text-slate-500 mb-2">Chronological feed of project scope approvals, reviews, and operations logs.</p>
          {loading ? (
            <div className="text-xs text-slate-500 py-3">Loading activity stream...</div>
          ) : !stats?.recentActivity || stats.recentActivity.length === 0 ? (
            <div className="text-xs text-slate-500 py-3">No recent activity recorded yet.</div>
          ) : (
            <div className="space-y-1 text-xs">
              <div className="divide-y divide-slate-100">
                {stats.recentActivity.slice(0, 5).map((act, index) => (
                  <div key={index} className="py-2.5 flex items-start justify-between gap-3">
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
  );
}

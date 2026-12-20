import { useCallback, useEffect, useState } from 'react';
import { customerService } from '../services/customerService';
import { Card } from './Card';
import { Button } from './Button';
import { Users, Building, Truck, Package, Landmark, Palette, FolderKanban, CheckSquare, RefreshCw, TrendingUp, TrendingDown, IndianRupee } from 'lucide-react';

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
    <div className="h-full flex flex-col space-y-3 font-sans pb-4 overflow-hidden">
      <div className="flex items-center justify-between gap-4 shrink-0">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 block mb-0.5">
            Build360 System Administrator
          </span>
          <h1 className="text-lg font-semibold text-slate-900 leading-tight">
            Dashboard
          </h1>
          <p className="text-[11px] text-slate-500">
            Centralized management of customers, service providers, construction projects, platform operations and security.
          </p>
        </div>
        <Button variant="outline" size="small" loading={loading} onClick={loadStats} className="flex items-center gap-1.5 shrink-0" style={{ borderRadius: '6px' }}>
          <RefreshCw size={13} /> Refresh
        </Button>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 min-h-0">
        <Card title="Recent Platform Registrations">
          <p className="text-[11px] text-slate-500 mb-2">Newly registered customers and service providers awaiting or active on platform.</p>
          {loading ? (
            <div className="text-xs text-slate-500 py-2">Loading recent registrations...</div>
          ) : !stats?.recentUsers || stats.recentUsers.length === 0 ? (
            <div className="text-xs text-slate-500 py-2">No recent registrations found.</div>
          ) : (
            <div className="overflow-x-auto max-h-[220px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-medium">
                    <th className="pb-1.5 font-medium">Name &amp; Email</th>
                    <th className="pb-1.5 font-medium">Role</th>
                    <th className="pb-1.5 font-medium text-right">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.recentUsers.map((u) => (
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
          ) : !stats?.recentActivity || stats.recentActivity.length === 0 ? (
            <div className="text-xs text-slate-500 py-2">No recent activity recorded yet.</div>
          ) : (
            <div className="space-y-1 text-xs">
              <div className="divide-y divide-slate-100 max-h-[190px] overflow-y-auto pr-1">
                {stats.recentActivity.slice(0, 5).map((act, index) => (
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

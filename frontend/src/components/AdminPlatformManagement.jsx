import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Download, FileClock, FileText, Megaphone, RefreshCw, Save, ShieldCheck, UserRound, X } from 'lucide-react';
import { customerService } from '../services/customerService';
import { Button } from './Button';
import { Card } from './Card';
import { InputField } from './InputField';

const today = () => new Date().toISOString().slice(0, 10);
const monthAgo = () => new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
const dateRange = () => ({ from: monthAgo(), to: today() });
const dateText = (value) => value ? new Date(value).toLocaleString() : '—';
const csvEscape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
function downloadCsv(filename, headers, rows) {
  const csv = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' })); const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url);
}
function AdminHeader({ code, title, subtitle, onRefresh, loading, children }) {
  return <div className="flex items-center justify-between gap-4 py-1"><div><span className="text-xs font-semibold uppercase tracking-wider text-blue-700 block mb-0.5">Build360 Administrator - {code}</span><h1 className="text-xl font-semibold text-slate-900 leading-tight">{title}</h1><p className="text-xs text-slate-500 mt-0.5">{subtitle}</p></div><div className="flex gap-2"><Button variant="outline" size="small" loading={loading} onClick={onRefresh} style={{ borderRadius: '6px' }}><RefreshCw size={14} className="mr-1"/>Refresh</Button>{children}</div></div>;
}

export function AdminNotificationsPanel() {
  const [items, setItems] = useState([]); const [form, setForm] = useState({ title: '', message: '', audience: 'all' }); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [feedback, setFeedback] = useState('');
  const load = useCallback(async () => { setLoading(true); setError(''); try { const result = await customerService.adminListNotifications(); setItems(result.notifications || []); } catch (err) { setError(err.message || 'Could not load notifications.'); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  const create = async (event) => { event.preventDefault(); setBusy(true); setError(''); setFeedback(''); try { await customerService.adminCreateAnnouncement(form); setFeedback('Platform announcement saved.'); setForm({ title: '', message: '', audience: 'all' }); await load(); } catch (err) { setError(err.message || 'Could not create announcement.'); } finally { setBusy(false); } };
  return <div className="space-y-4 pb-8"><AdminHeader code="Notifications" title="Platform Notifications" subtitle="Review project, engagement, verification, payment, expiry, and platform announcement messages." onRefresh={load} loading={loading}/>{error && <Alert type="error">{error}</Alert>}{feedback && <Alert type="success">{feedback}</Alert>}<div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]"><Card title={`Notification feed (${items.length})`}>{loading ? <p className="p-4 text-xs text-slate-500">Loading notification records...</p> : <div className="max-h-[70vh] divide-y divide-slate-100 overflow-y-auto">{items.map((item) => <div key={`${item.source}-${item.id}`} className="p-3"><div className="flex items-center justify-between gap-2"><strong className="text-xs text-slate-900">{item.title || 'Notification'}</strong><span className="rounded bg-slate-100 px-2 py-0.5 text-[10px]" style={{ borderRadius: '4px' }}>{item.category}</span></div><p className="mt-1 text-xs text-slate-600">{item.message}</p><div className="mt-1 text-[10px] text-slate-400">{item.projectName ? `${item.projectName} - ` : ''}{item.audience || 'Platform'} - {dateText(item.createdAt)} - {item.source}</div></div>)}</div>}</Card><Card title="Platform announcement"><form className="space-y-3" onSubmit={create}><InputField label="Announcement title" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required/><label className="block text-xs font-medium text-slate-700">Message<textarea className="input-control mt-1.5 min-h-24 w-full text-xs" style={{ borderRadius: '6px' }} value={form.message} onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))} required minLength={5}/></label><label className="block text-xs font-medium text-slate-700">Audience<select className="input-control select-control mt-1.5 w-full text-xs" style={{ borderRadius: '6px' }} value={form.audience} onChange={(e) => setForm((p) => ({ ...p, audience: e.target.value }))}><option value="all">All users</option><option value="customers">Customers</option><option value="providers">Service providers</option><option value="admins">Administrators</option></select></label><Button type="submit" variant="primary" loading={busy} style={{ borderRadius: '6px' }}><Megaphone size={14} className="mr-1"/>Publish announcement</Button></form></Card></div></div>;
}

export function AdminReportsPanel() {
  const [range, setRange] = useState(dateRange); const [report, setReport] = useState(null); const [loading, setLoading] = useState(false); const [error, setError] = useState('');
  const load = useCallback(async () => { setLoading(true); setError(''); try { setReport(await customerService.adminGetReports(range.from, range.to)); } catch (err) { setError(err.message || 'Could not generate report.'); } finally { setLoading(false); } }, [range]);
  useEffect(() => { load(); }, [load]);
  const exportReport = () => { if (!report) return; const rows = [...report.registrations.map((item) => ['registration', item.createdAt, item.name, item.role, item.status, item.email]), ...report.projects.map((item) => ['project', item.updatedAt, item.name, item.phase, item.status, `${item.completedMilestones}/${item.milestoneCount} milestones`]), ...report.engagements.map((item) => ['engagement', item.updatedAt, item.projectName, item.status, item.engagementCode, item.architectUserId]), ...report.invoices.map((item) => ['invoice', item.createdAt, item.invoiceCode, item.status, item.totalAmount, item.balanceDue])]; downloadCsv(`lumarqi-report-${range.from}-${range.to}.csv`, ['record_type', 'date', 'name_or_project', 'status_or_role', 'reference_or_detail', 'contact_or_amount'], rows); };
  return <div className="space-y-4 pb-8"><AdminHeader code="Reports & Analytics" title="Platform Reports" subtitle="Registrations, verification status, project progress, engagements, financial transactions, and support data availability." onRefresh={load} loading={loading}><Button variant="primary" size="small" onClick={exportReport} disabled={!report} style={{ borderRadius: '6px' }}><Download size={14} className="mr-1"/>Export CSV</Button><Button variant="outline" size="small" onClick={() => window.print()} disabled={!report} style={{ borderRadius: '6px' }}><FileText size={14} className="mr-1"/>Save PDF</Button></AdminHeader>{error && <Alert type="error">{error}</Alert>}<div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4" style={{ borderRadius: '6px' }}><InputField label="From" type="date" value={range.from} onChange={(e) => setRange((p) => ({ ...p, from: e.target.value }))}/><InputField label="To" type="date" value={range.to} onChange={(e) => setRange((p) => ({ ...p, to: e.target.value }))}/><Button variant="primary" size="small" loading={loading} onClick={load} style={{ borderRadius: '6px' }}>Generate report</Button></div>{report && <><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[['Customer registrations', report.summary.customerRegistrations], ['Provider registrations', report.summary.providerRegistrations], ['Projects', report.summary.projects], ['Engagements', report.summary.engagements]].map(([name, value]) => <Metric key={name} name={name} value={value}/>)}</div><div className="grid gap-4 lg:grid-cols-2"><Card title="Registrations by role"><pre className="overflow-auto text-xs">{JSON.stringify(report.summary.registrationsByRole, null, 2)}</pre></Card><Card title="Verification status"><pre className="overflow-auto text-xs">{JSON.stringify(report.summary.verificationByStatus, null, 2)}</pre></Card><Card title="Financial summary"><pre className="overflow-auto text-xs">{JSON.stringify(report.summary.financial, null, 2)}</pre></Card><Card title="Support performance"><p className="text-xs text-slate-600">{report.supportPerformance.available ? 'Support performance included.' : report.supportPerformance.reason}</p></Card></div><Card title={`Project progress (${report.projects.length})`}><div className="space-y-2">{report.projects.map((project) => <div key={project.id} className="rounded border border-slate-100 p-3 text-xs" style={{ borderRadius: '6px' }}><b>{project.name}</b> - {project.phase} - {project.status}<div className="text-slate-500">{project.completedMilestones}/{project.milestoneCount} milestones complete</div></div>)}</div></Card></>}</div>;
}

export function AdminAuditLogsPanel() {
  const [range, setRange] = useState(dateRange); const [logs, setLogs] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const load = useCallback(async () => { setLoading(true); setError(''); try { const result = await customerService.adminGetAuditLogs(range.from, range.to); setLogs(result.logs || []); } catch (err) { setError(err.message || 'Could not load audit logs.'); } finally { setLoading(false); } }, [range]);
  useEffect(() => { load(); }, [load]);
  return <div className="space-y-4 pb-8"><AdminHeader code="Audit Logs" title="Administrative Audit Trail" subtitle="Append-only record of successful admin API changes, including actor, action, entity, before/after snapshots, and server time." onRefresh={load} loading={loading}/>{error && <Alert type="error">{error}</Alert>}<div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4" style={{ borderRadius: '6px' }}><InputField label="From" type="date" value={range.from} onChange={(e) => setRange((p) => ({ ...p, from: e.target.value }))}/><InputField label="To" type="date" value={range.to} onChange={(e) => setRange((p) => ({ ...p, to: e.target.value }))}/><Button variant="primary" size="small" onClick={load} loading={loading} style={{ borderRadius: '6px' }}>Filter</Button></div><Card title={`Audit records (${logs.length})`}><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-slate-50"><tr>{['Performed by', 'Action', 'Entity', 'Previous value', 'Updated value', 'Timestamp'].map((item) => <th key={item} className="p-3">{item}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{logs.map((log) => <tr key={log._id}><td className="p-3">{log.performer?.name || log.performedBy}</td><td className="p-3">{log.action}</td><td className="p-3">{log.entity}{log.entityId ? ` - ${log.entityId}` : ''}</td><td className="max-w-52 p-3"><details><summary className="cursor-pointer">View</summary><pre className="max-h-40 overflow-auto">{JSON.stringify(log.previousValue, null, 2)}</pre></details></td><td className="max-w-52 p-3"><details><summary className="cursor-pointer">View</summary><pre className="max-h-40 overflow-auto">{JSON.stringify(log.updatedValue, null, 2)}</pre></details></td><td className="p-3">{dateText(log.timestamp)}</td></tr>)}</tbody></table></div>{!logs.length && !loading && <p className="p-4 text-xs text-slate-500">No admin mutations were recorded in this period.</p>}</Card><p className="text-xs text-slate-500">Audit entries are created by server middleware. No edit or delete route is exposed.</p></div>;
}

const defaultSettings = { companyProfile: { name: '', supportEmail: '', supportPhone: '' }, branding: { logoUrl: '', primaryColor: '#1d4ed8' }, serviceCategories: [], documentRequirements: [], verificationRules: { renewalReminderDays: 30, requireVerifiedProviders: true }, notificationTemplates: {}, securityPolicies: { minimumPasswordLength: 12, sessionRevocationOnPasswordChange: true, standardSessionHours: 8, rememberedSessionDays: 30 }, paymentConfiguration: { currency: 'INR', paymentProvider: '' } };
export function AdminSettingsPanel() {
  const [settings, setSettings] = useState(defaultSettings); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState(''); const [feedback, setFeedback] = useState('');
  const load = useCallback(async () => { setLoading(true); setError(''); try { const result = await customerService.adminGetSettings(); setSettings({ ...defaultSettings, ...(result.settings || {}), companyProfile: { ...defaultSettings.companyProfile, ...(result.settings?.companyProfile || {}) }, branding: { ...defaultSettings.branding, ...(result.settings?.branding || {}) }, verificationRules: { ...defaultSettings.verificationRules, ...(result.settings?.verificationRules || {}) }, securityPolicies: { ...defaultSettings.securityPolicies, ...(result.settings?.securityPolicies || {}) }, paymentConfiguration: { ...defaultSettings.paymentConfiguration, ...(result.settings?.paymentConfiguration || {}) } }); } catch (err) { setError(err.message || 'Could not load platform settings.'); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  const save = async (event) => { event.preventDefault(); setSaving(true); setError(''); setFeedback(''); try { const result = await customerService.adminUpdateSettings(settings); setSettings({ ...settings, ...(result.settings || {}) }); setFeedback('Platform settings saved.'); } catch (err) { setError(err.message || 'Could not save settings.'); } finally { setSaving(false); } };
  const setGroup = (group, key, value) => setSettings((p) => ({ ...p, [group]: { ...p[group], [key]: value } }));
  const textList = (value) => Array.isArray(value) ? value.join(', ') : String(value || '');
  return <div className="space-y-4 pb-8"><AdminHeader code="Platform Settings" title="Platform Configuration" subtitle="Company profile, branding, service categories, document requirements, verification rules, templates, security, and payment configuration." onRefresh={load} loading={loading}/>{error && <Alert type="error">{error}</Alert>}{feedback && <Alert type="success">{feedback}</Alert>}<form className="grid gap-4 lg:grid-cols-2" onSubmit={save}><Card title="Company profile & branding"><div className="space-y-3"><InputField label="Company name" value={settings.companyProfile.name} onChange={(e) => setGroup('companyProfile', 'name', e.target.value)}/><InputField label="Support email" type="email" value={settings.companyProfile.supportEmail} onChange={(e) => setGroup('companyProfile', 'supportEmail', e.target.value)}/><InputField label="Support phone" value={settings.companyProfile.supportPhone} onChange={(e) => setGroup('companyProfile', 'supportPhone', e.target.value)}/><InputField label="Logo URL" value={settings.branding.logoUrl} onChange={(e) => setGroup('branding', 'logoUrl', e.target.value)}/><InputField label="Primary brand color" value={settings.branding.primaryColor} onChange={(e) => setGroup('branding', 'primaryColor', e.target.value)}/></div></Card><Card title="Service categories & document requirements"><div className="space-y-3"><TextList label="Service categories" value={textList(settings.serviceCategories)} onChange={(value) => setSettings((p) => ({ ...p, serviceCategories: value.split(',').map((v) => v.trim()).filter(Boolean) }))}/><TextList label="Document requirements" value={textList(settings.documentRequirements)} onChange={(value) => setSettings((p) => ({ ...p, documentRequirements: value.split(',').map((v) => v.trim()).filter(Boolean) }))}/></div></Card><Card title="Verification & security rules"><div className="space-y-3"><InputField label="Credential renewal reminder (days)" type="number" value={settings.verificationRules.renewalReminderDays} onChange={(e) => setGroup('verificationRules', 'renewalReminderDays', Number(e.target.value))}/><Check label="Require verified providers" checked={settings.verificationRules.requireVerifiedProviders} onChange={(value) => setGroup('verificationRules', 'requireVerifiedProviders', value)}/><InputField label="Minimum password length policy" type="number" value={settings.securityPolicies.minimumPasswordLength} onChange={(e) => setGroup('securityPolicies', 'minimumPasswordLength', Number(e.target.value))}/><Check label="Revoke sessions on password change" checked={settings.securityPolicies.sessionRevocationOnPasswordChange} onChange={(value) => setGroup('securityPolicies', 'sessionRevocationOnPasswordChange', value)}/><p className="text-[11px] text-slate-500">These settings are stored for platform governance. Only settings connected to runtime policy have immediate effect.</p></div></Card><Card title="Notification templates & payment configuration"><div className="space-y-3"><TextList label="Notification templates (JSON)" value={JSON.stringify(settings.notificationTemplates, null, 2)} onChange={(value) => { try { setSettings((p) => ({ ...p, notificationTemplates: JSON.parse(value || '{}') })); } catch { /* user can finish the JSON edit before saving */ } }}/><InputField label="Default currency" value={settings.paymentConfiguration.currency} onChange={(e) => setGroup('paymentConfiguration', 'currency', e.target.value)}/><InputField label="Payment provider name" value={settings.paymentConfiguration.paymentProvider} onChange={(e) => setGroup('paymentConfiguration', 'paymentProvider', e.target.value)}/><p className="text-[11px] text-amber-700">Secret keys and payment credentials must be configured in the secure deployment environment.</p></div></Card><div className="lg:col-span-2"><Button type="submit" variant="primary" loading={saving} style={{ borderRadius: '6px' }}><Save size={14} className="mr-1"/>Save platform settings</Button></div></form></div>;
}

export function AdminProfilePanel() {
  const [profile, setProfile] = useState({ name: '', email: '', phone: '', profilePhotoUrl: '' }); const [password, setPassword] = useState({ currentPassword: '', newPassword: '' }); const [security, setSecurity] = useState({ twoFactorManagementAvailable: false, activeSessionManagementAvailable: false }); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [feedback, setFeedback] = useState('');
  const load = useCallback(async () => { setLoading(true); try { const result = await customerService.adminGetProfile(); setProfile(result.profile || profile); setSecurity(result.securityCapabilities || security); } catch (err) { setError(err.message || 'Could not load admin profile.'); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  const saveProfile = async (event) => { event.preventDefault(); setBusy(true); setError(''); setFeedback(''); try { const result = await customerService.adminUpdateProfile(profile); setProfile((p) => ({ ...p, ...(result.profile || {}) })); setFeedback('Admin profile updated.'); } catch (err) { setError(err.message || 'Could not save profile.'); } finally { setBusy(false); } };
  const changePassword = async (event) => { event.preventDefault(); setBusy(true); setError(''); setFeedback(''); try { const result = await customerService.adminChangePassword(password); setFeedback(result.message || 'Password updated.'); setPassword({ currentPassword: '', newPassword: '' }); } catch (err) { setError(err.message || 'Could not change password.'); } finally { setBusy(false); } };
  return <div className="space-y-4 pb-8"><AdminHeader code="Admin Profile" title="Administrator Profile & Security" subtitle="Update personal details, profile image URL, and password." onRefresh={load} loading={loading}/>{error && <Alert type="error">{error}</Alert>}{feedback && <Alert type="success">{feedback}</Alert>}<div className="grid gap-4 lg:grid-cols-2"><Card title="Personal details"><form className="space-y-3" onSubmit={saveProfile}><InputField label="Name" value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} required/><InputField label="Email" value={profile.email} disabled helperText="Email changes require the account re-verification flow."/><InputField label="Mobile" value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}/><InputField label="Profile picture URL" value={profile.profilePhotoUrl || ''} onChange={(e) => setProfile((p) => ({ ...p, profilePhotoUrl: e.target.value }))}/><Button type="submit" variant="primary" loading={busy} style={{ borderRadius: '6px' }}><UserRound size={14} className="mr-1"/>Save details</Button></form></Card><Card title="Change password"><form className="space-y-3" onSubmit={changePassword}><InputField label="Current password" type="password" value={password.currentPassword} onChange={(e) => setPassword((p) => ({ ...p, currentPassword: e.target.value }))} required/><InputField label="New password (minimum 12 characters)" type="password" minLength={12} value={password.newPassword} onChange={(e) => setPassword((p) => ({ ...p, newPassword: e.target.value }))} required/><Button type="submit" variant="primary" loading={busy} style={{ borderRadius: '6px' }}>Update password</Button></form></Card></div><Card title="Two-factor authentication & active sessions"><div className="space-y-2 text-xs text-slate-600"><p>Two-factor management: <b>{security.twoFactorManagementAvailable ? 'Available' : 'Not configured'}</b></p><p>Active session management: <b>{security.activeSessionManagementAvailable ? 'Available' : 'Not exposed'}</b></p><p className="text-[11px] text-slate-400">Changing your password revokes the current user sessions.</p></div></Card></div>;
}

export function AdminAccountProvisioningPanel() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'client' });
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [feedback, setFeedback] = useState('');

  const isFormValid = useMemo(() => {
    const nameValid = form.name.trim().length >= 2;
    const emailValid = /^\S+@\S+\.\S+$/.test(form.email.trim());
    const phoneValid = form.phone.replace(/[\s\-\(\)\.]/g, '').replace(/^\+/, '').length >= 10;
    const roleValid = ['client', 'admin'].includes(form.role);
    return nameValid && emailValid && phoneValid && roleValid;
  }, [form]);

  const submit = async (event) => {
    event.preventDefault();
    if (!isFormValid) return;
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const result = await customerService.adminInviteAccount(form);
      setFeedback(result.message || 'Account invitation sent successfully. Contact verification required before activation.');
      setForm({ name: '', email: '', phone: '', role: 'client' });
    } catch (err) {
      setError(err.message || 'Could not send account invitation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 pb-6">
      <AdminHeader
        code="Account Provisioning"
        title="Account Provisioning"
        subtitle="Invite customers and administrators. Provider accounts are managed in their dedicated sections."
        onRefresh={() => { setError(''); setFeedback(''); }}
        loading={false}
      />
      {error && <Alert type="error">{error}</Alert>}
      {feedback && <Alert type="success">{feedback}</Alert>}

      <div className="max-w-3xl">
        <Card title="Account invitation">
          <form className="space-y-4 text-xs" onSubmit={submit}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InputField
                label="Full name"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
                minLength={2}
                inputClassName="h-[42px]"
                style={{ borderRadius: '6px' }}
              />
              <InputField
                label="Email address"
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                required
                inputClassName="h-[42px]"
                style={{ borderRadius: '6px' }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <InputField
                label="Mobile number"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                required
                inputClassName="h-[42px]"
                style={{ borderRadius: '6px' }}
              />
              <InputField
                label="Account role"
                type="select"
                value={form.role}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                options={[
                  { value: 'client', label: 'Customer / Property Owner' },
                  { value: 'admin', label: 'Admin' },
                ]}
                required
              />
            </div>

            <p className="text-[11px] text-slate-500">
              A secure, single-use, expiring activation link will be sent. Contact verification is required before account activation and direct password setup.
            </p>

            <Button type="submit" variant="primary" loading={busy} disabled={!isFormValid || busy} style={{ borderRadius: '6px' }}>
              Send invitation
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

export function AdminOperationsSection({ section }) {
  if (section === 'account-provisioning') return <AdminAccountProvisioningPanel/>;
  if (section === 'notifications') return <AdminNotificationsPanel/>;
  if (section === 'reports-analytics') return <AdminReportsPanel/>;
  if (section === 'audit-logs') return <AdminAuditLogsPanel/>;
  if (section === 'settings') return <AdminSettingsPanel/>;
  if (section === 'profile') return <AdminProfilePanel/>;
  return null;
}

function Alert({ type, children }) { return <div className={`rounded-xl border p-3 text-xs font-medium ${type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`} style={{ borderRadius: '6px' }} role={type === 'error' ? 'alert' : 'status'}>{children}</div>; }
function Metric({ name, value }) { return <div className="border border-slate-200 bg-white p-4" style={{ borderRadius: '6px' }}><div className="text-xl font-semibold">{value ?? '—'}</div><div className="text-xs text-slate-500">{name}</div></div>; }
function Check({ label, checked, onChange }) { return <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={!!checked} onChange={(event) => onChange(event.target.checked)}/>{label}</label>; }
function TextList({ label, value, onChange }) { return <label className="block text-xs font-bold text-slate-700">{label}<textarea className="input-control mt-2 min-h-24 w-full font-mono text-xs" style={{ borderRadius: '6px' }} value={event => event.target.value} onChange={(event) => onChange(event.target.value)}/></label>; }

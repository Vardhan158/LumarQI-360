import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, CheckCircle2, FileCheck2, MapPin, Package, Pencil, Plus, RefreshCw, Search, ShieldCheck, Truck, UserPlus, X } from 'lucide-react';
import { materialSupplierService } from '../services/materialSupplierService';
import { Button } from './Button';
import { Card } from './Card';
import { confirmAdminAction } from '../utils/adminConfirmation';
import { InputField } from './InputField';

const CATEGORIES = ['Cement', 'Steel', 'Bricks', 'Electrical', 'Plumbing', 'Timber', 'Tiles & Flooring', 'Paints & Finishes', 'Aggregates', 'Other'];
const emptySupplier = () => ({
  contactPerson: '', email: '', phone: '', companyName: '', businessRegistrationType: 'Private Limited', tradeLicenseNumber: '',
  gstin: '', categoriesServed: [], businessAddress: { addressLine1: '', city: '', stateProvince: '', postalCode: '', country: 'India' },
  warehouseAddresses: [], serviceableLocations: [], transportationCapabilities: '', verificationDocuments: [],
});
const statusClass = (status) => ({ verified: 'bg-emerald-50 text-emerald-700', pending: 'bg-amber-50 text-amber-700', rejected: 'bg-rose-50 text-rose-700', suspended: 'bg-rose-50 text-rose-700', active: 'bg-blue-50 text-blue-700', draft: 'bg-slate-100 text-slate-600' }[status] || 'bg-slate-100 text-slate-600');

export function AdminMaterialSupplierManagementPanel() {
  const [suppliers, setSuppliers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptySupplier());
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadSuppliers = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const result = await materialSupplierService.listAdminProfiles();
      setSuppliers(Array.isArray(result) ? result : result?.suppliers || []);
    } catch (err) { setError(err.message || 'Could not load material suppliers.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadSuppliers(); }, [loadSuppliers]);

  const visible = useMemo(() => suppliers.filter((supplier) => {
    const text = `${supplier.contactPerson} ${supplier.email} ${supplier.companyName} ${supplier.gstin}`.toLowerCase();
    return (!query || text.includes(query.toLowerCase())) && (!filter || supplier.verificationStatus === filter || supplier.status === filter);
  }), [suppliers, query, filter]);

  const startEdit = (supplier) => {
    setSelected(supplier); setEditing(true); setShowForm(true);
    setForm({ ...emptySupplier(), ...supplier, businessAddress: { ...emptySupplier().businessAddress, ...(supplier.businessAddress || {}) }, categoriesServed: supplier.categoriesServed || [], serviceableLocations: supplier.serviceableLocations || [], warehouseAddresses: supplier.warehouseAddresses || [], verificationDocuments: supplier.verificationDocuments || [] });
  };
  const startAdd = () => { setSelected(null); setEditing(false); setForm(emptySupplier()); setShowForm(true); };
  const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));
  const setAddress = (field, value) => setForm((prev) => ({ ...prev, businessAddress: { ...prev.businessAddress, [field]: value } }));

  const saveSupplier = async (event) => {
    event.preventDefault(); setBusy('save'); setError(''); setFeedback('');
    const payload = { ...form, serviceableLocations: typeof form.serviceableLocations === 'string' ? form.serviceableLocations.split(',').map((v) => v.trim()).filter(Boolean) : form.serviceableLocations, categoriesServed: form.categoriesServed };
    try {
      const result = editing
        ? await materialSupplierService.adminUpdateSupplier(selected.userId, payload)
        : await materialSupplierService.adminInviteSupplier(payload);
      setFeedback(editing ? 'Supplier profile updated.' : 'Supplier invitation created.'); setShowForm(false);
      await loadSuppliers(); setSelected(result);
    } catch (err) { setError(err.message || 'Could not save supplier.'); }
    finally { setBusy(''); }
  };

  const verify = async (supplier, status) => {
    if (!confirmAdminAction(status === 'verified' ? 'approve' : 'reject', 'supplier credentials')) return;
    setBusy(supplier.userId); setError(''); setFeedback('');
    try { await materialSupplierService.verifySupplier(supplier.userId, status); setFeedback(`Supplier ${status === 'verified' ? 'verified' : 'rejected'}.`); await loadSuppliers(); }
    catch (err) { setError(err.message || 'Could not update verification.'); }
    finally { setBusy(''); }
  };
  const accountAction = async (supplier, action) => {
    if (!confirmAdminAction(action, 'this supplier account')) return;
    setBusy(supplier.userId); setError(''); setFeedback('');
    try {
      const status = action === 'suspend' ? 'suspended' : 'active';
      await materialSupplierService.adminSetAccountStatus(supplier.userId, status);
      setFeedback(`Supplier account ${action === 'suspend' ? 'suspended' : 'reactivated'}.`); await loadSuppliers();
    } catch (err) { setError(err.message || 'Could not update supplier account.'); }
    finally { setBusy(''); }
  };

  return <div className="space-y-6 font-sans" data-testid="admin-material-supplier-management">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div><span className="mb-1 block text-xs font-bold uppercase tracking-wider text-blue-700">Build360 Administrator · M06 Material Supplier Management</span><h1 className="text-2xl font-black text-slate-900">Material Suppliers <span className="text-slate-400">({suppliers.length})</span></h1><p className="mt-1 text-xs text-slate-500">Manage supplier contacts, business credentials, material categories, tax details, locations, deliveries, and account access.</p></div>
      <div className="flex gap-2"><Button variant="outline" size="small" onClick={loadSuppliers} loading={loading}><RefreshCw size={14} className="mr-1.5"/>Refresh</Button><Button variant="primary" size="small" onClick={startAdd}><UserPlus size={14} className="mr-1.5"/>Add / Invite Supplier</Button></div>
    </header>
    {feedback && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800" role="status">{feedback}</div>}
    {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800" role="alert">{error}</div>}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[['Total suppliers', suppliers.length], ['Verified', suppliers.filter((s) => s.verificationStatus === 'verified').length], ['Pending review', suppliers.filter((s) => s.verificationStatus === 'pending').length], ['Suspended', suppliers.filter((s) => s.status === 'suspended').length]].map(([label, count]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-4"><div className="text-2xl font-black text-slate-900">{count}</div><div className="text-xs text-slate-500">{label}</div></div>)}</div>
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4"><Search size={17} className="text-slate-400"/><input className="min-w-48 flex-1 bg-transparent text-sm outline-none" placeholder="Search name, business, email, GSTIN…" value={query} onChange={(e) => setQuery(e.target.value)}/><select className="input-control select-control px-3 py-2 text-xs" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">All suppliers</option><option value="pending">Pending review</option><option value="verified">Verified</option><option value="rejected">Rejected</option><option value="suspended">Suspended</option></select></div>
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
      <div className="space-y-3 xl:col-span-2">{loading ? <div className="p-8 text-center text-sm text-slate-500">Loading supplier directory…</div> : visible.length ? visible.map((supplier) => <button type="button" key={supplier.userId || supplier.id} onClick={() => setSelected(supplier)} className={`w-full rounded-xl border bg-white p-4 text-left shadow-sm transition ${selected?.userId === supplier.userId ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200 hover:border-slate-300'}`}><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="font-bold text-slate-900">{supplier.companyName || 'Business profile incomplete'}</div><div className="mt-1 text-xs text-slate-500">{supplier.contactPerson} · {supplier.email} · {supplier.phone}</div><div className="mt-2 flex flex-wrap gap-1">{(supplier.categoriesServed || []).slice(0, 4).map((category) => <span key={category} className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-600">{category}</span>)}</div></div><div className="flex gap-1.5"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${statusClass(supplier.verificationStatus)}`}>{supplier.verificationStatus || 'draft'}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${statusClass(supplier.status)}`}>{supplier.status || 'active'}</span></div></div></button>) : <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No suppliers match this search.</div>}</div>
      <Card title="Supplier profile">
        {!selected ? <p className="py-8 text-center text-xs text-slate-400">Select a supplier to review credentials and account actions.</p> : <div className="space-y-4 text-xs text-slate-700">
          <div className="space-y-2 rounded-xl bg-slate-50 p-4"><h3 className="text-sm font-extrabold text-slate-900">{selected.companyName}</h3><div><b>Contact:</b> {selected.contactPerson} · {selected.email} · {selected.phone}</div><div><b>Registration:</b> {selected.businessRegistrationType || '—'} · {selected.tradeLicenseNumber || '—'}</div><div><b>GSTIN:</b> {selected.gstin || 'Not provided'}</div><div><b>Categories:</b> {selected.categoriesServed?.join(', ') || '—'}</div><div><MapPin size={13} className="mr-1 inline"/><b>Business address:</b> {[selected.businessAddress?.addressLine1, selected.businessAddress?.city, selected.businessAddress?.stateProvince, selected.businessAddress?.postalCode].filter(Boolean).join(', ') || '—'}</div><div><b>Warehouse:</b> {selected.warehouseAddresses?.map((a) => [a.addressLine1, a.city, a.stateProvince].filter(Boolean).join(', ')).join(' · ') || '—'}</div><div><Truck size={13} className="mr-1 inline"/><b>Service areas:</b> {selected.serviceableLocations?.join(', ') || '—'}</div><div><b>Delivery:</b> {selected.transportationCapabilities || 'Not provided'}</div><div><FileCheck2 size={13} className="mr-1 inline"/><b>Documents:</b> {selected.verificationDocuments?.map((d) => d.documentType).join(', ') || 'None uploaded'}</div></div>
          <Button variant="outline" size="small" className="w-full" onClick={() => startEdit(selected)}><Pencil size={14} className="mr-1.5"/>Edit supplier</Button>
          <div className="grid grid-cols-2 gap-2"><Button variant="primary" size="small" disabled={selected.verificationStatus === 'verified'} loading={busy === selected.userId} onClick={() => verify(selected, 'verified')}><ShieldCheck size={14} className="mr-1"/>Verify &amp; approve</Button><Button variant="danger" size="small" disabled={selected.verificationStatus === 'rejected'} loading={busy === selected.userId} onClick={() => verify(selected, 'rejected')}>Reject</Button></div>
          {selected.status === 'suspended' ? <Button variant="primary" size="small" className="w-full" loading={busy === selected.userId} onClick={() => accountAction(selected, 'reactivate')}>Reactivate supplier account</Button> : <Button variant="danger" size="small" className="w-full" loading={busy === selected.userId} onClick={() => accountAction(selected, 'suspend')}>Suspend / deactivate account</Button>}
        </div>}
      </Card>
    </div>

    {showForm && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation"><div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="supplier-form-title"><div className="mb-5 flex items-center justify-between"><div><h2 id="supplier-form-title" className="text-lg font-black text-slate-900">{editing ? 'Edit material supplier' : 'Add and invite material supplier'}</h2><p className="text-xs text-slate-500">Capture contact, business, tax, service, and credential details.</p></div><button type="button" onClick={() => setShowForm(false)} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18}/></button></div>
      <form onSubmit={saveSupplier} className="space-y-5"><section className="space-y-3"><h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Contact &amp; company</h3><div className="grid gap-3 sm:grid-cols-2"><InputField label="Supplier contact name" value={form.contactPerson} onChange={(e) => setField('contactPerson', e.target.value)} required/><InputField label="Email" type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} required/><InputField label="Mobile" value={form.phone} onChange={(e) => setField('phone', e.target.value)} required/><InputField label="Business name" value={form.companyName} onChange={(e) => setField('companyName', e.target.value)} required/><InputField label="Registration type" value={form.businessRegistrationType} onChange={(e) => setField('businessRegistrationType', e.target.value)}/><InputField label="Registration / trade licence no." value={form.tradeLicenseNumber} onChange={(e) => setField('tradeLicenseNumber', e.target.value)}/><InputField label="GSTIN (if applicable)" value={form.gstin} onChange={(e) => setField('gstin', e.target.value)}/><InputField label="PAN" value={form.panNumber || ''} onChange={(e) => setField('panNumber', e.target.value)}/></div></section>
        <section><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Material categories</h3><div className="flex flex-wrap gap-2">{CATEGORIES.map((category) => <label key={category} className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs ${form.categoriesServed.includes(category) ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600'}`}><input type="checkbox" className="sr-only" checked={form.categoriesServed.includes(category)} onChange={(e) => setField('categoriesServed', e.target.checked ? [...form.categoriesServed, category] : form.categoriesServed.filter((v) => v !== category))}/>{category}</label>)}</div></section>
        <section className="space-y-3"><h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Business location &amp; delivery</h3><div className="grid gap-3 sm:grid-cols-2"><InputField label="Business address" value={form.businessAddress.addressLine1} onChange={(e) => setAddress('addressLine1', e.target.value)}/><InputField label="City" value={form.businessAddress.city} onChange={(e) => setAddress('city', e.target.value)}/><InputField label="State" value={form.businessAddress.stateProvince} onChange={(e) => setAddress('stateProvince', e.target.value)}/><InputField label="Postal code" value={form.businessAddress.postalCode} onChange={(e) => setAddress('postalCode', e.target.value)}/><InputField label="Warehouse address" value={form.warehouseAddresses?.[0]?.addressLine1 || ''} onChange={(e) => setField('warehouseAddresses', [{ ...(form.warehouseAddresses?.[0] || {}), addressLine1: e.target.value }])}/><InputField label="Service areas (comma separated)" value={Array.isArray(form.serviceableLocations) ? form.serviceableLocations.join(', ') : form.serviceableLocations} onChange={(e) => setField('serviceableLocations', e.target.value)}/></div><InputField label="Delivery capabilities" value={form.transportationCapabilities} onChange={(e) => setField('transportationCapabilities', e.target.value)}/></section>
        <section><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Credentials &amp; certifications</h3><div className="space-y-2">{form.verificationDocuments.map((doc, i) => <div className="flex gap-2" key={`${doc.documentType}-${i}`}><InputField label={i === 0 ? 'Document / certification name' : ''} value={doc.documentType} onChange={(e) => setField('verificationDocuments', form.verificationDocuments.map((item, n) => n === i ? { ...item, documentType: e.target.value } : item))}/><InputField label={i === 0 ? 'Document URL' : ''} value={doc.documentUrl} onChange={(e) => setField('verificationDocuments', form.verificationDocuments.map((item, n) => n === i ? { ...item, documentUrl: e.target.value } : item))}/></div>)}<Button type="button" variant="outline" size="small" onClick={() => setField('verificationDocuments', [...form.verificationDocuments, { documentType: '', documentUrl: '' }])}><Plus size={14} className="mr-1"/>Add credential</Button></div></section>
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button><Button type="submit" variant="primary" loading={busy === 'save'}>{editing ? 'Save supplier' : 'Create invite'}</Button></div>
      </form></div></div>}
  </div>;
}

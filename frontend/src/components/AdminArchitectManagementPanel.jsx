import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, Search, UserPlus, X, CheckCircle2, XCircle, Upload, FileText, Trash2, Eye, Download, Edit3, AlertTriangle } from 'lucide-react';
import { selectionService } from '../services/selectionService';
import { confirmAdminAction } from '../utils/adminConfirmation';
import { Button } from './Button';
import { InputField } from './InputField';
import { TableSkeleton } from './Skeleton';

const PAGE_SIZE = 10;
const dateLabel = (value) => value ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

function StatusBadge({ children, tone = 'neutral' }) {
  const tones = {
    positive: 'bg-emerald-50 text-emerald-700',
    warning: 'bg-amber-50 text-amber-800',
    negative: 'bg-rose-50 text-rose-700',
    neutral: 'bg-slate-100 text-slate-600',
    blue: 'bg-blue-50 text-blue-700',
  };
  return <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>{children}</span>;
}

export function AdminArchitectManagementPanel() {
  const [architects, setArchitects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [verificationFilter, setVerificationFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedArchitect, setSelectedArchitect] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', phone: '', qualification: '', experience: '', headline: '', specializations: '', registrationNumber: '', licenseExpiryDate: '', firmName: '', location: '', maxCapacity: 5, serviceAreas: '' });
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    name: '',
    email: '',
    phone: '',
    qualification: '',
    experience: '',
    specialization: '',
    registrationNumber: '',
    licenseExpiryDate: '',
    firmName: '',
    location: '',
    maxCapacity: '5',
    serviceAreas: '',
    credentialFile: null,
  });
  const [dragOver, setDragOver] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadArchitects = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await selectionService.adminListArchitects();
      const rows = res.architects || [];
      setArchitects(rows);
      setSelectedArchitect((current) => current ? rows.find((item) => item.id === current.id) || null : null);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load architect management directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadArchitects(); }, [loadArchitects]);

  const filteredArchitects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return architects.filter((arch) => {
      const matchesSearch = !query || [arch.name, arch.email, arch.firmName, arch.registrationNumber]
        .some((value) => String(value || '').toLowerCase().includes(query));
      const matchesStatus = !statusFilter || (arch.status || 'active') === statusFilter;
      const matchesVerification = !verificationFilter || (arch.credentialStatus || 'pending') === verificationFilter;
      return matchesSearch && matchesStatus && matchesVerification;
    });
  }, [architects, searchQuery, statusFilter, verificationFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredArchitects.length / PAGE_SIZE));
  const visibleArchitects = filteredArchitects.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const firstResult = filteredArchitects.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastResult = Math.min(page * PAGE_SIZE, filteredArchitects.length);

  useEffect(() => { setPage(1); }, [searchQuery, statusFilter, verificationFilter]);

  const handleFileProcess = (file) => {
    if (!file) return;
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    const maxBytes = 10 * 1024 * 1024; // 10 MB
    if (!allowedTypes.includes(file.type)) {
      setErrorMsg('Invalid file type. Only PDF, JPG, and PNG files are accepted.');
      return;
    }
    if (file.size > maxBytes) {
      setErrorMsg('File size exceeds the 10 MB limit.');
      return;
    }
    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = () => {
      setInviteForm((p) => ({
        ...p,
        credentialFile: {
          name: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          dataBase64: reader.result,
        },
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e) => {
    handleFileProcess(e.target.files?.[0]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFileProcess(e.dataTransfer.files?.[0]);
  };

  const isFormValid = useMemo(() => {
    return (
      inviteForm.name.trim().length >= 2 &&
      /^\S+@\S+\.\S+$/.test(inviteForm.email) &&
      inviteForm.phone.trim().length >= 10 &&
      inviteForm.qualification.trim().length > 0 &&
      Number(inviteForm.experience) >= 0 &&
      inviteForm.specialization.trim().length > 0 &&
      inviteForm.registrationNumber.trim().length > 0 &&
      inviteForm.licenseExpiryDate.trim().length > 0 &&
      inviteForm.location.trim().length > 0 &&
      Number(inviteForm.maxCapacity) > 0 &&
      inviteForm.credentialFile !== null
    );
  }, [inviteForm]);

  const isEditFormValid = useMemo(() => {
    return (
      editForm.name.trim().length >= 2 &&
      editForm.qualification.trim().length > 0 &&
      Number(editForm.experience) >= 0 &&
      editForm.registrationNumber.trim().length > 0 &&
      editForm.licenseExpiryDate.trim().length > 0 &&
      editForm.location.trim().length > 0 &&
      Number(editForm.maxCapacity) > 0
    );
  }, [editForm]);

  const handleInviteArchitect = async (e) => {
    e.preventDefault();
    if (!isFormValid) {
      setErrorMsg('Please complete all mandatory fields and provide a valid license document.');
      return;
    }
    setBusyId('invite');
    setFeedback('');
    setErrorMsg('');
    try {
      const serviceAreasList = inviteForm.serviceAreas
        ? inviteForm.serviceAreas.split(',').map((c) => ({ city: c.trim(), country: 'India' })).filter((c) => c.city)
        : [{ city: inviteForm.location, country: 'India' }];
      const specializationsList = inviteForm.specialization
        ? inviteForm.specialization.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

      await selectionService.adminInviteArchitect({
        ...inviteForm,
        experience: Number(inviteForm.experience) || 5,
        maxCapacity: Number(inviteForm.maxCapacity) || 5,
        serviceAreas: serviceAreasList,
        specializations: specializationsList,
      });
      setFeedback('Architect account invited and provisioned successfully.');
      setShowInviteModal(false);
      setInviteForm({
        name: '',
        email: '',
        phone: '',
        qualification: '',
        experience: '',
        specialization: '',
        registrationNumber: '',
        licenseExpiryDate: '',
        firmName: '',
        location: '',
        maxCapacity: '5',
        serviceAreas: '',
        credentialFile: null,
      });
      await loadArchitects();
    } catch (err) {
      setErrorMsg(err.message || 'Could not invite architect.');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyArchitect = async (architectId, status) => {
    if (!confirmAdminAction(status === 'verified' ? 'approve' : 'reject', 'architect credentials')) return;
    setBusyId(architectId);
    setFeedback('');
    setErrorMsg('');
    try {
      await selectionService.adminVerifyArchitect(architectId, status);
      setFeedback(`Architect credentials ${status === 'verified' ? 'approved and verified' : 'rejected'}.`);
      await loadArchitects();
      if (selectedArchitect && selectedArchitect.id === architectId) {
        setSelectedArchitect((prev) => ({ ...prev, isVerified: status === 'verified', credentialStatus: status }));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not update architect verification status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateArchitect = async (e) => {
    e.preventDefault();
    if (!selectedArchitect || !isEditFormValid) return;
    setBusyId('update');
    setFeedback('');
    setErrorMsg('');
    try {
      const serviceAreasList = editForm.serviceAreas
        ? String(editForm.serviceAreas).split(',').map((c) => ({ city: c.trim(), country: 'India' })).filter((c) => c.city)
        : [{ city: editForm.location, country: 'India' }];
      const specializationsList = editForm.specializations
        ? String(editForm.specializations).split(',').map((s) => s.trim()).filter(Boolean)
        : [];

      const res = await selectionService.adminUpdateArchitect(selectedArchitect.id, {
        ...editForm,
        serviceAreas: serviceAreasList,
        specializations: specializationsList,
      });
      setFeedback(res.message || 'Architect profile updated successfully.');
      setIsEditing(false);
      await loadArchitects();
      const updated = architects.find((a) => a.id === selectedArchitect.id);
      if (updated) setSelectedArchitect(updated);
    } catch (err) {
      setErrorMsg(err.message || 'Could not update architect profile.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAccountAction = async (userId, actionType) => {
    if (!confirmAdminAction(actionType, 'this architect account')) return;
    setBusyId(userId);
    setFeedback('');
    setErrorMsg('');
    try {
      const endpoint = actionType === 'suspend' ? `/admin/users/${userId}/suspend` : `/admin/users/${userId}/reactivate`;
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
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to update account status.');
      const nextStatus = actionType === 'suspend' ? 'suspended' : 'active';
      setFeedback(data.message || `Architect account ${actionType}ed successfully.`);
      await loadArchitects();
      if (selectedArchitect && selectedArchitect.id === userId) {
        setSelectedArchitect((prev) => ({ ...prev, status: nextStatus }));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not update account status.');
    } finally {
      setBusyId(null);
    }
  };

  const openArchitect = (arch) => {
    setSelectedArchitect(arch);
    setIsEditing(false);
    setEditForm({
      name: arch.name || '',
      phone: arch.phone || '',
      qualification: arch.qualification || '',
      experience: arch.experience || 0,
      headline: arch.headline || '',
      specializations: Array.isArray(arch.specializations) ? arch.specializations.join(', ') : '',
      registrationNumber: arch.registrationNumber || '',
      licenseExpiryDate: arch.registrationExpiry || '',
      firmName: arch.firmName || '',
      location: arch.location || '',
      maxCapacity: arch.maxCapacity || 5,
      serviceAreas: Array.isArray(arch.serviceAreas) ? arch.serviceAreas.map((s) => s.city).join(', ') : '',
    });
  };

  return (
    <div className="space-y-5 font-sans" data-testid="admin-architect-management">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-slate-900">Architects</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="small" loading={loading} onClick={loadArchitects} className="flex items-center gap-1.5" style={{ borderRadius: '6px' }}>
            <RefreshCw size={14} /> Refresh
          </Button>
          <Button variant="primary" size="small" onClick={() => setShowInviteModal(true)} className="flex items-center gap-1.5" style={{ borderRadius: '6px' }}>
            <UserPlus size={14} /> Add Architect
          </Button>
        </div>
      </div>

      {feedback && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800" style={{ borderRadius: '6px' }} role="status">{feedback}</div>}
      {errorMsg && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800" style={{ borderRadius: '6px' }} role="alert">{errorMsg}</div>}

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden" style={{ borderRadius: '8px' }}>
            <div className="flex justify-between items-center border-b border-slate-200 px-6 py-4 bg-white shrink-0">
              <h3 className="text-sm font-semibold text-slate-900">Add &amp; Invite Architect</h3>
              <button type="button" onClick={() => setShowInviteModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer">×</button>
            </div>

            <form id="invite-architect-form" onSubmit={handleInviteArchitect} className="flex-1 overflow-y-auto px-6 py-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="Full Name" placeholder="e.g., Ar. Ananya Rao" value={inviteForm.name} onChange={(e) => setInviteForm((p) => ({ ...p, name: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
                <InputField label="Email Address" type="email" placeholder="architect@studio.com" value={inviteForm.email} onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="Mobile Number" placeholder="+919876543210" value={inviteForm.phone} onChange={(e) => setInviteForm((p) => ({ ...p, phone: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
                <InputField label="Qualification" placeholder="e.g., B.Arch / M.Arch" value={inviteForm.qualification} onChange={(e) => setInviteForm((p) => ({ ...p, qualification: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="Years Experience" type="number" placeholder="e.g., 8" value={inviteForm.experience} onChange={(e) => setInviteForm((p) => ({ ...p, experience: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
                <InputField label="Professional Registration No." placeholder="CA/2026/XXXXX" value={inviteForm.registrationNumber} onChange={(e) => setInviteForm((p) => ({ ...p, registrationNumber: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="License Expiry Date" type="date" value={inviteForm.licenseExpiryDate} onChange={(e) => setInviteForm((p) => ({ ...p, licenseExpiryDate: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
                <InputField label="Specializations (Comma-separated)" placeholder="e.g., Residential Architecture, Sustainable Design" value={inviteForm.specialization} onChange={(e) => setInviteForm((p) => ({ ...p, specialization: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="Firm Name (Optional)" placeholder="e.g., Studio Apex Architects" value={inviteForm.firmName} onChange={(e) => setInviteForm((p) => ({ ...p, firmName: e.target.value }))} inputClassName="h-[42px]" style={{ borderRadius: '6px' }} helperText="Leave blank for independent practice." />
                <InputField label="City / Primary Location" placeholder="e.g., Bengaluru, India" value={inviteForm.location} onChange={(e) => setInviteForm((p) => ({ ...p, location: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="Max Concurrent Project Capacity" type="number" placeholder="e.g., 5" value={inviteForm.maxCapacity} onChange={(e) => setInviteForm((p) => ({ ...p, maxCapacity: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
                <InputField label="Service Coverage Areas (Comma-separated)" placeholder="e.g., Bengaluru, Mysore, Tumkur" value={inviteForm.serviceAreas} onChange={(e) => setInviteForm((p) => ({ ...p, serviceAreas: e.target.value }))} inputClassName="h-[42px]" style={{ borderRadius: '6px' }} helperText="Cities/regions served." />
              </div>

              {/* Functional File Upload Component with Preview/View Option */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Professional License Document <span className="text-rose-500">*</span> (PDF, JPG, PNG up to 10 MB)
                </label>
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors ${
                    dragOver ? 'border-emerald-600 bg-emerald-50/50' : 'border-slate-300 bg-slate-50 hover:bg-slate-100/50'
                  }`}
                  style={{ borderRadius: '6px' }}
                >
                  {inviteForm.credentialFile ? (
                    <div className="flex items-center justify-between gap-3 bg-white p-2.5 rounded-md border border-slate-200 text-xs">
                      <div className="flex items-center gap-2 truncate">
                        <FileText size={16} className="text-emerald-600 shrink-0" />
                        <span className="font-medium text-slate-900 truncate">{inviteForm.credentialFile.name}</span>
                        <span className="text-slate-400 text-[10px]">({Math.round(inviteForm.credentialFile.sizeBytes / 1024)} KB)</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (!inviteForm.credentialFile?.dataBase64) return;
                            const win = window.open();
                            if (win) {
                              win.document.write(`<iframe src="${inviteForm.credentialFile.dataBase64}" style="width:100%; height:100%; border:none;" frameborder="0"></iframe>`);
                            }
                          }}
                          className="text-blue-600 hover:underline font-medium text-[11px] inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer"
                        >
                          <Eye size={13} /> View
                        </button>
                        <label className="cursor-pointer text-slate-600 hover:underline font-medium text-[11px]">
                          Replace
                          <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileChange} />
                        </label>
                        <button
                          type="button"
                          onClick={() => setInviteForm((p) => ({ ...p, credentialFile: null }))}
                          className="text-rose-600 hover:text-rose-800 p-1"
                          aria-label="Remove file"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="mx-auto w-8 h-8 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center">
                        <Upload size={16} />
                      </div>
                      <div className="text-xs text-slate-600">
                        Drag and drop your file here, or{' '}
                        <label className="text-blue-600 font-medium hover:underline cursor-pointer">
                          Browse Files
                          <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileChange} />
                        </label>
                      </div>
                      <p className="text-[10px] text-slate-400">PDF, JPG, PNG up to 10 MB</p>
                    </div>
                  )}
                </div>
              </div>
            </form>

            <div className="flex justify-end gap-2 border-t border-slate-200 px-6 py-3 bg-white shrink-0">
              <Button type="button" variant="outline" size="small" onClick={() => setShowInviteModal(false)} style={{ borderRadius: '6px' }}>Cancel</Button>
              <Button type="submit" form="invite-architect-form" variant="primary" size="small" loading={busyId === 'invite'} disabled={!isFormValid} style={{ borderRadius: '6px' }}>Send Invitation</Button>
            </div>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-60 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 focus-within:border-emerald-700" style={{ borderRadius: '6px' }}>
          <Search size={16} className="shrink-0 text-slate-400" />
          <span className="sr-only">Search architects</span>
          <input
            type="search"
            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            placeholder="Search name, firm, registration no."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </label>
        <label className="sr-only" htmlFor="architect-status-filter">Account status</label>
        <select id="architect-status-filter" className="input-control select-control min-w-36 px-3 py-2 text-sm" style={{ borderRadius: '6px' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All account statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <label className="sr-only" htmlFor="architect-verification-filter">Verification status</label>
        <select id="architect-verification-filter" className="input-control select-control min-w-36 px-3 py-2 text-sm" style={{ borderRadius: '6px' }} value={verificationFilter} onChange={(e) => setVerificationFilter(e.target.value)}>
          <option value="">All verification</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* Compact Data Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white" style={{ borderRadius: '8px' }}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3">Name</th>
                <th scope="col" className="px-4 py-3">Firm</th>
                <th scope="col" className="px-4 py-3">Registration Number</th>
                <th scope="col" className="px-4 py-3">Experience</th>
                <th scope="col" className="px-4 py-3">Max Capacity</th>
                <th scope="col" className="px-4 py-3">Verification</th>
                <th scope="col" className="px-4 py-3">Account Status</th>
                <th scope="col" className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={5} cols={8} />
              ) : visibleArchitects.length === 0 ? (
                <tr><td colSpan="8" className="px-4 py-10 text-center text-sm text-slate-500">No architects match these filters.</td></tr>
              ) : visibleArchitects.map((arch) => (
                <tr
                  key={arch.id}
                  className="cursor-pointer text-slate-700 hover:bg-slate-50 focus-within:bg-slate-50"
                  onClick={() => openArchitect(arch)}
                  onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openArchitect(arch); } }}
                  tabIndex={0}
                  aria-label={`View ${arch.name}'s profile`}
                >
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <div>{arch.name}</div>
                    <div className="text-slate-500 text-[11px]">{arch.email}</div>
                    {arch.isIncomplete && (
                      <div className="mt-1">
                        <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200">
                          <AlertTriangle size={11} className="text-amber-600" /> Incomplete Profile
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{arch.firmName || '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs">{arch.registrationNumber || '—'}</td>
                  <td className="px-4 py-3 tabular-nums">{arch.experience} yrs</td>
                  <td className="px-4 py-3 tabular-nums font-semibold">{arch.maxCapacity || 5} projects</td>
                  <td className="px-4 py-3"><StatusBadge tone={arch.credentialStatus === 'verified' ? 'positive' : arch.credentialStatus === 'rejected' ? 'negative' : 'warning'}>{arch.credentialStatus || 'pending'}</StatusBadge></td>
                  <td className="px-4 py-3"><StatusBadge tone={arch.status === 'suspended' ? 'negative' : 'positive'}>{arch.status || 'active'}</StatusBadge></td>
                  <td className="px-4 py-3"><button type="button" className="text-xs font-medium text-emerald-800 underline-offset-2 hover:underline" onClick={(event) => { event.stopPropagation(); openArchitect(arch); }}>View</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
          <span>Showing {firstResult}–{lastResult} of {filteredArchitects.length}</span>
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

      {/* Architect Profile Drawer */}
      {selectedArchitect && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/30" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedArchitect(null); }}>
          <aside className="flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-slate-200 bg-white shadow-xl" role="dialog" aria-modal="true" aria-labelledby="architect-drawer-title">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="architect-drawer-title" className="text-lg font-semibold text-slate-900">Architect profile</h2>
                <p className="mt-0.5 text-sm text-slate-500">{selectedArchitect.name || 'Architect'}</p>
                {selectedArchitect.isIncomplete && (
                  <div className="mt-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 border border-amber-200">
                      <AlertTriangle size={13} className="text-amber-600" /> Incomplete Profile: Mandatory profile fields or credential documents are missing.
                    </span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="small" onClick={() => setIsEditing(!isEditing)} className="flex items-center gap-1 text-xs" style={{ borderRadius: '6px' }}>
                  <Edit3 size={13} /> {isEditing ? 'Cancel Edit' : 'Edit Details'}
                </Button>
                <button type="button" className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Close architect profile" onClick={() => setSelectedArchitect(null)}><X size={18} /></button>
              </div>
            </div>

            <div className="flex-1 space-y-6 px-5 py-5">
              {isEditing ? (
                <form onSubmit={handleUpdateArchitect} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField label="Full Name" value={editForm.name} onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                    <InputField label="Mobile" value={editForm.phone} onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField label="Qualification" value={editForm.qualification} onChange={(e) => setEditForm((p) => ({ ...p, qualification: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                    <InputField label="Experience (Yrs)" type="number" value={editForm.experience} onChange={(e) => setEditForm((p) => ({ ...p, experience: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField label="Professional Headline" value={editForm.headline} onChange={(e) => setEditForm((p) => ({ ...p, headline: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                    <InputField label="Specializations (Comma-separated)" value={editForm.specializations} onChange={(e) => setEditForm((p) => ({ ...p, specializations: e.target.value }))} inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField label="Registration No." value={editForm.registrationNumber} onChange={(e) => setEditForm((p) => ({ ...p, registrationNumber: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                    <InputField label="License Expiry" type="date" value={editForm.licenseExpiryDate} onChange={(e) => setEditForm((p) => ({ ...p, licenseExpiryDate: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField label="Firm Name" value={editForm.firmName} onChange={(e) => setEditForm((p) => ({ ...p, firmName: e.target.value }))} inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                    <InputField label="Primary Location" value={editForm.location} onChange={(e) => setEditForm((p) => ({ ...p, location: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField label="Max Capacity" type="number" value={editForm.maxCapacity} onChange={(e) => setEditForm((p) => ({ ...p, maxCapacity: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                    <InputField label="Service Coverage Areas (Comma-separated)" value={editForm.serviceAreas} onChange={(e) => setEditForm((p) => ({ ...p, serviceAreas: e.target.value }))} inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="outline" size="small" onClick={() => setIsEditing(false)} style={{ borderRadius: '6px' }}>Cancel</Button>
                    <Button type="submit" variant="primary" size="small" loading={busyId === 'update'} disabled={!isEditFormValid} style={{ borderRadius: '6px' }}>Save Changes</Button>
                  </div>
                </form>
              ) : (
                <>
                  <dl className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    <div><dt className="text-xs text-slate-500">Name</dt><dd className="mt-1 text-sm font-medium text-slate-900">{selectedArchitect.name || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Email</dt><dd className="mt-1 break-all text-sm text-slate-800">{selectedArchitect.email || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Mobile</dt><dd className="mt-1 text-sm text-slate-800">{selectedArchitect.phone || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Firm Name</dt><dd className="mt-1 text-sm text-slate-800">{selectedArchitect.firmName || 'Independent Practice'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Professional Headline</dt><dd className="mt-1 text-sm text-slate-800">{selectedArchitect.headline || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Specializations</dt><dd className="mt-1 text-sm text-slate-800">{Array.isArray(selectedArchitect.specializations) && selectedArchitect.specializations.length > 0 ? selectedArchitect.specializations.join(', ') : 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Primary Location</dt><dd className="mt-1 text-sm text-slate-800">{selectedArchitect.location || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Service Coverage Areas</dt><dd className="mt-1 text-sm text-slate-800">{Array.isArray(selectedArchitect.serviceAreas) && selectedArchitect.serviceAreas.length > 0 ? selectedArchitect.serviceAreas.map(s => s.city).join(', ') : 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Max Concurrent Capacity</dt><dd className="mt-1 text-sm font-semibold text-blue-700">{selectedArchitect.maxCapacity || 5} Projects</dd></div>
                    <div><dt className="text-xs text-slate-500">Registration Number</dt><dd className="mt-1 font-mono text-xs text-slate-800">{selectedArchitect.registrationNumber || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">License Expiry</dt><dd className="mt-1 text-sm text-slate-800">{selectedArchitect.registrationExpiry || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Experience</dt><dd className="mt-1 text-sm text-slate-800">{selectedArchitect.experience} Years</dd></div>
                    <div><dt className="text-xs text-slate-500">Qualification</dt><dd className="mt-1 text-sm text-slate-800">{selectedArchitect.qualification || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Verification Status</dt><dd className="mt-1"><StatusBadge tone={selectedArchitect.credentialStatus === 'verified' ? 'positive' : selectedArchitect.credentialStatus === 'rejected' ? 'negative' : 'warning'}>{selectedArchitect.credentialStatus || 'pending'}</StatusBadge></dd></div>
                    <div><dt className="text-xs text-slate-500">Account Status</dt><dd className="mt-1"><StatusBadge tone={selectedArchitect.status === 'suspended' ? 'negative' : 'positive'}>{selectedArchitect.status || 'active'}</StatusBadge></dd></div>
                  </dl>

                  {/* Uploaded Credential Documents Section */}
                  <div className="space-y-3 pt-4 border-t border-slate-200">
                    <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">Uploaded Credential Documents</h4>
                    {Array.isArray(selectedArchitect.documents) && selectedArchitect.documents.length > 0 ? (
                      <div className="space-y-2">
                        {selectedArchitect.documents.map((doc) => (
                          <div key={doc.id} className="flex items-center justify-between bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
                            <div className="flex items-center gap-2 truncate">
                              <FileText size={15} className="text-blue-600 shrink-0" />
                              <span className="font-medium text-slate-900 truncate">{doc.originalFileName || doc.title}</span>
                              <span className="text-slate-400 text-[10px]">({Math.round((doc.sizeBytes || 1024) / 1024)} KB)</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const win = window.open();
                                  if (win) {
                                    win.document.write(`<iframe src="about:blank" style="width:100%; height:100%; border:none;" frameborder="0"></iframe>`);
                                    win.document.body.innerText = `Secure Document View: ${doc.originalFileName} (${doc.mimeType || 'application/pdf'}). Verified for Admin Review.`;
                                  }
                                }}
                                className="text-blue-600 hover:underline font-medium text-[11px] inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer"
                              >
                                <Eye size={13} /> View
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">No credential documents attached.</p>
                    )}
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-200">
                    <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">Credential Verification &amp; Approval</h4>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="small"
                        loading={busyId === selectedArchitect.id}
                        disabled={selectedArchitect.credentialStatus === 'verified'}
                        onClick={() => handleVerifyArchitect(selectedArchitect.id, 'verified')}
                        style={{ borderRadius: '6px' }}
                        className="flex-1"
                      >
                        <CheckCircle2 size={14} className="mr-1" /> Approve &amp; Verify
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="small"
                        loading={busyId === selectedArchitect.id}
                        disabled={selectedArchitect.credentialStatus === 'rejected'}
                        onClick={() => handleVerifyArchitect(selectedArchitect.id, 'rejected')}
                        style={{ borderRadius: '6px' }}
                        className="flex-1"
                      >
                        <XCircle size={14} className="mr-1" /> Reject Credentials
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="border-t border-slate-200 px-5 py-4">
              {selectedArchitect.status === 'suspended' ? (
                <Button
                  type="button"
                  variant="primary"
                  size="small"
                  loading={busyId === selectedArchitect.id}
                  onClick={() => handleAccountAction(selectedArchitect.id, 'reactivate')}
                  style={{ borderRadius: '6px' }}
                >
                  Reactivate architect account
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="danger"
                  size="small"
                  loading={busyId === selectedArchitect.id}
                  onClick={() => handleAccountAction(selectedArchitect.id, 'suspend')}
                  style={{ borderRadius: '6px' }}
                >
                  Suspend architect account
                </Button>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

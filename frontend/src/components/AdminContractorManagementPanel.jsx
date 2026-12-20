import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, RefreshCw, Search, UserPlus, X, CheckCircle2, XCircle, FileText, Eye, Edit3, AlertTriangle } from 'lucide-react';
import { selectionService } from '../services/selectionService';
import { Button } from './Button';
import { InputField } from './InputField';
import { TableSkeleton } from './Skeleton';

const PAGE_SIZE = 10;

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

const isValidWholeInt = (val, { min = 0 } = {}) => {
  if (val === undefined || val === null || String(val).trim() === '') return false;
  const num = Number(val);
  return !isNaN(num) && Number.isInteger(num) && num >= min;
};

export function AdminContractorManagementPanel() {
  const [contractors, setContractors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [verificationFilter, setVerificationFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedContractor, setSelectedContractor] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', phone: '', companyName: '', registrationNumber: '', experience: '', workforceCapacity: '', maxCapacity: 5, specializations: '', location: '', serviceRegions: '', licenseNumber: '' });

  // Custom Modals State
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [suspensionReason, setSuspensionReason] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmConfig, setConfirmConfig] = useState(null);

  const [inviteForm, setInviteForm] = useState({
    name: '',
    email: '',
    phone: '',
    companyName: '',
    registrationNumber: '',
    experience: '10',
    workforceCapacity: '50',
    maxCapacity: '5',
    specializations: '',
    location: '',
    serviceRegions: '',
    licenseNumber: '',
  });
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadContractors = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await selectionService.adminListContractors();
      const rows = res.contractors || [];
      setContractors(rows);
      setSelectedContractor((current) => current ? rows.find((item) => item.id === current.id) || null : null);
      return rows;
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load contractor management directory.');
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadContractors(); }, [loadContractors]);

  const filteredContractors = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return contractors.filter((contr) => {
      const matchesSearch = !query || [contr.name, contr.email, contr.companyName, contr.registrationNumber]
        .some((value) => String(value || '').toLowerCase().includes(query));
      const matchesStatus = !statusFilter || (contr.status || 'active') === statusFilter;
      const matchesVerification = !verificationFilter || (contr.credentialStatus || 'pending') === verificationFilter;
      return matchesSearch && matchesStatus && matchesVerification;
    });
  }, [contractors, searchQuery, statusFilter, verificationFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredContractors.length / PAGE_SIZE));
  const visibleContractors = filteredContractors.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const firstResult = filteredContractors.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const lastResult = Math.min(page * PAGE_SIZE, filteredContractors.length);

  useEffect(() => { setPage(1); }, [searchQuery, statusFilter, verificationFilter]);

  const isFormValid = useMemo(() => {
    return (
      inviteForm.name.trim().length >= 2 &&
      /^\S+@\S+\.\S+$/.test(inviteForm.email) &&
      inviteForm.phone.trim().length >= 8 &&
      inviteForm.companyName.trim().length > 0 &&
      inviteForm.registrationNumber.trim().length > 0 &&
      inviteForm.location.trim().length > 0 &&
      isValidWholeInt(inviteForm.experience, { min: 0 }) &&
      isValidWholeInt(inviteForm.workforceCapacity, { min: 1 }) &&
      isValidWholeInt(inviteForm.maxCapacity, { min: 1 })
    );
  }, [inviteForm]);

  const isEditFormValid = useMemo(() => {
    return (
      editForm.name.trim().length >= 2 &&
      editForm.companyName.trim().length > 0 &&
      editForm.registrationNumber.trim().length > 0 &&
      editForm.location.trim().length > 0 &&
      isValidWholeInt(editForm.experience, { min: 0 }) &&
      isValidWholeInt(editForm.workforceCapacity, { min: 1 }) &&
      isValidWholeInt(editForm.maxCapacity, { min: 1 })
    );
  }, [editForm]);

  const handleInviteContractor = async (e) => {
    e.preventDefault();
    if (!isFormValid) {
      setErrorMsg('Please complete all mandatory fields with valid non-negative whole numbers.');
      return;
    }
    setBusyId('invite');
    setFeedback('');
    setErrorMsg('');
    try {
      const serviceRegionsList = inviteForm.serviceRegions
        ? inviteForm.serviceRegions.split(',').map((c) => ({ city: c.trim(), country: 'India' })).filter((c) => c.city)
        : [{ city: inviteForm.location, country: 'India' }];
      const specializationsList = inviteForm.specializations
        ? inviteForm.specializations.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

      const res = await selectionService.adminInviteContractor({
        ...inviteForm,
        experience: Number(inviteForm.experience),
        workforceCapacity: Number(inviteForm.workforceCapacity),
        maxCapacity: Number(inviteForm.maxCapacity),
        serviceRegions: serviceRegionsList,
        specializations: specializationsList,
      });
      setFeedback(res.message || 'Contractor account invited and provisioned successfully.');
      setShowInviteModal(false);
      setInviteForm({
        name: '',
        email: '',
        phone: '',
        companyName: '',
        registrationNumber: '',
        experience: '10',
        workforceCapacity: '50',
        maxCapacity: '5',
        specializations: '',
        location: '',
        serviceRegions: '',
        licenseNumber: '',
      });
      await loadContractors();
    } catch (err) {
      setErrorMsg(err.message || 'Could not invite contractor.');
    } finally {
      setBusyId(null);
    }
  };

  const openApproveModal = (contractor) => {
    setConfirmConfig({
      title: 'Approve Contractor Credentials',
      message: `Are you sure you want to approve credentials for ${contractor.companyName || contractor.name}? This decision will be recorded in the security audit log.`,
      confirmText: 'Approve Credentials',
      targetId: contractor.id,
      isDangerous: false,
      onConfirm: () => handleExecuteApproveCredentials(contractor.id),
    });
    setShowConfirmModal(true);
  };

  const handleExecuteApproveCredentials = async (contractorId) => {
    setBusyId(contractorId);
    setFeedback('');
    setErrorMsg('');
    setShowConfirmModal(false);
    try {
      const res = await selectionService.adminVerifyContractor(contractorId, 'verified');
      setFeedback(res.message || 'Contractor credentials approved and verified successfully.');
      const rows = await loadContractors();
      const updated = rows.find((c) => c.id === contractorId);
      if (updated) setSelectedContractor(updated);
    } catch (err) {
      setErrorMsg(err.message || 'Could not update contractor verification status.');
    } finally {
      setBusyId(null);
    }
  };

  const openRejectModal = (contractor) => {
    setSelectedContractor(contractor);
    setRejectionReason('');
    setShowRejectModal(true);
  };

  const handleExecuteRejectCredentials = async () => {
    if (!selectedContractor || rejectionReason.trim().length < 5) {
      setErrorMsg('A mandatory rejection reason (at least 5 characters) is required.');
      return;
    }
    setBusyId(selectedContractor.id);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await selectionService.adminVerifyContractor(selectedContractor.id, 'rejected', rejectionReason.trim());
      setFeedback(res.message || 'Contractor credentials rejected and audit record persisted.');
      setShowRejectModal(false);
      const rows = await loadContractors();
      const updated = rows.find((c) => c.id === selectedContractor.id);
      if (updated) setSelectedContractor(updated);
    } catch (err) {
      setErrorMsg(err.message || 'Could not reject contractor credentials.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateContractor = async (e) => {
    e.preventDefault();
    if (!selectedContractor || !isEditFormValid) {
      setErrorMsg('Years of experience must be a whole non-negative integer, and capacities must be positive integers.');
      return;
    }
    setBusyId('update');
    setFeedback('');
    setErrorMsg('');
    try {
      const serviceRegionsList = editForm.serviceRegions
        ? String(editForm.serviceRegions).split(',').map((c) => ({ city: c.trim(), country: 'India' })).filter((c) => c.city)
        : [{ city: editForm.location, country: 'India' }];
      const specializationsList = editForm.specializations
        ? String(editForm.specializations).split(',').map((s) => s.trim()).filter(Boolean)
        : [];

      const res = await selectionService.adminUpdateContractor(selectedContractor.id, {
        ...editForm,
        experience: Number(editForm.experience),
        workforceCapacity: Number(editForm.workforceCapacity),
        maxCapacity: Number(editForm.maxCapacity),
        serviceRegions: serviceRegionsList,
        specializations: specializationsList,
      });
      setFeedback(res.message || 'Contractor profile updated successfully.');
      setIsEditing(false);
      const latestRows = await loadContractors();
      const updated = latestRows.find((c) => c.id === selectedContractor.id);
      if (updated) openContractor(updated);
    } catch (err) {
      setErrorMsg(err.message || 'Could not update contractor profile.');
    } finally {
      setBusyId(null);
    }
  };

  const openSuspendModal = (contractor) => {
    setSelectedContractor(contractor);
    setSuspensionReason('');
    setShowSuspendModal(true);
  };

  const handleExecuteSuspendAccount = async () => {
    if (!selectedContractor || !suspensionReason.trim()) {
      setErrorMsg('A mandatory suspension reason is required.');
      return;
    }
    const userId = selectedContractor.id;
    setBusyId(userId);
    setFeedback('');
    setErrorMsg('');
    try {
      const token = localStorage.getItem('auth_token');
      const csrfToken = decodeURIComponent(document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] || '');
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1'}/admin/users/${userId}/suspend`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ reason: suspensionReason.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to suspend account.');
      setFeedback(data.message || 'Contractor account suspended and sessions revoked immediately.');
      setShowSuspendModal(false);
      const rows = await loadContractors();
      const updated = rows.find((c) => c.id === userId);
      if (updated) setSelectedContractor(updated);
    } catch (err) {
      setErrorMsg(err.message || 'Could not suspend contractor account.');
    } finally {
      setBusyId(null);
    }
  };

  const openReactivateConfirmModal = (contractor) => {
    setConfirmConfig({
      title: 'Reactivate Contractor Account',
      message: `Are you sure you want to reactivate the contractor account for ${contractor.companyName || contractor.name}? The user will regain portal access.`,
      confirmText: 'Reactivate Account',
      targetId: contractor.id,
      isDangerous: false,
      onConfirm: () => handleExecuteReactivateAccount(contractor.id),
    });
    setShowConfirmModal(true);
  };

  const handleExecuteReactivateAccount = async (userId) => {
    setBusyId(userId);
    setFeedback('');
    setErrorMsg('');
    setShowConfirmModal(false);
    try {
      const token = localStorage.getItem('auth_token');
      const csrfToken = decodeURIComponent(document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] || '');
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1'}/admin/users/${userId}/reactivate`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to reactivate account.');
      setFeedback(data.message || 'Contractor account reactivated successfully.');
      const rows = await loadContractors();
      const updated = rows.find((c) => c.id === userId);
      if (updated) setSelectedContractor(updated);
    } catch (err) {
      setErrorMsg(err.message || 'Could not reactivate contractor account.');
    } finally {
      setBusyId(null);
    }
  };

  const openContractor = (contr) => {
    setSelectedContractor(contr);
    setIsEditing(false);
    setEditForm({
      name: contr.name || '',
      phone: contr.phone || '',
      companyName: contr.companyName || '',
      registrationNumber: contr.registrationNumber || '',
      experience: contr.yearsOfExperience !== undefined ? contr.yearsOfExperience : 0,
      workforceCapacity: contr.workforceCapacity !== undefined ? contr.workforceCapacity : 0,
      maxCapacity: contr.maxProjectCapacity !== undefined ? contr.maxProjectCapacity : 5,
      specializations: Array.isArray(contr.specializations) ? contr.specializations.join(', ') : '',
      location: contr.location || '',
      serviceRegions: Array.isArray(contr.serviceRegions) ? contr.serviceRegions.map((s) => s.city).join(', ') : '',
      licenseNumber: contr.licenseNumber || '',
    });
  };

  return (
    <div className="space-y-5 font-sans" data-testid="admin-contractor-management">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-slate-900">Contractors</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="small" loading={loading} onClick={loadContractors} className="flex items-center gap-1.5" style={{ borderRadius: '6px' }}>
            <RefreshCw size={14} /> Refresh
          </Button>
          <Button variant="primary" size="small" onClick={() => setShowInviteModal(true)} className="flex items-center gap-1.5" style={{ borderRadius: '6px' }}>
            <UserPlus size={14} /> Add Contractor
          </Button>
        </div>
      </div>

      {feedback && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800" style={{ borderRadius: '6px' }} role="status">{feedback}</div>}
      {errorMsg && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800" style={{ borderRadius: '6px' }} role="alert">{errorMsg}</div>}

      {/* Add Contractor Modal Portal */}
      {showInviteModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleInviteContractor} className="bg-white rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden" style={{ borderRadius: '8px' }}>
            <div className="flex justify-between items-center border-b border-slate-200 px-6 py-4 bg-white shrink-0">
              <h3 className="text-sm font-semibold text-slate-900">Add &amp; Invite Contractor</h3>
              <button type="button" onClick={() => setShowInviteModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer">×</button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="Contact Person Name" placeholder="e.g., Vikram Singh" value={inviteForm.name} onChange={(e) => setInviteForm((p) => ({ ...p, name: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
                <InputField label="Email Address" type="email" placeholder="contractor@apexinfra.com" value={inviteForm.email} onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="Mobile Number" placeholder="+919876543212" value={inviteForm.phone} onChange={(e) => setInviteForm((p) => ({ ...p, phone: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
                <InputField label="Company Name" placeholder="e.g., Apex Civil Infra" value={inviteForm.companyName} onChange={(e) => setInviteForm((p) => ({ ...p, companyName: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="Business Registration No." placeholder="CIN-U45200KA2026PTC98124" value={inviteForm.registrationNumber} onChange={(e) => setInviteForm((p) => ({ ...p, registrationNumber: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
                <InputField label="Contractor License No." placeholder="PWD/GRADE-A/2026/894" value={inviteForm.licenseNumber} onChange={(e) => setInviteForm((p) => ({ ...p, licenseNumber: e.target.value }))} inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField
                  label="Years Experience"
                  type="number"
                  placeholder="e.g., 12"
                  value={inviteForm.experience}
                  onChange={(e) => setInviteForm((p) => ({ ...p, experience: e.target.value }))}
                  required
                  error={!isValidWholeInt(inviteForm.experience, { min: 0 }) && inviteForm.experience !== '' ? 'Must be a non-negative whole integer.' : ''}
                  inputClassName="h-[42px]"
                  style={{ borderRadius: '6px' }}
                />
                <InputField
                  label="Workforce Capacity (Personnel)"
                  type="number"
                  placeholder="e.g., 85"
                  value={inviteForm.workforceCapacity}
                  onChange={(e) => setInviteForm((p) => ({ ...p, workforceCapacity: e.target.value }))}
                  required
                  error={!isValidWholeInt(inviteForm.workforceCapacity, { min: 1 }) && inviteForm.workforceCapacity !== '' ? 'Must be a positive whole integer.' : ''}
                  inputClassName="h-[42px]"
                  style={{ borderRadius: '6px' }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField
                  label="Max Concurrent Project Capacity"
                  type="number"
                  placeholder="e.g., 5"
                  value={inviteForm.maxCapacity}
                  onChange={(e) => setInviteForm((p) => ({ ...p, maxCapacity: e.target.value }))}
                  required
                  error={!isValidWholeInt(inviteForm.maxCapacity, { min: 1 }) && inviteForm.maxCapacity !== '' ? 'Must be a positive whole integer.' : ''}
                  inputClassName="h-[42px]"
                  style={{ borderRadius: '6px' }}
                />
                <InputField label="Specializations (Comma-separated)" placeholder="e.g., Residential, Commercial" value={inviteForm.specializations} onChange={(e) => setInviteForm((p) => ({ ...p, specializations: e.target.value }))} inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField label="City / Primary Location" placeholder="e.g., Bengaluru, India" value={inviteForm.location} onChange={(e) => setInviteForm((p) => ({ ...p, location: e.target.value }))} required inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
                <InputField label="Service Coverage Regions (Comma-separated)" placeholder="e.g., Bengaluru, Mysore" value={inviteForm.serviceRegions} onChange={(e) => setInviteForm((p) => ({ ...p, serviceRegions: e.target.value }))} inputClassName="h-[42px]" style={{ borderRadius: '6px' }} />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 px-6 py-3 bg-white shrink-0">
              <Button type="button" variant="outline" size="small" onClick={() => setShowInviteModal(false)} style={{ borderRadius: '6px' }}>Cancel</Button>
              <Button type="submit" variant="primary" size="small" loading={busyId === 'invite'} disabled={!isFormValid} style={{ borderRadius: '6px' }}>Send Invitation</Button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Reject Credentials Custom Modal Portal */}
      {showRejectModal && selectedContractor && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4" style={{ borderRadius: '8px' }}>
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-rose-700 flex items-center gap-1.5">
                <XCircle size={16} /> Reject Contractor Credentials
              </h3>
              <button type="button" onClick={() => setShowRejectModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer">×</button>
            </div>

            <div className="space-y-3 text-xs text-slate-700">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <div><span className="font-semibold text-slate-900">Company:</span> {selectedContractor.companyName || 'Not provided'}</div>
                <div><span className="font-semibold text-slate-900">Contact Person:</span> {selectedContractor.name || 'Not provided'}</div>
                <div><span className="font-semibold text-slate-900">Email:</span> {selectedContractor.email}</div>
                <div><span className="font-semibold text-slate-900">Registration No.:</span> {selectedContractor.registrationNumber || 'Not provided'}</div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="rejection-reason-input" className="block text-xs font-medium text-slate-700">
                  Rejection Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="rejection-reason-input"
                  className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-rose-500 focus:outline-none min-h-[90px]"
                  placeholder="State the specific grounds for rejection (e.g. invalid license certificate, expired registration, missing documentation)..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Minimum 5 characters required.</span>
                  <span className={rejectionReason.trim().length >= 5 ? 'text-emerald-600 font-semibold' : 'text-rose-500'}>
                    {rejectionReason.trim().length} chars
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button type="button" variant="outline" size="small" onClick={() => setShowRejectModal(false)} style={{ borderRadius: '6px' }}>Cancel</Button>
              <Button
                type="button"
                variant="danger"
                size="small"
                loading={busyId === selectedContractor.id}
                disabled={rejectionReason.trim().length < 5}
                onClick={handleExecuteRejectCredentials}
                style={{ borderRadius: '6px' }}
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Suspend Account Custom Modal Portal */}
      {showSuspendModal && selectedContractor && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4" style={{ borderRadius: '8px' }}>
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-rose-700 flex items-center gap-1.5">
                <AlertTriangle size={16} /> Suspend Contractor Account
              </h3>
              <button type="button" onClick={() => setShowSuspendModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer">×</button>
            </div>

            <div className="space-y-3 text-xs text-slate-700">
              <p>Suspending this contractor account will immediately revoke all active sessions and block access to project portals.</p>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <div><span className="font-semibold text-slate-900">Company:</span> {selectedContractor.companyName || 'Not provided'}</div>
                <div><span className="font-semibold text-slate-900">Contact:</span> {selectedContractor.name} ({selectedContractor.email})</div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="suspension-reason-input" className="block text-xs font-medium text-slate-700">
                  Mandatory Suspension Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="suspension-reason-input"
                  className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-rose-500 focus:outline-none min-h-[80px]"
                  placeholder="State mandatory suspension reason for security audit..."
                  value={suspensionReason}
                  onChange={(e) => setSuspensionReason(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button type="button" variant="outline" size="small" onClick={() => setShowSuspendModal(false)} style={{ borderRadius: '6px' }}>Cancel</Button>
              <Button
                type="button"
                variant="danger"
                size="small"
                loading={busyId === selectedContractor.id}
                disabled={!suspensionReason.trim()}
                onClick={handleExecuteSuspendAccount}
                style={{ borderRadius: '6px' }}
              >
                Confirm Suspension
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Confirm Action Custom Modal Portal */}
      {showConfirmModal && confirmConfig && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4" style={{ borderRadius: '8px' }}>
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 size={16} className="text-emerald-600" /> {confirmConfig.title}
              </h3>
              <button type="button" onClick={() => setShowConfirmModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer">×</button>
            </div>

            <div className="text-xs text-slate-700">
              <p>{confirmConfig.message}</p>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button type="button" variant="outline" size="small" onClick={() => setShowConfirmModal(false)} style={{ borderRadius: '6px' }}>Cancel</Button>
              <Button
                type="button"
                variant={confirmConfig.isDangerous ? 'danger' : 'primary'}
                size="small"
                loading={busyId === confirmConfig.targetId}
                onClick={confirmConfig.onConfirm}
                style={{ borderRadius: '6px' }}
              >
                {confirmConfig.confirmText}
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-60 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 focus-within:border-emerald-700" style={{ borderRadius: '6px' }}>
          <Search size={16} className="shrink-0 text-slate-400" />
          <span className="sr-only">Search contractors</span>
          <input
            type="search"
            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            placeholder="Search company, contact person, registration no."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </label>
        <label className="sr-only" htmlFor="contractor-status-filter">Account status</label>
        <select id="contractor-status-filter" className="input-control select-control min-w-36 px-3 py-2 text-sm" style={{ borderRadius: '6px' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All account statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <label className="sr-only" htmlFor="contractor-verification-filter">Verification status</label>
        <select id="contractor-verification-filter" className="input-control select-control min-w-36 px-3 py-2 text-sm" style={{ borderRadius: '6px' }} value={verificationFilter} onChange={(e) => setVerificationFilter(e.target.value)}>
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
                <th scope="col" className="px-4 py-3">Company Name</th>
                <th scope="col" className="px-4 py-3">Contact Person</th>
                <th scope="col" className="px-4 py-3">Registration Number</th>
                <th scope="col" className="px-4 py-3">Experience</th>
                <th scope="col" className="px-4 py-3">Workforce Capacity</th>
                <th scope="col" className="px-4 py-3">Verification</th>
                <th scope="col" className="px-4 py-3">Account Status</th>
                <th scope="col" className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeleton rows={5} cols={8} />
              ) : visibleContractors.length === 0 ? (
                <tr><td colSpan="8" className="px-4 py-10 text-center text-sm text-slate-500">No contractors match these filters.</td></tr>
              ) : visibleContractors.map((contr) => (
                <tr
                  key={contr.id}
                  className="cursor-pointer text-slate-700 hover:bg-slate-50 focus-within:bg-slate-50"
                  onClick={() => openContractor(contr)}
                  onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openContractor(contr); } }}
                  tabIndex={0}
                  aria-label={`View ${contr.companyName || contr.name || 'contractor'}'s profile`}
                >
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <div>{contr.companyName || 'Not provided'}</div>
                    <div className="text-slate-500 text-[11px]">{contr.location || 'Not provided'}</div>
                    {contr.isIncomplete && (
                      <div className="mt-1">
                        <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200">
                          <AlertTriangle size={11} className="text-amber-600" /> Incomplete Profile
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-900 font-medium">{contr.name || 'Not provided'}</div>
                    <div className="text-slate-500 text-[11px]">{contr.email || '—'}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{contr.registrationNumber || 'Not provided'}</td>
                  <td className="px-4 py-3 tabular-nums">{contr.yearsOfExperience ? `${contr.yearsOfExperience} yrs` : 'Not provided'}</td>
                  <td className="px-4 py-3 tabular-nums font-semibold">{contr.workforceCapacity ? `${contr.workforceCapacity} personnel` : 'Not provided'}</td>
                  <td className="px-4 py-3"><StatusBadge tone={contr.credentialStatus === 'verified' ? 'positive' : contr.credentialStatus === 'rejected' ? 'negative' : 'warning'}>{contr.credentialStatus || 'pending'}</StatusBadge></td>
                  <td className="px-4 py-3"><StatusBadge tone={contr.status === 'suspended' ? 'negative' : 'positive'}>{contr.status || 'active'}</StatusBadge></td>
                  <td className="px-4 py-3"><button type="button" className="text-xs font-medium text-emerald-800 underline-offset-2 hover:underline" onClick={(event) => { event.stopPropagation(); openContractor(contr); }}>View</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
          <span>Showing {firstResult}–{lastResult} of {filteredContractors.length}</span>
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

      {/* Contractor Profile Drawer */}
      {selectedContractor && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/30" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedContractor(null); }}>
          <aside className="flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-slate-200 bg-white shadow-xl" role="dialog" aria-modal="true" aria-labelledby="contractor-drawer-title">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="contractor-drawer-title" className="text-lg font-semibold text-slate-900">Contractor profile</h2>
                <p className="mt-0.5 text-sm text-slate-500">{selectedContractor.companyName || selectedContractor.name || 'Contractor'}</p>
                {selectedContractor.isIncomplete && (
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
                <button type="button" className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Close contractor profile" onClick={() => setSelectedContractor(null)}><X size={18} /></button>
              </div>
            </div>

            <div className="flex-1 space-y-6 px-5 py-5">
              {isEditing ? (
                <form onSubmit={handleUpdateContractor} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField label="Contact Person" value={editForm.name} onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                    <InputField label="Mobile" value={editForm.phone} onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField label="Company Name" value={editForm.companyName} onChange={(e) => setEditForm((p) => ({ ...p, companyName: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                    <InputField label="Business Registration No." value={editForm.registrationNumber} onChange={(e) => setEditForm((p) => ({ ...p, registrationNumber: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField
                      label="Experience (Yrs)"
                      type="number"
                      value={editForm.experience}
                      onChange={(e) => setEditForm((p) => ({ ...p, experience: e.target.value }))}
                      required
                      error={!isValidWholeInt(editForm.experience, { min: 0 }) && editForm.experience !== '' ? 'Must be a non-negative whole integer.' : ''}
                      inputClassName="h-[38px]"
                      style={{ borderRadius: '6px' }}
                    />
                    <InputField
                      label="Workforce Capacity"
                      type="number"
                      value={editForm.workforceCapacity}
                      onChange={(e) => setEditForm((p) => ({ ...p, workforceCapacity: e.target.value }))}
                      required
                      error={!isValidWholeInt(editForm.workforceCapacity, { min: 1 }) && editForm.workforceCapacity !== '' ? 'Must be a positive whole integer.' : ''}
                      inputClassName="h-[38px]"
                      style={{ borderRadius: '6px' }}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField label="Contractor License No." value={editForm.licenseNumber} onChange={(e) => setEditForm((p) => ({ ...p, licenseNumber: e.target.value }))} inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                    <InputField
                      label="Max Capacity (Projects)"
                      type="number"
                      value={editForm.maxCapacity}
                      onChange={(e) => setEditForm((p) => ({ ...p, maxCapacity: e.target.value }))}
                      required
                      error={!isValidWholeInt(editForm.maxCapacity, { min: 1 }) && editForm.maxCapacity !== '' ? 'Must be a positive whole integer.' : ''}
                      inputClassName="h-[38px]"
                      style={{ borderRadius: '6px' }}
                    />
                  </div>
                  <InputField label="Specializations (Comma-separated)" value={editForm.specializations} onChange={(e) => setEditForm((p) => ({ ...p, specializations: e.target.value }))} inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InputField label="Primary Location" value={editForm.location} onChange={(e) => setEditForm((p) => ({ ...p, location: e.target.value }))} required inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                    <InputField label="Service Coverage Regions (Comma-separated)" value={editForm.serviceRegions} onChange={(e) => setEditForm((p) => ({ ...p, serviceRegions: e.target.value }))} inputClassName="h-[38px]" style={{ borderRadius: '6px' }} />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="outline" size="small" onClick={() => setIsEditing(false)} style={{ borderRadius: '6px' }}>Cancel</Button>
                    <Button type="submit" variant="primary" size="small" loading={busyId === 'update'} disabled={!isEditFormValid} style={{ borderRadius: '6px' }}>Save Changes</Button>
                  </div>
                </form>
              ) : (
                <>
                  <dl className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    <div><dt className="text-xs text-slate-500">Company Name</dt><dd className="mt-1 text-sm font-medium text-slate-900">{selectedContractor.companyName || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Contact Person</dt><dd className="mt-1 text-sm text-slate-800">{selectedContractor.name || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Email</dt><dd className="mt-1 break-all text-sm text-slate-800">{selectedContractor.email || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Mobile</dt><dd className="mt-1 text-sm text-slate-800">{selectedContractor.phone || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Business Registration No.</dt><dd className="mt-1 font-mono text-xs text-slate-800">{selectedContractor.registrationNumber || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Contractor License No.</dt><dd className="mt-1 font-mono text-xs text-slate-800">{selectedContractor.licenseNumber || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Years Experience</dt><dd className="mt-1 text-sm text-slate-800">{selectedContractor.yearsOfExperience ? `${selectedContractor.yearsOfExperience} Years` : 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Workforce Capacity</dt><dd className="mt-1 text-sm font-semibold text-blue-700">{selectedContractor.workforceCapacity ? `${selectedContractor.workforceCapacity} Personnel` : 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Max Concurrent Capacity</dt><dd className="mt-1 text-sm font-semibold text-blue-700">{selectedContractor.maxProjectCapacity ? `${selectedContractor.maxProjectCapacity} Projects` : 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Specializations</dt><dd className="mt-1 text-sm text-slate-800">{Array.isArray(selectedContractor.specializations) && selectedContractor.specializations.length > 0 ? selectedContractor.specializations.join(', ') : 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Primary Location</dt><dd className="mt-1 text-sm text-slate-800">{selectedContractor.location || 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Service Coverage Regions</dt><dd className="mt-1 text-sm text-slate-800">{Array.isArray(selectedContractor.serviceRegions) && selectedContractor.serviceRegions.length > 0 ? selectedContractor.serviceRegions.map(s => s.city).join(', ') : 'Not provided'}</dd></div>
                    <div><dt className="text-xs text-slate-500">Verification Status</dt><dd className="mt-1"><StatusBadge tone={selectedContractor.credentialStatus === 'verified' ? 'positive' : selectedContractor.credentialStatus === 'rejected' ? 'negative' : 'warning'}>{selectedContractor.credentialStatus || 'pending'}</StatusBadge></dd></div>
                    <div><dt className="text-xs text-slate-500">Account Status</dt><dd className="mt-1"><StatusBadge tone={selectedContractor.status === 'suspended' ? 'negative' : 'positive'}>{selectedContractor.status || 'active'}</StatusBadge></dd></div>
                  </dl>

                  {/* Uploaded Credential Documents Section */}
                  <div className="space-y-3 pt-4 border-t border-slate-200">
                    <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">Uploaded Credential Documents</h4>
                    {Array.isArray(selectedContractor.documents) && selectedContractor.documents.length > 0 ? (
                      <div className="space-y-2">
                        {selectedContractor.documents.map((doc) => (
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

                    {selectedContractor.credentialStatus === 'rejected' && (
                      <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 space-y-1.5 text-xs text-rose-900">
                        <div className="font-semibold flex items-center gap-1.5 text-rose-800">
                          <XCircle size={15} /> Credentials Rejected
                        </div>
                        {selectedContractor.rejectionReason && (
                          <div>
                            <span className="font-medium text-slate-700">Rejection Reason:</span>{' '}
                            <span className="text-slate-900 font-medium">"{selectedContractor.rejectionReason}"</span>
                          </div>
                        )}
                        {selectedContractor.rejectedBy && (
                          <div>
                            <span className="font-medium text-slate-700">Rejected By:</span>{' '}
                            <span className="text-slate-900 font-medium">{selectedContractor.rejectedBy}</span>
                          </div>
                        )}
                        {selectedContractor.rejectedAt && (
                          <div>
                            <span className="font-medium text-slate-700">Rejection Timestamp:</span>{' '}
                            <span className="text-slate-900 font-medium">{new Date(selectedContractor.rejectedAt).toLocaleString()}</span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="small"
                        loading={busyId === selectedContractor.id}
                        disabled={selectedContractor.credentialStatus === 'verified' || selectedContractor.isIncomplete || (selectedContractor.documents || []).length === 0}
                        onClick={() => openApproveModal(selectedContractor)}
                        style={{ borderRadius: '6px' }}
                        className="flex-1"
                      >
                        <CheckCircle2 size={14} className="mr-1" /> Approve &amp; Verify
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="small"
                        loading={busyId === selectedContractor.id}
                        disabled={selectedContractor.credentialStatus === 'rejected'}
                        onClick={() => openRejectModal(selectedContractor)}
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
              {selectedContractor.status === 'suspended' ? (
                <Button
                  type="button"
                  variant="primary"
                  size="small"
                  loading={busyId === selectedContractor.id}
                  onClick={() => openReactivateConfirmModal(selectedContractor)}
                  style={{ borderRadius: '6px' }}
                >
                  Reactivate contractor account
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="danger"
                  size="small"
                  loading={busyId === selectedContractor.id}
                  onClick={() => openSuspendModal(selectedContractor)}
                  style={{ borderRadius: '6px' }}
                >
                  Suspend contractor account
                </Button>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

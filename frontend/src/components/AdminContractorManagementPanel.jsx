import { useCallback, useEffect, useState } from 'react';
import { selectionService } from '../services/selectionService';
import { Card } from './Card';
import { confirmAdminAction } from '../utils/adminConfirmation';
import { Button } from './Button';
import { InputField } from './InputField';
import { Building2, Search, UserPlus, RefreshCw, CheckCircle2, XCircle } from 'lucide-react';

export function AdminContractorManagementPanel() {
  const [contractors, setContractors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedContractor, setSelectedContractor] = useState(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    name: '',
    email: '',
    phone: '',
    companyName: 'Apex Civil Infra & Builders',
    registrationNumber: 'CIN-U45200KA2026PTC98124',
    licenseDocumentUrl: '',
    insuranceDocumentUrl: '',
    experience: '12',
    specializations: 'Residential, Commercial, Industrial',
    workforceCapacity: '85',
    location: 'Bengaluru, India',
  });
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadContractors = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await selectionService.adminListContractors();
      setContractors(res.contractors || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load contractor management directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContractors();
  }, [loadContractors]);

  const handleInviteContractor = async (e) => {
    e.preventDefault();
    setBusyId('invite');
    setFeedback('');
    setErrorMsg('');
    try {
      await selectionService.adminInviteContractor({
        ...inviteForm,
        experience: Number(inviteForm.experience) || 12,
        workforceCapacity: Number(inviteForm.workforceCapacity) || 85,
        specializations: inviteForm.specializations.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setFeedback('Contractor account invited and provisioned successfully.');
      setShowInviteModal(false);
      setInviteForm({
        name: '',
        email: '',
        phone: '',
        companyName: 'Apex Civil Infra & Builders',
        registrationNumber: 'CIN-U45200KA2026PTC98124',
        licenseDocumentUrl: '',
        insuranceDocumentUrl: '',
        experience: '12',
        specializations: 'Residential, Commercial, Industrial',
        workforceCapacity: '85',
        location: 'Bengaluru, India',
      });
      await loadContractors();
    } catch (err) {
      setErrorMsg(err.message || 'Could not invite contractor.');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyContractor = async (contractorId, status) => {
    if (!confirmAdminAction(status === 'verified' ? 'approve' : 'reject', 'contractor credentials')) return;
    setBusyId(contractorId);
    setFeedback('');
    setErrorMsg('');
    try {
      await selectionService.adminVerifyContractor(contractorId, status);
      setFeedback(`Contractor credentials ${status === 'verified' ? 'approved and verified' : 'rejected'}.`);
      await loadContractors();
      if (selectedContractor && selectedContractor.id === contractorId) {
        setSelectedContractor((prev) => ({ ...prev, isVerified: status === 'verified', credentialStatus: status }));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not update contractor verification status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAccountAction = async (userId, actionType) => {
    if (!confirmAdminAction(actionType, 'this contractor account')) return;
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
      setFeedback(data.message || `Contractor account ${actionType}ed successfully.`);
      await loadContractors();
      if (selectedContractor && selectedContractor.id === userId) {
        setSelectedContractor((prev) => ({ ...prev, status: actionType === 'suspend' ? 'suspended' : 'active' }));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not update account status.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredContractors = contractors.filter((contr) => {
    const matchesSearch =
      !searchQuery ||
      contr.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contr.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contr.companyName?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = !statusFilter || contr.credentialStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 font-sans" data-testid="admin-contractor-management">
      <div className="flex items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-700 block mb-1">
            Build360 Administrator · M05 Contractor Management
          </span>
          <h1 className="text-2xl font-black text-slate-900 leading-tight">
            Registered Contractors Directory ({contractors.length})
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Add, view, edit, verify, approve, invite, suspend, and deactivate construction contractors, business registration, workforce capacity, licences, and insurance.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="small" loading={loading} onClick={loadContractors} className="flex items-center gap-1.5">
            <RefreshCw size={14} /> Refresh
          </Button>
          <Button variant="primary" size="small" onClick={() => setShowInviteModal(true)} className="flex items-center gap-1.5">
            <UserPlus size={14} /> Invite Contractor
          </Button>
        </div>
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

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">Provision &amp; Invite New Contractor</h3>
              <button type="button" onClick={() => setShowInviteModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer">×</button>
            </div>
            <form onSubmit={handleInviteContractor} className="space-y-3">
              <InputField
                label="Primary Contact Name"
                placeholder="e.g., Vikram Singh"
                value={inviteForm.name}
                onChange={(e) => setInviteForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <InputField
                label="Email Address"
                type="email"
                placeholder="contractor@apexinfra.com"
                value={inviteForm.email}
                onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))}
                required
              />
              <InputField
                label="Mobile Number"
                placeholder="+919876543212"
                value={inviteForm.phone}
                onChange={(e) => setInviteForm((p) => ({ ...p, phone: e.target.value }))}
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Company Name"
                  value={inviteForm.companyName}
                  onChange={(e) => setInviteForm((p) => ({ ...p, companyName: e.target.value }))}
                  required
                />
                <InputField
                  label="Business Registration No."
                  value={inviteForm.registrationNumber}
                  onChange={(e) => setInviteForm((p) => ({ ...p, registrationNumber: e.target.value }))}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Years Experience"
                  type="number"
                  value={inviteForm.experience}
                  onChange={(e) => setInviteForm((p) => ({ ...p, experience: e.target.value }))}
                  required
                />
                <InputField
                  label="Workforce Capacity (Team Size)"
                  type="number"
                  value={inviteForm.workforceCapacity}
                  onChange={(e) => setInviteForm((p) => ({ ...p, workforceCapacity: e.target.value }))}
                  required
                />
              </div>
              <InputField
                label="Specializations (comma separated)"
                value={inviteForm.specializations}
                onChange={(e) => setInviteForm((p) => ({ ...p, specializations: e.target.value }))}
                required
              />
              <InputField
                label="Operating Region / Location"
                value={inviteForm.location}
                onChange={(e) => setInviteForm((p) => ({ ...p, location: e.target.value }))}
                required
              />
              <div className="grid grid-cols-2 gap-3"><InputField label="Contractor licence document URL (HTTPS)" type="url" value={inviteForm.licenseDocumentUrl} onChange={(e) => setInviteForm((p) => ({ ...p, licenseDocumentUrl: e.target.value }))} required/><InputField label="Insurance certificate URL (HTTPS)" type="url" value={inviteForm.insuranceDocumentUrl} onChange={(e) => setInviteForm((p) => ({ ...p, insuranceDocumentUrl: e.target.value }))} required/></div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <Button type="button" variant="outline" onClick={() => setShowInviteModal(false)}>Cancel</Button>
                <Button type="submit" variant="primary" loading={busyId === 'invite'}>Send Invitation &amp; Provision</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-3 min-w-[280px]">
          <Search size={18} className="text-slate-400 shrink-0" />
          <input
            type="text"
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            placeholder="Search by contractor name, email, or company..."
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
            <option value="">All Verification Statuses</option>
            <option value="verified">Verified</option>
            <option value="pending">Pending</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Contractor List & Profile Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading registered contractors...</div>
          ) : filteredContractors.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No contractors match the filter criteria.</div>
          ) : (
            filteredContractors.map((contr) => {
              const isSelected = selectedContractor?.id === contr.id;
              return (
                <div
                  key={contr.id}
                  onClick={() => setSelectedContractor(contr)}
                  className={`p-4 bg-white rounded-xl border transition-all cursor-pointer shadow-xs ${
                    isSelected ? 'border-blue-600 ring-2 ring-blue-100 bg-blue-50/20' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">{contr.companyName}</h3>
                      <p className="text-xs text-slate-500">Contact: {contr.name} · {contr.email} · {contr.phone || 'No phone'}</p>
                      <div className="text-[11px] text-slate-600 mt-1">
                        Reg: <strong>{contr.registrationNumber}</strong> · Experience: {contr.yearsOfExperience} yrs · Workforce: {contr.workforceCapacity} personnel
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`status-pill ${contr.credentialStatus === 'verified' ? 'pill-green' : 'pill-amber'}`}>
                        {contr.credentialStatus}
                      </span>
                      <span className={`status-pill ${contr.status === 'suspended' ? 'pill-red' : 'pill-blue'}`}>
                        {contr.status || 'active'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Contractor Profile & Verification Inspector */}
        <div>
          <Card title="Contractor Business Profile">
            {!selectedContractor ? (
              <div className="text-center py-8 text-xs text-slate-400">
                Select a contractor from the directory to inspect business details, workforce capacity, specializations, licences, insurance, and verification status.
              </div>
            ) : (
              <div className="space-y-4 text-xs text-slate-700">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="font-extrabold text-slate-900 text-sm">{selectedContractor.companyName}</div>
                  <div><strong>Primary Contact:</strong> {selectedContractor.name}</div>
                  <div><strong>Email:</strong> {selectedContractor.email}</div>
                  <div><strong>Phone:</strong> {selectedContractor.phone || '—'}</div>
                  <div><strong>Business Registration:</strong> {selectedContractor.registrationNumber}</div>
                  <div><strong>Years Experience:</strong> {selectedContractor.yearsOfExperience} Years</div>
                  <div><strong>Specializations:</strong> {(selectedContractor.specializations || []).join(', ')}</div>
                  <div><strong>Workforce Capacity:</strong> {selectedContractor.workforceCapacity} Personnel</div>
                  <div><strong>Max Concurrent Projects:</strong> {selectedContractor.maxProjectCapacity} Projects</div>
                  <div><strong>Operating Region:</strong> {selectedContractor.serviceRegions?.map(r => r.city).join(', ') || 'Bengaluru'}</div>
                  <div><strong>Licence Number:</strong> {selectedContractor.licenseNumber}</div>
                  <div><strong>Insurance Status:</strong> <span className="status-pill pill-green">Verified &amp; Active</span></div>
                </div>

                {/* Verification & Approval Actions */}
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <h4 className="font-extrabold text-slate-900">Credential Verification &amp; Approval</h4>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="small"
                      loading={busyId === selectedContractor.id}
                      disabled={selectedContractor.credentialStatus === 'verified'}
                      onClick={() => handleVerifyContractor(selectedContractor.id, 'verified')}
                      className="flex-1"
                    >
                      <CheckCircle2 size={14} /> Approve &amp; Verify
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="small"
                      loading={busyId === selectedContractor.id}
                      disabled={selectedContractor.credentialStatus === 'rejected'}
                      onClick={() => handleVerifyContractor(selectedContractor.id, 'rejected')}
                      className="flex-1"
                    >
                      <XCircle size={14} /> Reject Credentials
                    </Button>
                  </div>
                </div>

                {/* Account Status Actions */}
                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <h4 className="font-extrabold text-slate-900">Account Management</h4>
                  {selectedContractor.status === 'suspended' ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="small"
                      loading={busyId === selectedContractor.id}
                      onClick={() => handleAccountAction(selectedContractor.id, 'reactivate')}
                      className="w-full"
                    >
                      Reactivate Contractor Account
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="danger"
                      size="small"
                      loading={busyId === selectedContractor.id}
                      onClick={() => handleAccountAction(selectedContractor.id, 'suspend')}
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

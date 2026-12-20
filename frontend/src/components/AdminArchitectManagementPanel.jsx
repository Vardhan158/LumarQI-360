import { useCallback, useEffect, useState } from 'react';
import { selectionService } from '../services/selectionService';
import { Card } from './Card';
import { confirmAdminAction } from '../utils/adminConfirmation';
import { Button } from './Button';
import { InputField } from './InputField';
import { Compass, Search, ShieldCheck, UserPlus, RefreshCw, CheckCircle2, XCircle } from 'lucide-react';

export function AdminArchitectManagementPanel() {
  const [architects, setArchitects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedArchitect, setSelectedArchitect] = useState(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    name: '',
    email: '',
    phone: '',
    qualification: 'B.Arch / M.Arch',
    experience: '8',
    specialization: 'Residential & Sustainable Design',
    registrationNumber: 'CA/2026/88412',
    credentialUrl: '',
    firmName: 'Studio Apex Architects',
    location: 'Bengaluru, India',
  });
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadArchitects = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await selectionService.adminListArchitects();
      setArchitects(res.architects || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load architect management directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArchitects();
  }, [loadArchitects]);

  const handleInviteArchitect = async (e) => {
    e.preventDefault();
    setBusyId('invite');
    setFeedback('');
    setErrorMsg('');
    try {
      await selectionService.adminInviteArchitect({
        ...inviteForm,
        experience: Number(inviteForm.experience) || 5,
      });
      setFeedback('Architect account invited and provisioned successfully.');
      setShowInviteModal(false);
      setInviteForm({
        name: '',
        email: '',
        phone: '',
        qualification: 'B.Arch / M.Arch',
        experience: '8',
        specialization: 'Residential & Sustainable Design',
        registrationNumber: 'CA/2026/88412',
        credentialUrl: '',
        firmName: 'Studio Apex Architects',
        location: 'Bengaluru, India',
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

  const handleAccountAction = async (userId, actionType) => {
    if (!confirmAdminAction(actionType, 'this architect account')) return;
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
      setFeedback(data.message || `Architect account ${actionType}ed successfully.`);
      await loadArchitects();
      if (selectedArchitect && selectedArchitect.id === userId) {
        setSelectedArchitect((prev) => ({ ...prev, status: actionType === 'suspend' ? 'suspended' : 'active' }));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not update account status.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredArchitects = architects.filter((arch) => {
    const matchesSearch =
      !searchQuery ||
      arch.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      arch.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      arch.firmName?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = !statusFilter || arch.credentialStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 font-sans" data-testid="admin-architect-management">
      <div className="flex items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 block mb-1">
            Build360 Administrator · Architect Management
          </span>
          <h1 className="text-2xl font-black text-slate-900 leading-tight">
            Registered Architects Directory ({architects.length})
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Add, verify, approve, invite, suspend, and manage professional architects, credentials, licenses, capacity, and availability.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="small" loading={loading} onClick={loadArchitects} className="flex items-center gap-1.5">
            <RefreshCw size={14} /> Refresh
          </Button>
          <Button variant="primary" size="small" onClick={() => setShowInviteModal(true)} className="flex items-center gap-1.5">
            <UserPlus size={14} /> Invite Architect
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
              <h3 className="text-base font-extrabold text-slate-900">Provision &amp; Invite New Architect</h3>
              <button type="button" onClick={() => setShowInviteModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer">×</button>
            </div>
            <form onSubmit={handleInviteArchitect} className="space-y-3">
              <InputField
                label="Full Name"
                placeholder="e.g., Ar. Ananya Rao"
                value={inviteForm.name}
                onChange={(e) => setInviteForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <InputField
                label="Email Address"
                type="email"
                placeholder="architect@studio.com"
                value={inviteForm.email}
                onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))}
                required
              />
              <InputField
                label="Mobile Number"
                placeholder="+919876543210"
                value={inviteForm.phone}
                onChange={(e) => setInviteForm((p) => ({ ...p, phone: e.target.value }))}
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Qualification"
                  value={inviteForm.qualification}
                  onChange={(e) => setInviteForm((p) => ({ ...p, qualification: e.target.value }))}
                  required
                />
                <InputField
                  label="Years Experience"
                  type="number"
                  value={inviteForm.experience}
                  onChange={(e) => setInviteForm((p) => ({ ...p, experience: e.target.value }))}
                  required
                />
              </div>
              <InputField
                label="Professional Registration No."
                placeholder="CA/2026/XXXXX"
                value={inviteForm.registrationNumber}
                onChange={(e) => setInviteForm((p) => ({ ...p, registrationNumber: e.target.value }))}
                required
              />
              <InputField label="Professional licence credential URL (HTTPS)" type="url" value={inviteForm.credentialUrl} onChange={(e) => setInviteForm((p) => ({ ...p, credentialUrl: e.target.value }))} required helperText="Add a link to the supporting licence document for administrator review before activation." />
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  label="Firm / Company Name"
                  value={inviteForm.firmName}
                  onChange={(e) => setInviteForm((p) => ({ ...p, firmName: e.target.value }))}
                  required
                />
                <InputField
                  label="Service Location / City"
                  value={inviteForm.location}
                  onChange={(e) => setInviteForm((p) => ({ ...p, location: e.target.value }))}
                  required
                />
              </div>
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
            placeholder="Search by architect name, email, or firm..."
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

      {/* Architect List & Profile Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading registered architects...</div>
          ) : filteredArchitects.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No architects match the filter criteria.</div>
          ) : (
            filteredArchitects.map((arch) => {
              const isSelected = selectedArchitect?.id === arch.id;
              return (
                <div
                  key={arch.id}
                  onClick={() => setSelectedArchitect(arch)}
                  className={`p-4 bg-white rounded-xl border transition-all cursor-pointer shadow-xs ${
                    isSelected ? 'border-blue-600 ring-2 ring-blue-100 bg-blue-50/20' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">{arch.name}</h3>
                      <p className="text-xs text-slate-500">{arch.firmName} · {arch.email} · {arch.phone || 'No phone'}</p>
                      <div className="text-[11px] text-slate-600 mt-1">
                        Reg No: <strong>{arch.registrationNumber}</strong> · Exp: {arch.registrationExpiry} · {arch.experience} yrs exp
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`status-pill ${arch.credentialStatus === 'verified' ? 'pill-green' : 'pill-amber'}`}>
                        {arch.credentialStatus}
                      </span>
                      <span className={`status-pill ${arch.status === 'suspended' ? 'pill-red' : 'pill-blue'}`}>
                        {arch.status || 'active'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Architect Profile & Verification Inspector */}
        <div>
          <Card title="Architect Professional Profile">
            {!selectedArchitect ? (
              <div className="text-center py-8 text-xs text-slate-400">
                Select an architect from the directory to inspect qualifications, professional registration, firm details, credentials, and verification status.
              </div>
            ) : (
              <div className="space-y-4 text-xs text-slate-700">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="font-extrabold text-slate-900 text-sm">{selectedArchitect.name}</div>
                  <div><strong>Firm / Organization:</strong> {selectedArchitect.firmName}</div>
                  <div><strong>Email:</strong> {selectedArchitect.email}</div>
                  <div><strong>Phone:</strong> {selectedArchitect.phone || '—'}</div>
                  <div><strong>Qualification:</strong> {selectedArchitect.qualification}</div>
                  <div><strong>Experience:</strong> {selectedArchitect.experience} Years</div>
                  <div><strong>Specialization:</strong> {(selectedArchitect.specializations || []).join(', ')}</div>
                  <div><strong>Registration Number:</strong> {selectedArchitect.registrationNumber}</div>
                  <div><strong>Registration Expiry:</strong> {selectedArchitect.registrationExpiry}</div>
                  <div><strong>Location:</strong> {selectedArchitect.location}</div>
                  <div><strong>Availability Status:</strong> <span className="status-pill pill-green text-capitalize">{selectedArchitect.availabilityStatus}</span></div>
                  <div><strong>Max Project Capacity:</strong> {selectedArchitect.maxCapacity} Projects</div>
                </div>

                {/* Verification & Approval Actions */}
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <h4 className="font-extrabold text-slate-900">Credential Verification &amp; Approval</h4>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="small"
                      loading={busyId === selectedArchitect.id}
                      disabled={selectedArchitect.credentialStatus === 'verified'}
                      onClick={() => handleVerifyArchitect(selectedArchitect.id, 'verified')}
                      className="flex-1"
                    >
                      <CheckCircle2 size={14} /> Approve &amp; Verify
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="small"
                      loading={busyId === selectedArchitect.id}
                      disabled={selectedArchitect.credentialStatus === 'rejected'}
                      onClick={() => handleVerifyArchitect(selectedArchitect.id, 'rejected')}
                      className="flex-1"
                    >
                      <XCircle size={14} /> Reject Credentials
                    </Button>
                  </div>
                </div>

                {/* Account Status Actions */}
                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <h4 className="font-extrabold text-slate-900">Account Management</h4>
                  {selectedArchitect.status === 'suspended' ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="small"
                      loading={busyId === selectedArchitect.id}
                      onClick={() => handleAccountAction(selectedArchitect.id, 'reactivate')}
                      className="w-full"
                    >
                      Reactivate Architect Account
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="danger"
                      size="small"
                      loading={busyId === selectedArchitect.id}
                      onClick={() => handleAccountAction(selectedArchitect.id, 'suspend')}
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

import { useEffect, useRef, useState } from 'react';
import { Button } from '../Button';
import { customerService } from '../../services/customerService';
import { OWNERSHIP_TYPES_REQUIRING_COOWNERS } from '../../config/projectCategories';

const emptyForm = { fullName: '', relationshipToProperty: '', emailAddress: '', mobileNumber: '', ownershipShare: '' };
const inputClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';

function statusClass(status) {
  if (status === 'Verified') return 'bg-emerald-100 text-emerald-800';
  if (status === 'Rejected') return 'bg-red-100 text-red-800';
  if (status === 'Pending Verification') return 'bg-amber-100 text-amber-800';
  return 'bg-slate-100 text-slate-700';
}

export function CoOwnerAuthorizationPanel({ project, onRefreshProject }) {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [uploadFiles, setUploadFiles] = useState({});
  const [replaceIds, setReplaceIds] = useState({});
  const [documentConfig, setDocumentConfig] = useState(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState('');
  const uploadRequestIds = useRef(new Map());
  const uploadLocks = useRef(new Set());

  const coOwners = Array.isArray(project?.coOwners) ? project.coOwners : [];
  const documents = Array.isArray(project?.ownershipDocuments) ? project.ownershipDocuments : [];
  const canManage = Boolean(project && !project.scopeApproved && project.scopeApprovalStatus !== 'approved' && project.currentPhase === 'onboarding');
  const requiresCoOwners = OWNERSHIP_TYPES_REQUIRING_COOWNERS.includes(project?.ownershipType);
  const unverified = requiresCoOwners ? coOwners.filter((owner) => owner.authorizationStatus !== 'Verified') : [];

  const loadConfig = async () => {
    setConfigLoading(true);
    try {
      const response = await customerService.getOwnershipDocumentConfig();
      setDocumentConfig(response.data || null);
      setConfigError('');
    } catch (err) {
      setConfigError(err.message || 'Could not load upload settings.');
    } finally {
      setConfigLoading(false);
    }
  };

  useEffect(() => { loadConfig(); }, []);

  const resetForm = () => { setForm(emptyForm); setEditingId(''); setFieldErrors({}); };
  const editOwner = (owner) => {
    setEditingId(owner.id);
    setForm({
      fullName: owner.fullName || '',
      relationshipToProperty: owner.relationshipToProperty || '',
      emailAddress: owner.emailAddress || '',
      mobileNumber: owner.mobileNumber || '',
      ownershipShare: owner.ownershipShare ?? '',
    });
    setFieldErrors({});
  };

  const saveOwner = async (event) => {
    event.preventDefault();
    const errors = {};
    if (form.fullName.trim().length < 2) errors.fullName = 'Enter the co-owner full name.';
    if (form.relationshipToProperty.trim().length < 2) errors.relationshipToProperty = 'Enter the relationship to the property.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.emailAddress.trim())) errors.emailAddress = 'Enter a valid email address.';
    if (!/^\+?[\d\s().-]{7,20}$/.test(form.mobileNumber.trim()) || form.mobileNumber.replace(/\D/g, '').length < 7) errors.mobileNumber = 'Enter a valid mobile number.';
    if (form.ownershipShare !== '' && (!Number.isFinite(Number(form.ownershipShare)) || Number(form.ownershipShare) <= 0 || Number(form.ownershipShare) > 100)) errors.ownershipShare = 'Enter a share greater than 0 and at most 100.';
    const otherShare = coOwners.filter((owner) => owner.id !== editingId).reduce((sum, owner) => sum + (Number(owner.ownershipShare) || 0), 0);
    if (form.ownershipShare !== '' && otherShare + Number(form.ownershipShare) > 100) errors.ownershipShare = 'Combined co-owner shares cannot exceed 100 percent.';
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setSaving(true);
    setError('');
    try {
      const payload = { ...form, ownershipShare: form.ownershipShare === '' ? undefined : Number(form.ownershipShare) };
      if (editingId) await customerService.updateCoOwner(project._id, editingId, payload);
      else await customerService.addCoOwner(project._id, payload);
      resetForm();
      await onRefreshProject?.(project._id);
    } catch (err) {
      setError(err.message || 'Could not save co-owner details.');
    } finally {
      setSaving(false);
    }
  };

  const uploadEvidence = async (ownerId, replaceDocumentId = '') => {
    if (uploadLocks.current.has(ownerId)) return;
    const files = uploadFiles[ownerId] || [];
    if (!files.length) { setError('Select at least one consent or authorization file.'); return; }
    uploadLocks.current.add(ownerId);
    setUploadingId(ownerId);
    setError('');
    try {
      const idempotencyKey = uploadRequestIds.current.get(ownerId) || globalThis.crypto.randomUUID();
      uploadRequestIds.current.set(ownerId, idempotencyKey);
      await customerService.uploadOwnershipDocuments(project._id, {
        files,
        documentType: documentConfig?.coOwnerAuthorizationDocumentType || 'Co-owner Consent/Authorization',
        coOwnerId: ownerId,
        replaceDocumentId,
        idempotencyKey,
      });
      uploadRequestIds.current.delete(ownerId);
      setUploadFiles((current) => ({ ...current, [ownerId]: [] }));
      setReplaceIds((current) => ({ ...current, [ownerId]: '' }));
      await onRefreshProject?.(project._id);
    } catch (err) {
      setError(err.message || 'Could not submit co-owner authorization evidence.');
    } finally {
      uploadLocks.current.delete(ownerId);
      setUploadingId('');
    }
  };

  const openDocument = async (documentId, view = false, filename) => {
    try {
      await customerService.downloadOwnershipDocument(project._id, documentId, { view, filename });
      setError('');
    } catch (err) {
      setError(err.message || 'Could not open the authorization document.');
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-900">Co-owner Authorization</h3>
          <p className="mt-1 text-xs text-slate-500">Joint Ownership requires verified authorization from each listed co-owner. Sole Ownership does not require co-owner evidence.</p>
        </div>
        <span className={`rounded px-2.5 py-1 text-xs font-semibold ${requiresCoOwners ? (unverified.length ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800') : 'bg-slate-100 text-slate-700'}`}>
          {requiresCoOwners ? (coOwners.length && !unverified.length ? 'Authorization ready' : 'Authorization required') : 'Not required'}
        </span>
      </div>

      {requiresCoOwners && (!coOwners.length || unverified.length > 0) && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
          {coOwners.length ? `Project approval is blocked until ${unverified.map((owner) => `${owner.fullName || 'a co-owner'} (${owner.authorizationStatus || 'Not Submitted'})`).join(', ')} is verified.` : 'Add at least one co-owner and submit authorization evidence before approving project scope.'}
        </div>
      )}

      {error && <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
      {configError && <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{configError} <Button size="small" variant="outline" className="ml-2" onClick={loadConfig}>Retry</Button></div>}
      {configLoading && <p className="text-xs text-slate-500">Loading document settings…</p>}

      {!requiresCoOwners ? (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">Sole Ownership selected — co-owner authorization is not required for this property.</p>
      ) : coOwners.length === 0 ? (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">No co-owner records saved for this project.</p>
      ) : coOwners.map((owner) => {
        const ownerDocs = documents.filter((doc) => doc.coOwnerId === owner.id);
        const files = uploadFiles[owner.id] || [];
        const replaceId = replaceIds[owner.id] || '';
        return (
          <div key={owner.id} className="space-y-3 rounded-lg border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h4 className="font-semibold text-slate-900">{owner.fullName}</h4><p className="text-xs text-slate-600">{owner.relationshipToProperty} · {owner.emailAddress} · {owner.mobileNumber}{owner.ownershipShare != null ? ` · ${owner.ownershipShare}% share` : ''}</p></div>
              <span className={`rounded px-2 py-1 text-xs font-semibold ${statusClass(owner.authorizationStatus)}`}>{owner.authorizationStatus || 'Not Submitted'}</span>
            </div>
            {owner.reviewerRemarks && <p className="rounded bg-red-50 p-2 text-xs text-red-800">Reviewer remarks: {owner.reviewerRemarks}</p>}
            {canManage && <Button size="small" variant="outline" onClick={() => editOwner(owner)}>Edit co-owner details</Button>}
            <div className="space-y-2">
              {ownerDocs.length ? ownerDocs.map((doc) => <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50 p-2 text-xs">
                <span>{doc.filename} · v{doc.version} · {doc.verificationStatus}{doc.reviewerRemarks ? ` · ${doc.reviewerRemarks}` : ''}</span>
                <div className="flex gap-2"><Button size="small" variant="outline" onClick={() => openDocument(doc.id, true, doc.filename)}>View</Button><Button size="small" variant="outline" onClick={() => openDocument(doc.id, false, doc.filename)}>Download</Button>{canManage && doc.verificationStatus !== 'Superseded' && <Button size="small" variant="outline" onClick={() => { uploadRequestIds.current.set(owner.id, globalThis.crypto.randomUUID()); setReplaceIds((current) => ({ ...current, [owner.id]: doc.id })); }}>Replace / Resubmit</Button>}</div>
              </div>) : <p className="text-xs text-slate-500">No consent or authorization document submitted.</p>}
            </div>
            {canManage && <div className="flex flex-wrap items-center gap-2">
              <input aria-label={`Authorization file for ${owner.fullName}`} type="file" multiple={!replaceId} accept=".pdf,.jpg,.jpeg,.png" onChange={(event) => { uploadRequestIds.current.set(owner.id, globalThis.crypto.randomUUID()); setUploadFiles((current) => ({ ...current, [owner.id]: Array.from(event.target.files || []) })); }} className="max-w-full text-xs" />
              <Button size="small" loading={uploadingId === owner.id} disabled={configLoading || !documentConfig} onClick={() => uploadEvidence(owner.id, replaceId)}>{replaceId ? 'Replace / Resubmit Evidence' : 'Submit Authorization Evidence'}</Button>
              {replaceId && <Button size="small" variant="outline" onClick={() => { uploadRequestIds.current.set(owner.id, globalThis.crypto.randomUUID()); setReplaceIds((current) => ({ ...current, [owner.id]: '' })); }}>Cancel</Button>}
            </div>}
          </div>
        );
      })}

      {requiresCoOwners && canManage && <form onSubmit={saveOwner} className="space-y-3 rounded-lg bg-slate-50 p-4">
        <h4 className="text-sm font-semibold text-slate-900">{editingId ? 'Update Co-owner Details' : 'Add Co-owner'}</h4>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ['fullName', 'Full Name', 'e.g. Alex Morgan'],
            ['relationshipToProperty', 'Relationship to Property', 'e.g. Spouse'],
            ['emailAddress', 'Email Address', 'name@example.com'],
            ['mobileNumber', 'Mobile Number', '+1 555 010 1234'],
            ['ownershipShare', 'Ownership Share (%) · optional', 'e.g. 50'],
          ].map(([key, label, placeholder]) => <label key={key} className="block text-xs font-semibold text-slate-700">{label}<input className={`${inputClass} mt-1`} type={key === 'emailAddress' ? 'email' : key === 'ownershipShare' ? 'number' : 'text'} min={key === 'ownershipShare' ? '0.01' : undefined} max={key === 'ownershipShare' ? '100' : undefined} step={key === 'ownershipShare' ? 'any' : undefined} value={form[key]} placeholder={placeholder} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} />{fieldErrors[key] && <span className="mt-1 block text-red-600" role="alert">{fieldErrors[key]}</span>}</label>)}
        </div>
        <div className="flex gap-2"><Button type="submit" size="small" loading={saving}>{editingId ? 'Save Co-owner' : 'Add Co-owner'}</Button>{editingId && <Button type="button" size="small" variant="outline" onClick={resetForm}>Cancel Edit</Button>}</div>
      </form>}
      {requiresCoOwners && !canManage && <p className="text-xs text-slate-500">Co-owner changes are locked after scope approval and must follow the project revision workflow.</p>}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { onboardingService } from '../services/onboardingService';
import { materialSupplierService } from '../services/materialSupplierService';
import { Button } from './Button';
import { Card } from './Card';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { InputField } from './InputField';

const STATUS_FILTERS = [
  { value: '', label: 'All Statuses' },
  { value: 'pending_verification', label: 'Pending Verification' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'expired', label: 'Expired' },
  { value: 'draft', label: 'Draft' },
];

const DOCUMENT_CATEGORIES = [
  { value: 'license_certificate', label: 'License Certificate' },
  { value: 'degree_certificate', label: 'Degree Certificate' },
  { value: 'identity_proof', label: 'Identity Proof' },
  { value: 'portfolio_pdf', label: 'Portfolio PDF' },
  { value: 'insurance_certificate', label: 'Insurance Certificate' },
  { value: 'firm_registration', label: 'Firm Registration' },
];

function statusPillClass(status) {
  switch (status) {
    case 'verified':
      return 'pill-green';
    case 'pending_verification':
      return 'pill-amber';
    case 'under_review':
      return 'pill-blue';
    case 'rejected':
    case 'expired':
      return 'pill-red';
    default:
      return 'pill-slate';
  }
}

export function AdminVerificationPanel() {
  const [subTab, setSubTab] = useState('queue');
  const [items, setItems] = useState([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const [rejectionReason, setRejectionReason] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [previewDoc, setPreviewDoc] = useState(null);

  const [policyForm, setPolicyForm] = useState(null);
  const [policySaving, setPolicySaving] = useState(false);

  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [supplierProfiles, setSupplierProfiles] = useState([]);

  const loadSupplierProfiles = useCallback(async () => {
    try {
      const res = await materialSupplierService.listAdminProfiles();
      setSupplierProfiles(res || []);
    } catch {
      // ignore
    }
  }, []);

  const handleVerifySupplier = async (supplierUserId, status) => {
    try {
      await materialSupplierService.verifySupplier(supplierUserId, status);
      setFeedback(`Supplier ${status === 'verified' ? 'Approved' : 'Rejected'} successfully.`);
      loadSupplierProfiles();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update supplier status.');
    }
  };

  const loadQueue = useCallback(async () => {
    setErrorMsg('');
    try {
      const res = await onboardingService.adminListVerifications({
        status: statusFilter,
        search: searchQuery,
      });
      setItems(res.items || []);
      setDisclaimer(res.statutoryDisclaimer || '');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load architect verification requests.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    let active = true;
    onboardingService
      .adminListVerifications({
        status: statusFilter,
        search: searchQuery,
      })
      .then((res) => {
        if (!active) return;
        setItems(res.items || []);
        setDisclaimer(res.statutoryDisclaimer || '');
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err.message || 'Failed to load architect verification requests.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    if (subTab !== 'policy' || policyForm) return undefined;
    let active = true;
    onboardingService
      .adminGetEligibilityPolicy()
      .then((res) => {
        if (active) setPolicyForm(res.policy);
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message || 'Failed to load eligibility policy.');
      });
    return () => {
      active = false;
    };
  }, [subTab, policyForm]);

  useEffect(() => {
    return () => {
      if (previewDoc?.objectUrl) URL.revokeObjectURL(previewDoc.objectUrl);
    };
  }, [previewDoc]);

  const openDetail = async (architectUserId) => {
    setDetailLoading(true);
    setFeedback('');
    setErrorMsg('');
    setRejectionReason('');
    setReviewNotes('');
    try {
      const detail = await onboardingService.adminGetVerificationDetail(architectUserId);
      setSelectedDetail(detail);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load architect verification detail.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStartReview = async (architectUserId) => {
    setActionBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const updated = await onboardingService.adminStartReview(architectUserId);
      setSelectedDetail(updated);
      setFeedback('Verification review started (status set to Under Review).');
      await loadQueue();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to start verification review.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDecision = async (decision) => {
    if (!selectedDetail) return;
    if (decision === 'rejected' && rejectionReason.trim().length < 5) {
      setErrorMsg('Please enter a rejection reason (at least 5 characters).');
      return;
    }

    setActionBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const updated = await onboardingService.adminDecideVerification(selectedDetail.account.id, {
        decision,
        reason: decision === 'rejected' ? rejectionReason.trim() : undefined,
        notes: reviewNotes.trim() || undefined,
      });
      setSelectedDetail(updated);
      setRejectionReason('');
      setReviewNotes('');
      setFeedback(
        decision === 'approved'
          ? `Approved platform verification for ${updated.account.name}.`
          : `Rejected verification for ${updated.account.name} with reason.`
      );
      await loadQueue();
    } catch (err) {
      setErrorMsg(err.message || 'Could not record verification decision.');
    } finally {
      setActionBusy(false);
    }
  };

  const handlePreviewDoc = async (doc) => {
    setErrorMsg('');
    try {
      const { blob, contentType, fileName } = await onboardingService.fetchDocumentBlob(doc.id, {
        inline: true,
      });
      const objectUrl = URL.createObjectURL(blob);
      setPreviewDoc({
        id: doc.id,
        title: doc.title,
        fileName: doc.originalFileName || fileName,
        mimeType: contentType,
        objectUrl,
      });
    } catch (err) {
      setErrorMsg(err.message || 'Could not preview document.');
    }
  };

  const handleDownloadDoc = async (doc) => {
    setErrorMsg('');
    try {
      const { blob, fileName } = await onboardingService.fetchDocumentBlob(doc.id, {
        inline: false,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalFileName || fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err.message || 'Could not download document.');
    }
  };

  const handleSavePolicy = async (e) => {
    e.preventDefault();
    if (!policyForm) return;
    setPolicySaving(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await onboardingService.adminUpdateEligibilityPolicy({
        requireVerifiedCredentials: policyForm.requireVerifiedCredentials,
        requireActiveAccount: policyForm.requireActiveAccount,
        requireValidLicenseWhenApplicable: policyForm.requireValidLicenseWhenApplicable,
        allowEngagementWithExpiredCredentials: policyForm.allowEngagementWithExpiredCredentials,
        minimumCompletionPercentage: Number(policyForm.minimumCompletionPercentage),
        requiredDocumentCategories: policyForm.requiredDocumentCategories || [],
        renewalReminderDaysBeforeExpiry: Number(policyForm.renewalReminderDaysBeforeExpiry),
        statutoryDisclaimer: policyForm.statutoryDisclaimer,
      });
      setPolicyForm(res.policy);
      setDisclaimer(res.policy.statutoryDisclaimer);
      setFeedback(`Eligibility policy updated to v${res.policy.version}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update eligibility policy.');
    } finally {
      setPolicySaving(false);
    }
  };

  const togglePolicyCategory = (category) => {
    setPolicyForm((prev) => {
      const list = prev.requiredDocumentCategories || [];
      const exists = list.includes(category);
      return {
        ...prev,
        requiredDocumentCategories: exists
          ? list.filter((c) => c !== category)
          : [...list, category],
      };
    });
  };

  return (
    <div className="workspace-stack">
      {feedback && (
        <div className="alert alert-success" role="status">
          <span>✅ {feedback}</span>
        </div>
      )}
      {errorMsg && (
        <div className="alert alert-danger" role="alert">
          <span>⚠️ {errorMsg}</span>
        </div>
      )}

      <div className="workspace-tabs">
        <button
          type="button"
          className={`workspace-tab ${subTab === 'queue' ? 'active' : ''}`}
          onClick={() => setSubTab('queue')}
        >
          Credential Verification Queue ({items.length})
        </button>
        <button
          type="button"
          className={`workspace-tab ${subTab === 'suppliers' ? 'active' : ''}`}
          onClick={() => { setSubTab('suppliers'); loadSupplierProfiles(); }}
        >
          Material Supplier Verifications ({supplierProfiles.length})
        </button>
        <button
          type="button"
          className={`workspace-tab ${subTab === 'policy' ? 'active' : ''}`}
          onClick={() => setSubTab('policy')}
        >
          Eligibility Policy Governance
        </button>
      </div>

      {subTab === 'queue' && (
        <>
          {disclaimer && (
            <div className="alert alert-info">
              <span>
                <strong>Governance Boundary:</strong> {disclaimer}
              </span>
            </div>
          )}

          <Card className="dashboard-card" title="Architect Verification Requests">
            <div className="filter-bar">
              <select
                aria-label="Filter by credential status"
                className="input-control select-control"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {STATUS_FILTERS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label="Search architect requests"
                className="input-control"
                placeholder="Search by architect name, email, license, or firm..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Button type="button" variant="outline" onClick={loadQueue}>
                Refresh
              </Button>
            </div>

            {loading ? (
              <div className="loading-inline">
                <div className="loader-spinner small"></div>
                <span>Loading verification queue...</span>
              </div>
            ) : items.length === 0 ? (
              <div className="empty-state">
                <p>No architect verification requests match the current filter.</p>
              </div>
            ) : (
              <div className="admin-users-list">
                {items.map((item) => (
                  <div key={item.architectUserId} className="admin-user-row">
                    <div className="doc-title-row">
                      <div>
                        <strong>{item.name}</strong> ({item.email})
                        <div className="admin-user-meta">
                          License: {item.licenseApplicable ? item.licenseNumber || 'Pending' : 'N/A'} ·
                          Firm: {item.firmName || 'N/A'} · Completion: {item.completionPercentage}% ·
                          Docs: {item.documentCount} · Rev #{item.submittedRevisionNumber}
                        </div>
                      </div>
                      <div className="doc-actions">
                        <span className={`status-pill ${statusPillClass(item.credentialStatus)}`}>
                          {item.credentialStatus}
                        </span>
                        <Button
                          type="button"
                          size="small"
                          variant="primary"
                          onClick={() => openDetail(item.architectUserId)}
                        >
                          Inspect &amp; Review
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {detailLoading && (
            <Card className="dashboard-card">
              <div className="loading-inline">
                <div className="loader-spinner small"></div>
                <span>Loading architect submission details...</span>
              </div>
            </Card>
          )}

          {selectedDetail && !detailLoading && (
            <Card
              className="dashboard-card"
              title={`Review Submission: ${selectedDetail.account.name}`}
              subtitle={`Account Status: ${selectedDetail.account.status} · Credential Status: ${selectedDetail.profile.credentialStatus} · Revision #${selectedDetail.profile.submittedRevisionNumber}`}
            >
              <div className="review-detail-grid">
                <div>
                  <strong>Identity &amp; Contact</strong>
                  <p>
                    {selectedDetail.account.name} · {selectedDetail.account.email} ·{' '}
                    {selectedDetail.account.mobileNumber || 'N/A'}
                  </p>
                </div>
                <div>
                  <strong>Licensing</strong>
                  <p>
                    {selectedDetail.profile.licenseApplicable
                      ? `${selectedDetail.profile.licenseNumber || 'N/A'} (${selectedDetail.profile.licensingAuthority || 'N/A'}) · Expires: ${selectedDetail.profile.licenseExpiryDate || 'N/A'}`
                      : 'License not applicable'}
                  </p>
                </div>
                <div>
                  <strong>Firm &amp; Experience</strong>
                  <p>
                    {selectedDetail.profile.firmDetails?.firmName || 'Solo'} (
                    {selectedDetail.profile.firmDetails?.roleInFirm || 'Architect'}) ·{' '}
                    {selectedDetail.profile.yearsOfExperience ?? 0} yrs exp
                  </p>
                </div>
                <div>
                  <strong>Specializations</strong>
                  <p>{(selectedDetail.profile.specializations || []).join(', ') || 'None'}</p>
                </div>
                <div>
                  <strong>Education ({selectedDetail.profile.education?.length || 0})</strong>
                  <p>
                    {(selectedDetail.profile.education || [])
                      .map((e) => `${e.degree} — ${e.institution} (${e.graduationYear})`)
                      .join(' | ') || 'None'}
                  </p>
                </div>
                <div>
                  <strong>Service Locations ({selectedDetail.profile.serviceLocations?.length || 0})</strong>
                  <p>
                    {(selectedDetail.profile.serviceLocations || [])
                      .map((l) => `${l.city}${l.state ? `, ${l.state}` : ''}, ${l.country}`)
                      .join(' | ') || 'None'}
                  </p>
                </div>
                <div>
                  <strong>Portfolio ({selectedDetail.profile.portfolioProjects?.length || 0})</strong>
                  <p>
                    {(selectedDetail.profile.portfolioProjects || [])
                      .map((p) => `${p.title} (${p.category})`)
                      .join(' | ') || 'None'}
                  </p>
                </div>
              </div>

              <h4 className="subsection-heading">Submitted Supporting Documents</h4>
              {selectedDetail.documents.length === 0 ? (
                <p className="empty-inline">No documents uploaded.</p>
              ) : (
                <div className="doc-list" style={{ marginBottom: '16px' }}>
                  {selectedDetail.documents.map((doc) => (
                    <div key={doc.id} className="doc-row">
                      <div className="doc-meta">
                        <strong>{doc.title}</strong>{' '}
                        <span className="status-pill pill-blue">{doc.category}</span>
                        <div className="admin-user-meta">
                          {doc.originalFileName} · {doc.mimeType}
                          {doc.expiryDate ? ` · Expires ${doc.expiryDate}` : ''}
                        </div>
                      </div>
                      <div className="doc-actions">
                        <Button
                          type="button"
                          size="small"
                          variant="outline"
                          onClick={() => handlePreviewDoc(doc)}
                        >
                          Preview
                        </Button>
                        <Button
                          type="button"
                          size="small"
                          variant="outline"
                          onClick={() => handleDownloadDoc(doc)}
                        >
                          Download
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {(selectedDetail.profile.credentialStatus === 'pending_verification' ||
                selectedDetail.profile.credentialStatus === 'under_review') && (
                <div className="decision-box">
                  <h4 className="subsection-heading">Administrator Verification Decision</h4>
                  <p className="muted-note" style={{ marginBottom: '10px' }}>
                    {selectedDetail.statutoryDisclaimer}
                  </p>
                  <div className="input-group">
                    <label className="input-label" htmlFor="admin-review-notes">
                      Reviewer Notes (Optional)
                    </label>
                    <input
                      id="admin-review-notes"
                      type="text"
                      className="input-control"
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder="Internal verification notes or observations..."
                    />
                  </div>
                  <div className="input-group">
                    <label className="input-label" htmlFor="admin-rejection-reason">
                      Rejection Reason (Mandatory if rejecting)
                    </label>
                    <textarea
                      id="admin-rejection-reason"
                      rows={2}
                      className="input-control"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Specify clearly what must be corrected or re-uploaded..."
                    />
                  </div>
                  <div className="doc-actions">
                    {selectedDetail.profile.credentialStatus === 'pending_verification' && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={actionBusy}
                        onClick={() => handleStartReview(selectedDetail.account.id)}
                      >
                        Mark Under Review
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="primary"
                      disabled={actionBusy}
                      loading={actionBusy}
                      onClick={() => handleDecision('approved')}
                    >
                      Approve Platform Verification
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={actionBusy}
                      onClick={() => handleDecision('rejected')}
                    >
                      Reject with Reason
                    </Button>
                  </div>
                </div>
              )}

              <h4 className="subsection-heading" style={{ marginTop: '18px' }}>
                Verification Audit History
              </h4>
              <div className="admin-users-list">
                {(selectedDetail.history || []).slice(0, 8).map((entry) => (
                  <div key={entry.id} className="admin-user-row">
                    <div className="doc-title-row">
                      <strong className="text-capitalize">{entry.action.replaceAll('_', ' ')}</strong>
                      <span className="admin-user-meta">
                        {new Date(entry.occurredAt).toLocaleString()} · {entry.actorRole}
                      </span>
                    </div>
                    {(entry.reason || entry.notes) && (
                      <div className="admin-user-meta">
                        {entry.reason ? `Reason: ${entry.reason}` : entry.notes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {subTab === 'policy' && policyForm && (
        <Card
          className="dashboard-card"
          title={`Business Eligibility Policy (v${policyForm.version})`}
          subtitle="Policy rules are persisted in MongoDB and govern engagement eligibility without hardcoded business constraints."
        >
          <form onSubmit={handleSavePolicy} className="auth-form">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={policyForm.requireVerifiedCredentials}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    requireVerifiedCredentials: e.target.checked,
                  }))
                }
              />
              <span>Require verified credentials before accepting project engagements</span>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={policyForm.requireActiveAccount}
                onChange={(e) =>
                  setPolicyForm((p) => ({ ...p, requireActiveAccount: e.target.checked }))
                }
              />
              <span>Require active account authentication status</span>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={policyForm.requireValidLicenseWhenApplicable}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    requireValidLicenseWhenApplicable: e.target.checked,
                  }))
                }
              />
              <span>Require valid license number &amp; expiry date when applicable</span>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={policyForm.allowEngagementWithExpiredCredentials}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    allowEngagementWithExpiredCredentials: e.target.checked,
                  }))
                }
              />
              <span>Allow project engagements even when credentials are expired</span>
            </label>

            <div className="two-col-grid" style={{ marginTop: '14px' }}>
              <InputField
                id="policy-min-completion"
                label="Minimum Profile Completion (%)"
                type="number"
                value={policyForm.minimumCompletionPercentage}
                onChange={(e) =>
                  setPolicyForm((p) => ({ ...p, minimumCompletionPercentage: e.target.value }))
                }
              />
              <InputField
                id="policy-reminder-days"
                label="Renewal Reminder Lead Time (Days)"
                type="number"
                value={policyForm.renewalReminderDaysBeforeExpiry}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    renewalReminderDaysBeforeExpiry: e.target.value,
                  }))
                }
              />
            </div>

            <div className="input-group">
              <span className="input-label">Mandatory Document Categories</span>
              <div className="chip-grid">
                {DOCUMENT_CATEGORIES.map((cat) => {
                  const selected = (policyForm.requiredDocumentCategories || []).includes(cat.value);
                  return (
                    <button
                      key={cat.value}
                      type="button"
                      className={`chip-btn ${selected ? 'selected' : ''}`}
                      onClick={() => togglePolicyCategory(cat.value)}
                    >
                      {selected ? '✓ ' : '+ '}
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="policy-disclaimer">
                Statutory Certification Disclaimer
              </label>
              <textarea
                id="policy-disclaimer"
                rows={3}
                className="input-control"
                value={policyForm.statutoryDisclaimer}
                onChange={(e) =>
                  setPolicyForm((p) => ({ ...p, statutoryDisclaimer: e.target.value }))
                }
              />
            </div>

            <Button type="submit" variant="primary" loading={policySaving}>
              Save Eligibility Policy to Database
            </Button>
          </form>
        </Card>
      )}

      {subTab === 'suppliers' && (
        <Card className="dashboard-card" title="Material Supplier Business KYC & Verification">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 font-bold">
                <tr>
                  <th className="p-3">Company & Contact</th>
                  <th className="p-3">GSTIN & Trade License</th>
                  <th className="p-3">Categories Served</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {supplierProfiles.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-400">
                      No supplier applications registered yet.
                    </td>
                  </tr>
                ) : (
                  supplierProfiles.map((sup) => (
                    <tr key={sup.id} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-slate-900">
                        {sup.companyName}
                        <div className="text-[11px] font-normal text-slate-500">{sup.contactPerson} ({sup.phone})</div>
                      </td>
                      <td className="p-3">
                        <div className="font-mono text-xs">{sup.gstin || '—'}</div>
                        <div className="text-[11px] text-slate-400">{sup.tradeLicenseNumber}</div>
                      </td>
                      <td className="p-3 text-[11px]">{sup.categoriesServed?.join(', ') || 'General Construction'}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 font-bold rounded text-[10px] ${sup.verificationStatus === 'verified' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                          {sup.verificationStatus?.toUpperCase()}
                        </span>
                      </td>
                      <td className="p-3 text-right space-x-2">
                        {sup.verificationStatus !== 'verified' && (
                          <Button size="small" onClick={() => handleVerifySupplier(sup.userId, 'verified')}>
                            Approve KYC
                          </Button>
                        )}
                        {sup.verificationStatus !== 'rejected' && (
                          <Button size="small" variant="outline" onClick={() => handleVerifySupplier(sup.userId, 'rejected')}>
                            Reject
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <DocumentPreviewModal
        preview={previewDoc}
        onClose={() => {
          if (previewDoc?.objectUrl) URL.revokeObjectURL(previewDoc.objectUrl);
          setPreviewDoc(null);
        }}
        onDownload={
          previewDoc
            ? () =>
                handleDownloadDoc({
                  id: previewDoc.id,
                  originalFileName: previewDoc.fileName,
                })
            : undefined
        }
      />
    </div>
  );
}

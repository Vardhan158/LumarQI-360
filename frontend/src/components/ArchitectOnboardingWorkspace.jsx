import { useCallback, useEffect, useState } from 'react';
import { onboardingService } from '../services/onboardingService';
import { Button } from './Button';
import { Card } from './Card';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { InputField } from './InputField';

const STATUS_META = {
  draft: { label: 'Draft', pillClass: 'pill-slate' },
  pending_verification: { label: 'Pending Verification', pillClass: 'pill-amber' },
  under_review: { label: 'Under Review', pillClass: 'pill-blue' },
  verified: { label: 'Verified', pillClass: 'pill-green' },
  rejected: { label: 'Rejected', pillClass: 'pill-red' },
  expired: { label: 'Expired', pillClass: 'pill-red' },
};

const ACCOUNT_STATUS_META = {
  pending_verification: { label: 'Pending Verification', pillClass: 'pill-amber' },
  active: { label: 'Active', pillClass: 'pill-green' },
  suspended: { label: 'Suspended', pillClass: 'pill-red' },
  deactivated: { label: 'Deactivated', pillClass: 'pill-slate' },
};

const DOCUMENT_CATEGORIES = [
  { value: 'license_certificate', label: 'Professional License / COA Certificate' },
  { value: 'degree_certificate', label: 'Educational Degree Certificate' },
  { value: 'identity_proof', label: 'Government Identity Proof' },
  { value: 'portfolio_pdf', label: 'Portfolio Dossier (PDF)' },
  { value: 'insurance_certificate', label: 'Professional Indemnity Insurance' },
  { value: 'firm_registration', label: 'Firm / Company Registration' },
  { value: 'other', label: 'Other Supporting Credential' },
];

const SPECIALIZATION_SUGGESTIONS = [
  'Residential Architecture',
  'Commercial Complexes',
  'Sustainable & Green Design',
  'Urban Planning',
  'Interior Architecture',
  'Heritage Conservation',
  'Industrial & Warehousing',
];

const CONSULTATION_MODES = ['video', 'in_person', 'site_visit'];

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function emptyEducation() {
  return {
    degree: '',
    institution: '',
    fieldOfStudy: '',
    graduationYear: new Date().getFullYear() - 5,
    honors: '',
  };
}

function emptyLocation() {
  return {
    city: '',
    state: '',
    country: 'India',
    serviceRadiusKm: 50,
    remoteAvailable: true,
  };
}

function emptyProject() {
  return {
    title: '',
    category: 'Residential',
    location: '',
    completionYear: new Date().getFullYear() - 1,
    areaSqFt: 2500,
    budgetRange: '',
    summary: '',
    roleDescription: '',
    referenceUrl: '',
  };
}

function mapProfileToForm(profile) {
  return {
    licenseApplicable: profile.licenseApplicable ?? true,
    licenseNumber: profile.licenseNumber || '',
    licensingAuthority: profile.licensingAuthority || '',
    licenseIssueDate: profile.licenseIssueDate || '',
    licenseExpiryDate: profile.licenseExpiryDate || '',
    headline: profile.headline || '',
    bio: profile.bio || '',
    yearsOfExperience:
      profile.yearsOfExperience !== undefined && profile.yearsOfExperience !== null
        ? String(profile.yearsOfExperience)
        : '',
    specializations: Array.isArray(profile.specializations) ? profile.specializations : [],
    education: Array.isArray(profile.education) ? profile.education : [],
    firmDetails: {
      firmName: profile.firmDetails?.firmName || '',
      registrationNumber: profile.firmDetails?.registrationNumber || '',
      website: profile.firmDetails?.website || '',
      teamSize:
        profile.firmDetails?.teamSize !== undefined && profile.firmDetails?.teamSize !== null
          ? String(profile.firmDetails.teamSize)
          : '',
      address: profile.firmDetails?.address || '',
      roleInFirm: profile.firmDetails?.roleInFirm || '',
    },
    serviceLocations: Array.isArray(profile.serviceLocations) ? profile.serviceLocations : [],
    portfolioProjects: Array.isArray(profile.portfolioProjects) ? profile.portfolioProjects : [],
    availability: {
      status: profile.availability?.status || 'available',
      availableFrom: profile.availability?.availableFrom || '',
      maxConcurrentProjects:
        profile.availability?.maxConcurrentProjects !== undefined &&
        profile.availability?.maxConcurrentProjects !== null
          ? String(profile.availability.maxConcurrentProjects)
          : '',
      consultationModes: Array.isArray(profile.availability?.consultationModes)
        ? profile.availability.consultationModes
        : ['video', 'in_person'],
      preferredProjectTypes: Array.isArray(profile.availability?.preferredProjectTypes)
        ? profile.availability.preferredProjectTypes
        : [],
      notes: profile.availability?.notes || '',
    },
  };
}

export function ArchitectOnboardingWorkspace({
  onProfileSynced,
  activeTab: controlledTab,
  onTabChange,
  onBackToDashboard,
}) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [internalTab, setInternalTab] = useState('profile');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = onTabChange ?? setInternalTab;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [engagementBusy, setEngagementBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [newSpec, setNewSpec] = useState('');
  const [docForm, setDocForm] = useState({
    category: 'license_certificate',
    title: '',
    issueDate: '',
    expiryDate: '',
    file: null,
  });
  const [fileInputKey, setFileInputKey] = useState(0);

  const [previewDoc, setPreviewDoc] = useState(null);
  const [engagementForm, setEngagementForm] = useState({
    projectId: 'PRJ-2026-101',
    projectTitle: 'Residential Villa Concept & Execution',
  });
  const [engagementResult, setEngagementResult] = useState(null);

  const applyView = useCallback(
    (view) => {
      setData(view);
      setForm(mapProfileToForm(view.profile));
      if (onProfileSynced) onProfileSynced(view);
    },
    [onProfileSynced]
  );

  const loadProfile = useCallback(async () => {
    setErrorMsg('');
    try {
      const view = await onboardingService.getMyProfile();
      applyView(view);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load architect onboarding workspace.');
    } finally {
      setLoading(false);
    }
  }, [applyView]);

  useEffect(() => {
    let active = true;
    onboardingService
      .getMyProfile()
      .then((view) => {
        if (active) applyView(view);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err.message || 'Unable to load architect onboarding workspace.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyView]);

  useEffect(() => {
    return () => {
      if (previewDoc?.objectUrl) {
        URL.revokeObjectURL(previewDoc.objectUrl);
      }
    };
  }, [previewDoc]);

  const closePreview = () => {
    if (previewDoc?.objectUrl) {
      URL.revokeObjectURL(previewDoc.objectUrl);
    }
    setPreviewDoc(null);
  };

  if (loading || !form || !data) {
    return (
      <Card className="dashboard-card" title="Architect Onboarding & Credential Verification">
        <div className="loading-inline">
          <div className="loader-spinner small"></div>
          <span>Loading professional profile and credential status...</span>
        </div>
      </Card>
    );
  }

  const { profile, account, documents, completion, expiry, eligibility, revisions, history, notifications, statutoryDisclaimer } =
    data;
  const isLocked =
    profile.credentialStatus === 'pending_verification' ||
    profile.credentialStatus === 'under_review';
  const credMeta = STATUS_META[profile.credentialStatus] || STATUS_META.draft;
  const acctMeta = ACCOUNT_STATUS_META[account.status] || ACCOUNT_STATUS_META.active;
  const unreadCount = (notifications || []).filter((n) => !n.isRead).length;

  const buildPayloadFromForm = () => ({
    licenseApplicable: form.licenseApplicable,
    licenseNumber: form.licenseApplicable ? form.licenseNumber : undefined,
    licensingAuthority: form.licenseApplicable ? form.licensingAuthority : undefined,
    licenseIssueDate: form.licenseApplicable ? form.licenseIssueDate : undefined,
    licenseExpiryDate: form.licenseApplicable ? form.licenseExpiryDate : undefined,
    headline: form.headline,
    bio: form.bio,
    yearsOfExperience:
      form.yearsOfExperience === '' ? undefined : Number(form.yearsOfExperience),
    specializations: form.specializations,
    education: form.education.map((ed) => ({
      ...ed,
      graduationYear: Number(ed.graduationYear),
    })),
    firmDetails: {
      ...form.firmDetails,
      teamSize: form.firmDetails.teamSize ? Number(form.firmDetails.teamSize) : undefined,
    },
    serviceLocations: form.serviceLocations.map((loc) => ({
      ...loc,
      serviceRadiusKm:
        loc.serviceRadiusKm !== undefined && loc.serviceRadiusKm !== ''
          ? Number(loc.serviceRadiusKm)
          : undefined,
    })),
    portfolioProjects: form.portfolioProjects.map((proj) => ({
      ...proj,
      completionYear: proj.completionYear ? Number(proj.completionYear) : undefined,
      areaSqFt: proj.areaSqFt ? Number(proj.areaSqFt) : undefined,
    })),
    availability: {
      ...form.availability,
      maxConcurrentProjects: form.availability.maxConcurrentProjects
        ? Number(form.availability.maxConcurrentProjects)
        : undefined,
    },
  });

  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const updated = await onboardingService.updateMyProfile(buildPayloadFromForm());
      applyView(updated);
      setFeedback('Professional profile saved.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save professional profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitVerification = async () => {
    setSubmitting(true);
    setFeedback('');
    setErrorMsg('');
    try {
      if (!isLocked) {
        const saved = await onboardingService.updateMyProfile(buildPayloadFromForm());
        applyView(saved);
      }
      const submitted = await onboardingService.submitForVerification();
      applyView(submitted);
      setFeedback(
        `Revision #${submitted.profile.submittedRevisionNumber} submitted for administrator credential verification.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit profile for verification.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!docForm.file) {
      setErrorMsg('Please choose a PDF, PNG, JPEG, or WEBP file to upload.');
      return;
    }
    if (!docForm.title.trim()) {
      setErrorMsg('Please provide a clear document title.');
      return;
    }
    setUploading(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await onboardingService.uploadDocument({
        file: docForm.file,
        category: docForm.category,
        title: docForm.title.trim(),
        issueDate: docForm.issueDate || undefined,
        expiryDate: docForm.expiryDate || undefined,
      });
      applyView(res);
      setDocForm({
        category: 'license_certificate',
        title: '',
        issueDate: '',
        expiryDate: '',
        file: null,
      });
      setFileInputKey((k) => k + 1);
      setFeedback(`Uploaded "${res.document?.title || 'credential document'}" securely.`);
    } catch (err) {
      setErrorMsg(err.message || 'Document upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handlePreviewDocument = async (doc) => {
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

  const handleDownloadDocument = async (doc) => {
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

  const handleDeleteDocument = async (documentId) => {
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await onboardingService.deleteDocument(documentId);
      applyView(res);
      setFeedback('Credential document removed.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to delete document.');
    }
  };

  const handleAcceptEngagement = async (e) => {
    e.preventDefault();
    setEngagementBusy(true);
    setEngagementResult(null);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await onboardingService.acceptEngagement(engagementForm);
      setEngagementResult({ ok: true, data: res });
      setFeedback(`Project engagement ${res.projectId} accepted!`);
      await loadProfile();
    } catch (err) {
      setEngagementResult({
        ok: false,
        error: err.message,
        reasons: err.details?.reasons || [],
      });
    } finally {
      setEngagementBusy(false);
    }
  };

  const handleMarkNotificationRead = async (notificationId) => {
    try {
      await onboardingService.markNotificationRead(notificationId);
      await loadProfile();
    } catch (err) {
      setErrorMsg(err.message || 'Could not update notification.');
    }
  };

  const toggleSpecialization = (spec) => {
    if (isLocked) return;
    setForm((prev) => {
      const exists = prev.specializations.includes(spec);
      return {
        ...prev,
        specializations: exists
          ? prev.specializations.filter((s) => s !== spec)
          : [...prev.specializations, spec],
      };
    });
  };

  const addCustomSpecialization = () => {
    const trimmed = newSpec.trim();
    if (!trimmed || isLocked) return;
    if (!form.specializations.includes(trimmed)) {
      setForm((prev) => ({
        ...prev,
        specializations: [...prev.specializations, trimmed],
      }));
    }
    setNewSpec('');
  };

  const toggleConsultationMode = (mode) => {
    if (isLocked) return;
    setForm((prev) => {
      const exists = prev.availability.consultationModes.includes(mode);
      return {
        ...prev,
        availability: {
          ...prev.availability,
          consultationModes: exists
            ? prev.availability.consultationModes.filter((m) => m !== mode)
            : [...prev.availability.consultationModes, mode],
        },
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

      {/* Overview Header Card */}
      <Card className="dashboard-card">
        <div className="overview-header">
          <div>
            <div className="eyebrow-label">Architect Professional Onboarding</div>
            <h2 className="section-heading">{account.name}</h2>
            <p className="muted-subtitle">
              {account.email} · {account.mobileNumber || 'No mobile'} · Revision #{profile.submittedRevisionNumber}
            </p>
          </div>
          <div className="badge-cluster">
            <div className="badge-block">
              <span className="badge-caption">Account Auth Status</span>
              <span className={`status-pill ${acctMeta.pillClass}`} data-testid="account-status-badge">
                {acctMeta.label}
              </span>
            </div>
            <div className="badge-block">
              <span className="badge-caption">Credential Verification</span>
              <span className={`status-pill ${credMeta.pillClass}`} data-testid="credential-status-badge">
                {credMeta.label}
              </span>
            </div>
          </div>
        </div>

        {/* Dynamic Profile Completion Bar */}
        <div className="completion-box">
          <div className="completion-header">
            <span>Profile Completion</span>
            <strong data-testid="completion-percentage">{completion.percentage}%</strong>
          </div>
          <div className="progress-track" aria-label="Profile completion progress">
            <div
              className="progress-fill"
              style={{ width: `${completion.percentage}%` }}
            ></div>
          </div>
          {completion.missingSections.length > 0 ? (
            <div className="missing-sections-list">
              <span>Remaining for verification submission: </span>
              {completion.missingSections.map((m) => m.label).join(' · ')}
            </div>
          ) : (
            <div className="missing-sections-list text-emerald">
              All required profile sections and credential documents are complete.
            </div>
          )}
        </div>

        {/* Statutory Disclaimer */}
        <div className="alert alert-info" data-testid="statutory-disclaimer">
          <span>
            <strong>Platform Verification Notice:</strong> {statutoryDisclaimer}
          </span>
        </div>

        {/* Contextual Workflow Alerts */}
        {profile.credentialStatus === 'rejected' && (
          <div className="alert alert-danger" data-testid="rejection-banner">
            <div>
              <strong>Verification Rejected</strong>
              {profile.reviewerName ? ` by ${profile.reviewerName}` : ''}:{' '}
              <span>{profile.rejectionReason}</span>
              <div className="muted-note">
                Please correct the flagged profile details or upload updated documents below, then
                click &ldquo;Correct &amp; Resubmit&rdquo;.
              </div>
            </div>
          </div>
        )}

        {(expiry.isExpired || expiry.renewalReminderActive) && (
          <div
            className={`alert ${expiry.isExpired ? 'alert-danger' : 'alert-warning'}`}
            data-testid="expiry-banner"
          >
            <span>
              <strong>{expiry.isExpired ? 'Credential Expired:' : 'Renewal Reminder:'}</strong>{' '}
              {expiry.reminderMessage}
            </span>
          </div>
        )}

        {isLocked && (
          <div className="alert alert-info">
            <span>
              Your submission is currently <strong>{credMeta.label}</strong>. Profile edits and
              document changes are paused until administrator review completes.
            </span>
          </div>
        )}

        <div className="overview-actions">
          <Button
            type="button"
            variant="outline"
            disabled={isLocked || saving}
            loading={saving}
            onClick={handleSaveProfile}
          >
            Save Profile Draft
          </Button>
          {profile.credentialStatus !== 'verified' && (
            <Button
              type="button"
              variant="primary"
              disabled={isLocked || submitting || !completion.isReadyForSubmission || expiry.isExpired}
              loading={submitting}
              onClick={handleSubmitVerification}
            >
              {profile.credentialStatus === 'rejected' || profile.credentialStatus === 'expired'
                ? 'Correct & Resubmit for Verification'
                : 'Submit for Verification'}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={loadProfile}>
            Refresh Status
          </Button>
          {onBackToDashboard && (
            <Button type="button" variant="outline" onClick={onBackToDashboard}>
              &larr; Back to Dashboard
            </Button>
          )}
        </div>
      </Card>

      {/* Workspace Tabs */}
      <div className="workspace-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'profile'}
          className={`workspace-tab ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          1. Profile &amp; Practice
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'documents'}
          className={`workspace-tab ${activeTab === 'documents' ? 'active' : ''}`}
          onClick={() => setActiveTab('documents')}
        >
          2. Credentials &amp; Documents ({documents.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'engagement'}
          className={`workspace-tab ${activeTab === 'engagement' ? 'active' : ''}`}
          onClick={() => setActiveTab('engagement')}
        >
          3. Eligibility &amp; Audit History
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'notifications'}
          className={`workspace-tab ${activeTab === 'notifications' ? 'active' : ''}`}
          onClick={() => setActiveTab('notifications')}
        >
          4. Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
        </button>
      </div>

      {/* Tab 1: Profile & Practice */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="workspace-stack">
          <Card className="dashboard-card" title="Registered Account Identity">
            <div className="three-col-grid">
              <div>
                <div className="field-label-sm">Full Name</div>
                <div className="field-value-ro">{account.name}</div>
              </div>
              <div>
                <div className="field-label-sm">Registered Email</div>
                <div className="field-value-ro">
                  {account.email}{' '}
                  <span className={`status-pill ${account.emailVerified ? 'pill-green' : 'pill-amber'}`}>
                    {account.emailVerified ? 'Verified' : 'Pending'}
                  </span>
                </div>
              </div>
              <div>
                <div className="field-label-sm">Registered Mobile</div>
                <div className="field-value-ro">
                  {account.mobileNumber || 'N/A'}{' '}
                  {account.mobileNumber && (
                    <span className={`status-pill ${account.mobileVerified ? 'pill-green' : 'pill-amber'}`}>
                      {account.mobileVerified ? 'Verified' : 'Pending'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </Card>

          <Card className="dashboard-card" title="Professional Registration / Licensing">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.licenseApplicable}
                disabled={isLocked}
                onChange={(e) =>
                  setForm((p) => ({ ...p, licenseApplicable: e.target.checked }))
                }
              />
              <span>Statutory architectural license / registration is applicable in my jurisdiction</span>
            </label>

            {form.licenseApplicable && (
              <div className="two-col-grid" style={{ marginTop: '12px' }}>
                <InputField
                  id="prof-license-number"
                  label="License / COA Registration Number"
                  required
                  disabled={isLocked}
                  value={form.licenseNumber}
                  onChange={(e) => setForm((p) => ({ ...p, licenseNumber: e.target.value }))}
                  placeholder="e.g. CA/2018/91420"
                />
                <InputField
                  id="prof-licensing-authority"
                  label="Licensing Authority / Council"
                  required
                  disabled={isLocked}
                  value={form.licensingAuthority}
                  onChange={(e) => setForm((p) => ({ ...p, licensingAuthority: e.target.value }))}
                  placeholder="e.g. Council of Architecture (COA)"
                />
                <InputField
                  id="prof-license-issue"
                  label="License Issue Date"
                  type="date"
                  disabled={isLocked}
                  value={form.licenseIssueDate}
                  onChange={(e) => setForm((p) => ({ ...p, licenseIssueDate: e.target.value }))}
                />
                <InputField
                  id="prof-license-expiry"
                  label="License Expiry Date"
                  type="date"
                  required
                  disabled={isLocked}
                  value={form.licenseExpiryDate}
                  onChange={(e) => setForm((p) => ({ ...p, licenseExpiryDate: e.target.value }))}
                />
              </div>
            )}
          </Card>

          <Card className="dashboard-card" title="Architectural Specializations & Experience">
            <div className="two-col-grid">
              <InputField
                id="prof-headline"
                label="Professional Headline"
                disabled={isLocked}
                value={form.headline}
                onChange={(e) => setForm((p) => ({ ...p, headline: e.target.value }))}
                placeholder="e.g. Principal Architect — Sustainable Residential & Civic Design"
              />
              <InputField
                id="prof-years-exp"
                label="Years of Experience"
                type="number"
                required
                disabled={isLocked}
                value={form.yearsOfExperience}
                onChange={(e) => setForm((p) => ({ ...p, yearsOfExperience: e.target.value }))}
                placeholder="e.g. 8"
              />
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="prof-bio">
                Professional Summary / Bio <span className="required-asterisk">*</span>
              </label>
              <textarea
                id="prof-bio"
                rows={3}
                className="input-control"
                disabled={isLocked}
                value={form.bio}
                onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                placeholder="Summarize your architectural approach, methodology, and notable achievements..."
              />
            </div>

            <div className="input-group">
              <span className="input-label">
                Architectural Specializations <span className="required-asterisk">*</span>
              </span>
              <div className="chip-grid">
                {SPECIALIZATION_SUGGESTIONS.map((spec) => {
                  const selected = form.specializations.includes(spec);
                  return (
                    <button
                      key={spec}
                      type="button"
                      disabled={isLocked}
                      className={`chip-btn ${selected ? 'selected' : ''}`}
                      onClick={() => toggleSpecialization(spec)}
                    >
                      {selected ? '✓ ' : '+ '}
                      {spec}
                    </button>
                  );
                })}
                {form.specializations
                  .filter((s) => !SPECIALIZATION_SUGGESTIONS.includes(s))
                  .map((custom) => (
                    <button
                      key={custom}
                      type="button"
                      disabled={isLocked}
                      className="chip-btn selected"
                      onClick={() => toggleSpecialization(custom)}
                    >
                      ✓ {custom}
                    </button>
                  ))}
              </div>
              <div className="inline-add-row">
                <input
                  type="text"
                  className="input-control"
                  disabled={isLocked}
                  placeholder="Add custom specialization..."
                  value={newSpec}
                  onChange={(e) => setNewSpec(e.target.value)}
                />
                <Button
                  type="button"
                  size="small"
                  variant="outline"
                  disabled={isLocked}
                  onClick={addCustomSpecialization}
                >
                  Add
                </Button>
              </div>
            </div>
          </Card>

          <Card className="dashboard-card" title="Educational Qualifications">
            <div className="section-list">
              {form.education.length === 0 && (
                <p className="empty-inline">No educational qualifications added yet.</p>
              )}
              {form.education.map((edu, idx) => (
                <div key={edu.id || idx} className="repeater-item">
                  <div className="repeater-header">
                    <strong>Qualification #{idx + 1}</strong>
                    {!isLocked && (
                      <Button
                        type="button"
                        size="small"
                        variant="outline"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            education: p.education.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  <div className="two-col-grid">
                    <InputField
                      id={`edu-degree-${idx}`}
                      label="Degree"
                      required
                      disabled={isLocked}
                      value={edu.degree}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          education: p.education.map((item, i) =>
                            i === idx ? { ...item, degree: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="e.g. B.Arch / M.Arch"
                    />
                    <InputField
                      id={`edu-inst-${idx}`}
                      label="Institution / University"
                      required
                      disabled={isLocked}
                      value={edu.institution}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          education: p.education.map((item, i) =>
                            i === idx ? { ...item, institution: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="e.g. School of Planning and Architecture"
                    />
                    <InputField
                      id={`edu-field-${idx}`}
                      label="Field of Study"
                      disabled={isLocked}
                      value={edu.fieldOfStudy || ''}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          education: p.education.map((item, i) =>
                            i === idx ? { ...item, fieldOfStudy: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="e.g. Architecture & Urbanism"
                    />
                    <InputField
                      id={`edu-year-${idx}`}
                      label="Graduation Year"
                      type="number"
                      required
                      disabled={isLocked}
                      value={edu.graduationYear}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          education: p.education.map((item, i) =>
                            i === idx ? { ...item, graduationYear: e.target.value } : item
                          ),
                        }))
                      }
                    />
                  </div>
                </div>
              ))}
              {!isLocked && (
                <Button
                  type="button"
                  size="small"
                  variant="outline"
                  onClick={() =>
                    setForm((p) => ({ ...p, education: [...p.education, emptyEducation()] }))
                  }
                >
                  + Add Educational Qualification
                </Button>
              )}
            </div>
          </Card>

          <Card className="dashboard-card" title="Firm / Practice Details">
            <div className="two-col-grid">
              <InputField
                id="firm-name"
                label="Firm / Studio Name"
                required
                disabled={isLocked}
                value={form.firmDetails.firmName}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    firmDetails: { ...p.firmDetails, firmName: e.target.value },
                  }))
                }
                placeholder="e.g. Studio Skyline Architects"
              />
              <InputField
                id="firm-role"
                label="Your Role in Firm"
                required
                disabled={isLocked}
                value={form.firmDetails.roleInFirm}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    firmDetails: { ...p.firmDetails, roleInFirm: e.target.value },
                  }))
                }
                placeholder="e.g. Principal Architect / Solo Practitioner"
              />
              <InputField
                id="firm-reg"
                label="Firm Registration / GST / Entity No."
                disabled={isLocked}
                value={form.firmDetails.registrationNumber}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    firmDetails: { ...p.firmDetails, registrationNumber: e.target.value },
                  }))
                }
              />
              <InputField
                id="firm-size"
                label="Team Size"
                type="number"
                disabled={isLocked}
                value={form.firmDetails.teamSize}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    firmDetails: { ...p.firmDetails, teamSize: e.target.value },
                  }))
                }
              />
              <InputField
                id="firm-website"
                label="Website"
                disabled={isLocked}
                value={form.firmDetails.website}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    firmDetails: { ...p.firmDetails, website: e.target.value },
                  }))
                }
                placeholder="https://example.com"
              />
              <InputField
                id="firm-address"
                label="Studio Address"
                disabled={isLocked}
                value={form.firmDetails.address}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    firmDetails: { ...p.firmDetails, address: e.target.value },
                  }))
                }
              />
            </div>
          </Card>

          <Card className="dashboard-card" title="Service Locations & Regions">
            <div className="section-list">
              {form.serviceLocations.length === 0 && (
                <p className="empty-inline">No service locations configured yet.</p>
              )}
              {form.serviceLocations.map((loc, idx) => (
                <div key={idx} className="repeater-item">
                  <div className="repeater-header">
                    <strong>Region #{idx + 1}</strong>
                    {!isLocked && (
                      <Button
                        type="button"
                        size="small"
                        variant="outline"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            serviceLocations: p.serviceLocations.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  <div className="two-col-grid">
                    <InputField
                      id={`loc-city-${idx}`}
                      label="City"
                      required
                      disabled={isLocked}
                      value={loc.city}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          serviceLocations: p.serviceLocations.map((item, i) =>
                            i === idx ? { ...item, city: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="e.g. Bengaluru"
                    />
                    <InputField
                      id={`loc-state-${idx}`}
                      label="State / Region"
                      disabled={isLocked}
                      value={loc.state || ''}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          serviceLocations: p.serviceLocations.map((item, i) =>
                            i === idx ? { ...item, state: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="e.g. Karnataka"
                    />
                    <InputField
                      id={`loc-country-${idx}`}
                      label="Country"
                      required
                      disabled={isLocked}
                      value={loc.country}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          serviceLocations: p.serviceLocations.map((item, i) =>
                            i === idx ? { ...item, country: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <InputField
                      id={`loc-radius-${idx}`}
                      label="Service Radius (km)"
                      type="number"
                      disabled={isLocked}
                      value={loc.serviceRadiusKm ?? ''}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          serviceLocations: p.serviceLocations.map((item, i) =>
                            i === idx ? { ...item, serviceRadiusKm: e.target.value } : item
                          ),
                        }))
                      }
                    />
                  </div>
                </div>
              ))}
              {!isLocked && (
                <Button
                  type="button"
                  size="small"
                  variant="outline"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      serviceLocations: [...p.serviceLocations, emptyLocation()],
                    }))
                  }
                >
                  + Add Service Location
                </Button>
              )}
            </div>
          </Card>

          <Card className="dashboard-card" title="Portfolio & Previous Projects">
            <div className="section-list">
              {form.portfolioProjects.length === 0 && (
                <p className="empty-inline">No portfolio projects added yet.</p>
              )}
              {form.portfolioProjects.map((proj, idx) => (
                <div key={proj.id || idx} className="repeater-item">
                  <div className="repeater-header">
                    <strong>Project #{idx + 1}</strong>
                    {!isLocked && (
                      <Button
                        type="button"
                        size="small"
                        variant="outline"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            portfolioProjects: p.portfolioProjects.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  <div className="two-col-grid">
                    <InputField
                      id={`proj-title-${idx}`}
                      label="Project Title"
                      required
                      disabled={isLocked}
                      value={proj.title}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          portfolioProjects: p.portfolioProjects.map((item, i) =>
                            i === idx ? { ...item, title: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="e.g. Courtyard Eco-Residence"
                    />
                    <InputField
                      id={`proj-cat-${idx}`}
                      label="Category"
                      required
                      disabled={isLocked}
                      value={proj.category}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          portfolioProjects: p.portfolioProjects.map((item, i) =>
                            i === idx ? { ...item, category: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="e.g. Residential / Commercial"
                    />
                    <InputField
                      id={`proj-loc-${idx}`}
                      label="Location"
                      disabled={isLocked}
                      value={proj.location || ''}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          portfolioProjects: p.portfolioProjects.map((item, i) =>
                            i === idx ? { ...item, location: e.target.value } : item
                          ),
                        }))
                      }
                    />
                    <InputField
                      id={`proj-year-${idx}`}
                      label="Completion Year"
                      type="number"
                      disabled={isLocked}
                      value={proj.completionYear ?? ''}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          portfolioProjects: p.portfolioProjects.map((item, i) =>
                            i === idx ? { ...item, completionYear: e.target.value } : item
                          ),
                        }))
                      }
                    />
                  </div>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" htmlFor={`proj-summary-${idx}`}>
                      Project Summary <span className="required-asterisk">*</span>
                    </label>
                    <textarea
                      id={`proj-summary-${idx}`}
                      rows={2}
                      className="input-control"
                      disabled={isLocked}
                      value={proj.summary}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          portfolioProjects: p.portfolioProjects.map((item, i) =>
                            i === idx ? { ...item, summary: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="Scope, architectural deliverables, area, and outcomes..."
                    />
                  </div>
                </div>
              ))}
              {!isLocked && (
                <Button
                  type="button"
                  size="small"
                  variant="outline"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      portfolioProjects: [...p.portfolioProjects, emptyProject()],
                    }))
                  }
                >
                  + Add Portfolio Project
                </Button>
              )}
            </div>
          </Card>

          <Card className="dashboard-card" title="Availability & Engagement Preferences">
            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="avail-status">
                  Availability Status
                </label>
                <select
                  id="avail-status"
                  className="input-control select-control"
                  disabled={isLocked}
                  value={form.availability.status}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      availability: { ...p.availability, status: e.target.value },
                    }))
                  }
                >
                  <option value="available">Available for New Projects</option>
                  <option value="limited">Limited Capacity</option>
                  <option value="unavailable">Currently Unavailable</option>
                </select>
              </div>
              <InputField
                id="avail-max"
                label="Max Concurrent Projects"
                type="number"
                disabled={isLocked}
                value={form.availability.maxConcurrentProjects}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    availability: {
                      ...p.availability,
                      maxConcurrentProjects: e.target.value,
                    },
                  }))
                }
              />
            </div>

            <div className="input-group">
              <span className="input-label">Consultation Modes</span>
              <div className="chip-grid">
                {CONSULTATION_MODES.map((mode) => {
                  const selected = form.availability.consultationModes.includes(mode);
                  return (
                    <button
                      key={mode}
                      type="button"
                      disabled={isLocked}
                      className={`chip-btn ${selected ? 'selected' : ''}`}
                      onClick={() => toggleConsultationMode(mode)}
                    >
                      {selected ? '✓ ' : '+ '}
                      {mode.replace('_', ' ')}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={isLocked || saving}
              loading={saving}
              fullWidth
            >
              Save Professional Profile
            </Button>
          </Card>
        </form>
      )}

      {/* Tab 2: Credentials & Documents */}
      {activeTab === 'documents' && (
        <div className="workspace-stack">
          <Card className="dashboard-card" title="Upload Supporting Credential Document">
            <form onSubmit={handleUploadDocument} className="auth-form">
              <div className="two-col-grid">
                <div className="input-group">
                  <label className="input-label" htmlFor="doc-category">
                    Document Category <span className="required-asterisk">*</span>
                  </label>
                  <select
                    id="doc-category"
                    className="input-control select-control"
                    disabled={isLocked || uploading}
                    value={docForm.category}
                    onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value }))}
                  >
                    {DOCUMENT_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <InputField
                  id="doc-title"
                  label="Document Title"
                  required
                  disabled={isLocked || uploading}
                  value={docForm.title}
                  onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. COA Registration Certificate 2026"
                />
                <InputField
                  id="doc-issue-date"
                  label="Issue Date (Optional)"
                  type="date"
                  disabled={isLocked || uploading}
                  value={docForm.issueDate}
                  onChange={(e) => setDocForm((p) => ({ ...p, issueDate: e.target.value }))}
                />
                <InputField
                  id="doc-expiry-date"
                  label="Expiry Date (If Applicable)"
                  type="date"
                  disabled={isLocked || uploading}
                  value={docForm.expiryDate}
                  onChange={(e) => setDocForm((p) => ({ ...p, expiryDate: e.target.value }))}
                />
              </div>

              <div className="input-group">
                <label className="input-label" htmlFor="doc-file">
                  Credential File (PDF, PNG, JPEG, WEBP — max 5 MB){' '}
                  <span className="required-asterisk">*</span>
                </label>
                <input
                  key={fileInputKey}
                  id="doc-file"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                  disabled={isLocked || uploading}
                  className="input-control"
                  onChange={(e) =>
                    setDocForm((p) => ({ ...p, file: e.target.files?.[0] || null }))
                  }
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={isLocked || uploading}
                loading={uploading}
              >
                Upload Credential Document
              </Button>
            </form>
          </Card>

          <Card className="dashboard-card" title="Uploaded Credential Documents">
            {documents.length === 0 ? (
              <div className="empty-state">
                <p>No credential documents uploaded yet. Upload at least one supporting document above.</p>
              </div>
            ) : (
              <div className="doc-list">
                {documents.map((doc) => (
                  <div key={doc.id} className="doc-row">
                    <div className="doc-meta">
                      <div className="doc-title-row">
                        <strong>{doc.title}</strong>
                        <span className="status-pill pill-blue">{doc.category}</span>
                      </div>
                      <div className="admin-user-meta">
                        {doc.originalFileName} · {formatBytes(doc.sizeBytes)} · {doc.mimeType}
                        {doc.expiryDate ? ` · Expires: ${doc.expiryDate}` : ''}
                      </div>
                    </div>
                    <div className="doc-actions">
                      <Button
                        type="button"
                        size="small"
                        variant="outline"
                        onClick={() => handlePreviewDocument(doc)}
                      >
                        Preview
                      </Button>
                      <Button
                        type="button"
                        size="small"
                        variant="outline"
                        onClick={() => handleDownloadDocument(doc)}
                      >
                        Download
                      </Button>
                      {!isLocked && (
                        <Button
                          type="button"
                          size="small"
                          variant="outline"
                          onClick={() => handleDeleteDocument(doc.id)}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 3: Eligibility & Audit History */}
      {activeTab === 'engagement' && (
        <div className="workspace-stack">
          <Card className="dashboard-card" title="Project Engagement Eligibility Guard">
            <div className="eligibility-summary">
              <div>
                <strong>Current Eligibility:</strong>{' '}
                <span
                  className={`status-pill ${eligibility.eligible ? 'pill-green' : 'pill-red'}`}
                  data-testid="eligibility-badge"
                >
                  {eligibility.eligible ? 'Eligible for New Engagements' : 'Ineligible / Blocked'}
                </span>
                <span className="muted-inline"> · Policy v{eligibility.policyVersion}</span>
              </div>
              {eligibility.reasons?.length > 0 && (
                <ul className="reason-list">
                  {eligibility.reasons.map((reason, i) => (
                    <li key={i}>{reason}</li>
                  ))}
                </ul>
              )}
            </div>

            <form onSubmit={handleAcceptEngagement} className="auth-form" style={{ marginTop: '14px' }}>
              <div className="two-col-grid">
                <InputField
                  id="eng-project-id"
                  label="Sample Project ID"
                  value={engagementForm.projectId}
                  onChange={(e) =>
                    setEngagementForm((p) => ({ ...p, projectId: e.target.value }))
                  }
                />
                <InputField
                  id="eng-project-title"
                  label="Project Title"
                  value={engagementForm.projectTitle}
                  onChange={(e) =>
                    setEngagementForm((p) => ({ ...p, projectTitle: e.target.value }))
                  }
                />
              </div>
              <Button type="submit" variant="primary" loading={engagementBusy}>
                Test / Accept New Project Engagement
              </Button>
            </form>

            {engagementResult && (
              <div
                className={`alert ${engagementResult.ok ? 'alert-success' : 'alert-danger'}`}
                style={{ marginTop: '12px' }}
                data-testid="engagement-result"
              >
                {engagementResult.ok ? (
                  <span>
                    ✅ Engagement <strong>{engagementResult.data.projectId}</strong> accepted at{' '}
                    {new Date(engagementResult.data.acceptedAt).toLocaleString()}.
                  </span>
                ) : (
                  <div>
                    <strong>🚫 Engagement Blocked:</strong> {engagementResult.error}
                  </div>
                )}
              </div>
            )}
          </Card>

          <Card className="dashboard-card" title="Credential Submission Revisions">
            {revisions.length === 0 ? (
              <p className="empty-inline">No credential revisions submitted yet.</p>
            ) : (
              <div className="admin-users-list">
                {revisions.map((rev) => (
                  <div key={rev.id} className="admin-user-row">
                    <div className="doc-title-row">
                      <strong>Revision #{rev.revisionNumber}</strong>
                      <span className="status-pill pill-blue">
                        {rev.decision || rev.statusAtSubmission}
                      </span>
                    </div>
                    <div className="admin-user-meta">
                      Submitted: {new Date(rev.submittedAt).toLocaleString()} · Documents:{' '}
                      {rev.documentSnapshots?.length || 0}
                      {rev.decisionReason ? ` · Reason: ${rev.decisionReason}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="dashboard-card" title="Verification Audit Trail">
            {history.length === 0 ? (
              <p className="empty-inline">No verification events recorded yet.</p>
            ) : (
              <div className="admin-users-list">
                {history.map((entry) => (
                  <div key={entry.id} className="admin-user-row">
                    <div className="doc-title-row">
                      <strong className="text-capitalize">{entry.action.replaceAll('_', ' ')}</strong>
                      <span className="admin-user-meta">
                        {new Date(entry.occurredAt).toLocaleString()} · Actor: {entry.actorRole}
                      </span>
                    </div>
                    {(entry.fromStatus || entry.toStatus || entry.reason || entry.notes) && (
                      <div className="admin-user-meta">
                        {entry.fromStatus && entry.toStatus
                          ? `${entry.fromStatus} → ${entry.toStatus}`
                          : ''}
                        {entry.reason ? ` · Reason: ${entry.reason}` : ''}
                        {entry.notes ? ` · ${entry.notes}` : ''}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 4: Notifications */}
      {activeTab === 'notifications' && (
        <Card className="dashboard-card" title="Verification & Renewal Notifications">
          {notifications.length === 0 ? (
            <div className="empty-state">
              <p>No notifications yet. You will be notified when your verification status changes or credentials approach expiry.</p>
            </div>
          ) : (
            <div className="admin-users-list">
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`admin-user-row ${notif.isRead ? '' : 'notif-unread'}`}
                >
                  <div className="doc-title-row">
                    <strong>{notif.title}</strong>
                    <span className={`status-pill ${notif.isRead ? 'pill-slate' : 'pill-blue'}`}>
                      {notif.isRead ? 'Read' : 'Unread'}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.9rem', color: '#374151' }}>{notif.message}</p>
                  <div className="doc-title-row">
                    <span className="admin-user-meta">
                      {new Date(notif.createdAt).toLocaleString()}
                    </span>
                    {!notif.isRead && (
                      <Button
                        type="button"
                        size="small"
                        variant="outline"
                        onClick={() => handleMarkNotificationRead(notif.id)}
                      >
                        Mark as Read
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <DocumentPreviewModal
        preview={previewDoc}
        onClose={closePreview}
        onDownload={
          previewDoc
            ? () =>
                handleDownloadDocument({
                  id: previewDoc.id,
                  originalFileName: previewDoc.fileName,
                })
            : undefined
        }
      />
    </div>
  );
}

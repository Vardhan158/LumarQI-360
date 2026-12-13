import { useEffect, useRef, useState } from 'react';
import { Card } from '../Card';
import { Button } from '../Button';
import { useAuth } from '../../context/AuthContext';
import { customerService } from '../../services/customerService';
import { CoOwnerAuthorizationPanel } from './CoOwnerAuthorizationPanel';
import { OWNERSHIP_TYPES_REQUIRING_COOWNERS } from '../../config/projectCategories';
import { OwnershipEvidenceUploadForm } from './OwnershipEvidenceUploadForm';
import { formatCustomerDate } from '../../utils/formatCustomerDate';
import { getOwnershipVerificationState } from '../../utils/projectWorkflowStatus';

export function RequirementsTab({ project, onApproveScope, onRefreshProject, onSubmitFeasibility, onNavigateDocuments }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [conditionText, setConditionText] = useState({});
  const [submissionFieldErrors, setSubmissionFieldErrors] = useState({});
  const [requirementFiles, setRequirementFiles] = useState([]);
  const [requirementCategory, setRequirementCategory] = useState('');
  const requirementFileInputRef = useRef(null);
  const [supportingUploadConfig, setSupportingUploadConfig] = useState(null);
  const [supportingUploadConfigLoading, setSupportingUploadConfigLoading] = useState(true);
  const [supportingUploadConfigError, setSupportingUploadConfigError] = useState('');

  useEffect(() => {
    let mounted = true;
    customerService.getOwnershipDocumentConfig().then((response) => {
      const config = response.data || {};
      if (!config.maxFileSizeBytes || !config.maxFilesPerUpload || !Array.isArray(config.extensions) || !config.extensions.length) {
        throw new Error('The server returned incomplete supporting-document upload requirements.');
      }
      if (mounted) {
        setSupportingUploadConfig(config);
        setSupportingUploadConfigError('');
      }
    }).catch((err) => {
      if (mounted) setSupportingUploadConfigError(err.message || 'Could not load supporting-document upload requirements.');
    }).finally(() => {
      if (mounted) setSupportingUploadConfigLoading(false);
    });
    return () => { mounted = false; };
  }, []);

  const handleApprove = async () => {
    setLoading(true);
    try {
      setError('');
      await onApproveScope(project._id);
    } catch (err) {
      setError(err.message || 'Scope approval could not be saved.');
    } finally {
      setLoading(false);
    }
  };

  if (!project) return null;

  const displayValue = (value) => {
    if (typeof value === 'string' && value.trim()) return value;
    if (typeof value === 'number' && Number.isFinite(value)) return value.toLocaleString();
    return 'Not provided';
  };
  const formatFileSize = (sizeBytes) => Number.isFinite(Number(sizeBytes))
    ? `${(Number(sizeBytes) / (1024 * 1024)).toFixed(2)} MB`
    : 'Size unavailable';
  const targetTimeline = typeof project.targetTimeline === 'string' && project.targetTimeline.trim()
    ? project.targetTimeline
    : project.expectedStartDate && project.expectedCompletionDate
      ? `${formatCustomerDate(project.expectedStartDate)} – ${formatCustomerDate(project.expectedCompletionDate)}`
      : project.expectedStartDate
        ? `From ${formatCustomerDate(project.expectedStartDate)}`
        : project.expectedCompletionDate
          ? `By ${formatCustomerDate(project.expectedCompletionDate)}`
          : 'Not provided';
  const readableStatus = (value) => ({ pending_review: 'Pending Review', under_review: 'Under Review', changes_requested: 'Changes Requested', in_progress: 'In Progress', conditionally_feasible: 'Conditionally Feasible', not_started: 'Not Started', active: 'Active' }[String(value || '').toLowerCase()] || String(value || '').replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase()) || 'Not provided');
  const formatCurrency = (amount, currency = 'INR') => new Intl.NumberFormat('en-IN', { style: 'currency', currency: /^[A-Z]{3}$/.test(currency) ? currency : 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(amount));
  const ownershipVerification = getOwnershipVerificationState(project);
  const ownershipStatus = readableStatus(project.ownershipVerificationStatus || (ownershipVerification.isVerified ? 'Verified' : 'Not Submitted'));
  const ownershipStatusBadgeClass = ownershipStatus === 'Verified'
    ? 'bg-emerald-100 text-emerald-800'
    : ownershipStatus.toLowerCase().includes('pending')
      ? 'bg-amber-100 text-amber-800'
      : ownershipStatus === 'Rejected'
        ? 'bg-red-100 text-red-800'
        : 'bg-slate-100 text-slate-700';
  const propertyEvidenceVerified = ownershipVerification.isVerified;
  const customerIdentityVerified = user?.isVerified === true;
  const scopeApproved = project.scopeApproved === true;
  const requirementsVersion = Number(project.requirementsVersion || 1);
  const submittedRequirementsVersion = Number(project.submittedRequirementsVersion || 0);
  const submissionStatus = String(project.submissionStatus || '').toLowerCase();
  const isInitialUnsubmittedDraft = project.status === 'draft' || submissionStatus === 'draft';
  const hasUnsubmittedRequirementsRevision = !isInitialUnsubmittedDraft
    && submittedRequirementsVersion > 0
    && requirementsVersion > submittedRequirementsVersion;
  const mandatoryCoOwners = OWNERSHIP_TYPES_REQUIRING_COOWNERS.includes(project.ownershipType);
  const coOwners = Array.isArray(project.coOwners) ? project.coOwners : [];
  const ownershipDocuments = Array.isArray(project.ownershipDocuments) ? project.ownershipDocuments : [];
  const coOwnerBlockers = mandatoryCoOwners
    ? (!coOwners.length ? ['At least one co-owner must be added.'] : coOwners.filter((owner) => { const evidence = ownershipDocuments.filter((document) => document.coOwnerId === owner.id && document.verificationStatus !== 'Superseded'); return owner.authorizationStatus !== 'Verified' || evidence.length === 0 || evidence.some((document) => document.verificationStatus !== 'Verified'); }).map((owner) => `${owner.fullName || 'A co-owner'} authorization is ${owner.authorizationStatus || 'Not Submitted'} or lacks verified consent evidence.`))
    : [];
  const feasibilityStatus = typeof project.feasibilityStatus === 'string' && project.feasibilityStatus.trim()
    ? project.feasibilityStatus.trim()
    : null;
  const amenities = Array.isArray(project.amenities)
    ? project.amenities.filter((amenity) => typeof amenity === 'string' && amenity.trim())
    : [];
  const roomRequirements = Array.isArray(project.roomRequirements) ? project.roomRequirements.filter((value) => typeof value === 'string' && value.trim()) : [];
  const materialPreferences = Array.isArray(project.materialPreferences) ? project.materialPreferences.filter((value) => typeof value === 'string' && value.trim()) : [];
  const feasibilityConditions = Array.isArray(project.feasibilityConditions) ? project.feasibilityConditions : [];
  const progressionHolds = Array.isArray(project.progressionHolds) ? project.progressionHolds : [];
  const projectRevisions = Array.isArray(project.projectDetailRevisionRequests) ? project.projectDetailRevisionRequests : [];
  const activeOwnershipDocs = ownershipDocuments.filter((doc) => !doc.coOwnerId && doc.verificationStatus !== 'Superseded');
  const hasBeenSubmitted = Boolean(project.submittedAt || submittedRequirementsVersion > 0 || ['submitted', 'under_review', 'reviewed', 'changes_requested'].includes(submissionStatus));
  const ownershipBlockerMsg = !activeOwnershipDocs.length
    ? 'Ownership evidence is Not Submitted. Submit required ownership documents and wait for authorized review.'
    : ['Pending Verification', 'Pending Review', 'Pending'].includes(ownershipStatus) || activeOwnershipDocs.some((doc) => ['Pending Verification', 'Pending Review', 'Pending'].includes(doc.verificationStatus))
    ? 'Ownership evidence submitted — awaiting authorized reviewer verification.'
    : `Ownership evidence is ${ownershipStatus}. Submit required ownership documents and wait for authorized review.`;

  const locallyDerivedProgressionBlockers = [
    ...(ownershipStatus !== 'Verified' ? [ownershipBlockerMsg] : []),
    ...coOwnerBlockers,
    ...(!['feasible', 'conditionally_feasible'].includes(feasibilityStatus) ? [`Feasibility review is ${feasibilityStatus || 'Not yet reviewed'}.`] : []),
    ...feasibilityConditions.filter((condition) => condition.status !== 'satisfied').map((condition) => `Feasibility condition: ${condition.text || 'Condition'} (${condition.status || 'open'}).`),
  ];
  const progressionBlockers = Array.isArray(project.progressionBlockers)
    ? project.progressionBlockers.map((blocker) => blocker?.message).filter((message) => typeof message === 'string' && message.trim())
    : locallyDerivedProgressionBlockers;
  const feasibilityDisplayLabel = !propertyEvidenceVerified && hasBeenSubmitted
    ? ownershipVerification.label
    : readableStatus(feasibilityStatus);
  const submitForReview = async () => { setLoading(true); setError(''); setSubmissionFieldErrors({}); try { await onSubmitFeasibility(project._id); } catch (err) { setError(err.message || 'Project brief could not be submitted.'); setSubmissionFieldErrors(err.fields || {}); } finally { setLoading(false); } };
  const saveConditionResponse = async (conditionId) => { setLoading(true); setError(''); try { await customerService.submitFeasibilityCondition(project._id, conditionId, conditionText[conditionId] || ''); await onRefreshProject(project._id); setConditionText((current) => ({ ...current, [conditionId]: '' })); } catch (err) { setError(err.message || 'Could not submit the condition response.'); } finally { setLoading(false); } };
  const uploadRequirementFiles = async () => {
    if (!supportingUploadConfig || supportingUploadConfigError) {
      setError('Supporting-document upload requirements are unavailable.');
      return;
    }
    if (requirementFiles.length > supportingUploadConfig.maxFilesPerUpload) {
      setError(`Select no more than ${supportingUploadConfig.maxFilesPerUpload} files per upload.`);
      return;
    }
    setLoading(true);
    setError('');
    try {
      await customerService.uploadRequirementDocuments(project._id, { files: requirementFiles, category: requirementCategory });
      setRequirementFiles([]);
      setRequirementCategory('');
      if (requirementFileInputRef.current) requirementFileInputRef.current.value = '';
      await onRefreshProject(project._id);
    } catch (err) {
      setError(err.message || 'Could not upload supporting documents.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900">Customer Onboarding & Project Scope</h2>
        <p className="text-sm text-slate-500 mt-1">
          Verify site ownership evidence, review architect feasibility brief and formally authorize versioned project scope.
        </p>
      </div>

      {hasUnsubmittedRequirementsRevision && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-amber-900 text-sm">
              New Requirements Version Draft (v{requirementsVersion})
            </span>
            <span className="px-2.5 py-0.5 bg-amber-100 text-amber-900 text-xs font-bold rounded-md uppercase tracking-wider">
              Resubmission Required
            </span>
          </div>
          <p className="text-xs text-amber-800 leading-relaxed">
            You updated project brief parameters creating version {requirementsVersion}. Version {submittedRequirementsVersion} is currently submitted for review. Resubmit to send updated parameters for Feasibility Review.
          </p>
          <Button variant="primary" size="small" loading={loading} onClick={submitForReview}>
            Submit Requirements Version {requirementsVersion} for Feasibility Review
          </Button>
        </div>
      )}

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {!hasUnsubmittedRequirementsRevision && (project.status === 'draft' || project.submissionStatus === 'changes_requested') && ['draft', 'changes_requested'].includes(project.submissionStatus || 'draft') && <Card title="Project Brief Submission">
        <p className="mb-3 text-sm text-slate-600">Complete the required description and objectives, submit ownership evidence, and add required co-owner records before requesting feasibility review.</p>
        {Object.keys(submissionFieldErrors).length > 0 && <ul className="mb-3 list-disc pl-5 text-sm text-red-700">{Object.entries(submissionFieldErrors).map(([field, message]) => <li key={field}><strong>{field}:</strong> {message}</li>)}</ul>}
        <Button variant="primary" loading={loading} onClick={submitForReview}>Submit Project Brief for Feasibility Review</Button>
      </Card>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Property & Identity Verification */}
        <Card title="Property & Identity Verification">
          <div className="divide-y divide-slate-100 text-sm">
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Property Title Deed:</span>
              <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${propertyEvidenceVerified ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                {ownershipStatus}
              </span>
            </div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Owner Identity:</span>
              <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${customerIdentityVerified ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                {customerIdentityVerified ? 'Verified' : 'Not yet verified'}
              </span>
            </div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Ownership Type:</span>
              <span className="text-slate-900 font-semibold">{displayValue(project.ownershipType)}</span>
            </div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Site Address:</span>
              <span className="text-slate-900 font-semibold">{displayValue(project.location)}</span>
            </div>
            <div className="flex justify-between items-center py-2.5"><span className="text-slate-500 font-medium">Property Type:</span><span className="text-slate-900 font-semibold">{displayValue(project.propertyType)}</span></div>
            <div className="flex justify-between items-center py-2.5"><span className="text-slate-500 font-medium">Intended Use:</span><span className="text-slate-900 font-semibold">{displayValue(project.intendedUse)}</span></div>
            <div className="flex justify-between items-center py-2.5"><span className="text-slate-500 font-medium">Plot Shape:</span><span className="text-slate-900 font-semibold">{displayValue(project.plotShape)}</span></div>
            <div className="flex justify-between items-center py-2.5"><span className="text-slate-500 font-medium">Plot Length:</span><span className="text-slate-900 font-semibold">{project.plotLength != null && Number.isFinite(Number(project.plotLength)) ? `${Number(project.plotLength).toLocaleString()} ${displayValue(project.dimensionUnit)}` : 'Not provided'}</span></div>
            <div className="flex justify-between items-center py-2.5"><span className="text-slate-500 font-medium">Plot Width:</span><span className="text-slate-900 font-semibold">{project.plotWidth != null && Number.isFinite(Number(project.plotWidth)) ? `${Number(project.plotWidth).toLocaleString()} ${displayValue(project.dimensionUnit)}` : 'Not provided'}</span></div>
            <div className="flex justify-between items-center py-2.5"><span className="text-slate-500 font-medium">Total Plot Area:</span><span className="text-slate-900 font-semibold">{project.totalPlotArea != null && Number.isFinite(Number(project.totalPlotArea)) ? `${Number(project.totalPlotArea).toLocaleString()} ${displayValue(project.areaUnit)}` : project.plotSizeSqFt != null && Number.isFinite(Number(project.plotSizeSqFt)) ? `${Number(project.plotSizeSqFt).toLocaleString()} Square Feet` : 'Not provided'}</span></div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Organization Membership:</span>
              <span className="text-slate-900 font-semibold">Not provided</span>
            </div>
          </div>
        </Card>

        {/* Scope & Feasibility */}
        <Card title="Project Brief & Scope Approval">
          <div className="divide-y divide-slate-100 text-sm mb-4">
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Scope Version:</span>
              <span className="text-slate-900 font-bold">{displayValue(project.scopeVersion)}</span>
            </div>
            <div className="flex justify-between items-center py-2.5"><span className="text-slate-500 font-medium">Submission Status:</span><span className="text-slate-900 font-semibold">{readableStatus(project.submissionStatus)}</span></div>
            {project.submittedAt && <div className="flex justify-between items-center py-2.5"><span className="text-slate-500 font-medium">Submitted At:</span><span className="text-slate-900 font-semibold">{new Date(project.submittedAt).toLocaleString()}</span></div>}
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Feasibility Status:</span>
              <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                !propertyEvidenceVerified && hasBeenSubmitted
                  ? ownershipVerification.isPending ? 'bg-amber-100 text-amber-800 border border-amber-200' : 'bg-red-100 text-red-800 border border-red-200'
                  : feasibilityStatus?.toLowerCase() === 'passed'
                  ? 'bg-emerald-100 text-emerald-800'
                  : feasibilityStatus?.toLowerCase() === 'failed'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-slate-100 text-slate-600'
              }`}>
                {feasibilityDisplayLabel}
              </span>
            </div>
            <div className="py-2.5"><span className="text-slate-500 font-medium">Reviewer Observations:</span><p className="mt-1 whitespace-pre-wrap text-slate-900">{displayValue(project.feasibilityRemarks)}</p></div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Budget Cap:</span>
              <span className="text-slate-900 font-bold">{project.totalBudget != null && Number.isFinite(Number(project.totalBudget)) ? formatCurrency(project.totalBudget, project.currency || 'INR') : 'Not provided'}</span>
            </div>
            <div className="flex justify-between items-center py-2.5">
              <span className="text-slate-500 font-medium">Approval Status:</span>
              <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                scopeApproved
                  ? 'bg-emerald-100 text-emerald-800'
                  : progressionBlockers.length > 0
                  ? 'bg-red-50 text-red-700 border border-red-200 font-bold'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                {scopeApproved
                  ? 'Approved'
                  : progressionBlockers.length > 0
                  ? 'Blocked · Prerequisites Unresolved'
                  : 'Ready for Owner Sign-Off'}
              </span>
            </div>
          </div>

          {!scopeApproved ? (
            <div className="space-y-2">
              <Button variant="primary" loading={loading} disabled={progressionBlockers.length > 0 || !['draft', 'active'].includes(String(project.status || '').toLowerCase())} onClick={handleApprove} fullWidth>
                ✓ Formally Approve Scope Version ({project.scopeVersion})
              </Button>
              {progressionBlockers.length > 0 && (
                <p className="text-[11px] text-red-700 font-medium text-center">
                  Scope approval is disabled until all mandatory prerequisite holds above are resolved.
                </p>
              )}
            </div>
          ) : (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-lg">
              ✓ Scope Version {project.scopeVersion} is locked and baseline approved for engineering.
            </div>
          )}
          {!scopeApproved && progressionBlockers.length > 0 && <><ul className="mt-3 list-disc pl-5 text-xs text-amber-800">{progressionBlockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>{progressionBlockers.some((blocker) => blocker.startsWith('Ownership evidence')) && <Button className="mt-3" variant="outline" onClick={onNavigateDocuments}>Open ownership documents</Button>}</>}
        </Card>
      </div>

      {/* Brief Document Viewer */}
      <Card title="Project Brief Specification Summary">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg text-sm text-slate-700">
          <div className="sm:col-span-2"><strong className="block text-slate-900">Project Description:</strong>{displayValue(project.projectDescription)}</div>
          <div className="sm:col-span-2"><strong className="block text-slate-900">Project Objectives:</strong>{displayValue(project.projectObjectives)}</div>
          <div><strong className="block text-slate-900">Number of Floors:</strong>{displayValue(project.numberOfFloors)}</div>
          <div><strong className="block text-slate-900">Expected Start:</strong>{formatCustomerDate(project.expectedStartDate)}</div>
          <div><strong className="block text-slate-900">Expected Completion:</strong>{formatCustomerDate(project.expectedCompletionDate)}</div>
          <div><strong className="block text-slate-900">Estimated Duration:</strong>{project.estimatedDurationDays != null ? `${project.estimatedDurationDays} calendar days` : 'Not provided'}</div>
          <div>
            <strong className="block text-slate-900">Architecture Theme:</strong>
            {displayValue(project.architectureTheme)}
          </div>
          <div><strong className="block text-slate-900">Architectural Preferences:</strong>{displayValue(project.architecturalPreferences)}</div>
          <div>
            <strong className="block text-slate-900">Structural Requirements:</strong>
            {displayValue(project.structuralRequirements)}
          </div>
          <div><strong className="block text-slate-900">Room & Space Requirements:</strong>{roomRequirements.length ? roomRequirements.join(', ') : 'Not provided'}</div>
          <div><strong className="block text-slate-900">Material Preferences:</strong>{materialPreferences.length ? materialPreferences.join(', ') : 'Not provided'}</div>
          <div>
            <strong className="block text-slate-900">Key Amenities:</strong>
            {amenities.length ? amenities.join(', ') : 'Not provided'}
          </div>
          <div><strong className="block text-slate-900">Interior Design Requirements:</strong>{displayValue(project.interiorDesignRequirements)}</div>
          <div><strong className="block text-slate-900">Accessibility Requirements:</strong>{displayValue(project.accessibilityRequirements)}</div>
          <div className="sm:col-span-2"><strong className="block text-slate-900">Additional Notes:</strong>{displayValue(project.additionalRequirementsNotes)}</div>
          <div>
            <strong className="block text-slate-900">Target Timeline:</strong>
            {targetTimeline}
          </div>
        </div>
      </Card>
      <Card title="Requirements Version History">
        <p className="mb-2 text-sm font-semibold text-slate-700">Current requirements version: {project.requirementsVersion ?? 'Not available'} · submitted version: {project.submittedRequirementsVersion ?? 'Not submitted'}</p>
        {!Array.isArray(project.requirementsHistory) || project.requirementsHistory.length === 0 ? <p className="text-sm text-slate-500">No saved requirement revisions are available.</p> : <div className="space-y-2">{[...project.requirementsHistory].sort((a, b) => Number(b.version || 0) - Number(a.version || 0)).map((entry, index) => <details key={`${entry.version}-${entry.timestamp || index}`} className="rounded border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">Version {entry.version ?? 'Unavailable'} · {String(entry.action || 'Saved update').replaceAll('_', ' ')} · {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : 'Date unavailable'}</summary><pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap text-xs text-slate-600">{JSON.stringify(entry.value || entry.previousValue || {}, null, 2)}</pre></details>)}</div>}
      </Card>
      <Card title="Versioned Scope History">
        {!Array.isArray(project.scopeVersions) || project.scopeVersions.length === 0 ? <p className="text-sm text-slate-500">No authorized scope versions have been recorded.</p> : <div className="space-y-2">{[...project.scopeVersions].sort((a, b) => String(b.approvedAt || b.requestedAt || '').localeCompare(String(a.approvedAt || a.requestedAt || ''))).map((scope, index) => <details key={`${scope.scopeVersion}-${scope.id || index}`} className="rounded border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">Scope {scope.scopeVersion || 'Unavailable'} · {scope.status || 'Status unavailable'} · {scope.approvedAt ? new Date(scope.approvedAt).toLocaleString() : scope.requestedAt ? new Date(scope.requestedAt).toLocaleString() : 'Date unavailable'}</summary><div className="mt-2 text-xs text-slate-600"><p>Feasibility: {scope.feasibilityStatus || 'Not recorded'}</p><p>Ownership verification: {scope.ownershipVerificationStatus || 'Not recorded'}</p><pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(scope.brief || scope.changes || {}, null, 2)}</pre></div></details>)}</div>}
      </Card>
      {projectRevisions.length > 0 && <Card title="Project Revision Requests"><div className="space-y-3">{[...projectRevisions].sort((a, b) => new Date(b.requestedAt || 0) - new Date(a.requestedAt || 0)).map((revision) => <details key={revision.id} className="rounded border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">Revision {revision.id || 'ID unavailable'} · {revision.status || 'Status unavailable'} · {revision.requestedAt ? new Date(revision.requestedAt).toLocaleString() : 'Date unavailable'}</summary><p className="mt-2 text-sm">Reason: {revision.reason || 'Not provided'}</p><p className="mt-1 text-sm">Expected impact: {revision.impact || 'Not provided'}</p>{revision.reviewRemarks && <p className="mt-1 text-sm text-amber-800">Reviewer remarks: {revision.reviewRemarks}</p>}<pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(revision.changes || {}, null, 2)}</pre></details>)}</div></Card>}
      <Card title="Project Requirement Documents">
        <p className="mb-3 text-sm text-slate-600">Supporting documents are stored privately with the saved project requirements. They do not imply approval or verification.</p>
        {!Array.isArray(project.projectRequirementDocuments) || project.projectRequirementDocuments.length === 0 ? <p className="mb-3 text-sm text-slate-500">No supporting documents have been saved.</p> : <div className="mb-3 space-y-2">{project.projectRequirementDocuments.map((document) => <div key={document.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 p-3 text-sm"><span>{document.category || 'Not categorized'} · {document.filename || 'Filename unavailable'} · {formatFileSize(document.sizeBytes)} · v{document.version || '—'}</span><Button variant="outline" size="small" onClick={async () => { try { await customerService.downloadRequirementDocument(project._id, document.id, { filename: document.filename }); } catch (err) { setError(err.message || 'Could not download the document.'); } }}>Download</Button></div>)}</div>}
        {!scopeApproved && <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
          <div className="flex flex-wrap items-end gap-4">
            <label className="min-w-44 text-sm font-semibold text-slate-700">Category<select value={requirementCategory} onChange={(event) => setRequirementCategory(event.target.value)} className="mt-2 block h-12 w-full rounded-xl border border-slate-300 bg-white px-4"><option value="">Select category</option>{['Architecture', 'Structural', 'Amenities', 'Timeline', 'Other'].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
            <label className="min-w-48 flex-1 text-sm font-semibold text-slate-700">Files<input ref={requirementFileInputRef} className="mt-2 block min-h-12 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm" type="file" multiple accept={supportingUploadConfig?.extensions?.join(',')} disabled={supportingUploadConfigLoading || Boolean(supportingUploadConfigError)} onChange={(event) => setRequirementFiles(Array.from(event.target.files || []))} /></label>
            <Button variant="primary" loading={loading} disabled={!requirementFiles.length || !requirementCategory || supportingUploadConfigLoading || Boolean(supportingUploadConfigError)} className="px-6" onClick={uploadRequirementFiles}>Upload Supporting Documents</Button>
          </div>
          {supportingUploadConfigLoading
            ? <p className="mt-3 text-xs text-slate-500">Loading upload restrictions from the server…</p>
            : supportingUploadConfigError
              ? <p role="alert" className="mt-3 text-xs text-red-700">{supportingUploadConfigError}</p>
              : <p className="mt-3 text-xs leading-relaxed text-slate-600">Accepted formats: {supportingUploadConfig.extensions.join(', ')} · Maximum {(supportingUploadConfig.maxFileSizeBytes / (1024 * 1024)).toFixed(2)} MB per file · Up to {supportingUploadConfig.maxFilesPerUpload} files per upload.</p>}
        </div>}
      </Card>
      <Card title="Ownership Evidence">
        <p className="mb-3 text-sm">Verification status: <span className={`rounded px-2 py-1 text-xs font-semibold ${ownershipStatusBadgeClass}`}>{ownershipStatus}</span></p>
        <OwnershipEvidenceUploadForm project={project} onRefreshProject={onRefreshProject} compact />
        {!Array.isArray(project.ownershipDocuments) || project.ownershipDocuments.length === 0 ? <p className="text-sm text-slate-500">No ownership documents submitted.</p> : <div className="space-y-2">{project.ownershipDocuments.map((doc) => <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 p-3 text-sm"><div><span className="font-semibold">{doc.documentType}</span> · {doc.filename} · v{doc.version}<div className="text-xs text-slate-500">{doc.verificationStatus}{doc.reviewerRemarks ? ` · Reviewer: ${doc.reviewerRemarks}` : ''}</div></div><div className="flex gap-2"><Button size="small" variant="outline" onClick={async () => { try { await customerService.downloadOwnershipDocument(project._id, doc.id, { view: true, filename: doc.filename }); } catch (err) { window.alert(err.message || 'Could not view ownership evidence'); } }}>View</Button><Button size="small" variant="outline" onClick={async () => { try { await customerService.downloadOwnershipDocument(project._id, doc.id, { filename: doc.filename }); } catch (err) { window.alert(err.message || 'Could not download ownership evidence'); } }}>Download</Button></div></div>)}</div>}
        <p className="mt-3 text-xs text-slate-500">Uploading evidence submits it for review; it does not establish legal ownership by itself.</p>
      </Card>
      {feasibilityConditions.length > 0 && <Card title="Feasibility Conditions">
        <div className="space-y-3">{feasibilityConditions.map((condition) => <div key={condition.id} className="rounded-lg border border-slate-200 p-3">
          <p className="font-semibold text-slate-900">{condition.text || 'Condition'} <span className="ml-2 text-xs font-medium text-slate-500">{condition.status || 'open'}</span></p>
          {condition.response && <p className="mt-1 text-sm text-slate-600">Submitted response: {condition.response}</p>}
          {condition.remarks && <p className="mt-1 text-sm text-amber-800">Reviewer remarks: {condition.remarks}</p>}
          {['open', 'rejected'].includes(condition.status) && <div className="mt-2 flex flex-wrap gap-2"><textarea aria-label="Condition response" value={conditionText[condition.id] || ''} onChange={(event) => setConditionText((current) => ({ ...current, [condition.id]: event.target.value }))} className="min-w-0 flex-1 rounded border border-slate-300 p-2 text-sm" placeholder="Describe the response or evidence" /><Button variant="outline" loading={loading} onClick={() => saveConditionResponse(condition.id)}>Submit Response</Button></div>}
        </div>)}</div>
      </Card>}
      {progressionHolds.length > 0 && <Card title="Project Readiness History"><div className="space-y-3">{[...progressionHolds].sort((a, b) => new Date(b.placedAt || 0) - new Date(a.placedAt || 0)).map((hold) => <div key={hold.id} className="rounded-lg border border-slate-200 p-4 text-sm"><div className="flex flex-wrap items-start gap-x-3 gap-y-2"><span className={`inline-flex shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${hold.status === 'active' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>{readableStatus(hold.status || 'Status unavailable')}</span><span className="min-w-0 flex-1 leading-6 text-slate-800">{hold.reason || 'Readiness details unavailable'}</span></div><div className="mt-2 text-xs text-slate-500">{hold.status === 'active' ? `Placed ${hold.placedAt ? new Date(hold.placedAt).toLocaleString() : 'at an unavailable time'}` : `Released ${hold.releasedAt ? new Date(hold.releasedAt).toLocaleString() : 'at an unavailable time'}`}</div></div>)}</div></Card>}
      {coOwnerBlockers.length > 0 && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
        <strong>Scope approval is blocked.</strong> {coOwnerBlockers.join(' ')}
      </div>}
      <CoOwnerAuthorizationPanel project={project} onRefreshProject={onRefreshProject} />
    </div>
  );
}

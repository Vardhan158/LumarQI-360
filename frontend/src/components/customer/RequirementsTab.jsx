import { useEffect, useRef, useState } from 'react';
import { Card } from '../Card';
import { Button } from '../Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { customerService } from '../../services/customerService';
import { CoOwnerAuthorizationPanel } from './CoOwnerAuthorizationPanel';
import { OWNERSHIP_TYPES_REQUIRING_COOWNERS } from '../../config/projectCategories';
import { OwnershipEvidenceUploadForm } from './OwnershipEvidenceUploadForm';
import { formatCustomerDate } from '../../utils/formatCustomerDate';
import { getOwnershipVerificationState } from '../../utils/projectWorkflowStatus';
import { ChevronDown } from 'lucide-react';

const requirementHistorySections = [
  {
    title: 'Project Information',
    fields: [
      ['name', 'Project Name'], ['category', 'Project Category'], ['existingConstructionDetails', 'Existing Construction Details'],
      ['propertyType', 'Property Type'], ['intendedUse', 'Intended Use'], ['ownershipType', 'Ownership Type'],
    ],
  },
  {
    title: 'Property Details',
    fields: [
      ['address', 'Site Address'], ['plotShape', 'Plot Shape'], ['plotLength', 'Plot Length'], ['plotWidth', 'Plot Width'],
      ['totalPlotArea', 'Total Plot Area'], ['dimensionUnit', 'Measurement Unit'], ['areaUnit', 'Area Unit'],
    ],
  },
  {
    title: 'Budget & Timeline',
    fields: [
      ['totalBudget', 'Budget Cap'], ['currency', 'Budget Currency'], ['expectedStartDate', 'Expected Start'], ['expectedCompletionDate', 'Expected Completion'],
      ['estimatedDurationDays', 'Estimated Duration'], ['targetTimeline', 'Target Timeline'],
    ],
  },
  {
    title: 'Project Requirements',
    fields: [
      ['projectDescription', 'Project Description'], ['projectObjectives', 'Project Objectives'], ['numberOfFloors', 'Number of Floors'],
      ['architectureTheme', 'Architecture Theme'], ['architecturalPreferences', 'Architectural Preferences'],
      ['structuralRequirements', 'Structural Requirements'], ['roomRequirements', 'Room & Space Requirements'],
      ['materialPreferences', 'Material Preferences'], ['amenities', 'Key Amenities'],
      ['interiorDesignRequirements', 'Interior Design Requirements'], ['accessibilityRequirements', 'Accessibility Requirements'],
      ['additionalRequirementsNotes', 'Additional Notes'],
    ],
  },
  { title: 'Supporting Documents', fields: [['projectRequirementDocuments', 'Supporting Documents']] },
];

const requirementHistoryEvents = {
  draft_updated: 'Draft Updated',
  brief_updated: 'Project Brief Updated',
  submitted_for_feasibility: 'Submitted for Feasibility Review',
  supporting_document_added: 'Supporting Document Added',
  approved_revision: 'Approved Revision Recorded',
};

function getRequirementHistoryPreviousSnapshot(entry, history) {
  const explicitPrevious = entry.previousValue && typeof entry.previousValue === 'object' && !Array.isArray(entry.previousValue)
    ? entry.previousValue
    : null;
  const priorVersion = Number(entry.version) - 1;
  if (!Number.isFinite(priorVersion) || priorVersion < 1) return explicitPrevious;
  const priorEntries = history
    .filter((candidate) => Number(candidate.version) === priorVersion && candidate.value && typeof candidate.value === 'object' && !Array.isArray(candidate.value))
    .sort((left, right) => Date.parse(right.timestamp || 0) - Date.parse(left.timestamp || 0));
  return explicitPrevious || priorEntries[0]?.value
    ? { ...(priorEntries[0]?.value || {}), ...(explicitPrevious || {}) }
    : null;
}

function formatRequirementHistoryValue(field, value, snapshot) {
  if (field === 'address' && value === undefined && snapshot.location) return String(snapshot.location);
  if (field === 'totalPlotArea' && value === undefined && snapshot.plotSizeSqFt != null) {
    return `${Number(snapshot.plotSizeSqFt).toLocaleString('en-IN')} Square Feet`;
  }
  if (value === undefined) return 'Not recorded';
  if (value === null || value === '') return 'Not provided';
  if (field === 'address' && typeof value === 'object' && !Array.isArray(value)) {
    const parts = ['addressLine1', 'addressLine2', 'city', 'stateProvince', 'postalCode', 'country']
      .map((key) => value[key]).filter((part) => typeof part === 'string' && part.trim());
    return parts.length ? parts.join(', ') : 'Not provided';
  }
  if (field === 'projectRequirementDocuments' && Array.isArray(value)) {
    if (!value.length) return 'No supporting documents recorded';
    return value.map((document) => {
      const details = [document.filename, document.category, document.version != null ? `Version ${document.version}` : null]
        .filter((part) => typeof part === 'string' && part.trim());
      if (document.sizeBytes != null && Number.isFinite(Number(document.sizeBytes))) details.push(`${(Number(document.sizeBytes) / (1024 * 1024)).toFixed(2)} MB`);
      return details.length ? details.join(' · ') : 'Document details not recorded';
    }).join('; ');
  }
  if (['expectedStartDate', 'expectedCompletionDate'].includes(field)) return formatCustomerDate(value);
  if (field === 'totalBudget' && Number.isFinite(Number(value))) {
    const currency = typeof snapshot.currency === 'string' && /^[A-Z]{3}$/.test(snapshot.currency) ? snapshot.currency : null;
    if (!currency) return `${Number(value).toLocaleString('en-IN')} · Currency not recorded`;
    try {
      return new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value));
    } catch {
      return `${Number(value).toLocaleString('en-IN')} · Currency not recorded`;
    }
  }
  if (field === 'estimatedDurationDays' && Number.isFinite(Number(value))) return `${Number(value).toLocaleString('en-IN')} calendar days`;
  if (['plotLength', 'plotWidth'].includes(field) && Number.isFinite(Number(value))) {
    return `${Number(value).toLocaleString('en-IN')}${snapshot.dimensionUnit ? ` ${snapshot.dimensionUnit}` : ' · Unit not recorded'}`;
  }
  if (field === 'totalPlotArea' && Number.isFinite(Number(value))) {
    return `${Number(value).toLocaleString('en-IN')}${snapshot.areaUnit ? ` ${snapshot.areaUnit}` : ' · Unit not recorded'}`;
  }
  if (field === 'plotSizeSqFt' && Number.isFinite(Number(value))) return `${Number(value).toLocaleString('en-IN')} Square Feet`;
  if (Array.isArray(value)) return value.length ? value.filter(Boolean).join(', ') : 'Not provided';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return 'Details not available';
  if (['category', 'propertyType', 'intendedUse', 'ownershipType', 'plotShape', 'currency', 'dimensionUnit', 'areaUnit'].includes(field)) {
    return String(value).replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase());
  }
  return String(value);
}

function isSameHistoryValue(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function readableRequirementHistoryEvent(action) {
  if (typeof action !== 'string' || !action.trim()) return 'Saved Update';
  return requirementHistoryEvents[action] || action.replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

function readableRequirementHistoryRole(role) {
  const labels = {
    client: 'Customer / Property Owner',
    admin: 'Administrator',
    architect: 'Architect',
    contractor: 'Contractor',
    quality_inspector: 'Quality Inspector',
    government_assistant: 'Government Representative',
  };
  return labels[role] || (typeof role === 'string' && role.trim()
    ? role.replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase())
    : '');
}

function getRequirementHistoryFieldValue(snapshot, field) {
  if (field === 'address') return snapshot.address ?? snapshot.location;
  if (field === 'totalPlotArea') return snapshot.totalPlotArea ?? snapshot.plotSizeSqFt;
  return snapshot[field];
}

function hasRequirementHistoryField(snapshot, field) {
  if (field === 'address') return Object.hasOwn(snapshot, 'address') || Object.hasOwn(snapshot, 'location');
  if (field === 'totalPlotArea') return Object.hasOwn(snapshot, 'totalPlotArea') || Object.hasOwn(snapshot, 'plotSizeSqFt');
  return Object.hasOwn(snapshot, field);
}

function RequirementHistorySnapshot({ entry, previousSnapshot }) {
  const snapshot = entry.value && typeof entry.value === 'object' && !Array.isArray(entry.value) ? entry.value : null;
  if (!snapshot) return <p className="mt-3 text-sm text-slate-500">No project snapshot was recorded for this event.</p>;

  return <div className="mt-4 space-y-5">
    {previousSnapshot && <p className="text-xs text-slate-500">Changes show previous and updated values only where both saved snapshots contain that field.</p>}
    {requirementHistorySections.map((section) => (
      <section key={section.title} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h4 className="mb-3 text-sm font-bold text-slate-900">{section.title}</h4>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-2">
          {section.fields.map(([field, label]) => {
            if (field === 'dimensionUnit' && !snapshot.plotLength && !snapshot.plotWidth) return null;
            if (field === 'areaUnit' && snapshot.totalPlotArea == null && snapshot.plotSizeSqFt == null) return null;
            const currentValue = getRequirementHistoryFieldValue(snapshot, field);
            const previousValue = previousSnapshot ? getRequirementHistoryFieldValue(previousSnapshot, field) : undefined;
            const hasComparison = previousSnapshot
              && hasRequirementHistoryField(snapshot, field)
              && hasRequirementHistoryField(previousSnapshot, field)
              && !isSameHistoryValue(previousValue, currentValue);
            const formatField = field === 'totalPlotArea' && snapshot.totalPlotArea == null && snapshot.plotSizeSqFt != null ? 'plotSizeSqFt' : field;
            const previousFormatField = field === 'totalPlotArea' && previousSnapshot?.totalPlotArea == null && previousSnapshot?.plotSizeSqFt != null ? 'plotSizeSqFt' : field;
            return <div key={field} className="min-w-0">
              <dt className="text-xs font-semibold text-slate-600">{label}</dt>
              <dd className="mt-1 break-words text-sm text-slate-900">
                {hasComparison ? <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <p className="rounded-md bg-white p-2"><span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">Previous</span>{formatRequirementHistoryValue(previousFormatField, previousValue, previousSnapshot)}</p>
                  <p className="rounded-md bg-white p-2"><span className="block text-[10px] font-semibold uppercase tracking-wide text-blue-700">Updated</span>{formatRequirementHistoryValue(formatField, currentValue, snapshot)}</p>
                </div> : formatRequirementHistoryValue(formatField, currentValue, snapshot)}
              </dd>
            </div>;
          })}
        </dl>
      </section>
    ))}
  </div>;
}

export function RequirementsTab({ project, onApproveScope, onRefreshProject, onSubmitFeasibility, onNavigateDocuments }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [submittingConditionId, setSubmittingConditionId] = useState(null);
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
      await onApproveScope(project._id);
      addToast({ type: 'success', message: 'Project scope authorized and approved successfully.' });
    } catch (err) {
      addToast({ type: 'error', message: err.message || 'Scope approval could not be saved.' });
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
  const requirementsHistory = Array.isArray(project.requirementsHistory)
    ? [...project.requirementsHistory].sort((left, right) => Number(right.version || 0) - Number(left.version || 0) || (Date.parse(right.timestamp || '') || 0) - (Date.parse(left.timestamp || '') || 0))
    : [];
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

  const submitForReview = async () => {
    setLoading(true);
    setSubmissionFieldErrors({});
    try {
      await onSubmitFeasibility(project._id);
      addToast({ type: 'success', message: 'Project brief submitted for feasibility review successfully.' });
    } catch (err) {
      addToast({ type: 'error', message: err.message || 'Project brief could not be submitted.' });
      setSubmissionFieldErrors(err.fields || {});
    } finally {
      setLoading(false);
    }
  };

  const saveConditionResponse = async (conditionId) => {
    const text = conditionText[conditionId] || '';
    if (!text.trim()) {
      addToast({ type: 'error', message: 'Please enter a response for the feasibility condition.' });
      return;
    }
    setSubmittingConditionId(conditionId);
    try {
      await customerService.submitFeasibilityCondition(project._id, conditionId, text);
      addToast({ type: 'success', message: 'Feasibility condition response submitted successfully.' });
      await onRefreshProject(project._id);
      setConditionText((current) => ({ ...current, [conditionId]: '' }));
    } catch (err) {
      addToast({ type: 'error', message: err.message || 'Could not submit the condition response.' });
    } finally {
      setSubmittingConditionId(null);
    }
  };

  const uploadRequirementFiles = async () => {
    if (!supportingUploadConfig || supportingUploadConfigError) {
      addToast({ type: 'error', message: 'Supporting-document upload requirements are unavailable.' });
      return;
    }
    if (requirementFiles.length > supportingUploadConfig.maxFilesPerUpload) {
      addToast({ type: 'error', message: `Select no more than ${supportingUploadConfig.maxFilesPerUpload} files per upload.` });
      return;
    }
    setLoading(true);
    try {
      await customerService.uploadRequirementDocuments(project._id, { files: requirementFiles, category: requirementCategory });
      addToast({ type: 'success', message: 'Supporting documents uploaded successfully.' });
      setRequirementFiles([]);
      setRequirementCategory('');
      if (requirementFileInputRef.current) requirementFileInputRef.current.value = '';
      await onRefreshProject(project._id);
    } catch (err) {
      addToast({ type: 'error', message: err.message || 'Could not upload supporting documents.' });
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
        {requirementsHistory.length === 0
          ? <p className="text-sm text-slate-500">No saved requirement revisions are available.</p>
          : <div className="space-y-3">{requirementsHistory.map((entry, index) => {
            const previousSnapshot = getRequirementHistoryPreviousSnapshot(entry, requirementsHistory);
            const actorName = typeof entry.actorName === 'string' && entry.actorName.trim() ? entry.actorName.trim() : 'User unavailable';
            const actorRole = readableRequirementHistoryRole(entry.actorRole);
            const timestamp = entry.timestamp ? new Date(entry.timestamp) : null;
            const timestampLabel = timestamp && !Number.isNaN(timestamp.getTime())
              ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(timestamp)
              : 'Timestamp unavailable';
            return <details key={`${entry.version}-${entry.action || 'update'}-${entry.timestamp || index}`} open={index === 0} className="group rounded-xl border border-slate-200 p-4 open:bg-white">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="shrink-0 rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-bold text-blue-800">v{entry.version ?? 'Unavailable'}</span>
                  <span className="min-w-0 text-sm font-bold text-slate-900">{readableRequirementHistoryEvent(entry.action)}</span>
                </div>
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 pl-0 text-xs text-slate-500 sm:pl-[3.25rem]">
                <span>{timestampLabel}</span>
                <span>Recorded by <span className="font-medium text-slate-700">{actorName}</span>{actorRole ? ` · ${actorRole}` : ''}</span>
              </div>
              <RequirementHistorySnapshot entry={entry} previousSnapshot={previousSnapshot} />
            </details>;
          })}</div>}
      </Card>
      <Card title="Versioned Scope History">
        {!Array.isArray(project.scopeVersions) || project.scopeVersions.length === 0 ? <p className="text-sm text-slate-500">No authorized scope versions have been recorded.</p> : <div className="space-y-2">{[...project.scopeVersions].sort((a, b) => String(b.approvedAt || b.requestedAt || '').localeCompare(String(a.approvedAt || a.requestedAt || ''))).map((scope, index) => <details key={`${scope.scopeVersion}-${scope.id || index}`} className="rounded border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">Scope {scope.scopeVersion || 'Unavailable'} · {scope.status || 'Status unavailable'} · {scope.approvedAt ? new Date(scope.approvedAt).toLocaleString() : scope.requestedAt ? new Date(scope.requestedAt).toLocaleString() : 'Date unavailable'}</summary><div className="mt-2 text-xs text-slate-600"><p>Feasibility: {scope.feasibilityStatus || 'Not recorded'}</p><p>Ownership verification: {scope.ownershipVerificationStatus || 'Not recorded'}</p><pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(scope.brief || scope.changes || {}, null, 2)}</pre></div></details>)}</div>}
      </Card>
      {projectRevisions.length > 0 && <Card title="Project Revision Requests"><div className="space-y-3">{[...projectRevisions].sort((a, b) => new Date(b.requestedAt || 0) - new Date(a.requestedAt || 0)).map((revision) => <details key={revision.id} className="rounded border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">Revision {revision.id || 'ID unavailable'} · {revision.status || 'Status unavailable'} · {revision.requestedAt ? new Date(revision.requestedAt).toLocaleString() : 'Date unavailable'}</summary><p className="mt-2 text-sm">Reason: {revision.reason || 'Not provided'}</p><p className="mt-1 text-sm">Expected impact: {revision.impact || 'Not provided'}</p>{revision.reviewRemarks && <p className="mt-1 text-sm text-amber-800">Reviewer remarks: {revision.reviewRemarks}</p>}<pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(revision.changes || {}, null, 2)}</pre></details>)}</div></Card>}
      <Card title="Project Requirement Documents">
        <p className="mb-3 text-sm text-slate-600">Supporting documents are stored privately with the saved project requirements. They do not imply approval or verification.</p>
        {!Array.isArray(project.projectRequirementDocuments) || project.projectRequirementDocuments.length === 0 ? <p className="mb-3 text-sm text-slate-500">No supporting documents have been saved.</p> : <div className="mb-3 space-y-2">{project.projectRequirementDocuments.map((document) => <div key={document.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 p-3 text-sm"><span>{document.category || 'Not categorized'} · {document.filename || 'Filename unavailable'} · {formatFileSize(document.sizeBytes)} · v{document.version || '—'}</span><Button variant="outline" size="small" onClick={async () => { try { await customerService.downloadRequirementDocument(project._id, document.id, { filename: document.filename }); } catch (err) { addToast({ type: 'error', message: err.message || 'Could not download the document.' }); } }}>Download</Button></div>)}</div>}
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
        {!Array.isArray(project.ownershipDocuments) || project.ownershipDocuments.length === 0 ? <p className="text-sm text-slate-500">No ownership documents submitted.</p> : <div className="space-y-2">{project.ownershipDocuments.map((doc) => <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 p-3 text-sm"><div><span className="font-semibold">{doc.documentType}</span> · {doc.filename} · v{doc.version}<div className="text-xs text-slate-500">{doc.verificationStatus}{doc.reviewerRemarks ? ` · Reviewer: ${doc.reviewerRemarks}` : ''}</div></div><div className="flex gap-2"><Button size="small" variant="outline" onClick={async () => { try { await customerService.downloadOwnershipDocument(project._id, doc.id, { view: true, filename: doc.filename }); } catch (err) { addToast({ type: 'error', message: err.message || 'Could not view ownership evidence' }); } }}>View</Button><Button size="small" variant="outline" onClick={async () => { try { await customerService.downloadOwnershipDocument(project._id, doc.id, { filename: doc.filename }); } catch (err) { addToast({ type: 'error', message: err.message || 'Could not download ownership evidence' }); } }}>Download</Button></div></div>)}</div>}
        <p className="mt-3 text-xs text-slate-500">Uploading evidence submits it for review; it does not establish legal ownership by itself.</p>
      </Card>
      {feasibilityConditions.length > 0 && <Card title="Feasibility Conditions">
        <div className="space-y-3">{feasibilityConditions.map((condition) => <div key={condition.id} className="rounded-lg border border-slate-200 p-3.5 space-y-2">
          <p className="font-semibold text-slate-900 flex flex-wrap items-center gap-2">
            <span>{condition.text || 'Condition'}</span>
            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
              (condition.status || '').toLowerCase() === 'pending_verification'
                ? 'bg-amber-100 text-amber-800'
                : (condition.status || '').toLowerCase() === 'open'
                ? 'bg-blue-100 text-blue-800'
                : (condition.status || '').toLowerCase() === 'satisfied'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-slate-100 text-slate-700'
            }`}>
              {(condition.status || '').replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) || 'Open'}
            </span>
          </p>
          {condition.response && <p className="mt-1 text-sm text-slate-600">Submitted response: {condition.response}</p>}
          {condition.remarks && <p className="mt-1 text-sm text-amber-800">Reviewer remarks: {condition.remarks}</p>}
          {['open', 'rejected'].includes(condition.status) && <div className="mt-2 flex flex-wrap gap-2"><textarea aria-label="Condition response" value={conditionText[condition.id] || ''} onChange={(event) => setConditionText((current) => ({ ...current, [condition.id]: event.target.value }))} className="min-w-0 flex-1 rounded border border-slate-300 p-2 text-sm" placeholder="Describe the response or evidence" /><Button variant="outline" loading={submittingConditionId === condition.id} onClick={() => saveConditionResponse(condition.id)}>Submit Response</Button></div>}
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

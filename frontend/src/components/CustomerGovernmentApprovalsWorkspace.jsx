import { useCallback, useEffect, useState } from 'react';
import { governmentApprovalsService } from '../services/governmentApprovalsService';
import { Button } from './Button';
import { Card } from './Card';
import { InputField } from './InputField';

function statusPillClass(status) {
  switch (status) {
    case 'approved':
      return 'pill-green';
    case 'submitted':
    case 'under_review':
    case 'resubmitted':
    case 'ready_for_submission':
      return 'pill-blue';
    case 'documents_required':
    case 'correction_requested':
    case 'not_started':
      return 'pill-amber';
    case 'rejected':
    case 'expired':
      return 'pill-red';
    default:
      return 'pill-slate';
  }
}

function formatDate(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function CustomerGovernmentApprovalsWorkspace({ project }) {
  const [checklist, setChecklist] = useState([]);
  const [applications, setApplications] = useState([]);
  const [workHoldReport, setWorkHoldReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [docUploadForm, setDocUploadForm] = useState({
    applicationId: '',
    title: '',
    documentType: 'Title Deed',
    originalFileName: '',
    storageKey: '',
  });

  const refreshAll = useCallback(async () => {
    if (!project?._id) return;
    setErrorMsg('');
    try {
      const [chkRes, holdRes] = await Promise.all([
        governmentApprovalsService.getStatutoryChecklist(project._id),
        governmentApprovalsService.getWorkHoldStatus(project._id),
      ]);
      setChecklist(chkRes.data?.checklist || []);
      setApplications(chkRes.data?.applications || []);
      setWorkHoldReport(holdRes.data || null);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load government approvals workspace.');
    } finally {
      setLoading(false);
    }
  }, [project?._id]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!docUploadForm.applicationId || !docUploadForm.title) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await governmentApprovalsService.uploadApplicationDocument(docUploadForm.applicationId, {
        title: docUploadForm.title,
        documentType: docUploadForm.documentType,
        originalFileName: docUploadForm.originalFileName || 'document.pdf',
        storageKey: docUploadForm.storageKey || `uploads/${docUploadForm.title.toLowerCase().replace(/\s+/g, '-')}.pdf`,
        mimeType: 'application/pdf',
        sizeBytes: 1024 * 1024,
      });
      setFeedback('Supporting document submitted for statutory application.');
      setDocUploadForm({ applicationId: '', title: '', documentType: 'Title Deed', originalFileName: '', storageKey: '' });
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not upload supporting document.');
    } finally {
      setBusy(false);
    }
  };

  const handlePayFee = async (appId, estimatedAmount) => {
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await governmentApprovalsService.recordFeePayment(appId, {
        assessedFeeAmount: estimatedAmount,
        receiptStorageKey: `receipts/receipt-${appId}.pdf`,
      });
      setFeedback('Statutory fee payment recorded and receipt attached.');
      await refreshAll();
    } catch (err) {
      setErrorMsg(err.message || 'Could not record fee payment.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-slate-500 text-sm">Loading government approval tracking workspace...</div>;
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div role="alert" className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-lg font-medium">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg font-medium">
          {errorMsg}
        </div>
      )}

      {/* 096 Work Hold & Construction Authorization Gate */}
      {workHoldReport && (
        <Card title="096 | Construction Authorization & Work Hold Gate">
          <div className="p-4 rounded-xl border flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`w-3 h-3 rounded-full ${
                    workHoldReport.constructionAuthorized ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                />
                <h4 className="font-extrabold text-slate-900 text-base">
                  {workHoldReport.constructionAuthorized
                    ? 'Construction Work Authorized'
                    : 'Construction Work Hold Active (Backend Gate Enforced)'}
                </h4>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Approved Permits: {workHoldReport.approvedPermitsCount} / {workHoldReport.mandatoryPermitsCount} Mandatory Permits
              </p>
            </div>

            <span
              className={`px-3 py-1 font-extrabold text-xs rounded-md ${
                workHoldReport.constructionAuthorized
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-red-100 text-red-800'
              }`}
            >
              {workHoldReport.constructionAuthorized ? '✓ AUTHORIZED' : '⚠️ WORK HOLD ACTIVE'}
            </span>
          </div>

          {workHoldReport.blockingReasons?.length > 0 && (
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-1">
              <span className="font-bold block">Mandatory Work Restrictions & Missing Approvals:</span>
              {workHoldReport.blockingReasons.map((reason, idx) => (
                <p key={idx}>• {reason}</p>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* 087 Statutory Checklist */}
      <Card title="087 | Statutory Government Approval Checklist">
        <div className="space-y-3">
          {checklist.map((item) => (
            <div key={item.id} className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 flex justify-between items-center text-xs">
              <div>
                <span className="px-2 py-0.5 bg-slate-200 text-slate-800 font-bold text-[10px] rounded uppercase mr-2">
                  {item.requirementLevel}
                </span>
                <span className="font-bold text-slate-900">{item.permitType}</span>
                <span className="text-slate-500 block">{item.authorityName}</span>
              </div>
              <span className={`px-2.5 py-1 font-bold text-[10px] rounded ${item.isSatisfied ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                {item.isSatisfied ? '✓ APPROVED' : 'PENDING'}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* 089, 090, 091, 092, 093, 094, 098 Applications & Verified Permits */}
      <Card title="089–094 | Government Applications, Fees & Verified Permits">
        <div className="space-y-6">
          {applications.map((app) => (
            <div key={app.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-4 shadow-xs text-xs">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-mono text-slate-400 block">{app.applicationReferenceCode}</span>
                  <h4 className="font-bold text-slate-900 text-sm">{app.permitType}</h4>
                  <p className="text-slate-500">Authority: {app.authorityName} • Assistant: {app.assignedAssistantName || 'Unassigned'}</p>
                </div>
                <span className={`px-2.5 py-1 font-bold text-xs rounded ${statusPillClass(app.status)}`}>
                  {app.status.replace('_', ' ').toUpperCase()}
                </span>
              </div>

              {/* Fee Information (090) */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex justify-between items-center">
                <div>
                  <span className="font-bold text-slate-800">Statutory Approval Fee:</span>
                  <span className="text-slate-600 block">
                    Estimated: {project.currency || 'INR'} {app.estimatedFeeAmount?.toLocaleString()}
                    {app.assessedFeeAmount ? ` • Officially Assessed: ${project.currency || 'INR'} ${app.assessedFeeAmount?.toLocaleString()}` : ''}
                  </span>
                </div>

                {app.feePaymentStatus === 'paid' ? (
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-bold text-[10px] rounded">
                    ✓ Fee Paid
                  </span>
                ) : (
                  <Button size="small" variant="outline" loading={busy} onClick={() => handlePayFee(app.id, app.estimatedFeeAmount)}>
                    Pay Fee ({project.currency || 'INR'} {app.estimatedFeeAmount})
                  </Button>
                )}
              </div>

              {/* Verified Permit Details (094) */}
              {app.permitNumber && (
                <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-emerald-900 space-y-1">
                  <div className="flex justify-between items-center font-bold">
                    <span>✓ Verified Permit #{app.permitNumber}</span>
                    <span>Issued: {formatDate(app.issueDate)}</span>
                  </div>
                  <p><strong>Issuing Authority:</strong> {app.issuingAuthority}</p>
                  {app.conditionsAndRestrictions?.length > 0 && (
                    <p><strong>Permit Restrictions:</strong> {app.conditionsAndRestrictions.join('; ')}</p>
                  )}
                </div>
              )}

              {/* Correction & Rejection Remarks (092) */}
              {app.correctionRemarks && (
                <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-amber-900">
                  <strong>Authority Correction Remarks:</strong> {app.correctionRemarks}
                </div>
              )}

              {/* Attached Supporting Documents (088) */}
              <div className="space-y-1">
                <span className="font-bold text-slate-800 block">Submitted Supporting Documents:</span>
                {app.documents?.map((doc) => (
                  <div key={doc.id} className="p-2 bg-slate-50 rounded border border-slate-200 flex justify-between items-center text-[11px]">
                    <span>📄 {doc.title} ({doc.documentType})</span>
                    <span className="text-slate-500">{doc.status}</span>
                  </div>
                ))}
              </div>

              {/* Upload Document Form */}
              <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                <Button
                  size="small"
                  variant="outline"
                  onClick={() => setDocUploadForm((prev) => ({ ...prev, applicationId: app.id, title: `${app.permitType} Supporting Document` }))}
                >
                  + Upload Document for {app.permitType} (088)
                </Button>
              </div>
            </div>
          ))}

          {applications.length === 0 && (
            <p className="text-xs text-slate-500 text-center py-4">No government applications initialized yet.</p>
          )}
        </div>
      </Card>

      {/* 088 Upload Document Dialog */}
      {docUploadForm.applicationId && (
        <Card title="088 | Upload Requested Statutory Document">
          <form onSubmit={handleUploadDocument} className="space-y-3 text-xs">
            <InputField
              label="Document Title"
              value={docUploadForm.title}
              onChange={(e) => setDocUploadForm((prev) => ({ ...prev, title: e.target.value }))}
              required
            />
            <InputField
              label="Document Type"
              type="select"
              value={docUploadForm.documentType}
              onChange={(e) => setDocUploadForm((prev) => ({ ...prev, documentType: e.target.value }))}
              required
              options={[
                { value: 'Title Deed', label: 'Title Deed / Ownership Record' },
                { value: 'Architectural Plan', label: 'Approved Architectural Blueprint' },
                { value: 'Structural Design Signoff', label: 'Structural Design Sign-Off' },
                { value: 'MEP Design Signoff', label: 'MEP Engineering Sign-Off' },
                { value: 'Site Survey Report', label: 'Site Survey & Feasibility Report' },
              ]}
            />
            <div className="flex justify-end gap-2">
              <Button size="small" variant="outline" type="button" onClick={() => setDocUploadForm({ applicationId: '', title: '', documentType: 'Title Deed', originalFileName: '', storageKey: '' })}>
                Cancel
              </Button>
              <Button size="small" variant="primary" type="submit" loading={busy}>
                Submit Document (088)
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}

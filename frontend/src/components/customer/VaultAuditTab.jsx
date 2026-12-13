import { useCallback, useEffect, useState } from 'react';
import { Card } from '../Card';
import { Button } from '../Button';
import { InputField } from '../InputField';
import { OwnershipEvidenceUploadForm } from './OwnershipEvidenceUploadForm';
import { customerService } from '../../services/customerService';
import { useAuth } from '../../context/AuthContext';

function formatBytes(bytes) {
  if (!Number.isFinite(Number(bytes))) return 'Size unavailable';
  return `${(Number(bytes) / (1024 * 1024)).toFixed(2)} MB`;
}

function statusClasses(status) {
  if (status === 'Verified') return 'bg-emerald-100 text-emerald-800';
  if (status === 'Rejected') return 'bg-red-100 text-red-800';
  if (status === 'Pending Verification') return 'bg-amber-100 text-amber-800';
  return 'bg-slate-100 text-slate-700';
}

export function VaultAuditTab({ projects = [], activeProject, onSelectProject, onRefreshProject, focusOwnershipUpload = false }) {
  const { user } = useAuth();
  const isReviewer = user?.role === 'admin';
  const evidenceEditable = Boolean(
    activeProject &&
    !activeProject.scopeApproved &&
    activeProject.scopeApprovalStatus !== 'approved' &&
    !['completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(String(activeProject.status || '').toLowerCase())
  );
  const fallbackDocumentTypes = ['Title Deed', 'Sale Deed', 'Tax Receipt', 'Encumbrance Certificate', 'Possession Certificate', 'Mutation Certificate', 'Other Ownership Evidence'];
  const [documents, setDocuments] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [reviewQueue, setReviewQueue] = useState([]);
  const [documentLoading, setDocumentLoading] = useState(true);
  const [documentError, setDocumentError] = useState(null);
  const [vaultError, setVaultError] = useState(null);
  const [replaceDocument, setReplaceDocument] = useState(null);
  const [reviewRemarks, setReviewRemarks] = useState({});
  const [reviewErrors, setReviewErrors] = useState({});
  const [reviewingId, setReviewingId] = useState(null);
  const refreshAuditTrail = useCallback(async () => {
    try {
      const response = await customerService.getAuditTrail();
      setAuditLogs(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setVaultError(err.message || 'Could not refresh the activity audit trail.');
    }
  }, []);
  const ownershipUploadRef = useCallback((node) => {
    if (node && focusOwnershipUpload) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusOwnershipUpload, activeProject?._id]);

  const loadCustomerDocuments = useCallback(async () => {
    if (isReviewer || !activeProject?._id) {
      setDocuments([]);
      setDocumentLoading(false);
      return;
    }
    setDocumentLoading(true);
    try {
      const response = await customerService.getOwnershipDocuments(activeProject._id);
      setDocuments(Array.isArray(response.data) ? response.data : []);
      setDocumentError(null);
    } catch (err) {
      setDocumentError(err.message || 'Could not load ownership documents.');
    } finally {
      setDocumentLoading(false);
    }
  }, [activeProject?._id, isReviewer]);

  const loadReviewerQueue = useCallback(async () => {
    if (!isReviewer) return;
    setDocumentLoading(true);
    try {
      const response = await customerService.getOwnershipReviewQueue();
      setReviewQueue(Array.isArray(response.data) ? response.data : []);
      setDocumentError(null);
    } catch (err) {
      setDocumentError(err.message || 'Could not load ownership review queue.');
    } finally {
      setDocumentLoading(false);
    }
  }, [isReviewer]);

  useEffect(() => {
    let mounted = true;
    async function loadAncillaryData() {
      try {
        const [auditResult, notificationResult] = await Promise.allSettled([
          customerService.getAuditTrail(), customerService.getNotifications(),
        ]);
        if (!mounted) return;
        if (auditResult.status === 'fulfilled') setAuditLogs(auditResult.value.data || []);
        if (notificationResult.status === 'fulfilled') setNotifications(notificationResult.value.data || []);
        if (!isReviewer && activeProject?._id) {
          const docs = await customerService.getOwnershipDocuments(activeProject._id);
          if (mounted) {
            setDocuments(docs.data || []);
            setDocumentError(null);
          }
        }
      } catch (err) {
        if (mounted) setVaultError(err.message || 'Could not load vault data.');
      } finally {
        if (mounted) setDocumentLoading(false);
      }
    }
    loadAncillaryData();
    return () => { mounted = false; };
  }, [activeProject?._id, isReviewer]);

  useEffect(() => {
    if (isReviewer) loadReviewerQueue();
    else loadCustomerDocuments();
  }, [isReviewer, loadCustomerDocuments, loadReviewerQueue]);

  useEffect(() => {
    if (!isReviewer && Array.isArray(activeProject?.ownershipDocuments)) {
      setDocuments(activeProject.ownershipDocuments);
    }
  }, [activeProject?._id, activeProject?.ownershipDocuments, isReviewer]);

  const handleDownload = async (projectId, documentId, filename) => {
    try {
      await customerService.downloadOwnershipDocument(projectId, documentId, { filename });
    } catch (err) {
      setDocumentError(err.message || 'Could not download ownership evidence.');
    }
  };
  const handleView = async (projectId, documentId, filename) => {
    try {
      await customerService.downloadOwnershipDocument(projectId, documentId, { view: true, filename });
    } catch (err) {
      setDocumentError(err.message || 'Could not view ownership evidence.');
    }
  };

  const handleReview = async (item, decision) => {
    const remarks = reviewRemarks[item.document.id] || '';
    if (decision === 'Rejected' && !remarks.trim()) {
      setReviewErrors((current) => ({ ...current, [item.document.id]: 'A rejection reason is required.' }));
      return;
    }
    setReviewingId(item.document.id);
    setReviewErrors((current) => ({ ...current, [item.document.id]: '' }));
    try {
      await customerService.reviewOwnershipDocument(item.projectId, item.document.id, decision, remarks);
      await Promise.all([loadReviewerQueue(), refreshAuditTrail()]);
    } catch (err) {
      setReviewErrors((current) => ({ ...current, [item.document.id]: err.message || 'Review could not be saved.' }));
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900">Document Vault & Activity</h2>
        <p className="text-sm text-slate-500 mt-1">Ownership evidence is private and remains pending until an authorized reviewer records a decision.</p>
      </div>

      {vaultError && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{vaultError}</div>}
      <Card title={isReviewer ? 'Ownership Evidence Review Queue' : 'Ownership Evidence'}>
        {isReviewer ? (
          documentLoading ? <p className="p-4 text-sm text-slate-500">Loading review queue…</p> : documentError ? (
            <div className="p-4 text-sm text-red-700">{documentError}<Button size="small" variant="outline" className="ml-3" onClick={loadReviewerQueue}>Retry</Button></div>
          ) : reviewQueue.length === 0 ? <p className="p-4 text-sm text-slate-500">No ownership evidence is awaiting review.</p> : (
            <div className="space-y-4">
              {reviewQueue.map((item) => <div key={`${item.projectId}-${item.document.id}`} className="rounded-lg border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h4 className="font-semibold text-slate-900">{item.projectName} · {item.coOwnerName ? `Co-owner authorization: ${item.coOwnerName}` : item.document.documentType}</h4><p className="text-xs text-slate-500">Customer {item.customerId} · {item.document.filename} · {formatBytes(item.document.sizeBytes)}</p></div>
                  <Button size="small" variant="outline" onClick={() => handleView(item.projectId, item.document.id, item.document.filename)}>View</Button><Button size="small" variant="outline" onClick={() => handleDownload(item.projectId, item.document.id, item.document.filename)}>Download</Button>
                </div>
                <textarea className="w-full rounded border border-slate-300 p-2 text-sm" rows={2} placeholder="Reviewer remarks (required when rejecting)" value={reviewRemarks[item.document.id] || ''} onChange={(event) => setReviewRemarks((current) => ({ ...current, [item.document.id]: event.target.value }))} />
                {reviewErrors[item.document.id] && <p className="text-xs text-red-700" role="alert">{reviewErrors[item.document.id]}</p>}
                <div className="flex gap-2"><Button size="small" loading={reviewingId === item.document.id} onClick={() => handleReview(item, 'Verified')}>Approve Evidence</Button><Button size="small" variant="danger" loading={reviewingId === item.document.id} onClick={() => handleReview(item, 'Rejected')}>Reject Evidence</Button></div>
              </div>)}
            </div>
          )
        ) : (
          <div className="space-y-4">
            {projects.length > 1 && <InputField label="Project" type="select" options={projects.map((project) => ({ value: project._id, label: project.name }))} value={activeProject?._id || ''} onChange={(event) => onSelectProject?.(event.target.value)} />}
            {!activeProject ? <p className="text-sm text-slate-500">Select or create a project to submit ownership evidence.</p> : <>
              <p className="text-sm">Verification status: <span className={`rounded px-2 py-1 text-xs font-semibold ${statusClasses(activeProject.ownershipVerificationStatus || 'Not Submitted')}`}>{activeProject.ownershipVerificationStatus || 'Not Submitted'}</span></p>
              <OwnershipEvidenceUploadForm project={activeProject} onRefreshProject={async (projectId) => { await Promise.all([loadCustomerDocuments(), onRefreshProject?.(projectId), refreshAuditTrail()]); }} focusRef={ownershipUploadRef} replaceDocument={replaceDocument} onCancelReplace={() => setReplaceDocument(null)} />
              {activeProject.scopeApproved && <p className="text-xs text-amber-700">Ownership evidence updates are locked after scope approval.</p>}
            </>}
            {documentError && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{documentError}<Button size="small" variant="outline" className="ml-3" onClick={loadCustomerDocuments}>Retry</Button></div>}
            {documentLoading ? <p className="p-4 text-sm text-slate-500">Loading ownership documents…</p> : documents.length === 0 ? <p className="p-4 text-sm text-slate-500">No ownership documents submitted.</p> : (
              <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b bg-slate-50 text-slate-600"><th className="p-2">Document</th><th className="p-2">Version</th><th className="p-2">File Details</th><th className="p-2">Status / Reviewer Remarks</th><th className="p-2">Actions</th></tr></thead><tbody className="divide-y">
                {documents.map((doc) => <tr key={doc.id}>
                  <td className="p-2 font-semibold">{doc.documentType}<br /><span className="font-normal text-slate-500">{doc.filename}</span></td>
                  <td className="p-2">v{doc.version}</td><td className="p-2">{formatBytes(doc.sizeBytes)} · {doc.mimeType}<br />{doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleString() : 'Upload time unavailable'}</td>
                  <td className="p-2"><span className={`rounded px-2 py-1 font-semibold ${statusClasses(doc.verificationStatus)}`}>{doc.verificationStatus}</span>{doc.reviewerRemarks && <p className="mt-1 text-red-700">{doc.reviewerRemarks}</p>}</td>
                  <td className="p-2 space-x-2"><Button size="small" variant="outline" onClick={() => handleView(activeProject._id, doc.id, doc.filename)}>View</Button><Button size="small" variant="outline" onClick={() => handleDownload(activeProject._id, doc.id, doc.filename)}>Download</Button>{doc.verificationStatus !== 'Superseded' && evidenceEditable && <Button size="small" variant="outline" onClick={() => setReplaceDocument(doc)}>Replace / Resubmit</Button>}</td>
                </tr>)}
              </tbody></table></div>
            )}
          </div>
        )}
      </Card>

      <Card title="Immutable Activity Audit Trail">
        {auditLogs.length === 0 ? <p className="text-sm text-slate-500">No saved activity records.</p> : <div className="space-y-4 relative pl-4 border-l-2 border-slate-200">{auditLogs.map((log) => <div key={log.id} className="relative space-y-1"><div className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 bg-blue-600 rounded-full" /><div className="flex justify-between gap-3 text-xs font-bold text-slate-900"><span>{log.action}</span><span className="text-slate-400 font-normal">{new Date(log.timestamp).toLocaleString()}</span></div><p className="text-xs text-slate-600">{log.description}</p>{log.documentId && <p className="break-all text-[10px] text-slate-500">Project ID: {log.projectId} · Document ID: {log.documentId} · {log.documentType} · {log.filename} · v{log.version} · {log.verificationStatus}</p>}<span className="text-[10px] text-slate-500">{log.projectName} · {log.actorId || 'Actor unavailable'}</span></div>)}</div>}
      </Card>

      <Card title="System Notifications & Action Alerts">
        {notifications.length === 0 ? <p className="text-sm text-slate-500">No current notifications.</p> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{notifications.map((notif) => <div key={notif.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs"><div className="flex justify-between font-bold text-slate-900"><span>{notif.title}</span><span>{notif.module}</span></div><p className="mt-1 text-slate-600">{notif.message}</p><span className="mt-1 block text-[10px] text-slate-400">{notif.time}</span></div>)}</div>}
      </Card>
    </div>
  );
}

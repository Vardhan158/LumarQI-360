import { useEffect, useRef, useState } from 'react';
import { Button } from '../Button';
import { InputField } from '../InputField';
import { customerService } from '../../services/customerService';

function formatBytes(bytes) {
  return Number.isFinite(Number(bytes)) ? `${(Number(bytes) / (1024 * 1024)).toFixed(2)} MB` : 'Size unavailable';
}

async function validateFiles(files, maxBytes, maxFiles) {
  const signatures = {
    pdf: (bytes) => new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-',
    jpg: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9,
    jpeg: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9,
    png: (bytes) => [...bytes.slice(0, 8)].join(',') === '137,80,78,71,13,10,26,10',
  };
  if (files.length > maxFiles) return `Select no more than ${maxFiles} files per upload.`;
  for (const file of files) {
    const extension = file.name.split('.').pop()?.toLowerCase();
    const expectedMime = ['jpg', 'jpeg'].includes(extension) ? 'image/jpeg' : extension === 'png' ? 'image/png' : 'application/pdf';
    if (!signatures[extension]) return `${file.name}: unsupported file type. Choose a PDF, JPG, JPEG, or PNG file.`;
    if (file.type !== expectedMime) return `${file.name}: the file type does not match its .${extension} extension.`;
    if (!file.size) return `${file.name}: the selected file is empty.`;
    if (maxBytes && file.size > maxBytes) return `${file.name}: file exceeds the configured ${formatBytes(maxBytes)} per-file limit.`;
    if (!signatures[extension](new Uint8Array(await file.arrayBuffer()))) return `${file.name}: the file contents do not match its format.`;
  }
  return null;
}

export function OwnershipEvidenceUploadForm({ project, onRefreshProject, focusRef, compact = false, replaceDocument = null, onCancelReplace }) {
  const [documentTypes, setDocumentTypes] = useState([]);
  const [extensions, setExtensions] = useState([]);
  const [maxFileSizeBytes, setMaxFileSizeBytes] = useState(0);
  const [maxFilesPerUpload, setMaxFilesPerUpload] = useState(0);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState('');
  const [documentType, setDocumentType] = useState('');
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const uploadLock = useRef(false);
  const idempotencyKey = useRef(globalThis.crypto.randomUUID());
  const rotateIdempotencyKey = () => { idempotencyKey.current = globalThis.crypto.randomUUID(); };
  const editable = Boolean(project && !project.scopeApproved && project.scopeApprovalStatus !== 'approved' && !['completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(String(project.status || '').toLowerCase()));

  useEffect(() => {
    let mounted = true;
    customerService.getOwnershipDocumentConfig().then((response) => {
      if (!mounted) return;
      setDocumentTypes(response.data.documentTypes || []);
      setExtensions(response.data.extensions || []);
      setMaxFileSizeBytes(response.data.maxFileSizeBytes || 0);
      setMaxFilesPerUpload(response.data.maxFilesPerUpload || 0);
      if (!response.data.maxFileSizeBytes || !response.data.maxFilesPerUpload || !(response.data.documentTypes || []).length || !(response.data.extensions || []).length) throw new Error('The server returned incomplete ownership upload requirements.');
      setConfigError('');
    }).catch((err) => { if (mounted) setConfigError(err.message || 'Could not load upload requirements.'); })
      .finally(() => { if (mounted) setConfigLoading(false); });
    return () => { mounted = false; };
  }, [project?._id]);

  useEffect(() => {
    if (replaceDocument) {
      setDocumentType(replaceDocument.documentType || '');
      setFiles([]);
      rotateIdempotencyKey();
    }
  }, [replaceDocument?.id]);

  const submit = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!editable || !files.length || !documentType || configLoading || configError || uploading || uploadLock.current) return;
    uploadLock.current = true;
    setUploading(true);
    setError('');
    try {
      const fileError = await validateFiles(files, maxFileSizeBytes, maxFilesPerUpload);
      if (fileError) throw new Error(fileError);
      if (replaceDocument && files.length !== 1) throw new Error('Choose exactly one file when replacing or resubmitting evidence.');
      await customerService.uploadOwnershipDocuments(project._id, { files, documentType, replaceDocumentId: replaceDocument?.id, idempotencyKey: idempotencyKey.current });
      setFiles([]);
      if (!replaceDocument) setDocumentType('');
      else onCancelReplace?.();
      formElement.reset();
      await onRefreshProject?.(project._id);
      rotateIdempotencyKey();
    } catch (err) { setError(err.message || 'Ownership evidence upload failed.'); }
    finally { uploadLock.current = false; setUploading(false); }
  };

  return <form ref={focusRef} onSubmit={submit} className={`grid gap-5 rounded-xl border border-slate-200 bg-slate-50 ${compact ? 'p-5 sm:p-6' : 'p-6 sm:p-7'} sm:grid-cols-2`} noValidate>
    <InputField label="Document Type" type="select" options={[{ value: '', label: configLoading ? 'Loading document types…' : 'Select document type' }, ...documentTypes.map((type) => ({ value: type, label: type }))]} value={documentType} onChange={(event) => { rotateIdempotencyKey(); setDocumentType(event.target.value); }} disabled={configLoading || Boolean(configError)} required />
    <InputField label="Choose ownership evidence file" type="file" accept={extensions.join(',')} multiple={!replaceDocument} onChange={(event) => { rotateIdempotencyKey(); setFiles(Array.from(event.target.files || [])); }} disabled={configLoading || Boolean(configError)} required />
    {replaceDocument && <p className="text-xs text-amber-800 sm:col-span-2">Replacing {replaceDocument.filename || 'the selected evidence'} creates a new version and requires reviewer verification again.</p>}
    {configError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{configError}. Upload is unavailable until server requirements can be loaded.</p>}
    <p className="text-xs leading-relaxed text-slate-600 sm:col-span-2">Accepted formats: {extensions.join(', ')} · Maximum {maxFileSizeBytes ? `${formatBytes(maxFileSizeBytes)} per file` : 'file size is configured by the server'} · Up to {maxFilesPerUpload || 'server-configured'} files per upload.</p>
    {files.length > 0 && <p className="text-xs text-slate-600 sm:col-span-2">{files.map((file) => `${file.name} · ${formatBytes(file.size)}`).join(' | ')}</p>}
    {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
    <div className="flex flex-wrap gap-3 pt-1 sm:col-span-2"><Button type="submit" variant="primary" loading={uploading} disabled={!editable || !files.length || !documentType || configLoading || Boolean(configError)}>{replaceDocument ? 'Replace / Resubmit Evidence' : 'Upload Ownership Evidence'}</Button>{replaceDocument && <Button type="button" variant="outline" onClick={onCancelReplace}>Cancel Replace</Button>}</div>
    <p className="text-xs text-slate-500 sm:col-span-2">Uploads remain pending until an authorized reviewer verifies the evidence.</p>
  </form>;
}

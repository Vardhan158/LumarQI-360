import { useEffect, useState } from 'react';
import { Button } from '../Button';
import { InputField } from '../InputField';
import { customerService } from '../../services/customerService';

const fallbackDocumentTypes = ['Title Deed', 'Sale Deed', 'Property Tax Receipt', 'Allotment Letter', 'Other'];

function formatBytes(bytes) {
  return Number.isFinite(Number(bytes)) ? `${(Number(bytes) / (1024 * 1024)).toFixed(2)} MB` : 'Size unavailable';
}

async function validateFiles(files, maxBytes) {
  const signatures = {
    pdf: (bytes) => new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-' && new TextDecoder().decode(bytes.slice(Math.max(0, bytes.length - 2048))).includes('%%EOF') && !['/javascript', '/js', '/launch', '/embeddedfile', '/openaction', '/aa', '<script', '<html'].some((marker) => new TextDecoder('latin1').decode(bytes).toLowerCase().includes(marker)),
    jpg: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9,
    jpeg: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9,
    png: (bytes) => [...bytes.slice(0, 8)].join(',') === '137,80,78,71,13,10,26,10' && [...bytes.slice(-12)].join(',') === '0,0,0,0,73,69,78,68,174,66,96,130',
  };
  for (const file of files) {
    const extension = file.name.split('.').pop()?.toLowerCase();
    const expectedMime = ['jpg', 'jpeg'].includes(extension) ? 'image/jpeg' : extension === 'png' ? 'image/png' : 'application/pdf';
    if (!signatures[extension] || file.type !== expectedMime) return `${file.name}: choose a supported PDF, JPEG, or PNG file with a matching MIME type.`;
    if (!file.size || (maxBytes && file.size > maxBytes)) return `${file.name}: file size must be between 1 byte and the configured limit.`;
    if (!signatures[extension](new Uint8Array(await file.arrayBuffer()))) return `${file.name}: the file contents do not match its format.`;
  }
  return null;
}

export function OwnershipEvidenceUploadForm({ project, onRefreshProject, focusRef, compact = false }) {
  const [documentTypes, setDocumentTypes] = useState([]);
  const [extensions, setExtensions] = useState(['.pdf', '.jpg', '.jpeg', '.png']);
  const [maxFileSizeBytes, setMaxFileSizeBytes] = useState(0);
  const [documentType, setDocumentType] = useState('');
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const editable = Boolean(project && !project.scopeApproved && project.scopeApprovalStatus !== 'approved' && !['completed', 'cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(String(project.status || '').toLowerCase()));

  useEffect(() => {
    let mounted = true;
    customerService.getOwnershipDocumentConfig().then((response) => {
      if (!mounted) return;
      setDocumentTypes(response.data.documentTypes || []);
      setExtensions(response.data.extensions || ['.pdf', '.jpg', '.jpeg', '.png']);
      setMaxFileSizeBytes(response.data.maxFileSizeBytes || 0);
    }).catch((err) => { if (mounted) setError(err.message || 'Could not load upload requirements.'); });
    return () => { mounted = false; };
  }, [project?._id]);

  const submit = async (event) => {
    event.preventDefault();
    if (!editable || !files.length || !documentType || uploading) return;
    setUploading(true);
    setError('');
    try {
      const fileError = await validateFiles(files, maxFileSizeBytes);
      if (fileError) throw new Error(fileError);
      await customerService.uploadOwnershipDocuments(project._id, { files, documentType });
      setFiles([]);
      setDocumentType('');
      event.currentTarget.reset();
      await onRefreshProject?.(project._id);
    } catch (err) { setError(err.message || 'Ownership evidence upload failed.'); }
    finally { setUploading(false); }
  };

  return <form ref={focusRef} onSubmit={submit} className={`grid gap-5 rounded-xl border border-slate-200 bg-slate-50 ${compact ? 'p-5 sm:p-6' : 'p-6 sm:p-7'} sm:grid-cols-2`} noValidate>
    <InputField label="Document Type" type="select" options={[{ value: '', label: 'Select document type' }, ...(documentTypes.length ? documentTypes : fallbackDocumentTypes).map((type) => ({ value: type, label: type }))]} value={documentType} onChange={(event) => setDocumentType(event.target.value)} required />
    <InputField label="Choose ownership evidence files" type="file" accept={extensions.join(',')} multiple onChange={(event) => setFiles(Array.from(event.target.files || []))} required />
    <p className="text-xs leading-relaxed text-slate-600 sm:col-span-2">Accepted formats: {extensions.join(', ')} · Maximum {maxFileSizeBytes ? `${formatBytes(maxFileSizeBytes)} per file` : 'file size is configured by the server'} · Up to 5 files per upload.</p>
    {files.length > 0 && <p className="text-xs text-slate-600 sm:col-span-2">{files.map((file) => `${file.name} · ${formatBytes(file.size)}`).join(' | ')}</p>}
    {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
    <div className="flex flex-wrap gap-3 pt-1 sm:col-span-2"><Button type="submit" variant="primary" loading={uploading} disabled={!editable || !files.length || !documentType}>Upload Ownership Evidence</Button></div>
    <p className="text-xs text-slate-500 sm:col-span-2">Uploads remain pending until an authorized reviewer verifies the evidence.</p>
  </form>;
}

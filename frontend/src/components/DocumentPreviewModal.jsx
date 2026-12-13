import { useEffect } from 'react';
import { Button } from './Button';

export function DocumentPreviewModal({ preview, onClose, onDownload }) {
  useEffect(() => {
    if (!preview) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [preview, onClose]);

  if (!preview) return null;

  const isPdf = preview.mimeType === 'application/pdf';
  const isImage = preview.mimeType?.startsWith('image/');

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Document Preview">
      <div className="modal-dialog modal-lg">
        <div className="modal-header">
          <div>
            <h3 className="modal-title">{preview.title || preview.fileName}</h3>
            <p className="modal-subtitle">
              {preview.fileName} · {preview.mimeType}
            </p>
          </div>
          <div className="modal-header-actions">
            {onDownload && (
              <Button size="small" variant="outline" onClick={onDownload}>
                Download
              </Button>
            )}
            <Button size="small" variant="primary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
        <div className="modal-body preview-body">
          {isImage && (
            <img
              src={preview.objectUrl}
              alt={preview.title || preview.fileName}
              className="preview-image"
            />
          )}
          {isPdf && (
            <iframe
              src={preview.objectUrl}
              title={preview.title || preview.fileName}
              className="preview-iframe"
            />
          )}
          {!isImage && !isPdf && (
            <div className="empty-state">
              <p>Inline preview is not available for {preview.mimeType}. Use Download instead.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

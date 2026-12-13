import { useCallback, useEffect, useMemo, useState } from 'react';
import { consultationService } from '../services/consultationService';
import { Button } from './Button';
import { Card } from './Card';

const PACKAGE_STATUS_FILTERS = [
  { value: '', label: 'All Package Statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'revision_required', label: 'Revision Required' },
  { value: 'approved', label: 'Approved' },
  { value: 'superseded', label: 'Superseded' },
];

const DRAWING_CATEGORIES = [
  { value: 'concept_drawing', label: 'Concept Drawing' },
  { value: 'floor_plan', label: 'Floor Plan' },
  { value: 'elevation_drawing', label: 'Elevation Drawing' },
  { value: 'sectional_drawing', label: 'Sectional Drawing' },
  { value: 'site_layout_plan', label: 'Site Layout Plan' },
  { value: 'detail_drawing', label: 'Architectural Detail Drawing' },
  { value: 'specification', label: 'Architectural Specification' },
];

function categoryLabel(category) {
  return (
    DRAWING_CATEGORIES.find((c) => c.value === category)?.label ||
    String(category || '').replaceAll('_', ' ')
  );
}

function stageLabel(stage) {
  return String(stage || '')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function statusPillClass(status) {
  switch (status) {
    case 'approved':
    case 'accepted':
    case 'feasible':
      return 'pill-green';
    case 'submitted':
    case 'under_review':
    case 'conditionally_feasible':
    case 'in_progress':
      return 'pill-amber';
    case 'revision_required':
    case 'not_feasible':
    case 'rejected':
    case 'open':
      return 'pill-red';
    case 'superseded':
      return 'pill-slate';
    default:
      return 'pill-blue';
  }
}

function formatDateTime(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function triggerBlobDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function ArchitecturalDesignPanel({
  mode = 'architect', // 'architect' | 'customer' | 'admin'
  initialProjectId = '',
  onBack,
}) {
  const isArchitect = mode === 'architect';
  const isCustomer = mode === 'customer';
  const isAdmin = mode === 'admin';

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId || '');
  const [statusFilter, setStatusFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');

  const [projectContext, setProjectContext] = useState(null);
  const [packages, setPackages] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedPackageId, setSelectedPackageId] = useState('');
  const [packageDetail, setPackageDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    designStage: 'concept_design',
    applicableScope: '',
    designNotes: '',
    architectInternalNotes: '',
    linkedSiteAssessmentId: '',
  });

  const [editPackageForm, setEditPackageForm] = useState(null);

  const [drawingForm, setDrawingForm] = useState({
    title: '',
    category: 'floor_plan',
    description: '',
    sheetNumber: '',
    scale: '',
    revisionRemarks: 'Initial issue for design review',
    file: null,
  });

  const [editingDrawingId, setEditingDrawingId] = useState('');
  const [drawingMetaEdit, setDrawingMetaEdit] = useState({
    title: '',
    category: 'floor_plan',
    description: '',
    sheetNumber: '',
    scale: '',
  });

  const [revisionUploadDrawingId, setRevisionUploadDrawingId] = useState('');
  const [revisionUploadRemarks, setRevisionUploadRemarks] = useState('');
  const [revisionUploadFile, setRevisionUploadFile] = useState(null);

  const [showRouteRevision, setShowRouteRevision] = useState(false);
  const [routeRevisionForm, setRouteRevisionForm] = useState({
    summary: '',
    reason: '',
    impact: '',
  });

  const [previewState, setPreviewState] = useState(null); // { url, mimeType, fileName, drawingTitle, revisionLabel }

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const effectiveProjectId = selectedProjectId || initialProjectId || '';

  useEffect(() => {
    return () => {
      if (previewState?.url) {
        URL.revokeObjectURL(previewState.url);
      }
    };
  }, [previewState]);

  const closePreview = useCallback(() => {
    setPreviewState((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  const openPackageDetail = useCallback(
    async (packageId) => {
      if (!packageId) return;
      setSelectedPackageId(packageId);
      setDetailLoading(true);
      setErrorMsg('');
      try {
        let res;
        if (isArchitect) {
          res = await consultationService.architectGetDesignPackageDetail(packageId);
        } else if (isCustomer) {
          res = await consultationService.customerGetDesignPackageDetail(packageId);
        } else {
          res = await consultationService.adminGetDesignPackageDetail(packageId);
        }
        setPackageDetail(res);
        const pkg = res.designPackage;
        if (pkg && pkg.status === 'draft') {
          setEditPackageForm({
            title: pkg.title || '',
            description: pkg.description || '',
            designStage: pkg.designStage || 'concept_design',
            applicableScope: pkg.applicableScope || '',
            designNotes: pkg.designNotes || '',
            architectInternalNotes: pkg.architectInternalNotes || '',
            linkedSiteAssessmentId: pkg.linkedSiteAssessmentId || '',
          });
        } else {
          setEditPackageForm(null);
        }
      } catch (err) {
        setErrorMsg(err.message || 'Failed to load architectural design package details.');
      } finally {
        setDetailLoading(false);
      }
    },
    [isArchitect, isCustomer]
  );

  const fetchWorkspaceData = useCallback(
    async (overrideProjectId) => {
      if (isAdmin) {
        const pkgRes = await consultationService.adminListDesignPackages({
          projectId: overrideProjectId || effectiveProjectId || '',
          status: statusFilter,
        });
        return { adminPackages: pkgRes.packages || [] };
      }

      const projRes = isArchitect
        ? await consultationService.architectListDesignProjects()
        : await consultationService.customerListProjects();
      const projList = projRes.projects || [];
      const activeProjId =
        overrideProjectId ||
        (effectiveProjectId && projList.some((p) => p.projectId === effectiveProjectId)
          ? effectiveProjectId
          : projList[0]?.projectId || '');

      const pkgPromise = isArchitect
        ? consultationService.architectListDesignPackages({
            projectId: activeProjId,
            status: statusFilter,
            designStage: stageFilter,
          })
        : consultationService.customerListDesignPackages({
            projectId: activeProjId,
            status: statusFilter,
            designStage: stageFilter,
          });

      const ctxPromise = activeProjId
        ? isArchitect
          ? consultationService.architectGetDesignContext(activeProjId)
          : consultationService.customerGetDesignContext(activeProjId)
        : Promise.resolve(null);

      const [pkgRes, ctxRes] = await Promise.all([pkgPromise, ctxPromise]);
      return {
        projList,
        activeProjId,
        packages: pkgRes.packages || [],
        notifications: pkgRes.notifications || [],
        projectContext: ctxRes,
      };
    },
    [isAdmin, isArchitect, effectiveProjectId, statusFilter, stageFilter]
  );

  const loadWorkspace = useCallback(
    async (overrideProjectId) => {
      setErrorMsg('');
      try {
        const data = await fetchWorkspaceData(overrideProjectId);
        if (isAdmin) {
          setPackages(data.adminPackages || []);
          return;
        }
        setProjects(data.projList || []);
        if (data.activeProjId && data.activeProjId !== selectedProjectId) {
          setSelectedProjectId(data.activeProjId);
        }
        setPackages(data.packages || []);
        setNotifications(data.notifications || []);
        setProjectContext(data.projectContext || null);
      } catch (err) {
        setErrorMsg(err.message || 'Failed to load architectural design workspace.');
      } finally {
        setLoading(false);
      }
    },
    [fetchWorkspaceData, isAdmin, selectedProjectId]
  );

  useEffect(() => {
    let active = true;
    fetchWorkspaceData(initialProjectId || undefined)
      .then((data) => {
        if (!active) return;
        if (isAdmin) {
          setPackages(data.adminPackages || []);
          return;
        }
        setProjects(data.projList || []);
        if (data.activeProjId) {
          setSelectedProjectId((prev) => prev || data.activeProjId);
        }
        setPackages(data.packages || []);
        setNotifications(data.notifications || []);
        setProjectContext(data.projectContext || null);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err.message || 'Failed to load architectural design workspace.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchWorkspaceData, initialProjectId, isAdmin]);

  const activeProjectId = effectiveProjectId || projectContext?.project?.projectId || '';

  const configuredStages = useMemo(() => {
    return (
      projectContext?.designPolicy?.configuredStages || [
        'concept_design',
        'preliminary_design',
        'detailed_design',
      ]
    );
  }, [projectContext]);

  const handleCheckProgression = async () => {
    if (!activeProjectId) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectCheckDesignPackageProgression(activeProjectId);
      setFeedback(
        `Design progression authorized for requirements v${projectContext?.project?.approvedRequirementsVersion || '—'} (Scope ${res.readiness?.scopeApproved ? 'approved' : 'pending'}).`
      );
      await loadWorkspace(activeProjectId);
    } catch (err) {
      setErrorMsg(err.message || 'Design progression is currently blocked.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePackage = async (e) => {
    e.preventDefault();
    if (!activeProjectId) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectCreateDesignPackage({
        projectId: activeProjectId,
        title: createForm.title,
        description: createForm.description || undefined,
        designStage: createForm.designStage,
        applicableScope: createForm.applicableScope,
        designNotes: createForm.designNotes || undefined,
        architectInternalNotes: createForm.architectInternalNotes || undefined,
        linkedSiteAssessmentId: createForm.linkedSiteAssessmentId || undefined,
      });
      setShowCreateForm(false);
      setCreateForm({
        title: '',
        description: '',
        designStage: configuredStages[0] || 'concept_design',
        applicableScope: '',
        designNotes: '',
        architectInternalNotes: '',
        linkedSiteAssessmentId: '',
      });
      await loadWorkspace(activeProjectId);
      await openPackageDetail(res.designPackage.id);
      setFeedback(
        `Draft design package ${res.designPackage.packageReference} v1 created.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create draft design package.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraftPackage = async (e) => {
    e.preventDefault();
    if (!packageDetail?.designPackage || !editPackageForm) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectUpdateDesignPackage(
        packageDetail.designPackage.id,
        {
          title: editPackageForm.title,
          description: editPackageForm.description,
          designStage: editPackageForm.designStage,
          applicableScope: editPackageForm.applicableScope,
          designNotes: editPackageForm.designNotes,
          architectInternalNotes: editPackageForm.architectInternalNotes,
          linkedSiteAssessmentId: editPackageForm.linkedSiteAssessmentId || null,
          expectedConcurrencyVersion: packageDetail.designPackage.concurrencyVersion,
        }
      );
      await Promise.all([
        loadWorkspace(activeProjectId),
        openPackageDetail(res.designPackage.id),
      ]);
      setFeedback(
        `Saved draft ${res.designPackage.packageReference} v${res.designPackage.packageVersion}.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save draft design package.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddDrawing = async (e) => {
    e.preventDefault();
    if (!packageDetail?.designPackage || !drawingForm.file) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectAddDrawing(
        packageDetail.designPackage.id,
        {
          file: drawingForm.file,
          title: drawingForm.title,
          category: drawingForm.category,
          description: drawingForm.description,
          sheetNumber: drawingForm.sheetNumber,
          scale: drawingForm.scale,
          revisionRemarks: drawingForm.revisionRemarks,
          expectedConcurrencyVersion: packageDetail.designPackage.concurrencyVersion,
        }
      );
      setDrawingForm({
        title: '',
        category: 'floor_plan',
        description: '',
        sheetNumber: '',
        scale: '',
        revisionRemarks: 'Initial issue for design review',
        file: null,
      });
      await Promise.all([
        loadWorkspace(activeProjectId),
        openPackageDetail(res.designPackage.id),
      ]);
      setFeedback('Architectural drawing uploaded and assigned unique drawing reference.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to upload architectural drawing.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDrawingMetadata = async (e, drawingId) => {
    e.preventDefault();
    if (!packageDetail?.designPackage) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectUpdateDrawingMetadata(
        packageDetail.designPackage.id,
        drawingId,
        {
          ...drawingMetaEdit,
          expectedConcurrencyVersion: packageDetail.designPackage.concurrencyVersion,
        }
      );
      setEditingDrawingId('');
      await openPackageDetail(res.designPackage.id);
      setFeedback('Drawing metadata updated.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update drawing metadata.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadDrawingRevision = async (e, drawingId) => {
    e.preventDefault();
    if (!packageDetail?.designPackage || !revisionUploadFile) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectUploadDrawingRevision(
        packageDetail.designPackage.id,
        drawingId,
        {
          file: revisionUploadFile,
          revisionRemarks: revisionUploadRemarks,
          expectedConcurrencyVersion: packageDetail.designPackage.concurrencyVersion,
        }
      );
      setRevisionUploadDrawingId('');
      setRevisionUploadRemarks('');
      setRevisionUploadFile(null);
      await Promise.all([
        loadWorkspace(activeProjectId),
        openPackageDetail(res.designPackage.id),
      ]);
      setFeedback('New drawing revision uploaded while preserving full revision history.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to upload drawing revision.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteDraftDrawing = async (drawingId) => {
    if (!packageDetail?.designPackage) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectDeleteDraftDrawing(
        packageDetail.designPackage.id,
        drawingId
      );
      await Promise.all([
        loadWorkspace(activeProjectId),
        openPackageDetail(res.designPackage.id),
      ]);
      setFeedback('Draft drawing removed from package.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to delete draft drawing.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitPackage = async () => {
    if (!packageDetail?.designPackage) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectSubmitDesignPackage(
        packageDetail.designPackage.id,
        packageDetail.designPackage.concurrencyVersion
      );
      await Promise.all([
        loadWorkspace(activeProjectId),
        openPackageDetail(res.designPackage.id),
      ]);
      setFeedback(
        `Design package ${res.designPackage.packageReference} v${res.designPackage.packageVersion} submitted to customer (awaiting review).`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit architectural design package.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePackageRevision = async () => {
    if (!packageDetail?.designPackage) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectCreateDesignPackageRevision(
        packageDetail.designPackage.id
      );
      await Promise.all([
        loadWorkspace(activeProjectId),
        openPackageDetail(res.designPackage.id),
      ]);
      setFeedback(
        `Created new draft revision ${res.designPackage.packageReference} v${res.designPackage.packageVersion}.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create design package revision.');
    } finally {
      setBusy(false);
    }
  };

  const handleRouteRevision = async (e) => {
    e.preventDefault();
    if (!packageDetail?.designPackage) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectRouteDesignRevision(
        packageDetail.designPackage.id,
        routeRevisionForm
      );
      setShowRouteRevision(false);
      setRouteRevisionForm({ summary: '', reason: '', impact: '' });
      await Promise.all([
        loadWorkspace(activeProjectId),
        openPackageDetail(res.designPackage.id),
      ]);
      setFeedback(
        `Scope/requirements revision routed to R01 (${res.revisionReferral?.requestId}). Approved brief v${res.revisionReferral?.currentRequirementsVersion} was preserved without overwrite.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to route scope/requirements revision.');
    } finally {
      setBusy(false);
    }
  };

  const fetchBlobForRole = async (packageId, drawingId, opts) => {
    if (isArchitect) {
      return consultationService.architectFetchDrawingBlob(packageId, drawingId, opts);
    }
    if (isCustomer) {
      return consultationService.customerFetchDrawingBlob(packageId, drawingId, opts);
    }
    return consultationService.adminFetchDrawingBlob(packageId, drawingId, opts);
  };

  const handleDownloadDrawing = async (drawingId, revisionNumber) => {
    if (!packageDetail?.designPackage) return;
    setErrorMsg('');
    try {
      const { blob, fileName } = await fetchBlobForRole(
        packageDetail.designPackage.id,
        drawingId,
        { revisionNumber, inline: false }
      );
      triggerBlobDownload(blob, fileName);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to download architectural drawing.');
    }
  };

  const handlePreviewDrawing = async (drawing, revision) => {
    if (!packageDetail?.designPackage) return;
    setErrorMsg('');
    try {
      const { blob, contentType, fileName } = await fetchBlobForRole(
        packageDetail.designPackage.id,
        drawing.id,
        { revisionNumber: revision.revisionNumber, inline: true }
      );
      const url = URL.createObjectURL(blob);
      setPreviewState((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return {
          url,
          mimeType: contentType,
          fileName,
          drawingTitle: `${drawing.drawingReference} — ${drawing.title}`,
          revisionLabel: revision.revisionLabel,
        };
      });
    } catch (err) {
      setErrorMsg(err.message || 'Inline preview is unavailable for this drawing format.');
    }
  };

  const pkg = packageDetail?.designPackage;
  const completeness = packageDetail?.completeness;
  const readiness = projectContext?.readiness || packageDetail?.readiness;
  const isDraftPkg = pkg?.status === 'draft';

  return (
    <div className="workspace-stack" data-testid="architectural-design-panel">
      <Card
        className="dashboard-card"
        title={
          isArchitect
            ? 'Architectural Design & Drawing Packages (R02 · M05 · CP8)'
            : isAdmin
              ? 'Architectural Design Governance View (Admin · CP8)'
              : 'Architectural Design Packages & Drawings (R01 · M05)'
        }
        subtitle={
          isArchitect
            ? 'Review approved requirements, consultation outcomes, site assessment constraints, and progression readiness before creating and submitting architectural drawing packages.'
            : 'Inspect submitted architectural design packages, drawing sets, and revision history for your authorized project.'
        }
      >
        <div className="action-row" style={{ marginBottom: '12px' }}>
          {onBack && (
            <Button size="small" variant="outline" onClick={onBack}>
              &larr; Back
            </Button>
          )}
          {isArchitect && (
            <Button
              size="small"
              variant="primary"
              disabled={!activeProjectId || !readiness?.canProceedToArchitecturalDesign}
              onClick={() => setShowCreateForm((p) => !p)}
              data-testid="toggle-create-design-package-btn"
            >
              {showCreateForm ? 'Close New Package Form' : '+ Create Design Package'}
            </Button>
          )}
          {isArchitect && activeProjectId && (
            <Button
              size="small"
              variant="outline"
              disabled={busy}
              onClick={handleCheckProgression}
              data-testid="check-design-progression-btn"
            >
              Check Design Progression Gate
            </Button>
          )}
          <Button size="small" variant="outline" onClick={() => loadWorkspace(activeProjectId)}>
            Refresh
          </Button>
        </div>

        <div className="three-col-grid" style={{ marginBottom: '12px' }}>
          {!isAdmin && (
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="cp8-project-select">
                Authorized Project
              </label>
              <select
                id="cp8-project-select"
                className="input-control select-control"
                value={activeProjectId}
                onChange={(e) => {
                  setSelectedProjectId(e.target.value);
                  setPackageDetail(null);
                  setSelectedPackageId('');
                }}
              >
                {projects.length === 0 && <option value="">No authorized projects</option>}
                {projects.map((p) => (
                  <option key={p.projectId} value={p.projectId}>
                    {p.projectName} ({p.engagementCode}) — Brief v{p.currentRequirementsVersion}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label" htmlFor="cp8-status-filter">
              Filter by Status
            </label>
            <select
              id="cp8-status-filter"
              className="input-control select-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {PACKAGE_STATUS_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {!isAdmin && (
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="cp8-stage-filter">
                Filter by Design Stage
              </label>
              <select
                id="cp8-stage-filter"
                className="input-control select-control"
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
              >
                <option value="">All Design Stages</option>
                {configuredStages.map((st) => (
                  <option key={st} value={st}>
                    {stageLabel(st)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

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

        {notifications.length > 0 && (
          <div className="alert alert-info" style={{ marginBottom: '12px' }}>
            <span>
              <strong>Design Updates:</strong>{' '}
              {notifications
                .slice(0, 2)
                .map((n) => n.message)
                .join(' | ')}
            </span>
          </div>
        )}

        {/* Section A: Design Readiness & Blocking Reasons (Items 01-09) */}
        {readiness && (
          <div
            className={`alert ${readiness.canProceedToArchitecturalDesign ? 'alert-success' : 'alert-warning'}`}
            style={{ marginBottom: '14px' }}
            data-testid="cp8-readiness-banner"
          >
            <div>
              <strong>
                Architectural Design Readiness:{' '}
                {readiness.canProceedToArchitecturalDesign
                  ? 'Authorized to Create & Submit Design Packages'
                  : `Blocked (${readiness.unresolvedBlockers.length} unresolved gate(s))`}
              </strong>
              <div className="muted-note" style={{ color: 'inherit' }}>
                Feasibility: {readiness.feasibilityStatus} (Current Brief Reviewed:{' '}
                {readiness.feasibilityCurrentVersionReviewed ? 'Yes' : 'No'}) · Scope Approved:{' '}
                {readiness.scopeApproved ? 'Yes' : 'No'} · Submitted Site Assessment:{' '}
                {readiness.hasSubmittedSiteAssessment ? 'Yes' : 'No'} · Outstanding Specialist
                Investigations: {readiness.outstandingInvestigationsCount}
              </div>
              {readiness.unresolvedBlockers.length > 0 && (
                <ul className="reason-list" style={{ marginTop: '8px' }}>
                  {readiness.unresolvedBlockers.map((b) => (
                    <li key={b.id}>
                      <strong>[{b.category}]</strong> {b.message} —{' '}
                      <em>Action: {b.correctiveAction}</em>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Canonical Context Summary, Consultation Outcomes, Site Assessments & Feasibility */}
        {projectContext && (
          <div className="subcard" style={{ marginBottom: '16px' }}>
            <h4 style={{ marginTop: 0 }}>
              Canonical Project Readiness Context — {projectContext.project.projectName}
            </h4>
            <div className="review-detail-grid" style={{ marginBottom: '12px' }}>
              <div>
                <strong>Approved Customer Requirements (v{projectContext.project.approvedRequirementsVersion})</strong>
                <p>
                  {projectContext.project.propertyType} · {projectContext.project.intendedUse} ·
                  Scope {projectContext.project.scopeVersion} ({projectContext.project.scopeApprovalStatus})
                  <br />
                  Address: {projectContext.project.propertyAddress}
                  <br />
                  Customer Plot: {projectContext.project.customerPlot.plotShape || '—'}{' '}
                  {projectContext.project.customerPlot.plotLength} ×{' '}
                  {projectContext.project.customerPlot.plotWidth}{' '}
                  {projectContext.project.customerPlot.dimensionUnit} (
                  {projectContext.project.customerPlot.totalPlotArea}{' '}
                  {projectContext.project.customerPlot.areaUnit})
                </p>
                {projectContext.approvedRequirements?.constructionRequirements?.summary && (
                  <p className="muted-note">
                    Requirements: {projectContext.approvedRequirements.constructionRequirements.summary}
                  </p>
                )}
                {projectContext.approvedRequirements?.architecturalPreferences && (
                  <p className="muted-note">
                    Preferences:{' '}
                    {[
                      ...(projectContext.approvedRequirements.architecturalPreferences
                        .stylePreferences || []),
                      ...(projectContext.approvedRequirements.architecturalPreferences
                        .functionalRequirements || []),
                      projectContext.approvedRequirements.architecturalPreferences
                        .additionalNotes,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Standard'}
                  </p>
                )}
              </div>

              <div>
                <strong>Feasibility &amp; Specialist Investigations</strong>
                <p>
                  Decision: <strong>{projectContext.feasibility.status}</strong>
                  {projectContext.feasibility.remarks
                    ? ` — ${projectContext.feasibility.remarks}`
                    : ''}
                  <br />
                  Open Conditions: {(projectContext.feasibility.conditions || []).filter((c) => c.status === 'open').length}
                  {' · '}Outstanding Specialist Investigations:{' '}
                  {projectContext.outstandingSpecialistInvestigations.length}
                </p>
                {projectContext.outstandingSpecialistInvestigations.length > 0 && (
                  <ul className="reason-list">
                    {projectContext.outstandingSpecialistInvestigations.map((inv) => (
                      <li key={inv.id}>
                        [{inv.discipline}] {inv.title} ({inv.status}) — {inv.reportReference}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <strong>Consultation Outcomes &amp; Preferences ({projectContext.consultationOutcomes.length})</strong>
                {projectContext.consultationOutcomes.length === 0 ? (
                  <p className="muted-text">No consultations recorded yet.</p>
                ) : (
                  <div className="doc-list">
                    {projectContext.consultationOutcomes.slice(0, 3).map((co) => (
                      <div key={co.id} className="doc-row">
                        <div>
                          <strong>{co.title}</strong> ({co.consultationDate} · {co.status})
                          {co.discussionSummary && (
                            <div className="muted-note">{co.discussionSummary}</div>
                          )}
                          {(co.capturedPreferences || []).length > 0 && (
                            <div className="muted-note">
                              Preferences: {co.capturedPreferences.join(', ')}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <strong>Submitted Site Assessments &amp; Surveyed Measurements ({projectContext.siteAssessments.length})</strong>
                {projectContext.siteAssessments.length === 0 ? (
                  <p className="muted-text">No submitted site assessment reports yet.</p>
                ) : (
                  <div className="doc-list">
                    {projectContext.siteAssessments.map((sa) => (
                      <div key={sa.id} className="doc-row">
                        <div>
                          <strong>
                            {sa.reportReference} rev #{sa.revisionNumber}
                          </strong>{' '}
                          <span className={`status-pill ${statusPillClass(sa.status)}`}>
                            {sa.status}
                          </span>
                          <div className="muted-note">
                            Surveyed: {sa.surveyedMeasurements?.plotShape}{' '}
                            {sa.surveyedMeasurements?.surveyedLength} ×{' '}
                            {sa.surveyedMeasurements?.surveyedWidth}{' '}
                            {sa.surveyedMeasurements?.dimensionUnit} (
                            {sa.surveyedMeasurements?.surveyedArea}{' '}
                            {sa.surveyedMeasurements?.areaUnit})
                          </div>
                          {(sa.identifiedConstraints || []).length > 0 && (
                            <div className="muted-note">
                              Constraints: {sa.identifiedConstraints.join('; ')}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {projectContext.designPolicy && (
              <div className="muted-note">
                <strong>Policy:</strong> Allowed drawing formats:{' '}
                {projectContext.designPolicy.allowedDrawingFormats
                  .map((f) => f.toUpperCase())
                  .join(', ')}{' '}
                (max {formatBytes(projectContext.designPolicy.maxDrawingBytes)} per file) · Stages
                sign-off: {projectContext.designPolicy.stagesApprovalReference || 'Pending'} ·
                Stage deliverables policy:{' '}
                {projectContext.designPolicy.deliverablesApproved
                  ? projectContext.designPolicy.deliverablesApprovalReference
                  : 'Advisory until business sign-off'}
              </div>
            )}
          </div>
        )}

        {/* Section B: Create New Design Package Draft Form */}
        {isArchitect && showCreateForm && (
          <form
            onSubmit={handleCreatePackage}
            className="decision-box"
            style={{ marginBottom: '16px' }}
            data-testid="create-design-package-form"
          >
            <h4 className="subsection-heading">Create Architectural Design Package (Draft)</h4>
            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cp8-new-title">
                  Package Title *
                </label>
                <input
                  id="cp8-new-title"
                  className="input-control"
                  value={createForm.title}
                  onChange={(e) => setCreateForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., Preliminary Architectural Drawing Set"
                  required
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp8-new-stage">
                  Design Stage *
                </label>
                <select
                  id="cp8-new-stage"
                  className="input-control select-control"
                  value={createForm.designStage}
                  onChange={(e) => setCreateForm((p) => ({ ...p, designStage: e.target.value }))}
                >
                  {configuredStages.map((st) => (
                    <option key={st} value={st}>
                      {stageLabel(st)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cp8-new-scope">
                  Applicable Scope *
                </label>
                <input
                  id="cp8-new-scope"
                  className="input-control"
                  value={createForm.applicableScope}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, applicableScope: e.target.value }))
                  }
                  placeholder="e.g., G+1 Residence Concept, Floor Plans & Elevations"
                  required
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp8-new-sa">
                  Linked Site Assessment (Optional)
                </label>
                <select
                  id="cp8-new-sa"
                  className="input-control select-control"
                  value={createForm.linkedSiteAssessmentId}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, linkedSiteAssessmentId: e.target.value }))
                  }
                >
                  <option value="">None selected</option>
                  {(projectContext?.siteAssessments || []).map((sa) => (
                    <option key={sa.id} value={sa.id}>
                      {sa.reportReference} rev #{sa.revisionNumber} ({sa.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="cp8-new-desc">
                Description
              </label>
              <textarea
                id="cp8-new-desc"
                rows={2}
                className="input-control"
                value={createForm.description}
                onChange={(e) => setCreateForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Design rationale, spatial zoning, setback compliance summary..."
              />
            </div>

            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cp8-new-notes">
                  Design Notes (Customer-Visible)
                </label>
                <textarea
                  id="cp8-new-notes"
                  rows={2}
                  className="input-control"
                  value={createForm.designNotes}
                  onChange={(e) => setCreateForm((p) => ({ ...p, designNotes: e.target.value }))}
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp8-new-internal-notes">
                  Architect Internal Notes (Hidden from Customer)
                </label>
                <textarea
                  id="cp8-new-internal-notes"
                  rows={2}
                  className="input-control"
                  value={createForm.architectInternalNotes}
                  onChange={(e) =>
                    setCreateForm((p) => ({ ...p, architectInternalNotes: e.target.value }))
                  }
                />
              </div>
            </div>

            <Button type="submit" variant="primary" loading={busy} data-testid="create-design-package-submit">
              Save Design Package Draft
            </Button>
          </form>
        )}

        {/* Design Packages List */}
        {loading ? (
          <div className="loading-inline">
            <div className="loader-spinner small" />
            <span>Loading architectural design packages...</span>
          </div>
        ) : packages.length === 0 ? (
          <div className="empty-state">
            {isArchitect
              ? 'No architectural design packages created yet for the selected filter.'
              : 'No submitted architectural design packages are available yet.'}
          </div>
        ) : (
          <div className="workspace-stack" data-testid="design-packages-list">
            {packages.map((item) => (
              <div
                key={item.id}
                className={`list-row-card ${selectedPackageId === item.id ? 'selected-row' : ''}`}
                onClick={() => openPackageDetail(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && openPackageDetail(item.id)}
              >
                <div className="list-row-main">
                  <strong>
                    {item.packageReference} v{item.packageVersion} — {item.title}
                  </strong>
                  <span className="muted-text">
                    Stage: {stageLabel(item.designStage)} · Scope: {item.applicableScope} · Req v
                    {item.associatedRequirementsVersion} · Drawings: {(item.drawings || []).length}
                  </span>
                  <span className="muted-text">
                    Author: {item.architectName || 'Architect'} · Created:{' '}
                    {formatDateTime(item.createdAt)} · Updated: {formatDateTime(item.updatedAt)}
                  </span>
                </div>
                <span className={`status-pill ${statusPillClass(item.status)}`}>{item.status}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {detailLoading && (
        <Card className="dashboard-card">
          <div className="loading-inline">
            <div className="loader-spinner small" />
            <span>Loading architectural design package details...</span>
          </div>
        </Card>
      )}

      {/* Selected Design Package Detail & Drawings */}
      {pkg && !detailLoading && (
        <Card
          className="dashboard-card"
          title={`${pkg.packageReference} v${pkg.packageVersion} — ${pkg.title}`}
          subtitle={`Stage: ${stageLabel(pkg.designStage)} · Requirements v${pkg.associatedRequirementsVersion} (${pkg.associatedScopeVersion}) · Author: ${pkg.architectName || 'Architect'}`}
        >
          <div className="detail-meta-strip">
            <span className={`status-pill ${statusPillClass(pkg.status)}`}>{pkg.status}</span>
            <span>
              <strong>Created:</strong> {formatDateTime(pkg.createdAt)}
            </span>
            <span>
              <strong>Last Updated:</strong> {formatDateTime(pkg.updatedAt)}
            </span>
            {pkg.submittedAt && (
              <span>
                <strong>Submitted:</strong> {formatDateTime(pkg.submittedAt)}
              </span>
            )}
            {pkg.linkedSiteAssessmentReference && (
              <span>
                <strong>Site Assessment:</strong> {pkg.linkedSiteAssessmentReference}
              </span>
            )}
          </div>

          <p>
            <strong>Applicable Scope:</strong> {pkg.applicableScope}
          </p>
          {pkg.description && (
            <p>
              <strong>Description:</strong> {pkg.description}
            </p>
          )}
          {pkg.designNotes && (
            <p>
              <strong>Design Notes:</strong> {pkg.designNotes}
            </p>
          )}
          {!isCustomer && pkg.architectInternalNotes && (
            <p>
              <strong>Architect Internal Notes:</strong> {pkg.architectInternalNotes}
            </p>
          )}

          {/* Completeness Check Banner (Item 35) */}
          {completeness && (
            <div
              className={`alert ${completeness.complete ? 'alert-success' : 'alert-warning'}`}
              style={{ marginBottom: '14px' }}
              data-testid="cp8-completeness-banner"
            >
              <div>
                <strong>
                  Package Completeness ({stageLabel(completeness.designStage)}):{' '}
                  {completeness.complete ? 'Complete for Submission' : 'Incomplete'}
                </strong>
                <div className="muted-note" style={{ color: 'inherit' }}>
                  Drawings Attached: {completeness.drawingCount} · Present Categories:{' '}
                  {completeness.presentCategories.length > 0
                    ? completeness.presentCategories.map(categoryLabel).join(', ')
                    : 'None'}
                  {completeness.missingCategories.length > 0 &&
                    ` · Missing Stage Categories: ${completeness.missingCategories
                      .map(categoryLabel)
                      .join(', ')} (${completeness.advisoryOnly ? 'Advisory' : 'Required'})`}
                </div>
              </div>
            </div>
          )}

          {/* Architect Package Actions */}
          {isArchitect && (
            <div className="action-row" style={{ marginBottom: '16px' }}>
              {isDraftPkg && (
                <Button
                  size="small"
                  variant="primary"
                  disabled={busy || (pkg.drawings || []).length === 0}
                  onClick={handleSubmitPackage}
                  data-testid="submit-design-package-btn"
                >
                  Submit Design Package for Review
                </Button>
              )}
              {!isDraftPkg && pkg.status !== 'superseded' && (
                <Button
                  size="small"
                  variant="primary"
                  disabled={busy}
                  onClick={handleCreatePackageRevision}
                  data-testid="create-package-revision-btn"
                >
                  Create New Package Revision (v{pkg.packageVersion + 1} Draft)
                </Button>
              )}
              <Button
                size="small"
                variant="outline"
                onClick={() => setShowRouteRevision((p) => !p)}
              >
                {showRouteRevision ? 'Cancel Brief Revision Referral' : 'Route Scope Revision to R01'}
              </Button>
            </div>
          )}

          {/* Route Scope/Requirements Revision to R01 (Item 39) */}
          {isArchitect && showRouteRevision && (
            <form
              onSubmit={handleRouteRevision}
              className="decision-box"
              style={{ marginBottom: '16px' }}
            >
              <h4 className="subsection-heading">
                Route Scope / Requirements Revision Request to R01 (Non-Destructive)
              </h4>
              <div className="input-group">
                <label className="input-label">Revision Summary *</label>
                <input
                  className="input-control"
                  value={routeRevisionForm.summary}
                  onChange={(e) =>
                    setRouteRevisionForm((p) => ({ ...p, summary: e.target.value }))
                  }
                  placeholder="e.g., East setback adjustment due to surveyed boundary"
                  required
                />
              </div>
              <div className="two-col-grid">
                <div className="input-group">
                  <label className="input-label">Reason *</label>
                  <textarea
                    rows={2}
                    className="input-control"
                    value={routeRevisionForm.reason}
                    onChange={(e) =>
                      setRouteRevisionForm((p) => ({ ...p, reason: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Impact on Design &amp; Scope *</label>
                  <textarea
                    rows={2}
                    className="input-control"
                    value={routeRevisionForm.impact}
                    onChange={(e) =>
                      setRouteRevisionForm((p) => ({ ...p, impact: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>
              <Button type="submit" size="small" variant="primary" loading={busy}>
                Submit Referral to R01
              </Button>
            </form>
          )}

          {/* Edit Draft Package Form */}
          {isArchitect && isDraftPkg && editPackageForm && (
            <form
              onSubmit={handleSaveDraftPackage}
              className="subcard"
              style={{ marginBottom: '16px' }}
            >
              <h4 style={{ marginTop: 0 }}>Edit Draft Package Metadata</h4>
              <div className="two-col-grid">
                <div className="input-group">
                  <label className="input-label">Title *</label>
                  <input
                    className="input-control"
                    value={editPackageForm.title}
                    onChange={(e) =>
                      setEditPackageForm((p) => ({ ...p, title: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Design Stage *</label>
                  <select
                    className="input-control select-control"
                    value={editPackageForm.designStage}
                    onChange={(e) =>
                      setEditPackageForm((p) => ({ ...p, designStage: e.target.value }))
                    }
                  >
                    {configuredStages.map((st) => (
                      <option key={st} value={st}>
                        {stageLabel(st)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="input-group">
                <label className="input-label">Applicable Scope *</label>
                <input
                  className="input-control"
                  value={editPackageForm.applicableScope}
                  onChange={(e) =>
                    setEditPackageForm((p) => ({ ...p, applicableScope: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="two-col-grid">
                <div className="input-group">
                  <label className="input-label">Description</label>
                  <textarea
                    rows={2}
                    className="input-control"
                    value={editPackageForm.description}
                    onChange={(e) =>
                      setEditPackageForm((p) => ({ ...p, description: e.target.value }))
                    }
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Design Notes</label>
                  <textarea
                    rows={2}
                    className="input-control"
                    value={editPackageForm.designNotes}
                    onChange={(e) =>
                      setEditPackageForm((p) => ({ ...p, designNotes: e.target.value }))
                    }
                  />
                </div>
              </div>
              <Button type="submit" size="small" variant="outline" loading={busy}>
                Save Draft Changes
              </Button>
            </form>
          )}

          {/* Upload New Architectural Drawing Form (Items 18-27) */}
          {isArchitect && isDraftPkg && (
            <form
              onSubmit={handleAddDrawing}
              className="decision-box"
              style={{ marginBottom: '16px' }}
              data-testid="add-drawing-form"
            >
              <h4 className="subsection-heading">Add Architectural Drawing to Draft Package</h4>
              <div className="three-col-grid">
                <div className="input-group">
                  <label className="input-label" htmlFor="cp8-drw-title">
                    Drawing Title *
                  </label>
                  <input
                    id="cp8-drw-title"
                    className="input-control"
                    value={drawingForm.title}
                    onChange={(e) =>
                      setDrawingForm((p) => ({ ...p, title: e.target.value }))
                    }
                    placeholder="e.g., Ground Floor Plan"
                    required
                  />
                </div>
                <div className="input-group">
                  <label className="input-label" htmlFor="cp8-drw-cat">
                    Drawing Category *
                  </label>
                  <select
                    id="cp8-drw-cat"
                    className="input-control select-control"
                    value={drawingForm.category}
                    onChange={(e) =>
                      setDrawingForm((p) => ({ ...p, category: e.target.value }))
                    }
                  >
                    {DRAWING_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="input-group">
                  <label className="input-label" htmlFor="cp8-drw-sheet">
                    Sheet Number / Scale
                  </label>
                  <div className="two-col-grid" style={{ gap: '6px' }}>
                    <input
                      id="cp8-drw-sheet"
                      className="input-control"
                      placeholder="A-101"
                      value={drawingForm.sheetNumber}
                      onChange={(e) =>
                        setDrawingForm((p) => ({ ...p, sheetNumber: e.target.value }))
                      }
                    />
                    <input
                      aria-label="Scale"
                      className="input-control"
                      placeholder="1:100"
                      value={drawingForm.scale}
                      onChange={(e) =>
                        setDrawingForm((p) => ({ ...p, scale: e.target.value }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="two-col-grid">
                <div className="input-group">
                  <label className="input-label" htmlFor="cp8-drw-desc">
                    Drawing Description
                  </label>
                  <input
                    id="cp8-drw-desc"
                    className="input-control"
                    value={drawingForm.description}
                    onChange={(e) =>
                      setDrawingForm((p) => ({ ...p, description: e.target.value }))
                    }
                    placeholder="Dimensions, grid references, and key architectural notes"
                  />
                </div>
                <div className="input-group">
                  <label className="input-label" htmlFor="cp8-drw-remarks">
                    Revision R1 Remarks
                  </label>
                  <input
                    id="cp8-drw-remarks"
                    className="input-control"
                    value={drawingForm.revisionRemarks}
                    onChange={(e) =>
                      setDrawingForm((p) => ({ ...p, revisionRemarks: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="action-row">
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.dwg,.dxf"
                  onChange={(e) =>
                    setDrawingForm((p) => ({ ...p, file: e.target.files?.[0] || null }))
                  }
                  required
                />
                <Button type="submit" size="small" variant="primary" disabled={busy || !drawingForm.file}>
                  Upload Drawing (R1)
                </Button>
              </div>
            </form>
          )}

          {/* Drawings & Revision History List (Items 24-34) */}
          <div className="subcard" style={{ marginBottom: '16px' }}>
            <h4 style={{ marginTop: 0 }}>
              Architectural Drawings &amp; Specifications ({(pkg.drawings || []).length})
            </h4>
            {(pkg.drawings || []).length === 0 ? (
              <p className="muted-text">No drawings uploaded to this package yet.</p>
            ) : (
              <div className="workspace-stack">
                {pkg.drawings.map((drawing) => {
                  const latest = drawing.latestRevision;
                  const isEditingMeta = editingDrawingId === drawing.id;
                  const isUploadingRev = revisionUploadDrawingId === drawing.id;
                  return (
                    <div key={drawing.id} className="decision-box" data-testid={`drawing-card-${drawing.id}`}>
                      <div className="doc-title-row">
                        <div>
                          <strong>
                            {drawing.drawingReference} — {drawing.title}
                          </strong>{' '}
                          <span className="status-pill pill-blue">
                            {categoryLabel(drawing.category)}
                          </span>
                          <div className="admin-user-meta">
                            Current Revision: <strong>R{drawing.currentRevisionNumber}</strong> ·
                            Approved Revision:{' '}
                            <strong>
                              {drawing.approvedRevisionNumber
                                ? `R${drawing.approvedRevisionNumber}`
                                : 'Pending Review (None)'}
                            </strong>
                            {drawing.sheetNumber ? ` · Sheet: ${drawing.sheetNumber}` : ''}
                            {drawing.scale ? ` · Scale: ${drawing.scale}` : ''}
                          </div>
                          {drawing.description && (
                            <div className="muted-note">{drawing.description}</div>
                          )}
                        </div>
                        <div className="doc-actions">
                          {latest && latest.previewSupported && (
                            <Button
                              size="small"
                              variant="outline"
                              onClick={() => handlePreviewDrawing(drawing, latest)}
                            >
                              Preview Latest (R{latest.revisionNumber})
                            </Button>
                          )}
                          {latest && (
                            <Button
                              size="small"
                              variant="outline"
                              onClick={() =>
                                handleDownloadDrawing(drawing.id, latest.revisionNumber)
                              }
                            >
                              Download {latest.fileFormat?.toUpperCase()} (R{latest.revisionNumber})
                            </Button>
                          )}
                          {isArchitect && isDraftPkg && (
                            <>
                              <Button
                                size="small"
                                variant="outline"
                                onClick={() => {
                                  setEditingDrawingId(isEditingMeta ? '' : drawing.id);
                                  setDrawingMetaEdit({
                                    title: drawing.title || '',
                                    category: drawing.category || 'floor_plan',
                                    description: drawing.description || '',
                                    sheetNumber: drawing.sheetNumber || '',
                                    scale: drawing.scale || '',
                                  });
                                }}
                              >
                                {isEditingMeta ? 'Close Edit' : 'Edit Metadata'}
                              </Button>
                              <Button
                                size="small"
                                variant="primary"
                                onClick={() =>
                                  setRevisionUploadDrawingId(isUploadingRev ? '' : drawing.id)
                                }
                              >
                                {isUploadingRev
                                  ? 'Cancel Revision'
                                  : `+ Upload R${drawing.currentRevisionNumber + 1}`}
                              </Button>
                              {!drawing.revisions.some((r) => r.status !== 'draft') && (
                                <Button
                                  size="small"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() => handleDeleteDraftDrawing(drawing.id)}
                                >
                                  Remove Draft
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {isEditingMeta && isArchitect && isDraftPkg && (
                        <form
                          onSubmit={(e) => handleSaveDrawingMetadata(e, drawing.id)}
                          className="subcard"
                          style={{ marginTop: '10px' }}
                        >
                          <div className="three-col-grid">
                            <input
                              className="input-control"
                              value={drawingMetaEdit.title}
                              onChange={(e) =>
                                setDrawingMetaEdit((p) => ({ ...p, title: e.target.value }))
                              }
                              required
                            />
                            <select
                              className="input-control select-control"
                              value={drawingMetaEdit.category}
                              onChange={(e) =>
                                setDrawingMetaEdit((p) => ({ ...p, category: e.target.value }))
                              }
                            >
                              {DRAWING_CATEGORIES.map((c) => (
                                <option key={c.value} value={c.value}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                            <input
                              className="input-control"
                              placeholder="Description"
                              value={drawingMetaEdit.description}
                              onChange={(e) =>
                                setDrawingMetaEdit((p) => ({
                                  ...p,
                                  description: e.target.value,
                                }))
                              }
                            />
                          </div>
                          <Button type="submit" size="small" variant="primary" loading={busy} style={{ marginTop: '8px' }}>
                            Save Drawing Metadata
                          </Button>
                        </form>
                      )}

                      {isUploadingRev && isArchitect && isDraftPkg && (
                        <form
                          onSubmit={(e) => handleUploadDrawingRevision(e, drawing.id)}
                          className="subcard"
                          style={{ marginTop: '10px' }}
                        >
                          <h5 style={{ marginTop: 0 }}>
                            Upload Revision R{drawing.currentRevisionNumber + 1} for{' '}
                            {drawing.drawingReference}
                          </h5>
                          <div className="two-col-grid">
                            <input
                              className="input-control"
                              placeholder="Mandatory revision remarks (min 3 chars) *"
                              value={revisionUploadRemarks}
                              onChange={(e) => setRevisionUploadRemarks(e.target.value)}
                              required
                            />
                            <input
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,.webp,.dwg,.dxf"
                              onChange={(e) =>
                                setRevisionUploadFile(e.target.files?.[0] || null)
                              }
                              required
                            />
                          </div>
                          <Button
                            type="submit"
                            size="small"
                            variant="primary"
                            disabled={busy || !revisionUploadFile}
                            style={{ marginTop: '8px' }}
                          >
                            Upload Revision R{drawing.currentRevisionNumber + 1}
                          </Button>
                        </form>
                      )}

                      {/* Immutable Drawing Revision History Table */}
                      <div className="doc-list" style={{ marginTop: '10px' }}>
                        {(drawing.revisions || []).map((rev) => (
                          <div key={rev.id} className="doc-row">
                            <div>
                              <strong>{rev.revisionLabel}</strong> · {rev.originalFileName} (
                              {rev.fileFormat?.toUpperCase()} · {formatBytes(rev.sizeBytes)}) ·{' '}
                              <span className={`status-pill ${statusPillClass(rev.status)}`}>
                                {rev.status}
                              </span>
                              <div className="muted-note">
                                Remarks: {rev.revisionRemarks} · Uploaded by {rev.uploadedByName} on{' '}
                                {formatDateTime(rev.uploadedAt)} · Req v
                                {rev.associatedRequirementsVersion}
                              </div>
                            </div>
                            <div className="doc-actions">
                              {rev.previewSupported ? (
                                <Button
                                  size="small"
                                  variant="outline"
                                  onClick={() => handlePreviewDrawing(drawing, rev)}
                                >
                                  Preview
                                </Button>
                              ) : (
                                <span className="muted-inline">CAD (Download only)</span>
                              )}
                              <Button
                                size="small"
                                variant="outline"
                                onClick={() =>
                                  handleDownloadDrawing(drawing.id, rev.revisionNumber)
                                }
                              >
                                Download {rev.revisionLabel}
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Package Versions & Audit Trail */}
          {(packageDetail.revisions || []).length > 1 && (
            <div className="subcard" style={{ marginBottom: '16px' }}>
              <h4 style={{ marginTop: 0 }}>
                Package Version History ({packageDetail.revisions.length})
              </h4>
              <div className="doc-list">
                {packageDetail.revisions.map((ver) => (
                  <div key={ver.id} className="doc-row">
                    <div>
                      <strong>
                        {ver.packageReference} v{ver.packageVersion}
                      </strong>{' '}
                      <span className={`status-pill ${statusPillClass(ver.status)}`}>
                        {ver.status}
                      </span>
                      <span className="muted-note">
                        {' '}
                        · {(ver.drawings || []).length} drawing(s) · Updated{' '}
                        {formatDateTime(ver.updatedAt)}
                      </span>
                    </div>
                    <Button
                      size="small"
                      variant={ver.id === pkg.id ? 'primary' : 'outline'}
                      onClick={() => openPackageDetail(ver.id)}
                    >
                      {ver.id === pkg.id ? 'Viewing' : `Open v${ver.packageVersion}`}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(pkg.activityHistory || []).length > 0 && (
            <div className="subcard">
              <h4 style={{ marginTop: 0 }}>Package Activity &amp; Audit History</h4>
              <div className="workspace-stack">
                {pkg.activityHistory.map((entry) => (
                  <div key={entry.id} className="activity-timeline-item">
                    <strong>{entry.action.replaceAll('_', ' ')}</strong> ·{' '}
                    <span className="muted-inline">
                      {formatDateTime(entry.occurredAt)} ({entry.actorRole})
                    </span>
                    {entry.remarks && <div className="muted-note">{entry.remarks}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Inline Drawing Preview Modal (PDF & Images) */}
      {previewState && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-dialog">
            <div className="modal-header">
              <div>
                <div className="modal-title">
                  {previewState.drawingTitle} ({previewState.revisionLabel})
                </div>
                <div className="modal-subtitle">
                  {previewState.fileName} · {previewState.mimeType}
                </div>
              </div>
              <div className="modal-header-actions">
                <Button size="small" variant="outline" onClick={closePreview}>
                  Close Preview
                </Button>
              </div>
            </div>
            <div className="modal-body preview-body">
              {previewState.mimeType === 'application/pdf' ? (
                <iframe
                  title={previewState.fileName}
                  src={previewState.url}
                  className="preview-iframe"
                />
              ) : (
                <img
                  src={previewState.url}
                  alt={previewState.fileName}
                  className="preview-image"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

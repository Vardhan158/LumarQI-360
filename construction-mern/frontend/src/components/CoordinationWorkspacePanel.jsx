import { useCallback, useEffect, useMemo, useState } from 'react';
import { coordinationService } from '../services/coordinationService';
import { Button } from './Button';
import { Card } from './Card';

// Checkpoint 9 — Structural & MEP Coordination workspace.
// One project-level screen shared by the primary architect, assigned specialists (R02)
// and the customer (R01, read-only). Every capability shown here is re-checked by the backend.

const DISCIPLINES = [
  { value: 'structural', label: 'Structural' },
  { value: 'mechanical', label: 'Mechanical' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'plumbing', label: 'Plumbing' },
];

const CATEGORIES_BY_DISCIPLINE = {
  structural: ['structural_drawing', 'foundation_plan', 'framing_plan', 'structural_calculation_sheet', 'technical_specification'],
  mechanical: ['hvac_layout', 'mechanical_schedule', 'mep_coordination_sheet', 'technical_specification'],
  electrical: ['electrical_single_line_diagram', 'lighting_power_layout', 'mep_coordination_sheet', 'technical_specification'],
  plumbing: ['plumbing_riser_diagram', 'drainage_water_supply_plan', 'mep_coordination_sheet', 'technical_specification'],
};

const ISSUE_DISCIPLINES = [...DISCIPLINES, { value: 'architectural', label: 'Architectural' }, { value: 'multi_discipline', label: 'Multi-discipline' }];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const SIGN_OFF_OUTCOMES = ['approved', 'approved_with_conditions', 'revision_required', 'rejected'];

// Mirrors the backend state machine; the server remains the authority.
const ISSUE_NEXT = {
  open: ['assigned'],
  assigned: ['in_progress', 'resolution_submitted'],
  in_progress: ['resolution_submitted'],
  resolution_submitted: ['under_review', 'resolved', 'reopened'],
  under_review: ['resolved', 'reopened'],
  resolved: ['closed', 'reopened'],
  reopened: ['assigned', 'in_progress', 'resolution_submitted'],
  closed: ['reopened'],
};
const SPECIALIST_STATUSES = new Set(['in_progress', 'resolution_submitted']);

const label = (v) => String(v || '').replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());

function pill(status) {
  if (['approved', 'resolved', 'closed', 'signed_off', 'active', 'accepted', 'feasible'].includes(status)) return 'pill-green';
  if (['submitted', 'under_review', 'in_progress', 'assigned', 'resolution_submitted', 'approved_with_conditions', 'requested'].includes(status)) return 'pill-amber';
  if (['revision_required', 'rejected', 'open', 'reopened', 're_review_required', 'critical', 'revoked'].includes(status)) return 'pill-red';
  if (status === 'superseded') return 'pill-slate';
  return 'pill-blue';
}

const StatusPill = ({ value }) => <span className={`status-pill ${pill(value)}`}>{label(value)}</span>;

function formatDateTime(val) {
  if (!val) return '—';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

async function downloadFile(downloadPath) {
  const { blob, fileName } = await coordinationService.fetchFile(downloadPath);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function CoordinationWorkspacePanel({ mode = 'architect', initialProjectId = '' }) {
  const isCustomer = mode === 'customer';
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState(initialProjectId);
  const [context, setContext] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState('');

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (isCustomer || initialProjectId) return undefined;
    let active = true;
    coordinationService
      .listArchitectProjects()
      .then((data) => {
        if (!active) return;
        const list = data.projects || [];
        setProjects(list);
        if (list[0]) setProjectId((prev) => prev || list[0].projectId);
        else setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isCustomer, initialProjectId]);

  useEffect(() => {
    if (!projectId) return undefined;
    let active = true;
    coordinationService
      .getContext(mode, projectId)
      .then((data) => {
        if (!active) return;
        setContext(data);
        setSelectedRecordId((prev) =>
          data.coordinationRecords.some((r) => r.id === prev) ? prev : data.coordinationRecords[0]?.id || ''
        );
      })
      .catch((err) => {
        if (!active) return;
        setContext(null);
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, projectId, reloadKey]);

  const run = useCallback(
    async (fn, message) => {
      setBusy(true);
      setError('');
      setSuccess('');
      try {
        await fn();
        setSuccess(message);
        setReloadKey((k) => k + 1);
        return true;
      } catch (err) {
        const blockers = err.details?.blockers || err.details?.unresolvedBlockers;
        setError(
          blockers?.length
            ? `${err.message} ${blockers.map((b) => b.message || b.reason || '').filter(Boolean).join(' ')}`
            : err.message
        );
        return false;
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const record = useMemo(
    () => context?.coordinationRecords.find((r) => r.id === selectedRecordId) || null,
    [context, selectedRecordId]
  );
  const actor = context?.actorContext;
  const policy = context?.coordinationPolicy;
  const isPrimary = Boolean(actor?.isPrimaryArchitect);
  const canSignOff = (discipline) =>
    !isCustomer &&
    !isPrimary &&
    Boolean(actor?.permissions?.some((p) => p === policy?.signOffPermissionsByDiscipline?.[discipline] || p === policy?.certifyPermission));
  const isAssigned = (discipline) => Boolean(actor?.assignedDisciplines?.includes(discipline));

  if (loading) {
    return (
      <Card title="Structural & MEP Coordination">
        <div className="loading-inline">
          <span className="loader-spinner small" /> Loading coordination workspace…
        </div>
      </Card>
    );
  }

  if (!projectId) {
    return (
      <Card title="Structural & MEP Coordination">
        <div className="empty-state">
          {error ? <div className="alert alert-danger" role="alert">{error}</div> : 'No projects are assigned to you for structural & MEP coordination.'}
        </div>
      </Card>
    );
  }

  return (
    <div className="workspace-stack" data-testid="coordination-workspace">
      <Card
        title="Structural & MEP Coordination"
        subtitle={context ? `${context.project.projectName} · ${context.project.engagementCode}` : undefined}
        headerAction={
          !isCustomer && !initialProjectId && projects.length > 1 ? (
            <select className="input-control select-control" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              {projects.map((p) => (
                <option key={p.projectId} value={p.projectId}>
                  {p.projectName}
                </option>
              ))}
            </select>
          ) : null
        }
      >
        {success && <div className="alert alert-success" role="status">{success}</div>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {context && (
          <p className="muted-note">
            {isCustomer
              ? 'Read-only view of authorized structural and MEP deliverables, professional review statuses and coordination progress.'
              : isPrimary
                ? 'You are the primary architect. Specialists submit and professionals sign off their own disciplines; you coordinate, raise issues and verify resolutions.'
                : `Assigned discipline(s): ${actor.assignedDisciplines.map(label).join(', ') || 'none'}.`}
          </p>
        )}
      </Card>

      {context && (
        <>
          <DesignReferenceSection
            context={context}
            record={record}
            isPrimary={isPrimary}
            isCustomer={isCustomer}
            busy={busy}
            run={run}
            onSelectRecord={setSelectedRecordId}
          />

          {!record ? (
            <Card title="Coordination">
              <div className="empty-state">
                {isCustomer
                  ? 'Structural & MEP coordination has not started for this project yet.'
                  : 'No coordination workspace exists yet for an eligible design package.'}
              </div>
            </Card>
          ) : (
            <>
              {DISCIPLINES.map((d) => (
                <DisciplineSection
                  key={d.value}
                  discipline={d}
                  record={record}
                  context={context}
                  isPrimary={isPrimary}
                  isCustomer={isCustomer}
                  isAssigned={isAssigned(d.value)}
                  busy={busy}
                  run={run}
                />
              ))}
              <IssuesSection
                record={record}
                actor={actor}
                isPrimary={isPrimary}
                isCustomer={isCustomer}
                busy={busy}
                run={run}
              />
              <ProfessionalReviewsSection record={record} canSignOff={canSignOff} busy={busy} run={run} />
              <ReadinessSection record={record} isPrimary={isPrimary} busy={busy} run={run} />
            </>
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Architectural Design Reference
// ---------------------------------------------------------------------------

function DesignReferenceSection({ context, record, isPrimary, isCustomer, busy, run, onSelectRecord }) {
  const [packageId, setPackageId] = useState('');
  const [scope, setScope] = useState('');
  const [notes, setNotes] = useState('');
  const records = context.coordinationRecords;
  // One coordination per package lineage: later versions of a coordinated package are tracked
  // automatically by the existing workspace rather than opening a second one.
  const coordinatedRefs = new Set(records.map((r) => r.packageReference));
  const initiable = context.eligibleDesignPackages.filter((p) => !coordinatedRefs.has(p.packageReference));
  const blockers = context.designReadiness?.unresolvedBlockers || [];

  return (
    <Card title="Architectural Design Reference" subtitle="Approved requirements, site assessment, feasibility and the linked design package">
      <div className="three-col-grid">
        <div>
          <span className="input-label">Requirements</span>
          <div>Version {context.project.approvedRequirementsVersion} · Scope {context.project.scopeVersion} {context.project.scopeApproved ? '(approved)' : '(not approved)'}</div>
        </div>
        <div>
          <span className="input-label">Feasibility</span>
          <div><StatusPill value={context.feasibility?.status} /></div>
        </div>
        <div>
          <span className="input-label">Site assessment</span>
          <div>
            {context.siteAssessments.length
              ? context.siteAssessments.map((a) => (
                  <div key={a.id}>
                    {a.reportReference} R{a.revisionNumber} <StatusPill value={a.status} />
                  </div>
                ))
              : 'None on record'}
          </div>
        </div>
      </div>
      {context.siteAssessments.flatMap((a) => a.specialistInvestigations || []).length > 0 && (
        <div className="muted-note">
          Specialist investigations:{' '}
          {context.siteAssessments
            .flatMap((a) => a.specialistInvestigations || [])
            .map((inv) => `${inv.title} (${label(inv.discipline)}) — ${label(inv.status)}${inv.findingsSummary ? `: ${inv.findingsSummary}` : ''}`)
            .join('; ')}
        </div>
      )}
      {context.siteAssessments.flatMap((a) => a.identifiedConstraints).length > 0 && (
        <p className="muted-note">Site constraints: {context.siteAssessments.flatMap((a) => a.identifiedConstraints).join('; ')}</p>
      )}

      {records.length > 0 && (
        <div className="doc-list">
          {records.map((r) => (
            <div key={r.id} className="doc-row">
              <div className="list-row-main">
                <strong>{r.coordinationReference}</strong> — {r.packageReference}{' '}
                <span data-testid="coordination-active-version">v{r.readiness.packageVersion}</span>{' '}
                <StatusPill value={r.readiness.activePackageStatus} /> ({label(r.designStage)})
                {r.readiness.linkedPackageVersion !== r.readiness.packageVersion && (
                  <div className="muted-text">
                    Initiated against v{r.readiness.linkedPackageVersion}; now evaluated against the current v{r.readiness.packageVersion}.
                  </div>
                )}
                <div className="muted-text">{r.coordinationScopeSummary}</div>
                {r.packageVersionHistory?.length > 1 && !isCustomer && (
                  <div className="muted-text">
                    Version history:{' '}
                    {r.packageVersionHistory.map((h) => `v${h.packageVersion} (${formatDateTime(h.linkedAt)})`).join(' → ')}
                  </div>
                )}
              </div>
              <div className="doc-actions">
                {r.readiness.readyForDesignApprovalReview ? <StatusPill value="approved" /> : <StatusPill value="in_progress" />}
                {r.id !== record?.id && (
                  <Button size="small" variant="outline" onClick={() => onSelectRecord(r.id)}>
                    Open
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {record?.internalCoordinationNotes && !isCustomer && <p className="muted-note">Internal notes: {record.internalCoordinationNotes}</p>}

      {isPrimary && (
        <div className="subcard">
          <h4 className="subsection-heading">Request specialist coordination</h4>
          {blockers.length > 0 && (
            <div className="alert alert-warning">
              Design progression is blocked:
              <ul className="reason-list">
                {blockers.map((b, i) => (
                  <li key={i}>{b.message || b.reason} {b.correctiveAction ? `— ${b.correctiveAction}` : ''}</li>
                ))}
              </ul>
            </div>
          )}
          {initiable.length === 0 ? (
            <p className="muted-text">No eligible (submitted or approved) design package without coordination.</p>
          ) : (
            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="coord-pkg">Design package</label>
                <select id="coord-pkg" className="input-control select-control" value={packageId} onChange={(e) => setPackageId(e.target.value)}>
                  <option value="">Select a package…</option>
                  {initiable.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.packageReference} v{p.packageVersion} — {p.title} ({label(p.status)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="coord-scope">Coordination scope</label>
                <input id="coord-scope" className="input-control" value={scope} onChange={(e) => setScope(e.target.value)} />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="coord-notes">Internal notes (not shown to customer)</label>
                <input id="coord-notes" className="input-control" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <div className="action-row">
                <Button
                  disabled={!packageId}
                  loading={busy}
                  onClick={() =>
                    run(
                      () =>
                        coordinationService.initiate({
                          projectId: context.project.projectId,
                          tenantId: context.project.tenantId,
                          designPackageId: packageId,
                          coordinationScopeSummary: scope || undefined,
                          internalCoordinationNotes: notes || undefined,
                        }),
                      'Coordination workspace created.'
                    )
                  }
                >
                  Start coordination
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Discipline coordination (structural / mechanical / electrical / plumbing)
// ---------------------------------------------------------------------------

function DisciplineSection({ discipline, record, context, isPrimary, isCustomer, isAssigned, busy, run }) {
  const d = discipline.value;
  const summary = record.readiness.disciplines.find((x) => x.discipline === d);
  const assignment = [...record.specialistAssignments].reverse().find((a) => a.discipline === d && a.status !== 'revoked');
  const docs = record.technicalDocuments.filter((doc) => doc.discipline === d);
  const signOffs = record.professionalSignOffs.filter((so) => so.discipline === d);

  const [assignForm, setAssignForm] = useState({ specialistUserId: '', scopeSummary: '', dueDate: '' });
  const [docForm, setDocForm] = useState({ category: CATEGORIES_BY_DISCIPLINE[d][0], title: '', description: '', customerVisible: false, revisionRemarks: 'Initial submission', file: null });
  const [revForm, setRevForm] = useState({ documentId: '', revisionRemarks: '', file: null });
  const [revokeReason, setRevokeReason] = useState('');

  // Only verified professionals an administrator explicitly authorized for this discipline.
  const eligible = context.eligibleSpecialists.filter(
    (s) => s.eligible && (s.authorizedDisciplines || []).includes(d)
  );

  return (
    <Card
      title={`${discipline.label} Coordination`}
      subtitle={summary?.required ? 'Required discipline' : 'Optional discipline'}
      headerAction={<StatusPill value={summary?.ready ? 'approved' : summary?.assignmentStatus || 'unassigned'} />}
    >
      <div className="two-col-grid">
        <div>
          <span className="input-label">Assigned specialist</span>
          <div>
            {assignment ? (
              <>
                {assignment.specialistName || 'Requested — not yet assigned'} <StatusPill value={assignment.status} />
                {!isCustomer && assignment.credentialSnapshot && (
                  <div className="muted-text">
                    Credentials: {label(assignment.credentialSnapshot.credentialStatus)}
                    {assignment.credentialSnapshot.licenseNumber ? ` · Licence ${assignment.credentialSnapshot.licenseNumber}` : ''}
                  </div>
                )}
                {assignment.dueDate && <div className="muted-text">Due {assignment.dueDate}</div>}
              </>
            ) : (
              'Not assigned'
            )}
          </div>
        </div>
        <div>
          <span className="input-label">Status</span>
          <div className="muted-text">
            {summary?.documentCount ?? 0} document(s) · {summary?.openIssuesCount ?? 0} open issue(s)
            {summary?.reReviewRequiredCount ? ` · ${summary.reReviewRequiredCount} re-review required` : ''}
          </div>
        </div>
      </div>

      {docs.length === 0 ? (
        <p className="muted-text">No {discipline.label.toLowerCase()} deliverables submitted yet.</p>
      ) : (
        <div className="doc-list">
          {docs.map((doc) => (
            <div key={doc.id} className="doc-row">
              <div className="list-row-main">
                <div className="doc-title-row">
                  <strong>{doc.documentReference}</strong> {doc.title} <span className="muted-inline">({label(doc.category)})</span>
                  {doc.architecturalReferenceOutdated && <StatusPill value="re_review_required" />}
                  {!isCustomer && <span className="muted-inline">{doc.customerVisible ? ' · Visible to customer' : ' · Internal'}</span>}
                </div>
                <div className="muted-text">
                  Current R{doc.currentRevisionNumber} · Linked to {record.packageReference} v{doc.associatedPackageVersion}
                  {doc.associatedArchitecturalDrawings.length > 0 &&
                    ` · ${doc.associatedArchitecturalDrawings.map((a) => `${a.drawingReference} R${a.revisionNumber}`).join(', ')}`}
                </div>
                {doc.revisions.map((rev) => (
                  <div key={rev.id} className="muted-text">
                    R{rev.revisionNumber} · {rev.originalFileName} · {rev.uploadedByName} · {formatDateTime(rev.uploadedAt)} · <StatusPill value={rev.status} /> — {rev.revisionRemarks}{' '}
                    <button type="button" className="link-button" onClick={() => downloadFile(rev.downloadPath)}>
                      Download
                    </button>
                  </div>
                ))}
              </div>
              {isPrimary && (
                <div className="doc-actions">
                  <Button
                    size="small"
                    variant="outline"
                    loading={busy}
                    onClick={() =>
                      run(
                        () => coordinationService.updateDocument(record.id, doc.id, { customerVisible: !doc.customerVisible }),
                        doc.customerVisible ? 'Document hidden from customer.' : 'Document shared with customer.'
                      )
                    }
                  >
                    {doc.customerVisible ? 'Hide from customer' : 'Share with customer'}
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {signOffs.length > 0 && (
        <div className="muted-text">
          Reviews:{' '}
          {signOffs.map((so) => (
            <span key={so.id}>
              {so.documentReference} R{so.documentRevisionNumber} <StatusPill value={so.outcome} /> <StatusPill value={so.status} />{' '}
            </span>
          ))}
        </div>
      )}

      {summary?.blockers?.length > 0 && !summary.ready && (
        <ul className="reason-list">
          {summary.blockers.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
      )}

      {isPrimary && !assignment && (
        <div className="subcard">
          <h4 className="subsection-heading">Assign {discipline.label.toLowerCase()} specialist</h4>
          {eligible.length === 0 && (
            <p className="muted-text">
              No verified professional is authorized for {discipline.label.toLowerCase()} work on this project yet. An administrator must grant the discipline permission first.
            </p>
          )}
          <div className="three-col-grid">
            <div className="input-group">
              <label className="input-label">Specialist</label>
              <select className="input-control select-control" value={assignForm.specialistUserId} onChange={(e) => setAssignForm({ ...assignForm, specialistUserId: e.target.value })}>
                <option value="">Select a verified specialist…</option>
                {eligible.map((s) => (
                  <option key={s.userId} value={s.userId}>
                    {s.name} {s.specializations.length ? `(${s.specializations.join(', ')})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Scope</label>
              <input className="input-control" value={assignForm.scopeSummary} onChange={(e) => setAssignForm({ ...assignForm, scopeSummary: e.target.value })} />
            </div>
            <div className="input-group">
              <label className="input-label">Due date</label>
              <input type="date" className="input-control" value={assignForm.dueDate} onChange={(e) => setAssignForm({ ...assignForm, dueDate: e.target.value })} />
            </div>
          </div>
          <div className="action-row">
            <Button
              size="small"
              variant="outline"
              loading={busy}
              disabled={assignForm.scopeSummary.trim().length < 5}
              onClick={() => run(() => coordinationService.requestSpecialist(record.id, { discipline: d, scopeSummary: assignForm.scopeSummary, dueDate: assignForm.dueDate || undefined }), 'Specialist coordination requested.')}
            >
              Request only
            </Button>
            <Button
              size="small"
              loading={busy}
              disabled={!assignForm.specialistUserId || assignForm.scopeSummary.trim().length < 5}
              onClick={() => run(() => coordinationService.assignSpecialist(record.id, { discipline: d, ...assignForm, dueDate: assignForm.dueDate || undefined }), 'Specialist assigned.')}
            >
              Assign
            </Button>
          </div>
        </div>
      )}

      {isPrimary && assignment?.status === 'requested' && !assignment.specialistUserId && (
        <div className="action-row">
          <select className="input-control select-control" value={assignForm.specialistUserId} onChange={(e) => setAssignForm({ ...assignForm, specialistUserId: e.target.value })}>
            <option value="">Select a verified specialist…</option>
            {eligible.map((s) => (
              <option key={s.userId} value={s.userId}>{s.name}</option>
            ))}
          </select>
          <Button size="small" loading={busy} disabled={!assignForm.specialistUserId} onClick={() => run(() => coordinationService.assignSpecialist(record.id, { discipline: d, specialistUserId: assignForm.specialistUserId, scopeSummary: assignment.scopeSummary }), 'Specialist assigned.')}>
            Assign requested specialist
          </Button>
        </div>
      )}

      {isPrimary && assignment?.specialistUserId && (
        <div className="action-row">
          <input className="input-control" placeholder="Reason for revoking access" value={revokeReason} onChange={(e) => setRevokeReason(e.target.value)} />
          <Button size="small" variant="outline" loading={busy} disabled={revokeReason.trim().length < 5} onClick={() => run(() => coordinationService.revokeAssignment(record.id, assignment.id, { reason: revokeReason }), 'Specialist access revoked.')}>
            Revoke
          </Button>
        </div>
      )}

      {isAssigned && !isPrimary && (
        <div className="subcard">
          <h4 className="subsection-heading">Submit {discipline.label.toLowerCase()} deliverable</h4>
          <div className="two-col-grid">
            <div className="input-group">
              <label className="input-label">Category</label>
              <select className="input-control select-control" value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value })}>
                {CATEGORIES_BY_DISCIPLINE[d].map((c) => (
                  <option key={c} value={c}>{label(c)}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Title</label>
              <input className="input-control" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} />
            </div>
            <div className="input-group">
              <label className="input-label">Revision remarks</label>
              <input className="input-control" value={docForm.revisionRemarks} onChange={(e) => setDocForm({ ...docForm, revisionRemarks: e.target.value })} />
            </div>
            <div className="input-group">
              <label className="input-label">File ({policy(context).allowedFormats.join(', ')})</label>
              <input type="file" className="input-control" onChange={(e) => setDocForm({ ...docForm, file: e.target.files?.[0] || null })} />
            </div>
          </div>
          <div className="action-row">
            <Button
              size="small"
              loading={busy}
              disabled={!docForm.file || docForm.title.trim().length < 2}
              onClick={async () => {
                const { file, ...fields } = docForm;
                const ok = await run(() => coordinationService.uploadDocument(record.id, { discipline: d, ...fields }, file), 'Deliverable submitted.');
                if (ok) setDocForm({ ...docForm, title: '', file: null });
              }}
            >
              Submit deliverable
            </Button>
            {assignment && ['assigned', 'in_progress', 'revision_required'].includes(assignment.status) && (
              <Button size="small" variant="outline" loading={busy} onClick={() => run(() => coordinationService.updateAssignmentStatus(record.id, assignment.id, { status: assignment.status === 'assigned' ? 'in_progress' : 'submitted' }), 'Assignment status updated.')}>
                {assignment.status === 'assigned' ? 'Mark in progress' : 'Mark submitted for review'}
              </Button>
            )}
          </div>
          {docs.length > 0 && (
            <>
              <h4 className="subsection-heading">Upload revised document</h4>
              <div className="three-col-grid">
                <select className="input-control select-control" value={revForm.documentId} onChange={(e) => setRevForm({ ...revForm, documentId: e.target.value })}>
                  <option value="">Select document…</option>
                  {docs.map((doc) => (
                    <option key={doc.id} value={doc.id}>{doc.documentReference} — {doc.title}</option>
                  ))}
                </select>
                <input className="input-control" placeholder="What changed?" value={revForm.revisionRemarks} onChange={(e) => setRevForm({ ...revForm, revisionRemarks: e.target.value })} />
                <input type="file" className="input-control" onChange={(e) => setRevForm({ ...revForm, file: e.target.files?.[0] || null })} />
              </div>
              <div className="action-row">
                <Button
                  size="small"
                  loading={busy}
                  disabled={!revForm.documentId || !revForm.file || revForm.revisionRemarks.trim().length < 3}
                  onClick={async () => {
                    const ok = await run(
                      () => coordinationService.uploadDocumentRevision(record.id, revForm.documentId, { revisionRemarks: revForm.revisionRemarks }, revForm.file),
                      'Revision uploaded. Earlier revisions are preserved.'
                    );
                    if (ok) setRevForm({ documentId: '', revisionRemarks: '', file: null });
                  }}
                >
                  Upload revision
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Card>
  );
}

const policy = (context) => context.coordinationPolicy;

// ---------------------------------------------------------------------------
// Coordination issues
// ---------------------------------------------------------------------------

const EMPTY_ISSUE = {
  title: '',
  description: '',
  discipline: 'structural',
  priority: 'medium',
  affectedLocation: '',
  affectedTechnicalDocumentIds: [],
  responsibleUserId: '',
  dueDate: '',
  customerVisible: false,
};

function IssuesSection({ record, actor, isPrimary, isCustomer, busy, run }) {
  const [form, setForm] = useState(EMPTY_ISSUE);
  const [showForm, setShowForm] = useState(false);
  const [openIssueId, setOpenIssueId] = useState('');
  const [action, setAction] = useState({ remarks: '', proposedResolutionSummary: '', resolutionDocumentId: '', responsibleUserId: '', comment: '' });

  const participants = record.specialistAssignments.filter((a) => a.specialistUserId && a.status !== 'revoked');

  const transition = (issue, status) => {
    const payload = { status, expectedConcurrencyVersion: record.concurrencyVersion };
    if (action.remarks) {
      payload.remarks = action.remarks;
      if (status === 'resolved' || status === 'closed') payload.verificationRemarks = action.remarks;
    }
    if (status === 'assigned' && action.responsibleUserId) payload.responsibleUserId = action.responsibleUserId;
    if (status === 'resolution_submitted') {
      payload.proposedResolutionSummary = action.proposedResolutionSummary;
      if (action.resolutionDocumentId) payload.resolutionDocumentId = action.resolutionDocumentId;
    }
    return run(() => coordinationService.transitionIssue(record.id, issue.id, payload), `Issue ${issue.issueReference} moved to ${label(status)}.`);
  };

  return (
    <Card
      title="Coordination Issues"
      subtitle={`${record.readiness.openIssuesTotal} open · ${record.readiness.criticalIssuesOpen} critical`}
      headerAction={
        !isCustomer ? (
          <Button size="small" variant="outline" onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Cancel' : 'Raise issue'}
          </Button>
        ) : null
      }
    >
      {showForm && (
        <div className="subcard">
          <p className="muted-note">
            Project: {record.coordinationReference} · Package {record.packageReference} v{record.packageVersion}. The issue reference is generated by the system.
          </p>
          <div className="two-col-grid">
            <div className="input-group">
              <label className="input-label">Issue title</label>
              <input className="input-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="input-group">
              <label className="input-label">Affected location</label>
              <input className="input-control" value={form.affectedLocation} onChange={(e) => setForm({ ...form, affectedLocation: e.target.value })} />
            </div>
            <div className="input-group">
              <label className="input-label">Discipline</label>
              <select className="input-control select-control" value={form.discipline} onChange={(e) => setForm({ ...form, discipline: e.target.value })}>
                {ISSUE_DISCIPLINES.map((d) => (
                  <option key={d.value} value={d.value}>{d.label}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Priority</label>
              <select className="input-control select-control" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{label(p)}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Assigned specialist</label>
              <select className="input-control select-control" value={form.responsibleUserId} onChange={(e) => setForm({ ...form, responsibleUserId: e.target.value })}>
                <option value="">Unassigned</option>
                {participants.map((a) => (
                  <option key={a.id} value={a.specialistUserId}>{a.specialistName} ({label(a.discipline)})</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Due date</label>
              <input type="date" className="input-control" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </div>
            <div className="input-group">
              <label className="input-label">Affected drawings / documents (current revisions are recorded)</label>
              <select
                multiple
                className="input-control"
                value={form.affectedTechnicalDocumentIds}
                onChange={(e) => setForm({ ...form, affectedTechnicalDocumentIds: [...e.target.selectedOptions].map((o) => o.value) })}
              >
                {record.technicalDocuments.map((doc) => (
                  <option key={doc.id} value={doc.id}>{doc.documentReference} R{doc.currentRevisionNumber} — {doc.title}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">
                <input type="checkbox" checked={form.customerVisible} onChange={(e) => setForm({ ...form, customerVisible: e.target.checked })} /> Visible to customer
              </label>
            </div>
          </div>
          <div className="input-group">
            <label className="input-label">Issue description</label>
            <textarea className="input-control" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="action-row">
            <Button
              loading={busy}
              disabled={form.title.trim().length < 3 || form.description.trim().length < 5 || form.affectedLocation.trim().length < 2}
              onClick={async () => {
                const ok = await run(
                  () =>
                    coordinationService.createIssue(record.id, {
                      ...form,
                      responsibleUserId: form.responsibleUserId || undefined,
                      dueDate: form.dueDate || undefined,
                    }),
                  'Coordination issue raised.'
                );
                if (ok) {
                  setForm(EMPTY_ISSUE);
                  setShowForm(false);
                }
              }}
            >
              Create issue
            </Button>
          </div>
        </div>
      )}

      {record.coordinationIssues.length === 0 ? (
        <p className="muted-text">No coordination issues recorded.</p>
      ) : (
        <div className="doc-list">
          {record.coordinationIssues.map((issue) => {
            const expanded = openIssueId === issue.id;
            const isResponsible = issue.responsibleUserId === actor?.userId;
            const nextStatuses = isCustomer
              ? []
              : (ISSUE_NEXT[issue.status] || []).filter((st) => isPrimary || (isResponsible && SPECIALIST_STATUSES.has(st)));
            return (
              <div key={issue.id} className="doc-row">
                <div className="list-row-main">
                  <div className="doc-title-row">
                    <strong>{issue.issueReference}</strong> {issue.title} <StatusPill value={issue.status} /> <StatusPill value={issue.priority} />
                  </div>
                  <div className="muted-text">
                    {label(issue.discipline)} · {issue.affectedLocation}
                    {issue.responsibleName ? ` · Assigned to ${issue.responsibleName}` : ''}
                    {issue.dueDate ? ` · Due ${issue.dueDate}` : ''}
                  </div>
                  <button type="button" className="link-button" onClick={() => setOpenIssueId(expanded ? '' : issue.id)}>
                    {expanded ? 'Hide details' : 'Show details'}
                  </button>
                  {expanded && (
                    <div className="subcard">
                      <p>{issue.description}</p>
                      {issue.affectedTechnicalDocuments.length > 0 && (
                        <p className="muted-text">Affected: {issue.affectedTechnicalDocuments.map((a) => `${a.documentReference} R${a.revisionNumber}`).join(', ')}</p>
                      )}
                      {issue.affectedArchitecturalDrawings.length > 0 && (
                        <p className="muted-text">Drawings: {issue.affectedArchitecturalDrawings.map((a) => `${a.drawingReference} R${a.revisionNumber}`).join(', ')}</p>
                      )}
                      {issue.proposedResolutionSummary && <p>Proposed resolution: {issue.proposedResolutionSummary}</p>}
                      {issue.resolutionDocumentId && <p className="muted-text">Resolution evidence: revision R{issue.resolutionRevisionNumber}</p>}
                      {issue.verificationRemarks && <p className="muted-text">Verification: {issue.verificationRemarks}</p>}
                      {issue.attachments.map((att) => (
                        <div key={att.id} className="muted-text">
                          {att.title} ·{' '}
                          <button type="button" className="link-button" onClick={() => downloadFile(att.downloadPath)}>Download</button>
                        </div>
                      ))}
                      <h4 className="subsection-heading">Activity history</h4>
                      {issue.activityHistory.map((h) => (
                        <div key={h.id} className="activity-timeline-item muted-text">
                          {formatDateTime(h.occurredAt)} · {h.actorName || label(h.actorRole)}
                          {h.toStatus ? ` · ${label(h.fromStatus)} → ${label(h.toStatus)}` : ''}
                          {h.message ? ` — ${h.message}` : ''}
                        </div>
                      ))}

                      {nextStatuses.length > 0 && (
                        <div className="two-col-grid">
                          <input className="input-control" placeholder="Remarks / verification notes" value={action.remarks} onChange={(e) => setAction({ ...action, remarks: e.target.value })} />
                          {nextStatuses.includes('resolution_submitted') && (
                            <>
                              <input className="input-control" placeholder="Proposed resolution" value={action.proposedResolutionSummary} onChange={(e) => setAction({ ...action, proposedResolutionSummary: e.target.value })} />
                              <select className="input-control select-control" value={action.resolutionDocumentId} onChange={(e) => setAction({ ...action, resolutionDocumentId: e.target.value })}>
                                <option value="">Resolution evidence (latest revision)…</option>
                                {record.technicalDocuments.map((doc) => (
                                  <option key={doc.id} value={doc.id}>{doc.documentReference} R{doc.currentRevisionNumber}</option>
                                ))}
                              </select>
                            </>
                          )}
                          {nextStatuses.includes('assigned') && (
                            <select className="input-control select-control" value={action.responsibleUserId} onChange={(e) => setAction({ ...action, responsibleUserId: e.target.value })}>
                              <option value="">Responsible specialist…</option>
                              {participants.map((a) => (
                                <option key={a.id} value={a.specialistUserId}>{a.specialistName} ({label(a.discipline)})</option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}
                      <div className="action-row">
                        {nextStatuses.map((st) => (
                          <Button key={st} size="small" variant={st === 'reopened' ? 'outline' : 'primary'} loading={busy} onClick={() => transition(issue, st)}>
                            {st === 'reopened' && ['resolution_submitted', 'under_review'].includes(issue.status)
                              ? 'Request clarification'
                              : label(st)}
                          </Button>
                        ))}
                      </div>
                      {isPrimary && !['resolved', 'closed'].includes(issue.status) && (
                        <div className="action-row">
                          <Button
                            size="small"
                            variant="outline"
                            loading={busy}
                            disabled={action.remarks.trim().length < 5 || Boolean(issue.routedArchitecturalPackageId)}
                            onClick={() =>
                              run(
                                () => coordinationService.routeToDesign(record.id, issue.id, { remarks: action.remarks }),
                                `Issue ${issue.issueReference} routed to architectural drawing revision.`
                              )
                            }
                          >
                            {issue.routedArchitecturalPackageId ? 'Routed to drawing revision' : 'Route to drawing revision'}
                          </Button>
                          <Button
                            size="small"
                            variant="outline"
                            loading={busy}
                            disabled={action.remarks.trim().length < 10 || Boolean(issue.requirementsRevisionRequestId)}
                            onClick={() =>
                              run(
                                () =>
                                  coordinationService.routeToRequirements(record.id, issue.id, {
                                    summary: issue.title.slice(0, 300),
                                    reason: action.remarks,
                                    impact: `Coordination issue ${issue.issueReference} affects ${issue.affectedLocation}.`,
                                  }),
                                `Issue ${issue.issueReference} referred to the customer requirements revision workflow.`
                              )
                            }
                          >
                            {issue.requirementsRevisionRequestId ? 'Referred to customer requirements' : 'Refer to customer requirements'}
                          </Button>
                          <span className="muted-inline">Uses the remarks above as the routing reason.</span>
                        </div>
                      )}
                      {!isCustomer && (
                        <div className="action-row">
                          <input className="input-control" placeholder="Add a comment" value={action.comment} onChange={(e) => setAction({ ...action, comment: e.target.value })} />
                          <Button
                            size="small"
                            variant="outline"
                            loading={busy}
                            disabled={!action.comment.trim()}
                            onClick={async () => {
                              const ok = await run(() => coordinationService.commentIssue(record.id, issue.id, { message: action.comment }), 'Comment added.');
                              if (ok) setAction({ ...action, comment: '' });
                            }}
                          >
                            Comment
                          </Button>
                          <input
                            type="file"
                            className="input-control"
                            aria-label="Upload supporting document"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) run(() => coordinationService.uploadIssueAttachment(record.id, issue.id, { title: file.name }, file), 'Supporting document uploaded.');
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Professional reviews (sign-offs)
// ---------------------------------------------------------------------------

function ProfessionalReviewsSection({ record, canSignOff, busy, run }) {
  const allowedDisciplines = DISCIPLINES.filter((d) => canSignOff(d.value));
  const [form, setForm] = useState({ discipline: '', documentId: '', outcome: 'approved', remarks: '', conditions: '', credentialRef: '', file: null });
  const discipline = form.discipline || allowedDisciplines[0]?.value || '';
  const docs = record.technicalDocuments.filter((doc) => doc.discipline === discipline);
  const doc = docs.find((x) => x.id === form.documentId);

  return (
    <Card title="Professional Reviews" subtitle="Sign-offs are decisions by authorized professionals on exact document revisions. The software does not certify engineering safety.">
      {record.professionalSignOffs.length === 0 ? (
        <p className="muted-text">No professional reviews recorded.</p>
      ) : (
        <div className="doc-list">
          {record.professionalSignOffs.map((so) => (
            <div key={so.id} className="doc-row">
              <div className="list-row-main">
                <div className="doc-title-row">
                  <strong>{so.signOffReference}</strong> {label(so.discipline)} · {so.documentReference} R{so.documentRevisionNumber} <StatusPill value={so.outcome} /> <StatusPill value={so.status} />
                </div>
                <div className="muted-text">
                  {so.reviewerName} · {formatDateTime(so.signedOffAt)} · Package {so.packageReference} v{so.packageVersion}
                  {so.reviewerCredentialRef ? ` · Credential ${so.reviewerCredentialRef}` : ''}
                </div>
                <div className="muted-text">{so.remarks}</div>
                {so.conditions?.length > 0 && <div className="muted-text">Conditions: {so.conditions.join('; ')}</div>}
                {so.invalidationReason && <div className="muted-text">{so.invalidationReason}</div>}
                {so.certificationDocument && (
                  <button type="button" className="link-button" onClick={() => downloadFile(so.certificationDocument.downloadPath)}>
                    Certification document
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {allowedDisciplines.length > 0 && (
        <div className="subcard">
          <h4 className="subsection-heading">Record professional review</h4>
          <div className="two-col-grid">
            <div className="input-group">
              <label className="input-label">Discipline</label>
              <select className="input-control select-control" value={discipline} onChange={(e) => setForm({ ...form, discipline: e.target.value, documentId: '' })}>
                {allowedDisciplines.map((d) => (
                  <option key={d.value} value={d.value}>{d.label}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Document (latest revision)</label>
              <select className="input-control select-control" value={form.documentId} onChange={(e) => setForm({ ...form, documentId: e.target.value })}>
                <option value="">Select…</option>
                {docs.map((x) => (
                  <option key={x.id} value={x.id}>{x.documentReference} R{x.currentRevisionNumber} — {x.title}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Outcome</label>
              <select className="input-control select-control" value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })}>
                {SIGN_OFF_OUTCOMES.map((o) => (
                  <option key={o} value={o}>{label(o)}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Conditions (one per line)</label>
              <textarea className="input-control" rows={2} value={form.conditions} onChange={(e) => setForm({ ...form, conditions: e.target.value })} />
            </div>
            <div className="input-group">
              <label className="input-label">Supporting certification document (if required)</label>
              <input type="file" className="input-control" onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })} />
            </div>
          </div>
          <div className="input-group">
            <label className="input-label">Review remarks</label>
            <textarea className="input-control" rows={2} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
          </div>
          <div className="action-row">
            <Button
              loading={busy}
              disabled={!doc || form.remarks.trim().length < 5}
              onClick={async () => {
                const ok = await run(
                  () =>
                    coordinationService.recordSignOff(
                      record.id,
                      {
                        discipline,
                        documentId: doc.id,
                        documentRevisionNumber: doc.currentRevisionNumber,
                        outcome: form.outcome,
                        remarks: form.remarks,
                        conditions: form.conditions.split('\n').map((x) => x.trim()).filter(Boolean),
                        expectedConcurrencyVersion: record.concurrencyVersion,
                      },
                      form.file
                    ),
                  'Professional review recorded.'
                );
                if (ok) setForm({ ...form, documentId: '', remarks: '', conditions: '', file: null });
              }}
            >
              Record review for R{doc?.currentRevisionNumber ?? '—'}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Coordination readiness (gate for Checkpoint 10 — never grants approval)
// ---------------------------------------------------------------------------

function ReadinessSection({ record, isPrimary, busy, run }) {
  const r = record.readiness;
  return (
    <Card
      title="Coordination Readiness"
      subtitle={`Evaluated against ${r.packageReference} v${r.packageVersion}. Readiness for Checkpoint 10 Design Review — this does not approve the architectural design.`}
    >
      <div className={`alert ${r.readyForDesignApprovalReview ? 'alert-success' : 'alert-warning'}`}>
        {r.readyForDesignApprovalReview
          ? 'All required disciplines are coordinated and signed off. The package can proceed to Design Review & Approval.'
          : `${r.blockers.length} blocker(s) prevent progression to Design Review & Approval.`}
      </div>
      <div className="doc-list">
        {r.disciplines.map((d) => (
          <div key={d.discipline} className="doc-row">
            <div className="list-row-main">
              <strong>{label(d.discipline)}</strong> {d.required ? '' : <span className="muted-inline">(optional)</span>} <StatusPill value={d.ready ? 'approved' : 'open'} />
              {d.pendingActions.length > 0 && (
                <ul className="reason-list">
                  {d.pendingActions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}
      </div>
      {r.blockers.filter((b) => b.discipline === 'general').map((b) => (
        <div key={b.id} className="muted-note">{b.message} — {b.correctiveAction}</div>
      ))}
      {isPrimary && (
        <div className="action-row">
          <Button
            variant="outline"
            loading={busy}
            onClick={() => run(() => coordinationService.progressionCheck(record.id), 'Coordination verified as ready for Design Review & Approval.')}
          >
            Verify readiness
          </Button>
        </div>
      )}
    </Card>
  );
}

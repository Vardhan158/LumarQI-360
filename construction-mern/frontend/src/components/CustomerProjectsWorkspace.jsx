import { useCallback, useEffect, useState } from 'react';
import { customerService } from '../services/customerService';
import { ArchitecturalDesignPanel } from './ArchitecturalDesignPanel';
import { CoordinationWorkspacePanel } from './CoordinationWorkspacePanel';
import { Button } from './Button';
import { Card } from './Card';
import { InputField } from './InputField';
import { SiteAssessmentPanel } from './SiteAssessmentPanel';

const PLOT_SHAPES = ['Rectangular', 'Square', 'Irregular'];
const DIMENSION_UNITS = ['Feet', 'Metres'];
const AREA_UNITS = ['Square Feet', 'Square Metres'];
const REQUIREMENT_DOC_CATEGORIES = ['Architecture', 'Structural', 'Amenities', 'Timeline', 'Other'];

function statusPillClass(status) {
  switch (status) {
    case 'approved':
    case 'Verified':
    case 'feasible':
    case 'active':
      return 'pill-green';
    case 'pending':
    case 'Pending Verification':
    case 'pending_review':
    case 'submitted':
    case 'under_review':
    case 'conditionally_feasible':
    case 'changes_requested':
    case 'revision_requested':
      return 'pill-amber';
    case 'Rejected':
    case 'not_feasible':
    case 'Not Submitted':
      return 'pill-red';
    default:
      return 'pill-slate';
  }
}

function defaultStartDate() {
  return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function defaultCompletionDate() {
  return new Date(Date.now() + 395 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function CustomerProjectsWorkspace({ onSelectForArchitectRequest }) {
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [projectConfig, setProjectConfig] = useState({
    propertyTypes: ['Residential Villa', 'Commercial Office', 'Apartment Renovation', 'Industrial Warehouse'],
    intendedUses: ['Residential', 'Commercial', 'Apartment Renovation', 'Industrial'],
    ownershipTypes: ['Sole Ownership', 'Joint Ownership', 'Company or Organization', 'Trust', 'Authorized Representative'],
    currencies: ['INR', 'USD'],
  });
  const [docConfig, setDocConfig] = useState({
    documentTypes: ['Title Deed', 'Property Tax Receipt', 'Sale Agreement', 'Authority Letter'],
    coOwnerAuthorizationDocumentType: 'Co-owner Consent/Authorization',
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showSiteAssessments, setShowSiteAssessments] = useState(false);
  const [showArchitecturalDesigns, setShowArchitecturalDesigns] = useState(false);
  const [showCoordination, setShowCoordination] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState({
    name: '',
    propertyType: 'Residential Villa',
    intendedUse: 'Residential',
    ownershipType: 'Sole Ownership',
    addressLine1: '',
    addressLine2: '',
    city: 'Bengaluru',
    stateProvince: 'Karnataka',
    postalCode: '560038',
    country: 'IN',
    plotShape: 'Rectangular',
    plotLength: '60',
    plotWidth: '40',
    dimensionUnit: 'Feet',
    totalPlotArea: '2400',
    areaUnit: 'Square Feet',
    totalBudget: '9500000',
    currency: 'INR',
    expectedStartDate: defaultStartDate(),
    expectedCompletionDate: defaultCompletionDate(),
    targetTimeline: '12 months',
    numberOfFloors: '2',
    architectureTheme: 'Contemporary Courtyard',
    roomRequirementsText: 'Living Room, Kitchen, 4 Bedrooms, Study',
    amenitiesText: 'Solar Rooftop, Rainwater Harvesting, Courtyard Garden',
    projectDescription: '',
    projectObjectives: '',
    architecturalPreferences: '',
    structuralRequirements: '',
  });

  const [coOwnerForm, setCoOwnerForm] = useState({
    fullName: '',
    relationshipToProperty: 'Co-Owner',
    emailAddress: '',
    mobileNumber: '',
    ownershipShare: '50',
  });

  const [ownershipDocForm, setOwnershipDocForm] = useState({
    documentType: 'Title Deed',
    coOwnerId: '',
    file: null,
  });

  const [reqDocForm, setReqDocForm] = useState({
    category: 'Architecture',
    file: null,
  });

  const loadAll = useCallback(async (preferredId) => {
    setErrorMsg('');
    try {
      const [cfgRes, docCfgRes, listRes] = await Promise.all([
        customerService.getProjectConfig(),
        customerService.getOwnershipDocumentConfig(),
        customerService.listProjects(),
      ]);
      if (cfgRes.data) setProjectConfig(cfgRes.data);
      if (docCfgRes.data) setDocConfig(docCfgRes.data);
      const list = listRes.data || [];
      setProjects(list);
      if (preferredId) {
        setSelectedProjectId(preferredId);
      } else if (list.length > 0) {
        setSelectedProjectId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0].id));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load canonical R01 project workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      customerService.getProjectConfig(),
      customerService.getOwnershipDocumentConfig(),
      customerService.listProjects(),
    ])
      .then(([cfgRes, docCfgRes, listRes]) => {
        if (!active) return;
        if (cfgRes.data) setProjectConfig(cfgRes.data);
        if (docCfgRes.data) setDocConfig(docCfgRes.data);
        const list = listRes.data || [];
        setProjects(list);
        if (list.length > 0) {
          setSelectedProjectId(list[0].id);
        }
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message || 'Failed to load canonical R01 projects.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const payload = {
        name: form.name.trim(),
        propertyType: form.propertyType,
        intendedUse: form.intendedUse,
        ownershipType: form.ownershipType,
        address: {
          addressLine1: form.addressLine1.trim(),
          addressLine2: form.addressLine2.trim() || undefined,
          country: form.country.trim().toUpperCase(),
          stateProvince: form.stateProvince.trim(),
          city: form.city.trim(),
          postalCode: form.postalCode.trim(),
        },
        plotShape: form.plotShape,
        plotLength: Number(form.plotLength),
        plotWidth: Number(form.plotWidth),
        dimensionUnit: form.dimensionUnit,
        totalPlotArea: Number(form.totalPlotArea),
        areaUnit: form.areaUnit,
        totalBudget: Number(form.totalBudget),
        currency: form.currency,
        expectedStartDate: form.expectedStartDate,
        expectedCompletionDate: form.expectedCompletionDate,
        targetTimeline: form.targetTimeline.trim() || undefined,
        numberOfFloors: form.numberOfFloors ? Number(form.numberOfFloors) : undefined,
        architectureTheme: form.architectureTheme.trim() || undefined,
        roomRequirements: form.roomRequirementsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        amenities: form.amenitiesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        projectDescription: form.projectDescription.trim(),
        projectObjectives: form.projectObjectives.trim(),
        architecturalPreferences: form.architecturalPreferences.trim() || undefined,
        structuralRequirements: form.structuralRequirements.trim() || undefined,
      };
      const res = await customerService.createProject(payload);
      const created = res.data;
      await loadAll(created.id);
      setForm((prev) => ({
        ...prev,
        name: '',
        addressLine1: '',
        projectDescription: '',
        projectObjectives: '',
      }));
      setFeedback(`Canonical R01 Project "${created.name}" created (v${created.requirementsVersion}).`);
    } catch (err) {
      const fieldMsg = err.fields
        ? Object.entries(err.fields)
            .map(([k, v]) => `${k}: ${v}`)
            .join('; ')
        : '';
      setErrorMsg(fieldMsg ? `${err.message} (${fieldMsg})` : err.message || 'Project creation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddCoOwner = async (e) => {
    e.preventDefault();
    if (!selectedProject) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await customerService.addCoOwner(selectedProject.id, {
        fullName: coOwnerForm.fullName.trim(),
        relationshipToProperty: coOwnerForm.relationshipToProperty.trim(),
        emailAddress: coOwnerForm.emailAddress.trim(),
        mobileNumber: coOwnerForm.mobileNumber.trim(),
        ownershipShare: Number(coOwnerForm.ownershipShare),
      });
      await loadAll(selectedProject.id);
      setCoOwnerForm({
        fullName: '',
        relationshipToProperty: 'Co-Owner',
        emailAddress: '',
        mobileNumber: '',
        ownershipShare: '50',
      });
      setFeedback('Co-owner added. Upload Co-Owner Authorization Consent Form for verification.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not add co-owner.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadOwnershipDoc = async (e) => {
    e.preventDefault();
    if (!selectedProject || !ownershipDocForm.file) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await customerService.uploadOwnershipDocuments(selectedProject.id, {
        documentType: ownershipDocForm.documentType,
        coOwnerId:
          ownershipDocForm.documentType === docConfig.coOwnerAuthorizationDocumentType
            ? ownershipDocForm.coOwnerId
            : undefined,
        files: [ownershipDocForm.file],
      });
      await loadAll(selectedProject.id);
      setOwnershipDocForm((p) => ({ ...p, file: null }));
      setFeedback('Ownership evidence uploaded securely (Pending Admin Verification).');
    } catch (err) {
      setErrorMsg(err.message || 'Ownership evidence upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadReqDoc = async (e) => {
    e.preventDefault();
    if (!selectedProject || !reqDocForm.file) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await customerService.uploadRequirementDocuments(selectedProject.id, {
        category: reqDocForm.category,
        files: [reqDocForm.file],
      });
      await loadAll(selectedProject.id);
      setReqDocForm((p) => ({ ...p, file: null }));
      setFeedback('Supporting requirement document uploaded and requirements version incremented.');
    } catch (err) {
      setErrorMsg(err.message || 'Requirement document upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitFeasibility = async () => {
    if (!selectedProject) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await customerService.submitFeasibility(selectedProject.id);
      await loadAll(selectedProject.id);
      setFeedback('Project submitted for feasibility review.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit for feasibility review.');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveScope = async () => {
    if (!selectedProject) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await customerService.approveScope(selectedProject.id, selectedProject.scopeVersion);
      await loadAll(selectedProject.id);
      setFeedback(`Project scope ${selectedProject.scopeVersion} approved!`);
    } catch (err) {
      setErrorMsg(err.message || 'Could not approve project scope.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workspace-stack" data-testid="customer-projects-workspace">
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

      {/* Existing R01 Projects List */}
      <Card
        className="dashboard-card"
        title={`My Canonical R01 Projects & Briefs (${projects.length})`}
        subtitle="Single source of truth for property address, plot dimensions, ownership verification, feasibility, and versioned customer requirements."
      >
        {loading ? (
          <div className="loading-inline">
            <div className="loader-spinner small"></div>
            <span>Loading canonical projects...</span>
          </div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            No canonical R01 project briefs created yet. Create your project brief below.
          </div>
        ) : (
          <div className="admin-users-list" data-testid="r01-projects-list">
            {projects.map((proj) => {
              const isSelected = proj.id === selectedProjectId;
              return (
                <div
                  key={proj.id}
                  className={`admin-user-row ${isSelected ? 'selected-row' : ''}`}
                  data-testid={`r01-project-row-${proj.id}`}
                >
                  <div className="doc-title-row">
                    <div>
                      <strong>{proj.name}</strong>{' '}
                      <span className="muted-inline">
                        ({proj.propertyType} · {proj.intendedUse})
                      </span>
                      <div className="admin-user-meta">
                        Req v{proj.requirementsVersion} · Scope {proj.scopeVersion} · Plot:{' '}
                        {proj.totalPlotArea} {proj.areaUnit} · Budget: {proj.currency}{' '}
                        {Number(proj.totalBudget || 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="doc-actions">
                      <span className={`status-pill ${statusPillClass(proj.ownershipVerificationStatus)}`}>
                        Ownership: {proj.ownershipVerificationStatus || 'Not Submitted'}
                      </span>
                      <span className={`status-pill ${statusPillClass(proj.feasibilityStatus)}`}>
                        Feasibility: {proj.feasibilityStatus || 'not_reviewed'}
                      </span>
                      <span className={`status-pill ${statusPillClass(proj.scopeApprovalStatus)}`}>
                        Scope: {proj.scopeApprovalStatus || 'pending'}
                      </span>
                      <Button
                        type="button"
                        size="small"
                        variant={isSelected ? 'primary' : 'outline'}
                        onClick={() => setSelectedProjectId(proj.id)}
                      >
                        {isSelected ? 'Viewing' : 'Manage Brief'}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Selected R01 Project Governance & Supporting Documents */}
      {selectedProject && (
        <Card
          className="dashboard-card"
          title={`Manage Brief: ${selectedProject.name}`}
          subtitle={`Canonical ID: ${selectedProject.id} · Submission: ${selectedProject.submissionStatus} · Req v${selectedProject.requirementsVersion} · Scope ${selectedProject.scopeVersion}`}
        >
          <div className="review-detail-grid">
            <div>
              <strong>Structured Property Address</strong>
              <p>
                {selectedProject.address?.addressLine1}
                {selectedProject.address?.addressLine2
                  ? `, ${selectedProject.address.addressLine2}`
                  : ''}
                <br />
                {selectedProject.address?.city}, {selectedProject.address?.stateProvince}{' '}
                {selectedProject.address?.postalCode}, {selectedProject.address?.country}
              </p>
            </div>
            <div>
              <strong>Plot Shape, Dimensions &amp; Area</strong>
              <p>
                {selectedProject.plotShape} · {selectedProject.plotLength} ×{' '}
                {selectedProject.plotWidth} {selectedProject.dimensionUnit}
                <br />
                Total Area: {selectedProject.totalPlotArea} {selectedProject.areaUnit}
              </p>
            </div>
            <div>
              <strong>Ownership &amp; Co-Owner Readiness</strong>
              <p>
                Type: {selectedProject.ownershipType} · Title Verification:{' '}
                {selectedProject.ownershipVerificationStatus || 'Not Submitted'}
                <br />
                Co-owners: {(selectedProject.coOwners || []).length}
              </p>
            </div>
            <div>
              <strong>Feasibility &amp; Scope Status</strong>
              <p>
                Feasibility: {selectedProject.feasibilityStatus || 'not_reviewed'}
                <br />
                Scope Approval: {selectedProject.scopeApprovalStatus || 'pending'} (
                {selectedProject.scopeVersion})
              </p>
            </div>
          </div>

          <div className="doc-actions" style={{ marginBottom: '18px' }}>
            {(selectedProject.submissionStatus === 'draft' ||
              selectedProject.submissionStatus === 'changes_requested') && (
              <Button
                type="button"
                variant="outline"
                loading={busy}
                onClick={handleSubmitFeasibility}
                data-testid="submit-feasibility-btn"
              >
                Submit for Feasibility Review
              </Button>
            )}
            {!selectedProject.scopeApproved && (
              <Button
                type="button"
                variant="primary"
                loading={busy}
                onClick={handleApproveScope}
                data-testid="approve-scope-btn"
              >
                Approve Project Scope ({selectedProject.scopeVersion})
              </Button>
            )}
            {onSelectForArchitectRequest && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onSelectForArchitectRequest(selectedProject.id)}
                data-testid="engage-architect-from-r01-btn"
              >
                Engage Verified Architect with This Brief &rarr;
              </Button>
            )}
            <Button
              type="button"
              variant={showSiteAssessments ? 'primary' : 'outline'}
              onClick={() => setShowSiteAssessments((p) => !p)}
              data-testid="toggle-r01-site-assessments-btn"
            >
              {showSiteAssessments
                ? 'Hide Site Visits & Assessment Reports'
                : 'Site Visits & Assessment Reports (M05)'}
            </Button>
            <Button
              type="button"
              variant={showArchitecturalDesigns ? 'primary' : 'outline'}
              onClick={() => setShowArchitecturalDesigns((p) => !p)}
              data-testid="toggle-r01-architectural-designs-btn"
            >
              {showArchitecturalDesigns
                ? 'Hide Architectural Design & Drawings'
                : 'Architectural Design & Drawings (M05)'}
            </Button>
            <Button
              type="button"
              variant={showCoordination ? 'primary' : 'outline'}
              onClick={() => setShowCoordination((p) => !p)}
              data-testid="toggle-r01-coordination-btn"
            >
              {showCoordination
                ? 'Hide Structural & MEP Coordination'
                : 'Structural & MEP Coordination (M05)'}
            </Button>
          </div>

          {showSiteAssessments && (
            <div style={{ marginBottom: '18px' }}>
              <SiteAssessmentPanel mode="customer" initialProjectId={selectedProject.id} />
            </div>
          )}

          {showArchitecturalDesigns && (
            <div style={{ marginBottom: '18px' }}>
              <ArchitecturalDesignPanel mode="customer" initialProjectId={selectedProject.id} />
            </div>
          )}

          {showCoordination && (
            <div style={{ marginBottom: '18px' }}>
              <CoordinationWorkspacePanel mode="customer" initialProjectId={selectedProject.id} />
            </div>
          )}

          {/* Co-Owners Section */}
          <div className="decision-box" style={{ marginBottom: '16px' }}>
            <h4 className="subsection-heading">
              Co-Owners ({(selectedProject.coOwners || []).length})
            </h4>
            {(selectedProject.coOwners || []).length > 0 && (
              <div className="doc-list" style={{ marginBottom: '12px' }}>
                {selectedProject.coOwners.map((owner) => (
                  <div key={owner.id} className="doc-row">
                    <div>
                      <strong>{owner.fullName}</strong> ({owner.relationshipToProperty} ·{' '}
                      {owner.ownershipShare}%)
                      <div className="admin-user-meta">
                        {owner.emailAddress} · {owner.mobileNumber}
                      </div>
                    </div>
                    <span className={`status-pill ${statusPillClass(owner.authorizationStatus)}`}>
                      {owner.authorizationStatus}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {!selectedProject.scopeApproved && (
              <form onSubmit={handleAddCoOwner} className="auth-form">
                <div className="three-col-grid">
                  <InputField
                    id="coowner-name"
                    label="Co-Owner Full Name"
                    value={coOwnerForm.fullName}
                    onChange={(e) => setCoOwnerForm((p) => ({ ...p, fullName: e.target.value }))}
                    required
                  />
                  <InputField
                    id="coowner-rel"
                    label="Relationship"
                    value={coOwnerForm.relationshipToProperty}
                    onChange={(e) =>
                      setCoOwnerForm((p) => ({ ...p, relationshipToProperty: e.target.value }))
                    }
                    required
                  />
                  <InputField
                    id="coowner-share"
                    label="Share (%)"
                    type="number"
                    value={coOwnerForm.ownershipShare}
                    onChange={(e) =>
                      setCoOwnerForm((p) => ({ ...p, ownershipShare: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="two-col-grid">
                  <InputField
                    id="coowner-email"
                    label="Co-Owner Email"
                    type="email"
                    value={coOwnerForm.emailAddress}
                    onChange={(e) =>
                      setCoOwnerForm((p) => ({ ...p, emailAddress: e.target.value }))
                    }
                    required
                  />
                  <InputField
                    id="coowner-mobile"
                    label="Co-Owner Mobile (+91...)"
                    value={coOwnerForm.mobileNumber}
                    onChange={(e) =>
                      setCoOwnerForm((p) => ({ ...p, mobileNumber: e.target.value }))
                    }
                    required
                  />
                </div>
                <Button type="submit" size="small" variant="outline" loading={busy}>
                  Add Co-Owner
                </Button>
              </form>
            )}
          </div>

          {/* Ownership Evidence Upload */}
          <div className="decision-box" style={{ marginBottom: '16px' }}>
            <h4 className="subsection-heading">
              Ownership &amp; Consent Documents (
              {(selectedProject.ownershipDocuments || []).filter(
                (d) => d.verificationStatus !== 'Superseded'
              ).length}
              )
            </h4>
            {(selectedProject.ownershipDocuments || []).length > 0 && (
              <div className="doc-list" style={{ marginBottom: '12px' }}>
                {selectedProject.ownershipDocuments.map((doc) => (
                  <div key={doc.id} className="doc-row">
                    <div>
                      <strong>{doc.documentType}</strong> · {doc.filename} (v{doc.version})
                      {doc.reviewerRemarks && (
                        <div className="admin-user-meta">Remarks: {doc.reviewerRemarks}</div>
                      )}
                    </div>
                    <span className={`status-pill ${statusPillClass(doc.verificationStatus)}`}>
                      {doc.verificationStatus}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {!selectedProject.scopeApproved && (
              <form onSubmit={handleUploadOwnershipDoc} className="auth-form">
                <div className="three-col-grid">
                  <div className="input-group">
                    <label className="input-label" htmlFor="own-doc-type">
                      Document Type
                    </label>
                    <select
                      id="own-doc-type"
                      className="input-control select-control"
                      value={ownershipDocForm.documentType}
                      onChange={(e) =>
                        setOwnershipDocForm((p) => ({ ...p, documentType: e.target.value }))
                      }
                    >
                      {docConfig.documentTypes.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                      {(selectedProject.coOwners || []).length > 0 && (
                        <option value={docConfig.coOwnerAuthorizationDocumentType}>
                          {docConfig.coOwnerAuthorizationDocumentType}
                        </option>
                      )}
                    </select>
                  </div>
                  {ownershipDocForm.documentType === docConfig.coOwnerAuthorizationDocumentType ? (
                    <div className="input-group">
                      <label className="input-label" htmlFor="own-coowner-id">
                        Select Co-Owner
                      </label>
                      <select
                        id="own-coowner-id"
                        className="input-control select-control"
                        value={ownershipDocForm.coOwnerId}
                        onChange={(e) =>
                          setOwnershipDocForm((p) => ({ ...p, coOwnerId: e.target.value }))
                        }
                        required
                      >
                        <option value="">Choose co-owner...</option>
                        {(selectedProject.coOwners || []).map((owner) => (
                          <option key={owner.id} value={owner.id}>
                            {owner.fullName}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div />
                  )}
                  <div className="input-group">
                    <label className="input-label" htmlFor="own-doc-file">
                      File (PDF/JPG/PNG)
                    </label>
                    <input
                      id="own-doc-file"
                      type="file"
                      className="input-control"
                      onChange={(e) =>
                        setOwnershipDocForm((p) => ({
                          ...p,
                          file: e.target.files?.[0] || null,
                        }))
                      }
                      required
                    />
                  </div>
                </div>
                <Button type="submit" size="small" variant="outline" loading={busy}>
                  Upload Ownership Evidence
                </Button>
              </form>
            )}
          </div>

          {/* Supporting Requirement Documents */}
          <div className="decision-box">
            <h4 className="subsection-heading">
              Supporting Requirement Documents (Shared with Assigned Architect) (
              {(selectedProject.projectRequirementDocuments || []).length})
            </h4>
            {(selectedProject.projectRequirementDocuments || []).length > 0 && (
              <div className="doc-list" style={{ marginBottom: '12px' }}>
                {selectedProject.projectRequirementDocuments.map((doc) => (
                  <div key={doc.id} className="doc-row">
                    <div>
                      <strong>{doc.filename}</strong> ·{' '}
                      <span className="muted-inline">{doc.category}</span> (v{doc.version})
                    </div>
                    <span className="status-pill pill-blue">{doc.status || 'saved'}</span>
                  </div>
                ))}
              </div>
            )}
            {!selectedProject.scopeApproved && (
              <form onSubmit={handleUploadReqDoc} className="auth-form">
                <div className="two-col-grid">
                  <div className="input-group">
                    <label className="input-label" htmlFor="req-doc-cat">
                      Requirement Document Category
                    </label>
                    <select
                      id="req-doc-cat"
                      className="input-control select-control"
                      value={reqDocForm.category}
                      onChange={(e) => setReqDocForm((p) => ({ ...p, category: e.target.value }))}
                    >
                      {REQUIREMENT_DOC_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="input-group">
                    <label className="input-label" htmlFor="req-doc-file">
                      File (PDF/JPG/PNG)
                    </label>
                    <input
                      id="req-doc-file"
                      type="file"
                      className="input-control"
                      onChange={(e) =>
                        setReqDocForm((p) => ({ ...p, file: e.target.files?.[0] || null }))
                      }
                      required
                    />
                  </div>
                </div>
                <Button type="submit" size="small" variant="outline" loading={busy}>
                  Upload Requirement Document
                </Button>
              </form>
            )}
          </div>
        </Card>
      )}

      {/* Create New Canonical Project Brief */}
      <Card
        className="dashboard-card"
        title="Create Canonical R01 Project Brief"
        subtitle="Create a verified project record with structured property address, plot dimensions, budget, timeline, and architectural preferences."
      >
        <form onSubmit={handleCreateProject} className="auth-form">
          <div className="two-col-grid">
            <InputField
              id="r01-name"
              label="Project Name"
              placeholder="e.g., Horizon Courtyard Villa"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <div className="input-group">
              <label className="input-label" htmlFor="r01-ownership-type">
                Ownership Type
              </label>
              <select
                id="r01-ownership-type"
                className="input-control select-control"
                value={form.ownershipType}
                onChange={(e) => setForm((p) => ({ ...p, ownershipType: e.target.value }))}
              >
                {projectConfig.ownershipTypes.map((ot) => (
                  <option key={ot} value={ot}>
                    {ot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="two-col-grid">
            <div className="input-group">
              <label className="input-label" htmlFor="r01-prop-type">
                Property Type
              </label>
              <select
                id="r01-prop-type"
                className="input-control select-control"
                value={form.propertyType}
                onChange={(e) => setForm((p) => ({ ...p, propertyType: e.target.value }))}
              >
                {projectConfig.propertyTypes.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt}
                  </option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label className="input-label" htmlFor="r01-intended-use">
                Intended Use
              </label>
              <select
                id="r01-intended-use"
                className="input-control select-control"
                value={form.intendedUse}
                onChange={(e) => setForm((p) => ({ ...p, intendedUse: e.target.value }))}
              >
                {projectConfig.intendedUses.map((iu) => (
                  <option key={iu} value={iu}>
                    {iu}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="two-col-grid">
            <InputField
              id="r01-addr1"
              label="Address Line 1"
              placeholder="e.g., 42 Indiranagar 100ft Rd"
              value={form.addressLine1}
              onChange={(e) => setForm((p) => ({ ...p, addressLine1: e.target.value }))}
              required
            />
            <InputField
              id="r01-addr2"
              label="Address Line 2 (Optional)"
              placeholder="HAL 2nd Stage"
              value={form.addressLine2}
              onChange={(e) => setForm((p) => ({ ...p, addressLine2: e.target.value }))}
            />
          </div>

          <div className="three-col-grid">
            <InputField
              id="r01-city"
              label="City"
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
              required
            />
            <InputField
              id="r01-state"
              label="State / Province"
              value={form.stateProvince}
              onChange={(e) => setForm((p) => ({ ...p, stateProvince: e.target.value }))}
              required
            />
            <InputField
              id="r01-postal"
              label="Postal Code"
              value={form.postalCode}
              onChange={(e) => setForm((p) => ({ ...p, postalCode: e.target.value }))}
              required
            />
          </div>

          <div className="three-col-grid">
            <div className="input-group">
              <label className="input-label" htmlFor="r01-plot-shape">
                Plot Shape
              </label>
              <select
                id="r01-plot-shape"
                className="input-control select-control"
                value={form.plotShape}
                onChange={(e) => setForm((p) => ({ ...p, plotShape: e.target.value }))}
              >
                {PLOT_SHAPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <InputField
              id="r01-plot-length"
              label="Plot Length"
              type="number"
              value={form.plotLength}
              onChange={(e) => setForm((p) => ({ ...p, plotLength: e.target.value }))}
              required
            />
            <InputField
              id="r01-plot-width"
              label="Plot Width"
              type="number"
              value={form.plotWidth}
              onChange={(e) => setForm((p) => ({ ...p, plotWidth: e.target.value }))}
              required
            />
          </div>

          <div className="three-col-grid">
            <div className="input-group">
              <label className="input-label" htmlFor="r01-dim-unit">
                Dimension Unit
              </label>
              <select
                id="r01-dim-unit"
                className="input-control select-control"
                value={form.dimensionUnit}
                onChange={(e) => setForm((p) => ({ ...p, dimensionUnit: e.target.value }))}
              >
                {DIMENSION_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <InputField
              id="r01-plot-area"
              label="Total Plot Area"
              type="number"
              value={form.totalPlotArea}
              onChange={(e) => setForm((p) => ({ ...p, totalPlotArea: e.target.value }))}
              required
            />
            <div className="input-group">
              <label className="input-label" htmlFor="r01-area-unit">
                Area Unit
              </label>
              <select
                id="r01-area-unit"
                className="input-control select-control"
                value={form.areaUnit}
                onChange={(e) => setForm((p) => ({ ...p, areaUnit: e.target.value }))}
              >
                {AREA_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="three-col-grid">
            <InputField
              id="r01-budget"
              label="Estimated Budget"
              type="number"
              value={form.totalBudget}
              onChange={(e) => setForm((p) => ({ ...p, totalBudget: e.target.value }))}
              required
            />
            <div className="input-group">
              <label className="input-label" htmlFor="r01-currency">
                Currency
              </label>
              <select
                id="r01-currency"
                className="input-control select-control"
                value={form.currency}
                onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
              >
                {projectConfig.currencies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <InputField
              id="r01-timeline"
              label="Expected Timeline"
              value={form.targetTimeline}
              onChange={(e) => setForm((p) => ({ ...p, targetTimeline: e.target.value }))}
              required
            />
          </div>

          <div className="three-col-grid">
            <InputField
              id="r01-start-date"
              label="Expected Start Date"
              type="date"
              value={form.expectedStartDate}
              onChange={(e) => setForm((p) => ({ ...p, expectedStartDate: e.target.value }))}
              required
            />
            <InputField
              id="r01-end-date"
              label="Expected Completion Date"
              type="date"
              value={form.expectedCompletionDate}
              onChange={(e) => setForm((p) => ({ ...p, expectedCompletionDate: e.target.value }))}
              required
            />
            <InputField
              id="r01-floors"
              label="Planned Floors"
              type="number"
              value={form.numberOfFloors}
              onChange={(e) => setForm((p) => ({ ...p, numberOfFloors: e.target.value }))}
            />
          </div>

          <div className="two-col-grid">
            <InputField
              id="r01-theme"
              label="Architecture Theme / Style"
              value={form.architectureTheme}
              onChange={(e) => setForm((p) => ({ ...p, architectureTheme: e.target.value }))}
            />
            <InputField
              id="r01-amenities"
              label="Amenities (comma-separated)"
              value={form.amenitiesText}
              onChange={(e) => setForm((p) => ({ ...p, amenitiesText: e.target.value }))}
            />
          </div>

          <div className="input-group">
            <label className="input-label" htmlFor="r01-description">
              Construction Requirements Description
            </label>
            <textarea
              id="r01-description"
              rows={2}
              className="input-control"
              placeholder="G+1 residence with central skylight courtyard, rainwater harvesting, and EV parking..."
              value={form.projectDescription}
              onChange={(e) => setForm((p) => ({ ...p, projectDescription: e.target.value }))}
              required
            />
          </div>

          <div className="two-col-grid">
            <div className="input-group">
              <label className="input-label" htmlFor="r01-objectives">
                Project Objectives
              </label>
              <textarea
                id="r01-objectives"
                rows={2}
                className="input-control"
                placeholder="Vastu-aligned passive cooling layout with sustainable materials..."
                value={form.projectObjectives}
                onChange={(e) => setForm((p) => ({ ...p, projectObjectives: e.target.value }))}
                required
              />
            </div>
            <div className="input-group">
              <label className="input-label" htmlFor="r01-arch-pref">
                Architectural Preferences
              </label>
              <textarea
                id="r01-arch-pref"
                rows={2}
                className="input-control"
                placeholder="Exposed brick, timber louvers, double-height living..."
                value={form.architecturalPreferences}
                onChange={(e) =>
                  setForm((p) => ({ ...p, architecturalPreferences: e.target.value }))
                }
              />
            </div>
          </div>

          <Button type="submit" variant="primary" loading={busy} data-testid="create-r01-project-btn">
            Create Canonical R01 Project Brief
          </Button>
        </form>
      </Card>
    </div>
  );
}

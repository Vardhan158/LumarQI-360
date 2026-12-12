import { useCallback, useEffect, useMemo, useState } from 'react';
import { consultationService } from '../services/consultationService';
import { Button } from './Button';
import { Card } from './Card';

const REPORT_STATUS_FILTERS = [
  { value: '', label: 'All Report Statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'revision_required', label: 'Revision Required' },
  { value: 'resubmitted', label: 'Resubmitted' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'superseded', label: 'Superseded' },
];

const PLOT_SHAPES = ['Rectangular', 'Square', 'Irregular'];
const DIMENSION_UNITS = ['Feet', 'Metres'];
const AREA_UNITS = ['Square Feet', 'Square Metres'];

const FEASIBILITY_RECOMMENDATIONS = [
  { value: '', label: 'Select recommendation (optional)...' },
  { value: 'feasible', label: 'Feasible' },
  { value: 'conditionally_feasible', label: 'Conditionally Feasible' },
  { value: 'changes_requested', label: 'Changes Requested' },
  { value: 'further_investigation_required', label: 'Further Investigation Required' },
  { value: 'not_feasible', label: 'Not Feasible' },
];

const SPECIALIST_DISCIPLINES = [
  { value: 'structural', label: 'Structural Engineering' },
  { value: 'geotechnical', label: 'Geotechnical / Soil Testing' },
  { value: 'mep', label: 'MEP (Mechanical, Electrical, Plumbing)' },
  { value: 'environmental', label: 'Environmental / Drainage' },
  { value: 'survey', label: 'Land / Boundary Survey' },
  { value: 'other', label: 'Other Specialist Investigation' },
];

const DOC_CATEGORIES = [
  { value: 'site_photograph', label: 'Site Photograph' },
  { value: 'survey_drawing', label: 'Survey Drawing / Plan' },
  { value: 'measurement_record', label: 'Measurement Record' },
  { value: 'specialist_report', label: 'Specialist Report' },
  { value: 'supporting_document', label: 'Supporting Document' },
];

function statusPillClass(status) {
  switch (status) {
    case 'accepted':
    case 'feasible':
    case 'completed':
    case 'confirmed':
    case 'rescheduled':
    case 'resolved':
      return 'pill-green';
    case 'submitted':
    case 'under_review':
    case 'resubmitted':
    case 'conditionally_feasible':
    case 'in_progress':
    case 'provided':
    case 'requested':
    case 'reschedule_requested':
      return 'pill-amber';
    case 'revision_required':
    case 'not_feasible':
    case 'changes_requested':
    case 'further_investigation_required':
    case 'cancelled':
    case 'declined':
    case 'open':
      return 'pill-red';
    case 'superseded':
    case 'waived':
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

function splitLines(text) {
  return String(text || '')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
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

function emptyDraftForm() {
  return {
    siteVisitId: '',
    plotShape: 'Rectangular',
    surveyedLength: '',
    surveyedWidth: '',
    dimensionUnit: 'Feet',
    surveyedArea: '',
    areaUnit: 'Square Feet',
    measurementSource: 'Total Station / Physical Tape Survey',
    measurementNotes: '',
    manualDiscrepancyNotes: '',
    existingStructures: '',
    roadAccess: '',
    siteAccessibility: '',
    waterAvailability: '',
    electricityAvailability: '',
    utilityRemarks: '',
    drainageConditions: '',
    terrainConditions: '',
    environmentalConditions: '',
    surroundingConditions: '',
    identifiedConstraintsText: '',
    additionalObservations: '',
    assessmentSummary: '',
    recommendedActionsText: '',
    feasibilityRecommendation: '',
    applicableConditionsText: '',
    identifiedRisks: [],
  };
}

function assessmentToDraftForm(a) {
  if (!a) return emptyDraftForm();
  const sm = a.surveyedMeasurements || {};
  const obs = a.observations || {};
  return {
    siteVisitId: a.siteVisitId || '',
    plotShape: sm.plotShape || a.projectSnapshot?.customerPlotShape || 'Rectangular',
    surveyedLength: sm.surveyedLength ?? '',
    surveyedWidth: sm.surveyedWidth ?? '',
    dimensionUnit: sm.dimensionUnit || a.projectSnapshot?.customerDimensionUnit || 'Feet',
    surveyedArea: sm.surveyedArea ?? '',
    areaUnit: sm.areaUnit || a.projectSnapshot?.customerAreaUnit || 'Square Feet',
    measurementSource: sm.measurementSource || '',
    measurementNotes: sm.measurementNotes || '',
    manualDiscrepancyNotes: a.manualDiscrepancyNotes || '',
    existingStructures: obs.existingStructures || '',
    roadAccess: obs.roadAccess || '',
    siteAccessibility: obs.siteAccessibility || '',
    waterAvailability: obs.waterAvailability || '',
    electricityAvailability: obs.electricityAvailability || '',
    utilityRemarks: obs.utilityRemarks || '',
    drainageConditions: obs.drainageConditions || '',
    terrainConditions: obs.terrainConditions || '',
    environmentalConditions: obs.environmentalConditions || '',
    surroundingConditions: obs.surroundingConditions || '',
    identifiedConstraintsText: (obs.identifiedConstraints || []).join('\n'),
    additionalObservations: obs.additionalObservations || '',
    assessmentSummary: a.assessmentSummary || '',
    recommendedActionsText: (a.recommendedActions || []).join('\n'),
    feasibilityRecommendation: a.feasibilityRecommendation || '',
    applicableConditionsText: (a.applicableConditions || []).join('\n'),
    identifiedRisks: (a.identifiedRisks || []).map((r) => ({ ...r })),
  };
}

/**
 * Shared Checkpoint 7 Site Assessment & Survey Panel
 * Modes:
 * - 'architect': assigned R02 architect with active engagement & membership
 * - 'customer': project owner customer reviewing site visits & authorized reports
 * - 'reviewer': assigned R01 feasibility reviewer (isolated review scope)
 * - 'admin': platform admin (review + specialist investigation certification)
 */
export function SiteAssessmentPanel({
  mode = 'architect',
  initialProjectId = '',
  onBack,
}) {
  const isArchitect = mode === 'architect';
  const isCustomer = mode === 'customer';
  const isReviewer = mode === 'reviewer';
  const isAdmin = mode === 'admin';
  const canReviewReport = isReviewer || isAdmin;

  const [projects, setProjects] = useState([]);
  const [prevInitialProjectId, setPrevInitialProjectId] = useState(initialProjectId);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId || '');
  if (initialProjectId !== prevInitialProjectId) {
    setPrevInitialProjectId(initialProjectId);
    if (initialProjectId) {
      setSelectedProjectId(initialProjectId);
    }
  }
  const [statusFilter, setStatusFilter] = useState('');
  const [projectContext, setProjectContext] = useState(null);

  const [visitsBuckets, setVisitsBuckets] = useState({
    upcoming: [],
    pending: [],
    completed: [],
    cancelled: [],
    all: [],
  });
  const [assessments, setAssessments] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [selectedAssessmentId, setSelectedAssessmentId] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Site visit scheduler state (Architect)
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [visitForm, setVisitForm] = useState({
    title: '',
    purpose: '',
    agenda: '',
    visitDate: '',
    startTime: '10:00',
    endTime: '11:30',
    timezone: 'Asia/Kolkata',
    assignedAssessorName: '',
    siteLocation: '',
  });
  const [visitCancelReasonById, setVisitCancelReasonById] = useState({});
  const [visitRescheduleById, setVisitRescheduleById] = useState({});

  // Assessment draft editor state
  const [draftForm, setDraftForm] = useState(emptyDraftForm());
  const [newRisk, setNewRisk] = useState({
    title: '',
    severity: 'medium',
    description: '',
    recommendedAction: '',
  });

  // Missing info, specialist investigation, document upload, revision routing, review
  const [missingInfoForm, setMissingInfoForm] = useState({
    title: '',
    description: '',
    requestedFrom: 'customer',
  });
  const [missingResponseDraft, setMissingResponseDraft] = useState({});

  const [investigationForm, setInvestigationForm] = useState({
    discipline: 'geotechnical',
    title: '',
    reason: '',
    requiredBeforeProgression: true,
  });
  const [investigationResolutionDraft, setInvestigationResolutionDraft] = useState({});

  const [uploadForm, setUploadForm] = useState({
    title: '',
    category: 'site_photograph',
    customerVisible: true,
    file: null,
  });

  const [revisionRouteForm, setRevisionRouteForm] = useState({
    summary: '',
    reason: '',
    impact: '',
    applySurveyedPlotToProposal: true,
  });
  const [showRevisionRouter, setShowRevisionRouter] = useState(false);

  const [reviewForm, setReviewForm] = useState({
    decision: 'under_review',
    remarks: '',
  });

  const [progressionCheckResult, setProgressionCheckResult] = useState(null);

  const loadContextAndLists = useCallback(
    async (projectIdOverride) => {
      setErrorMsg('');
      try {
        let projList = [];
        let activeProjId = projectIdOverride ?? selectedProjectId;

        if (isArchitect) {
          const [projRes, visitRes, assessRes] = await Promise.all([
            consultationService.architectListProjects(),
            consultationService.architectListSiteVisits({
              projectId: activeProjId || '',
            }),
            consultationService.architectListAssessments({
              projectId: activeProjId || '',
              status: statusFilter,
            }),
          ]);
          projList = projRes.projects || [];
          setProjects(projList);
          if (!activeProjId && projList.length > 0) {
            activeProjId = projList[0].projectId;
            setSelectedProjectId(activeProjId);
          }
          setVisitsBuckets({
            upcoming: visitRes.upcoming || [],
            pending: visitRes.pending || [],
            completed: visitRes.completed || [],
            cancelled: visitRes.cancelled || [],
            all: visitRes.all || [],
          });
          setAssessments(assessRes.assessments || []);
          setNotifications(assessRes.notifications || visitRes.notifications || []);
        } else if (isCustomer) {
          const [projRes, visitRes, assessRes] = await Promise.all([
            consultationService.customerListProjects(),
            consultationService.customerListSiteVisits({
              projectId: activeProjId || '',
            }),
            consultationService.customerListAssessments({
              projectId: activeProjId || '',
              status: statusFilter,
            }),
          ]);
          projList = projRes.projects || [];
          setProjects(projList);
          if (!activeProjId && projList.length > 0) {
            activeProjId = projList[0].projectId;
            setSelectedProjectId(activeProjId);
          }
          setVisitsBuckets({
            upcoming: visitRes.upcoming || [],
            pending: visitRes.pending || [],
            completed: visitRes.completed || [],
            cancelled: visitRes.cancelled || [],
            all: visitRes.all || [],
          });
          setAssessments(assessRes.assessments || []);
          setNotifications(assessRes.notifications || visitRes.notifications || []);
        } else if (isReviewer) {
          const queueRes = await consultationService.architectListReviewerAssessments({
            status: statusFilter,
          });
          setAssessments(queueRes.assessments || []);
        } else if (isAdmin) {
          const queueRes = await consultationService.adminListAssessments({
            status: statusFilter,
          });
          setAssessments(queueRes.assessments || []);
        }

        if ((isArchitect || isCustomer) && activeProjId) {
          try {
            const ctxRes = isArchitect
              ? await consultationService.architectGetSiteAssessmentContext(activeProjId)
              : await consultationService.customerGetSiteAssessmentContext(activeProjId);
            setProjectContext(ctxRes);
          } catch {
            setProjectContext(null);
          }
        } else {
          setProjectContext(null);
        }
      } catch (err) {
        setErrorMsg(err.message || 'Failed to load site assessment workspace.');
      } finally {
        setLoading(false);
      }
    },
    [isAdmin, isArchitect, isCustomer, isReviewer, selectedProjectId, statusFilter]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return undefined;
      setLoading(true);
      return loadContextAndLists();
    });
    return () => {
      active = false;
    };
  }, [loadContextAndLists]);

  const openAssessment = useCallback(
    async (assessmentId) => {
      if (!assessmentId) return;
      setSelectedAssessmentId(assessmentId);
      setDetailLoading(true);
      setErrorMsg('');
      try {
        let res;
        if (isCustomer) {
          res = await consultationService.customerGetAssessmentDetail(assessmentId);
        } else if (isAdmin) {
          res = await consultationService.adminGetAssessmentDetail(assessmentId);
        } else {
          res = await consultationService.architectGetAssessmentDetail(assessmentId);
        }
        setDetail(res);
        setDraftForm(assessmentToDraftForm(res.assessment));
      } catch (err) {
        setErrorMsg(err.message || 'Failed to load site assessment report.');
      } finally {
        setDetailLoading(false);
      }
    },
    [isAdmin, isCustomer]
  );

  const selectedAssessment = detail?.assessment || null;
  const isDraftEditable =
    isArchitect &&
    selectedAssessment &&
    selectedAssessment.status === 'draft' &&
    projectContext?.project?.engagementStatus === 'active';

  const canCreateRevisionFromSelected =
    isArchitect &&
    selectedAssessment &&
    ['submitted', 'under_review', 'revision_required', 'resubmitted', 'accepted'].includes(
      selectedAssessment.status
    );

  const defaultTimezone = projectContext?.configurationStatus?.defaultTimezone || 'Asia/Kolkata';
  const significantThresholdPct = Number(
    projectContext?.discrepancyPolicy?.significantThresholdPercent ?? 5
  );
  const advisoryOnlyDiscrepancy = projectContext?.discrepancyPolicy?.advisoryOnly ?? true;

  // Live preview of customer vs surveyed area variance
  const livePlotComparison = useMemo(() => {
    const cust =
      selectedAssessment?.projectSnapshot ||
      (projectContext?.project
        ? {
            customerPlotShape: projectContext.project.customerPlot?.plotShape,
            customerPlotLength: projectContext.project.customerPlot?.plotLength,
            customerPlotWidth: projectContext.project.customerPlot?.plotWidth,
            customerDimensionUnit: projectContext.project.customerPlot?.dimensionUnit,
            customerTotalPlotArea: projectContext.project.customerPlot?.totalPlotArea,
            customerAreaUnit: projectContext.project.customerPlot?.areaUnit,
          }
        : null);
    if (!cust) return null;
    const custArea = Number(cust.customerTotalPlotArea);
    const survArea = Number(draftForm.surveyedArea);
    if (!custArea || !survArea) return null;
    const custSqFt = cust.customerAreaUnit === 'Square Metres' ? custArea * 10.76391 : custArea;
    const survSqFt = draftForm.areaUnit === 'Square Metres' ? survArea * 10.76391 : survArea;
    const diffPct = (Math.abs(survSqFt - custSqFt) / custSqFt) * 100;
    return {
      diffPct: diffPct.toFixed(2),
      significant: diffPct >= significantThresholdPct,
    };
  }, [
    draftForm.areaUnit,
    draftForm.surveyedArea,
    projectContext,
    selectedAssessment,
    significantThresholdPct,
  ]);

  // Handlers
  const handleScheduleVisit = async (e) => {
    e.preventDefault();
    if (!selectedProjectId) {
      setErrorMsg('Select an assigned project first.');
      return;
    }
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectScheduleSiteVisit({
        projectId: selectedProjectId,
        ...visitForm,
      });
      setShowVisitForm(false);
      setVisitForm({
        title: '',
        purpose: '',
        agenda: '',
        visitDate: '',
        startTime: '10:00',
        endTime: '11:30',
        timezone: defaultTimezone,
        assignedAssessorName: '',
        siteLocation: '',
      });
      await loadContextAndLists(selectedProjectId);
      setFeedback(
        `Site assessment visit scheduled for ${res.siteVisit.consultationDate} (${res.siteVisit.startTime}-${res.siteVisit.endTime}). Customer notified.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to schedule site visit.');
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteVisit = async (visitId) => {
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationService.architectCompleteConsultation(visitId, {});
      await loadContextAndLists(selectedProjectId);
      setFeedback('Site assessment visit marked completed.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not complete site visit.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelVisit = async (visitId) => {
    const reason = (visitCancelReasonById[visitId] || '').trim();
    if (reason.length < 3) {
      setErrorMsg('Please enter a cancellation reason (min 3 characters).');
      return;
    }
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      if (isCustomer) {
        await consultationService.customerCancelConsultation(visitId, reason);
      } else {
        await consultationService.architectCancelConsultation(visitId, reason);
      }
      setVisitCancelReasonById((p) => ({ ...p, [visitId]: '' }));
      await loadContextAndLists(selectedProjectId);
      setFeedback('Site visit cancelled and counterparty notified.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to cancel site visit.');
    } finally {
      setBusy(false);
    }
  };

  const handleRescheduleVisit = async (e, visit) => {
    e.preventDefault();
    const draft = visitRescheduleById[visit.id];
    if (!draft) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const payload = {
        proposedDate: draft.proposedDate,
        proposedStartTime: draft.proposedStartTime,
        proposedEndTime: draft.proposedEndTime,
        proposedTimezone: visit.timezone || defaultTimezone,
        proposedMode: 'site_visit',
        reason: draft.reason,
      };
      if (isCustomer) {
        await consultationService.customerProposeReschedule(visit.id, payload);
      } else {
        await consultationService.architectProposeReschedule(visit.id, payload);
      }
      setVisitRescheduleById((p) => {
        const copy = { ...p };
        delete copy[visit.id];
        return copy;
      });
      await loadContextAndLists(selectedProjectId);
      setFeedback('Site visit reschedule proposal sent and counterparty notified.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not propose site visit reschedule.');
    } finally {
      setBusy(false);
    }
  };

  const handleRespondVisitReschedule = async (visitId, decision) => {
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      if (isCustomer) {
        await consultationService.customerRespondToReschedule(visitId, { decision });
      } else {
        await consultationService.architectRespondToReschedule(visitId, { decision });
      }
      await loadContextAndLists(selectedProjectId);
      setFeedback(
        decision === 'accept'
          ? 'Site visit reschedule confirmed.'
          : 'Site visit reschedule declined.'
      );
    } catch (err) {
      setErrorMsg(err.message || 'Could not respond to reschedule.');
    } finally {
      setBusy(false);
    }
  };

  const buildDraftPayload = () => {
    const surveyedMeasurements = {
      plotShape: draftForm.plotShape || undefined,
      surveyedLength: draftForm.surveyedLength ? Number(draftForm.surveyedLength) : undefined,
      surveyedWidth: draftForm.surveyedWidth ? Number(draftForm.surveyedWidth) : undefined,
      dimensionUnit: draftForm.dimensionUnit || undefined,
      surveyedArea: draftForm.surveyedArea ? Number(draftForm.surveyedArea) : undefined,
      areaUnit: draftForm.areaUnit || undefined,
      measurementSource: draftForm.measurementSource.trim() || undefined,
      measurementNotes: draftForm.measurementNotes.trim() || undefined,
    };

    const observations = {
      existingStructures: draftForm.existingStructures.trim() || undefined,
      roadAccess: draftForm.roadAccess.trim() || undefined,
      siteAccessibility: draftForm.siteAccessibility.trim() || undefined,
      waterAvailability: draftForm.waterAvailability.trim() || undefined,
      electricityAvailability: draftForm.electricityAvailability.trim() || undefined,
      utilityRemarks: draftForm.utilityRemarks.trim() || undefined,
      drainageConditions: draftForm.drainageConditions.trim() || undefined,
      terrainConditions: draftForm.terrainConditions.trim() || undefined,
      environmentalConditions: draftForm.environmentalConditions.trim() || undefined,
      surroundingConditions: draftForm.surroundingConditions.trim() || undefined,
      identifiedConstraints: splitLines(draftForm.identifiedConstraintsText),
      additionalObservations: draftForm.additionalObservations.trim() || undefined,
    };

    return {
      siteVisitId: draftForm.siteVisitId || undefined,
      surveyedMeasurements,
      manualDiscrepancyNotes: draftForm.manualDiscrepancyNotes.trim() || undefined,
      observations,
      assessmentSummary: draftForm.assessmentSummary.trim() || undefined,
      identifiedRisks: draftForm.identifiedRisks,
      recommendedActions: splitLines(draftForm.recommendedActionsText),
      feasibilityRecommendation: draftForm.feasibilityRecommendation || undefined,
      applicableConditions: splitLines(draftForm.applicableConditionsText),
    };
  };

  const handleCreateNewDraft = async () => {
    if (!selectedProjectId) {
      setErrorMsg('Select an assigned project first.');
      return;
    }
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectCreateAssessmentDraft({
        projectId: selectedProjectId,
        siteVisitId: visitsBuckets.completed[0]?.id || visitsBuckets.upcoming[0]?.id || undefined,
      });
      await loadContextAndLists(selectedProjectId);
      await openAssessment(res.assessment.id);
      setFeedback(
        `Created draft site assessment ${res.assessment.reportReference} (Rev #${res.assessment.revisionNumber}).`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create site assessment draft.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = async (e) => {
    e.preventDefault();
    if (!selectedAssessment) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const payload = buildDraftPayload();
      await consultationService.architectUpdateAssessmentDraft(selectedAssessment.id, {
        ...payload,
        siteVisitId: payload.siteVisitId || null,
        feasibilityRecommendation: payload.feasibilityRecommendation || null,
      });
      await Promise.all([
        loadContextAndLists(selectedProjectId),
        openAssessment(selectedAssessment.id),
      ]);
      setFeedback('Draft site assessment report saved to database.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save draft site assessment.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddRiskToDraft = () => {
    if (!newRisk.title.trim() || !newRisk.description.trim() || !newRisk.recommendedAction.trim()) {
      setErrorMsg('Risk requires title, description, and recommended corrective action.');
      return;
    }
    setDraftForm((prev) => ({
      ...prev,
      identifiedRisks: [...prev.identifiedRisks, { ...newRisk }],
    }));
    setNewRisk({
      title: '',
      severity: 'medium',
      description: '',
      recommendedAction: '',
    });
  };

  const handleRemoveRisk = (idx) => {
    setDraftForm((prev) => ({
      ...prev,
      identifiedRisks: prev.identifiedRisks.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmitAssessment = async () => {
    if (!selectedAssessment) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectSubmitAssessment(selectedAssessment.id);
      await Promise.all([
        loadContextAndLists(selectedProjectId),
        openAssessment(selectedAssessment.id),
      ]);
      setFeedback(
        `Report ${res.assessment.reportReference} Rev #${res.assessment.revisionNumber} (${res.assessment.status}) submitted for review.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit site assessment report.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRevision = async () => {
    if (!selectedAssessment) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await consultationService.architectCreateAssessmentRevision(
        selectedAssessment.id
      );
      await Promise.all([
        loadContextAndLists(selectedProjectId),
        openAssessment(res.assessment.id),
      ]);
      setFeedback(
        `Created Revision #${res.assessment.revisionNumber} draft without overwriting prior submission.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create revision draft.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestMissingInfo = async (e) => {
    e.preventDefault();
    if (!selectedAssessment) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationService.architectRequestMissingInfo(
        selectedAssessment.id,
        missingInfoForm
      );
      setMissingInfoForm({ title: '', description: '', requestedFrom: 'customer' });
      await openAssessment(selectedAssessment.id);
      setFeedback('Missing information request recorded.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to request missing information.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateMissingInfo = async (missingInfoId, nextStatus) => {
    if (!selectedAssessment) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const payload = {
        status: nextStatus,
        responseNotes: missingResponseDraft[missingInfoId] || undefined,
      };
      if (isCustomer) {
        await consultationService.customerRespondMissingInfo(
          selectedAssessment.id,
          missingInfoId,
          payload
        );
      } else {
        await consultationService.architectUpdateMissingInfo(
          selectedAssessment.id,
          missingInfoId,
          payload
        );
      }
      await openAssessment(selectedAssessment.id);
      setFeedback(`Missing information item marked ${nextStatus}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update missing information request.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestInvestigation = async (e) => {
    e.preventDefault();
    if (!selectedAssessment) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationService.architectRequestInvestigation(
        selectedAssessment.id,
        investigationForm
      );
      setInvestigationForm({
        discipline: 'geotechnical',
        title: '',
        reason: '',
        requiredBeforeProgression: true,
      });
      await Promise.all([
        loadContextAndLists(selectedProjectId),
        openAssessment(selectedAssessment.id),
      ]);
      setFeedback('Specialist investigation flagged on assessment report.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to flag specialist investigation.');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveInvestigation = async (investigationId, statusValue) => {
    if (!selectedAssessment) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const payload = {
        status: statusValue,
        findingsSummary: investigationResolutionDraft[investigationId] || undefined,
      };
      if (isAdmin) {
        await consultationService.adminResolveInvestigation(
          selectedAssessment.id,
          investigationId,
          payload
        );
      } else {
        await consultationService.architectResolveInvestigation(
          selectedAssessment.id,
          investigationId,
          payload
        );
      }
      await Promise.all([
        loadContextAndLists(selectedProjectId),
        openAssessment(selectedAssessment.id),
      ]);
      setFeedback(`Specialist investigation status updated to ${statusValue}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Could not update specialist investigation status.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!selectedAssessment || !uploadForm.file) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      await consultationService.architectUploadAssessmentDocument(selectedAssessment.id, {
        file: uploadForm.file,
        title: uploadForm.title || uploadForm.file.name,
        category: uploadForm.category,
        customerVisible: uploadForm.customerVisible,
      });
      setUploadForm({
        title: '',
        category: 'site_photograph',
        customerVisible: true,
        file: null,
      });
      await openAssessment(selectedAssessment.id);
      setFeedback('Site assessment file uploaded to private storage.');
    } catch (err) {
      setErrorMsg(err.message || 'Document upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadDocument = async (documentId) => {
    if (!selectedAssessment) return;
    try {
      const fetcher = isCustomer
        ? consultationService.customerDownloadAssessmentDocument
        : isAdmin
          ? consultationService.adminDownloadAssessmentDocument
          : consultationService.architectDownloadAssessmentDocument;
      const { blob, fileName } = await fetcher(selectedAssessment.id, documentId);
      triggerBlobDownload(blob, fileName);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to download document.');
    }
  };

  const handleDownloadReport = async (format) => {
    if (!selectedAssessment) return;
    try {
      const fetcher = isCustomer
        ? consultationService.customerDownloadAssessmentReport
        : isAdmin
          ? consultationService.adminDownloadAssessmentReport
          : consultationService.architectDownloadAssessmentReport;
      const { blob, fileName } = await fetcher(selectedAssessment.id, format);
      triggerBlobDownload(blob, fileName);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to download structured site assessment report.');
    }
  };

  const handleRouteRevisionToR01 = async (e) => {
    e.preventDefault();
    if (!selectedAssessment) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const sm = selectedAssessment.surveyedMeasurements || {};
      const proposedChanges =
        revisionRouteForm.applySurveyedPlotToProposal && sm.surveyedArea
          ? {
              plotShape: sm.plotShape,
              plotLength: sm.surveyedLength,
              plotWidth: sm.surveyedWidth,
              dimensionUnit: sm.dimensionUnit,
              totalPlotArea: sm.surveyedArea,
              areaUnit: sm.areaUnit,
            }
          : undefined;
      await consultationService.architectRouteAssessmentRevision(selectedAssessment.id, {
        summary: revisionRouteForm.summary,
        reason: revisionRouteForm.reason,
        impact: revisionRouteForm.impact,
        proposedChanges,
      });
      setShowRevisionRouter(false);
      setRevisionRouteForm({
        summary: '',
        reason: '',
        impact: '',
        applySurveyedPlotToProposal: true,
      });
      await Promise.all([
        loadContextAndLists(selectedProjectId),
        openAssessment(selectedAssessment.id),
      ]);
      setFeedback('Requirements revision routed through R01 versioned revision workflow.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to route revision request.');
    } finally {
      setBusy(false);
    }
  };

  const handleReviewDecision = async (e) => {
    e.preventDefault();
    if (!selectedAssessment) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const reviewerFn = isAdmin
        ? consultationService.adminReviewAssessment
        : consultationService.architectReviewAssessment;
      await reviewerFn(selectedAssessment.id, reviewForm);
      setReviewForm({ decision: 'under_review', remarks: '' });
      await Promise.all([
        loadContextAndLists(selectedProjectId),
        openAssessment(selectedAssessment.id),
      ]);
      setFeedback(`Assessment report updated to "${reviewForm.decision}".`);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to record review decision.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckProgression = async () => {
    if (!selectedProjectId) return;
    setBusy(true);
    setFeedback('');
    setErrorMsg('');
    setProgressionCheckResult(null);
    try {
      const res = await consultationService.architectCheckDesignProgression(selectedProjectId);
      setProgressionCheckResult({ allowed: true, readiness: res.readiness });
      setFeedback('Design progression unlocked: feasibility and specialist conditions cleared.');
    } catch (err) {
      setProgressionCheckResult({
        allowed: false,
        error: err.message,
        holds: err.holds || err.details?.unresolvedBlockers || [],
      });
      setErrorMsg(err.message || 'Design progression is currently blocked.');
    } finally {
      setBusy(false);
    }
  };

  const activeCanonicalProject = projectContext?.project || null;
  const activeFeasibility = detail?.feasibility || projectContext?.feasibility || null;
  const activeReadiness = detail?.readiness || projectContext?.readiness || null;

  return (
    <div className="workspace-stack" data-testid="site-assessment-panel">
      <Card
        className="dashboard-card"
        title={
          isCustomer
            ? 'Site Visits & Site Assessment Reports (Shared M05 · R01)'
            : canReviewReport
              ? 'Site Assessment Technical Review & Specialist Certification Queue'
              : 'Site Assessment & Survey Workspace (Checkpoint 7 · Shared M05)'
        }
        subtitle={
          isCustomer
            ? 'Review scheduled site visits, respond to missing site information requests, and download authorized site assessment reports.'
            : canReviewReport
              ? 'Evaluate submitted site assessment reports independently from R01 feasibility decisions. Only authorized admins may certify specialist investigations.'
              : 'Schedule site visits, record surveyed plot measurements & site conditions without mutating approved customer briefs, and submit structured assessment reports.'
        }
      >
        <div className="action-row" style={{ marginBottom: '12px' }}>
          {onBack && (
            <Button type="button" size="small" variant="outline" onClick={onBack}>
              &larr; Back
            </Button>
          )}
          {isArchitect && (
            <>
              <Button
                type="button"
                size="small"
                variant="primary"
                disabled={!selectedProjectId || loading}
                onClick={() => setShowVisitForm((p) => !p)}
              >
                {showVisitForm ? 'Close Visit Scheduler' : '+ Schedule Site Visit'}
              </Button>
              <Button
                type="button"
                size="small"
                variant="primary"
                disabled={!selectedProjectId || loading || busy}
                onClick={handleCreateNewDraft}
              >
                + New Draft Assessment Report
              </Button>
              <Button
                type="button"
                size="small"
                variant="outline"
                disabled={!selectedProjectId || busy}
                onClick={handleCheckProgression}
              >
                Verify Design Progression Gate
              </Button>
            </>
          )}
          <Button
            type="button"
            size="small"
            variant="outline"
            onClick={() => loadContextAndLists(selectedProjectId)}
          >
            Refresh
          </Button>
        </div>

        {(isArchitect || isCustomer) && (
          <div className="two-col-grid" style={{ marginBottom: '12px' }}>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="cp7-project-select">
                Authorized Active Project
              </label>
              <select
                id="cp7-project-select"
                className="input-control select-control"
                value={selectedProjectId}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedProjectId(val);
                  setSelectedAssessmentId('');
                  setDetail(null);
                  setProgressionCheckResult(null);
                }}
              >
                {projects.length === 0 && <option value="">No authorized active projects</option>}
                {projects.map((p) => (
                  <option key={p.projectId} value={p.projectId}>
                    {p.projectName} ({p.engagementCode}) — Req v{p.currentRequirementsVersion}
                  </option>
                ))}
              </select>
            </div>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="cp7-status-filter">
                Filter Reports by Status
              </label>
              <select
                id="cp7-status-filter"
                className="input-control select-control"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {REPORT_STATUS_FILTERS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {canReviewReport && (
          <div className="filter-bar">
            <select
              aria-label="Filter reviewer queue by status"
              className="input-control select-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {REPORT_STATUS_FILTERS.filter((f) => f.value !== 'draft').map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <div />
            <Button type="button" size="small" variant="outline" onClick={() => loadContextAndLists()}>
              Refresh Queue
            </Button>
          </div>
        )}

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

        {progressionCheckResult && (
          <div
            className={`alert ${progressionCheckResult.allowed ? 'alert-success' : 'alert-warning'}`}
          >
            {progressionCheckResult.allowed ? (
              <span>
                ✅ <strong>Design Progression Permitted:</strong> All R01 feasibility &amp;
                specialist investigation requirements are satisfied.
              </span>
            ) : (
              <div>
                <strong>⛔ Design Progression Blocked:</strong> {progressionCheckResult.error}
                {Array.isArray(progressionCheckResult.holds) &&
                  progressionCheckResult.holds.length > 0 && (
                    <ul className="reason-list" style={{ marginTop: '6px' }}>
                      {progressionCheckResult.holds.map((h, i) => (
                        <li key={h.id || i}>{h.message || JSON.stringify(h)}</li>
                      ))}
                    </ul>
                  )}
              </div>
            )}
          </div>
        )}

        {loading && (
          <div className="loading-inline">
            <div className="loader-spinner small"></div>
            <span>Loading site assessment data from backend...</span>
          </div>
        )}

        {!loading && (isArchitect || isCustomer) && projects.length === 0 && (
          <div className="empty-state">
            No active project engagements with authorized RBAC membership found. Site visits and
            assessments require an active architect-customer engagement.
          </div>
        )}
      </Card>

      {/* Canonical R01 Read-Only Project & Feasibility Status Banner */}
      {activeCanonicalProject && (
        <Card
          className="dashboard-card"
          title="Canonical Project Information & Authorized Feasibility Status (Read-Only)"
          subtitle={`Project ID: ${activeCanonicalProject.projectId} · Engagement: ${activeCanonicalProject.engagementCode} (${activeCanonicalProject.engagementStatus})`}
        >
          <div className="review-detail-grid">
            <div>
              <strong>Project &amp; Customer</strong>
              <p>
                {activeCanonicalProject.projectName}
                <br />
                Customer: {activeCanonicalProject.customerName}
                <br />
                {activeCanonicalProject.propertyType} · Intended Use:{' '}
                {activeCanonicalProject.intendedUse}
              </p>
            </div>
            <div>
              <strong>Property Address &amp; Approved Brief</strong>
              <p>
                {activeCanonicalProject.propertyAddress}
                <br />
                Approved Requirements Version: v
                {activeCanonicalProject.approvedRequirementsVersion} · Scope:{' '}
                {activeCanonicalProject.scopeApproved ? 'Approved' : 'Pending'}
              </p>
            </div>
            <div>
              <strong>Customer-Provided Plot Measurements (Read-Only)</strong>
              <p>
                Shape: {activeCanonicalProject.customerPlot?.plotShape || '—'} ·{' '}
                {activeCanonicalProject.customerPlot?.plotLength || '—'} ×{' '}
                {activeCanonicalProject.customerPlot?.plotWidth || '—'}{' '}
                {activeCanonicalProject.customerPlot?.dimensionUnit || ''}
                <br />
                Total Area: {activeCanonicalProject.customerPlot?.totalPlotArea || '—'}{' '}
                {activeCanonicalProject.customerPlot?.areaUnit || ''}
              </p>
            </div>
            <div>
              <strong>Authorized R01 Feasibility Status (Read-Only)</strong>
              <p>
                <span
                  className={`status-pill ${statusPillClass(activeFeasibility?.status)}`}
                  style={{ marginLeft: 0 }}
                >
                  {activeFeasibility?.status || 'not_reviewed'}
                </span>
                <br />
                Submission: {activeFeasibility?.submissionStatus || 'draft'}
                {activeFeasibility?.remarks ? ` · Remarks: ${activeFeasibility.remarks}` : ''}
              </p>
            </div>
          </div>

          {activeReadiness && (
            <div
              className={`alert ${
                activeReadiness.canProceedToArchitecturalDesign ? 'alert-success' : 'alert-warning'
              }`}
              style={{ marginBottom: 0 }}
            >
              <div>
                <strong>
                  Architectural Design Progression:{' '}
                  {activeReadiness.canProceedToArchitecturalDesign ? 'Enabled' : 'Held / Blocked'}
                </strong>
                {(activeReadiness.unresolvedBlockers || []).length > 0 && (
                  <ul className="reason-list" style={{ marginTop: '6px' }}>
                    {activeReadiness.unresolvedBlockers.map((b) => (
                      <li key={b.id}>{b.message}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Site Visit Scheduler & Buckets (Architect & Customer) */}
      {(isArchitect || isCustomer) && selectedProjectId && (
        <Card
          className="dashboard-card"
          title="Site Assessment Visits (Reusing CP6 Scheduling & Conflict Prevention)"
          subtitle={`Upcoming: ${visitsBuckets.upcoming.length} · Pending: ${visitsBuckets.pending.length} · Completed: ${visitsBuckets.completed.length} · Cancelled/Declined: ${visitsBuckets.cancelled.length}`}
        >
          {isArchitect && showVisitForm && (
            <form onSubmit={handleScheduleVisit} className="decision-box" style={{ marginBottom: '16px' }}>
              <h4 className="subsection-heading" style={{ marginTop: 0 }}>
                Schedule Site Assessment Visit
              </h4>
              <div className="two-col-grid">
                <div className="input-group">
                  <label className="input-label" htmlFor="cp7-visit-title">
                    Visit Title
                  </label>
                  <input
                    id="cp7-visit-title"
                    className="input-control"
                    placeholder="e.g., Initial Plot Survey & Utility Check"
                    value={visitForm.title}
                    onChange={(e) => setVisitForm((p) => ({ ...p, title: e.target.value }))}
                  />
                </div>
                <div className="input-group">
                  <label className="input-label" htmlFor="cp7-visit-purpose">
                    Purpose *
                  </label>
                  <input
                    id="cp7-visit-purpose"
                    className="input-control"
                    placeholder="Physical dimension check, levels & soil observation"
                    value={visitForm.purpose}
                    onChange={(e) => setVisitForm((p) => ({ ...p, purpose: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <div className="three-col-grid">
                <div className="input-group">
                  <label className="input-label" htmlFor="cp7-visit-date">
                    Visit Date *
                  </label>
                  <input
                    id="cp7-visit-date"
                    type="date"
                    className="input-control"
                    value={visitForm.visitDate}
                    onChange={(e) => setVisitForm((p) => ({ ...p, visitDate: e.target.value }))}
                    required
                  />
                </div>
                <div className="input-group">
                  <label className="input-label" htmlFor="cp7-visit-start">
                    Start Time *
                  </label>
                  <input
                    id="cp7-visit-start"
                    type="time"
                    className="input-control"
                    value={visitForm.startTime}
                    onChange={(e) => setVisitForm((p) => ({ ...p, startTime: e.target.value }))}
                    required
                  />
                </div>
                <div className="input-group">
                  <label className="input-label" htmlFor="cp7-visit-end">
                    End Time *
                  </label>
                  <input
                    id="cp7-visit-end"
                    type="time"
                    className="input-control"
                    value={visitForm.endTime}
                    onChange={(e) => setVisitForm((p) => ({ ...p, endTime: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <div className="two-col-grid">
                <div className="input-group">
                  <label className="input-label" htmlFor="cp7-visit-assessor">
                    Assigned Assessor
                  </label>
                  <input
                    id="cp7-visit-assessor"
                    className="input-control"
                    placeholder="Defaults to assigned architect"
                    value={visitForm.assignedAssessorName}
                    onChange={(e) =>
                      setVisitForm((p) => ({ ...p, assignedAssessorName: e.target.value }))
                    }
                  />
                </div>
                <div className="input-group">
                  <label className="input-label" htmlFor="cp7-visit-location">
                    Site Location
                  </label>
                  <input
                    id="cp7-visit-location"
                    className="input-control"
                    placeholder={
                      activeCanonicalProject?.propertyAddress || 'Defaults to property address'
                    }
                    value={visitForm.siteLocation}
                    onChange={(e) =>
                      setVisitForm((p) => ({ ...p, siteLocation: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-visit-agenda">
                  Visit Agenda / Checklist Notes
                </label>
                <textarea
                  id="cp7-visit-agenda"
                  rows={2}
                  className="input-control"
                  value={visitForm.agenda}
                  onChange={(e) => setVisitForm((p) => ({ ...p, agenda: e.target.value }))}
                />
              </div>
              <Button type="submit" variant="primary" loading={busy}>
                Schedule Site Visit &amp; Notify Customer
              </Button>
            </form>
          )}

          {visitsBuckets.all.length === 0 ? (
            <div className="empty-state">No site assessment visits scheduled for this project yet.</div>
          ) : (
            <div className="section-list">
              {[
                { label: 'Upcoming Visits', items: visitsBuckets.upcoming },
                { label: 'Pending / Awaiting Action Visits', items: visitsBuckets.pending },
                { label: 'Completed Visits', items: visitsBuckets.completed },
                { label: 'Cancelled / Declined Visits', items: visitsBuckets.cancelled },
              ]
                .filter((g) => g.items.length > 0)
                .map((group) => (
                  <div key={group.label}>
                    <h4 className="subsection-heading">
                      {group.label} ({group.items.length})
                    </h4>
                    <div className="section-list">
                      {group.items.map((v) => {
                        const terminal = ['completed', 'cancelled', 'declined'].includes(v.status);
                        const reschedDraft = visitRescheduleById[v.id];
                        const pendingReschedByOther =
                          v.status === 'reschedule_requested' &&
                          v.pendingReschedule &&
                          v.pendingReschedule.proposedByRole !==
                            (isCustomer ? 'customer' : 'architect');
                        return (
                          <div key={`${group.label}-${v.id}`} className="repeater-item">
                            <div className="doc-title-row">
                              <div>
                                <strong>{v.title}</strong>
                                <div className="admin-user-meta">
                                  {v.consultationDate} · {v.startTime}–{v.endTime} ({v.timezone}) ·
                                  Assessor: {v.assignedAssessorName || v.architectName} · Location:{' '}
                                  {v.siteLocation || v.meetingLocationOrNote}
                                </div>
                                <div className="muted-note">Purpose: {v.purpose}</div>
                              </div>
                              <div className="doc-actions">
                                <span className={`status-pill ${statusPillClass(v.status)}`}>
                                  {v.status}
                                </span>
                                {isArchitect && !terminal && (
                                  <Button
                                    type="button"
                                    size="small"
                                    variant="primary"
                                    loading={busy}
                                    onClick={() => handleCompleteVisit(v.id)}
                                  >
                                    Mark Completed
                                  </Button>
                                )}
                                {!terminal && (
                                  <Button
                                    type="button"
                                    size="small"
                                    variant="outline"
                                    onClick={() =>
                                      setVisitRescheduleById((p) => ({
                                        ...p,
                                        [v.id]: p[v.id]
                                          ? undefined
                                          : {
                                              proposedDate: v.consultationDate,
                                              proposedStartTime: v.startTime,
                                              proposedEndTime: v.endTime,
                                              reason: '',
                                            },
                                      }))
                                    }
                                  >
                                    {reschedDraft ? 'Close Reschedule' : 'Reschedule'}
                                  </Button>
                                )}
                              </div>
                            </div>

                            {pendingReschedByOther && (
                              <div className="alert alert-info" style={{ marginTop: '10px', marginBottom: 0 }}>
                                <div className="doc-title-row">
                                  <span>
                                    Reschedule requested to {v.pendingReschedule.proposedDate} (
                                    {v.pendingReschedule.proposedStartTime}–
                                    {v.pendingReschedule.proposedEndTime}):{' '}
                                    {v.pendingReschedule.reason}
                                  </span>
                                  <div className="doc-actions">
                                    <Button
                                      type="button"
                                      size="small"
                                      variant="primary"
                                      loading={busy}
                                      onClick={() => handleRespondVisitReschedule(v.id, 'accept')}
                                    >
                                      Accept
                                    </Button>
                                    <Button
                                      type="button"
                                      size="small"
                                      variant="outline"
                                      loading={busy}
                                      onClick={() => handleRespondVisitReschedule(v.id, 'reject')}
                                    >
                                      Reject
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            )}

                            {reschedDraft && (
                              <form
                                onSubmit={(e) => handleRescheduleVisit(e, v)}
                                className="decision-box"
                                style={{ marginTop: '10px' }}
                              >
                                <div className="three-col-grid">
                                  <input
                                    type="date"
                                    className="input-control"
                                    value={reschedDraft.proposedDate}
                                    onChange={(e) =>
                                      setVisitRescheduleById((p) => ({
                                        ...p,
                                        [v.id]: { ...reschedDraft, proposedDate: e.target.value },
                                      }))
                                    }
                                    required
                                  />
                                  <input
                                    type="time"
                                    className="input-control"
                                    value={reschedDraft.proposedStartTime}
                                    onChange={(e) =>
                                      setVisitRescheduleById((p) => ({
                                        ...p,
                                        [v.id]: {
                                          ...reschedDraft,
                                          proposedStartTime: e.target.value,
                                        },
                                      }))
                                    }
                                    required
                                  />
                                  <input
                                    type="time"
                                    className="input-control"
                                    value={reschedDraft.proposedEndTime}
                                    onChange={(e) =>
                                      setVisitRescheduleById((p) => ({
                                        ...p,
                                        [v.id]: {
                                          ...reschedDraft,
                                          proposedEndTime: e.target.value,
                                        },
                                      }))
                                    }
                                    required
                                  />
                                </div>
                                <div className="inline-add-row" style={{ marginTop: '8px' }}>
                                  <input
                                    type="text"
                                    className="input-control"
                                    placeholder="Reschedule reason (min 5 characters)..."
                                    value={reschedDraft.reason}
                                    onChange={(e) =>
                                      setVisitRescheduleById((p) => ({
                                        ...p,
                                        [v.id]: { ...reschedDraft, reason: e.target.value },
                                      }))
                                    }
                                    required
                                  />
                                  <Button type="submit" size="small" variant="primary" loading={busy}>
                                    Send Proposal
                                  </Button>
                                </div>
                              </form>
                            )}

                            {!terminal && (
                              <div className="inline-add-row" style={{ marginTop: '8px' }}>
                                <input
                                  type="text"
                                  className="input-control"
                                  placeholder="Cancellation reason..."
                                  value={visitCancelReasonById[v.id] || ''}
                                  onChange={(e) =>
                                    setVisitCancelReasonById((p) => ({
                                      ...p,
                                      [v.id]: e.target.value,
                                    }))
                                  }
                                />
                                <Button
                                  type="button"
                                  size="small"
                                  variant="outline"
                                  loading={busy}
                                  onClick={() => handleCancelVisit(v.id)}
                                >
                                  Cancel Visit
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </Card>
      )}

      {/* Site Assessment Reports List */}
      <Card
        className="dashboard-card"
        title={`Site Assessment Reports (${assessments.length})`}
        subtitle="Select a report revision to inspect measurements, site conditions, specialist holds, attachments, and review history."
      >
        {assessments.length === 0 ? (
          <div className="empty-state">
            {isCustomer
              ? 'No submitted site assessment reports are available for your review yet.'
              : canReviewReport
                ? 'No submitted site assessment reports currently match this filter.'
                : 'No site assessment drafts or reports recorded yet. Click "+ New Draft Assessment Report" above to begin.'}
          </div>
        ) : (
          <div className="admin-users-list">
            {assessments.map((a) => {
              const isSelected = a.id === selectedAssessmentId;
              return (
                <div
                  key={a.id}
                  className={`admin-user-row ${isSelected ? 'selected-row' : ''}`}
                >
                  <div className="doc-title-row">
                    <div>
                      <strong>
                        {a.reportReference} (Rev #{a.revisionNumber})
                      </strong>{' '}
                      · {a.projectSnapshot?.projectName}
                      <div className="admin-user-meta">
                        Req v{a.associatedRequirementsVersion} · Author: {a.architectName} ·
                        Updated: {formatDateTime(a.updatedAt)}
                        {a.submittedAt ? ` · Submitted: ${formatDateTime(a.submittedAt)}` : ''}
                      </div>
                    </div>
                    <div className="doc-actions">
                      <span className={`status-pill ${statusPillClass(a.status)}`}>{a.status}</span>
                      {a.feasibilityRecommendation && (
                        <span
                          className={`status-pill ${statusPillClass(a.feasibilityRecommendation)}`}
                        >
                          Rec: {a.feasibilityRecommendation}
                        </span>
                      )}
                      <Button
                        type="button"
                        size="small"
                        variant={isSelected ? 'primary' : 'outline'}
                        onClick={() => openAssessment(a.id)}
                      >
                        {isSelected ? 'Viewing' : 'Open Report'}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {detailLoading && (
        <Card className="dashboard-card">
          <div className="loading-inline">
            <div className="loader-spinner small"></div>
            <span>Loading site assessment report...</span>
          </div>
        </Card>
      )}

      {/* Detailed Site Assessment Report & Form */}
      {selectedAssessment && !detailLoading && (
        <Card
          className="dashboard-card"
          title={`${selectedAssessment.reportReference} — Revision #${selectedAssessment.revisionNumber}`}
          subtitle={`Status: ${selectedAssessment.status} · Requirements Snapshot v${selectedAssessment.associatedRequirementsVersion} · Author: ${selectedAssessment.architectName}`}
        >
          {/* Top Action Bar */}
          <div className="doc-actions" style={{ marginBottom: '14px' }}>
            <Button
              type="button"
              size="small"
              variant="outline"
              onClick={() => handleDownloadReport('pdf')}
            >
              Download PDF Report
            </Button>
            <Button
              type="button"
              size="small"
              variant="outline"
              onClick={() => handleDownloadReport('json')}
            >
              Download JSON
            </Button>
            <Button
              type="button"
              size="small"
              variant="outline"
              onClick={() => handleDownloadReport('txt')}
            >
              Download TXT
            </Button>
            {isDraftEditable && (
              <Button
                type="button"
                size="small"
                variant="primary"
                loading={busy}
                onClick={handleSubmitAssessment}
              >
                {selectedAssessment.parentAssessmentId
                  ? 'Resubmit Revision for Review'
                  : 'Submit Assessment Report'}
              </Button>
            )}
            {canCreateRevisionFromSelected && (
              <Button
                type="button"
                size="small"
                variant="outline"
                loading={busy}
                onClick={handleCreateRevision}
              >
                Create Revision Draft (Rev #{selectedAssessment.revisionNumber + 1})
              </Button>
            )}
            {isArchitect && (
              <Button
                type="button"
                size="small"
                variant="outline"
                onClick={() => setShowRevisionRouter((p) => !p)}
              >
                {showRevisionRouter
                  ? 'Hide R01 Revision Router'
                  : 'Route Measurement/Scope Revision to R01'}
              </Button>
            )}
          </div>

          {/* Revision Switcher */}
          {(detail.revisions || []).length > 1 && (
            <div className="doc-actions" style={{ marginBottom: '14px' }}>
              <span className="muted-inline">Revisions:</span>
              {detail.revisions.map((rev) => (
                <Button
                  key={rev.id}
                  type="button"
                  size="small"
                  variant={rev.id === selectedAssessment.id ? 'primary' : 'outline'}
                  onClick={() => openAssessment(rev.id)}
                >
                  Rev #{rev.revisionNumber} ({rev.status})
                </Button>
              ))}
            </div>
          )}

          {/* Read-Only Project & Visit Metadata */}
          <div className="review-detail-grid">
            <div>
              <strong>Project Snapshot (Read-Only)</strong>
              <p>
                {selectedAssessment.projectSnapshot?.projectName} (ID:{' '}
                <code>{selectedAssessment.projectId}</code>)
                <br />
                Customer: {selectedAssessment.projectSnapshot?.customerName}
                <br />
                Address: {selectedAssessment.projectSnapshot?.propertyAddress}
                <br />
                Type: {selectedAssessment.projectSnapshot?.propertyType} · Use:{' '}
                {selectedAssessment.projectSnapshot?.intendedUse}
                <br />
                Approved Req Version: v{selectedAssessment.associatedRequirementsVersion}
              </p>
            </div>
            <div>
              <strong>Customer-Provided Plot &amp; Site Visit Info</strong>
              <p>
                Customer Plot: {selectedAssessment.projectSnapshot?.customerPlotShape || '—'} ·{' '}
                {selectedAssessment.projectSnapshot?.customerPlotLength || '—'} ×{' '}
                {selectedAssessment.projectSnapshot?.customerPlotWidth || '—'}{' '}
                {selectedAssessment.projectSnapshot?.customerDimensionUnit || ''} (
                {selectedAssessment.projectSnapshot?.customerTotalPlotArea || '—'}{' '}
                {selectedAssessment.projectSnapshot?.customerAreaUnit || ''})
                <br />
                Site Visit: {selectedAssessment.siteVisitReference || 'Not linked'} ·{' '}
                {selectedAssessment.siteVisitDate || '—'}{' '}
                {selectedAssessment.siteVisitTimeSlot || ''}
                <br />
                Assessor: {selectedAssessment.assignedAssessorName || selectedAssessment.architectName}
                <br />
                Created: {formatDateTime(selectedAssessment.createdAt)} · Submitted:{' '}
                {formatDateTime(selectedAssessment.submittedAt)}
              </p>
            </div>
          </div>

          {/* R01 Versioned Requirements Revision Router */}
          {isArchitect && showRevisionRouter && (
            <form
              onSubmit={handleRouteRevisionToR01}
              className="decision-box"
              style={{ marginBottom: '16px' }}
            >
              <h4 className="subsection-heading" style={{ marginTop: 0 }}>
                Route Scope / Measurement Discrepancy to R01 Requirements Revision Workflow
              </h4>
              <p className="muted-note" style={{ marginBottom: '10px' }}>
                Surveyed measurements never overwrite approved customer requirements directly. Route
                verified discrepancies here to initiate an official R01 requirements revision.
              </p>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-rev-summary">
                  Revision Summary *
                </label>
                <input
                  id="cp7-rev-summary"
                  className="input-control"
                  placeholder="e.g., Update plot area & setback alignment per total station survey"
                  value={revisionRouteForm.summary}
                  onChange={(e) =>
                    setRevisionRouteForm((p) => ({ ...p, summary: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="two-col-grid">
                <div className="input-group">
                  <label className="input-label" htmlFor="cp7-rev-reason">
                    Reason *
                  </label>
                  <textarea
                    id="cp7-rev-reason"
                    rows={2}
                    className="input-control"
                    placeholder="Documented boundary/area variance from physical survey..."
                    value={revisionRouteForm.reason}
                    onChange={(e) =>
                      setRevisionRouteForm((p) => ({ ...p, reason: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="input-group">
                  <label className="input-label" htmlFor="cp7-rev-impact">
                    Design / Scope Impact *
                  </label>
                  <textarea
                    id="cp7-rev-impact"
                    rows={2}
                    className="input-control"
                    placeholder="Requires adjusting ground coverage & foundation footprint..."
                    value={revisionRouteForm.impact}
                    onChange={(e) =>
                      setRevisionRouteForm((p) => ({ ...p, impact: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={revisionRouteForm.applySurveyedPlotToProposal}
                  onChange={(e) =>
                    setRevisionRouteForm((p) => ({
                      ...p,
                      applySurveyedPlotToProposal: e.target.checked,
                    }))
                  }
                />
                <span>Attach surveyed plot dimensions as proposed R01 field values</span>
              </label>
              <Button type="submit" size="small" variant="primary" loading={busy}>
                Route Revision Request to R01
              </Button>
            </form>
          )}

          {/* Actual Survey Measurements, Site Observations & Assessment Outcome Form */}
          <form onSubmit={handleSaveDraft} className="auth-form">
            <h4 className="subsection-heading">Actual Survey Measurements (Separate from Customer Brief)</h4>
            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-link-visit">
                  Linked Site Visit
                </label>
                <select
                  id="cp7-link-visit"
                  className="input-control select-control"
                  value={draftForm.siteVisitId}
                  disabled={!isDraftEditable}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, siteVisitId: e.target.value }))
                  }
                >
                  <option value="">No linked visit</option>
                  {visitsBuckets.all.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.consultationDate} ({v.startTime}-{v.endTime}) — {v.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-meas-source">
                  Measurement Source
                </label>
                <input
                  id="cp7-meas-source"
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.measurementSource}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, measurementSource: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="three-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-plot-shape">
                  Surveyed Plot Shape
                </label>
                <select
                  id="cp7-plot-shape"
                  className="input-control select-control"
                  disabled={!isDraftEditable}
                  value={draftForm.plotShape}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, plotShape: e.target.value }))
                  }
                >
                  {PLOT_SHAPES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-surv-length">
                  Surveyed Length
                </label>
                <input
                  id="cp7-surv-length"
                  type="number"
                  step="any"
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.surveyedLength}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, surveyedLength: e.target.value }))
                  }
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-surv-width">
                  Surveyed Width
                </label>
                <input
                  id="cp7-surv-width"
                  type="number"
                  step="any"
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.surveyedWidth}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, surveyedWidth: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="three-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-dim-unit">
                  Dimension Unit
                </label>
                <select
                  id="cp7-dim-unit"
                  className="input-control select-control"
                  disabled={!isDraftEditable}
                  value={draftForm.dimensionUnit}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, dimensionUnit: e.target.value }))
                  }
                >
                  {DIMENSION_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-surv-area">
                  Surveyed Area
                </label>
                <input
                  id="cp7-surv-area"
                  type="number"
                  step="any"
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.surveyedArea}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, surveyedArea: e.target.value }))
                  }
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-area-unit">
                  Area Unit
                </label>
                <select
                  id="cp7-area-unit"
                  className="input-control select-control"
                  disabled={!isDraftEditable}
                  value={draftForm.areaUnit}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, areaUnit: e.target.value }))
                  }
                >
                  {AREA_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {livePlotComparison && (
              <div
                className={`alert ${livePlotComparison.significant ? 'alert-warning' : 'alert-info'}`}
              >
                <span>
                  Area variance vs customer-provided brief: <strong>{livePlotComparison.diffPct}%</strong>
                  {livePlotComparison.significant
                    ? advisoryOnlyDiscrepancy
                      ? ` (Advisory: exceeds configurable ${significantThresholdPct}% review threshold — consider routing an R01 requirements revision)`
                      : ` (Exceeds ${significantThresholdPct}% threshold — consider routing an R01 requirements revision)`
                    : ''}
                </span>
              </div>
            )}

            {(selectedAssessment.measurementDiscrepancies || []).length > 0 && (
              <div className="doc-list" style={{ marginBottom: '12px' }}>
                {selectedAssessment.measurementDiscrepancies.map((d, idx) => (
                  <div key={`${d.field}-${idx}`} className="doc-row">
                    <div>
                      <strong>Discrepancy ({d.field}):</strong> Customer: {d.customerValue} vs
                      Surveyed: {d.surveyedValue}
                      {d.note ? <div className="muted-note">{d.note}</div> : null}
                    </div>
                    <span className={`status-pill ${statusPillClass(d.severity === 'significant' ? 'open' : 'in_progress')}`}>
                      {d.severity} {d.variancePercent !== undefined ? `(${d.variancePercent}%)` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="input-group">
              <label className="input-label" htmlFor="cp7-disc-notes">
                Measurement Discrepancy Notes
              </label>
              <textarea
                id="cp7-disc-notes"
                rows={2}
                className="input-control"
                disabled={!isDraftEditable}
                value={draftForm.manualDiscrepancyNotes}
                onChange={(e) =>
                  setDraftForm((p) => ({ ...p, manualDiscrepancyNotes: e.target.value }))
                }
              />
            </div>

            <h4 className="subsection-heading" style={{ marginTop: '8px' }}>
              Site Observations, Utilities &amp; Physical Constraints
            </h4>
            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-obs-struct">
                  Existing Structures
                </label>
                <input
                  id="cp7-obs-struct"
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.existingStructures}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, existingStructures: e.target.value }))
                  }
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-obs-road">
                  Road Access
                </label>
                <input
                  id="cp7-obs-road"
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.roadAccess}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, roadAccess: e.target.value }))
                  }
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-obs-access">
                  Site Accessibility
                </label>
                <input
                  id="cp7-obs-access"
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.siteAccessibility}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, siteAccessibility: e.target.value }))
                  }
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-obs-water">
                  Water Availability
                </label>
                <input
                  id="cp7-obs-water"
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.waterAvailability}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, waterAvailability: e.target.value }))
                  }
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-obs-elec">
                  Electricity Availability
                </label>
                <input
                  id="cp7-obs-elec"
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.electricityAvailability}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, electricityAvailability: e.target.value }))
                  }
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-obs-drain">
                  Drainage Conditions
                </label>
                <input
                  id="cp7-obs-drain"
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.drainageConditions}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, drainageConditions: e.target.value }))
                  }
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-obs-terrain">
                  Terrain Conditions
                </label>
                <input
                  id="cp7-obs-terrain"
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.terrainConditions}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, terrainConditions: e.target.value }))
                  }
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-obs-env">
                  Environmental &amp; Surrounding Conditions
                </label>
                <input
                  id="cp7-obs-env"
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.surroundingConditions}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, surroundingConditions: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-obs-constraints">
                  Identified Constraints (one per line)
                </label>
                <textarea
                  id="cp7-obs-constraints"
                  rows={2}
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.identifiedConstraintsText}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, identifiedConstraintsText: e.target.value }))
                  }
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-obs-notes">
                  Additional Observations
                </label>
                <textarea
                  id="cp7-obs-notes"
                  rows={2}
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.additionalObservations}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, additionalObservations: e.target.value }))
                  }
                />
              </div>
            </div>

            <h4 className="subsection-heading" style={{ marginTop: '8px' }}>
              Assessment Outcome &amp; Recommendations
            </h4>
            <div className="input-group">
              <label className="input-label" htmlFor="cp7-summary">
                Assessment Summary
              </label>
              <textarea
                id="cp7-summary"
                rows={3}
                className="input-control"
                disabled={!isDraftEditable}
                value={draftForm.assessmentSummary}
                onChange={(e) =>
                  setDraftForm((p) => ({ ...p, assessmentSummary: e.target.value }))
                }
              />
            </div>

            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-feas-rec">
                  Architect Feasibility Recommendation
                </label>
                <select
                  id="cp7-feas-rec"
                  className="input-control select-control"
                  disabled={!isDraftEditable}
                  value={draftForm.feasibilityRecommendation}
                  onChange={(e) =>
                    setDraftForm((p) => ({
                      ...p,
                      feasibilityRecommendation: e.target.value,
                    }))
                  }
                >
                  {FEASIBILITY_RECOMMENDATIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cp7-conditions">
                  Applicable Conditions (one per line)
                </label>
                <textarea
                  id="cp7-conditions"
                  rows={2}
                  className="input-control"
                  disabled={!isDraftEditable}
                  value={draftForm.applicableConditionsText}
                  onChange={(e) =>
                    setDraftForm((p) => ({ ...p, applicableConditionsText: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="cp7-actions">
                Recommended Corrective Actions (one per line)
              </label>
              <textarea
                id="cp7-actions"
                rows={2}
                className="input-control"
                disabled={!isDraftEditable}
                value={draftForm.recommendedActionsText}
                onChange={(e) =>
                  setDraftForm((p) => ({ ...p, recommendedActionsText: e.target.value }))
                }
              />
            </div>

            {/* Identified Risks */}
            <div className="decision-box" style={{ marginBottom: '14px' }}>
              <h4 className="subsection-heading" style={{ marginTop: 0 }}>
                Identified Risks ({draftForm.identifiedRisks.length})
              </h4>
              {draftForm.identifiedRisks.length > 0 && (
                <div className="doc-list" style={{ marginBottom: '10px' }}>
                  {draftForm.identifiedRisks.map((r, idx) => (
                    <div key={`${r.title}-${idx}`} className="doc-row">
                      <div>
                        <strong>{r.title}</strong> ({r.severity}) — {r.description}
                        <div className="muted-note">Action: {r.recommendedAction}</div>
                      </div>
                      {isDraftEditable && (
                        <Button
                          type="button"
                          size="small"
                          variant="outline"
                          onClick={() => handleRemoveRisk(idx)}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {isDraftEditable && (
                <div className="section-list">
                  <div className="two-col-grid">
                    <input
                      type="text"
                      className="input-control"
                      placeholder="Risk title..."
                      value={newRisk.title}
                      onChange={(e) => setNewRisk((p) => ({ ...p, title: e.target.value }))}
                    />
                    <select
                      className="input-control select-control"
                      value={newRisk.severity}
                      onChange={(e) => setNewRisk((p) => ({ ...p, severity: e.target.value }))}
                    >
                      <option value="low">low</option>
                      <option value="medium">medium</option>
                      <option value="high">high</option>
                      <option value="critical">critical</option>
                    </select>
                  </div>
                  <div className="two-col-grid">
                    <input
                      type="text"
                      className="input-control"
                      placeholder="Risk description..."
                      value={newRisk.description}
                      onChange={(e) =>
                        setNewRisk((p) => ({ ...p, description: e.target.value }))
                      }
                    />
                    <input
                      type="text"
                      className="input-control"
                      placeholder="Recommended corrective action..."
                      value={newRisk.recommendedAction}
                      onChange={(e) =>
                        setNewRisk((p) => ({ ...p, recommendedAction: e.target.value }))
                      }
                    />
                  </div>
                  <div>
                    <Button type="button" size="small" variant="outline" onClick={handleAddRiskToDraft}>
                      + Add Risk to Draft
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {selectedAssessment.reviewerRemarks && (
              <div className="alert alert-info">
                <span>
                  <strong>Reviewer Remarks:</strong> {selectedAssessment.reviewerRemarks} (
                  {formatDateTime(selectedAssessment.reviewedAt)})
                </span>
              </div>
            )}

            {isDraftEditable && (
              <div className="doc-actions" style={{ marginBottom: '18px' }}>
                <Button type="submit" variant="primary" loading={busy}>
                  Save Draft Site Assessment
                </Button>
              </div>
            )}
          </form>

          {/* Missing Information Requests */}
          <div className="decision-box" style={{ marginBottom: '16px' }}>
            <h4 className="subsection-heading" style={{ marginTop: 0 }}>
              Missing Information Requests (
              {(selectedAssessment.missingInformationRequests || []).length})
            </h4>
            {(selectedAssessment.missingInformationRequests || []).length > 0 && (
              <div className="section-list" style={{ marginBottom: '12px' }}>
                {selectedAssessment.missingInformationRequests.map((m) => (
                  <div key={m.id} className="repeater-item">
                    <div className="doc-title-row">
                      <div>
                        <strong>{m.title}</strong> · From: {m.requestedFrom}
                        <div className="muted-note">{m.description}</div>
                        {m.responseNotes && (
                          <div className="muted-note">Response: {m.responseNotes}</div>
                        )}
                      </div>
                      <span className={`status-pill ${statusPillClass(m.status)}`}>{m.status}</span>
                    </div>
                    {(isCustomer || isArchitect) && m.status !== 'resolved' && (
                      <div className="inline-add-row" style={{ marginTop: '8px' }}>
                        <input
                          type="text"
                          className="input-control"
                          placeholder="Response or resolution note..."
                          value={missingResponseDraft[m.id] || ''}
                          onChange={(e) =>
                            setMissingResponseDraft((p) => ({ ...p, [m.id]: e.target.value }))
                          }
                        />
                        {isCustomer && m.status === 'open' && (
                          <Button
                            type="button"
                            size="small"
                            variant="primary"
                            loading={busy}
                            onClick={() => handleUpdateMissingInfo(m.id, 'provided')}
                          >
                            Submit Response
                          </Button>
                        )}
                        {isArchitect && (
                          <Button
                            type="button"
                            size="small"
                            variant="primary"
                            loading={busy}
                            onClick={() => handleUpdateMissingInfo(m.id, 'resolved')}
                          >
                            Mark Resolved
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {isArchitect &&
              !['accepted', 'superseded'].includes(selectedAssessment.status) && (
                <form onSubmit={handleRequestMissingInfo} className="section-list">
                  <div className="three-col-grid">
                    <input
                      type="text"
                      className="input-control"
                      placeholder="Missing information title..."
                      value={missingInfoForm.title}
                      onChange={(e) =>
                        setMissingInfoForm((p) => ({ ...p, title: e.target.value }))
                      }
                      required
                    />
                    <select
                      className="input-control select-control"
                      value={missingInfoForm.requestedFrom}
                      onChange={(e) =>
                        setMissingInfoForm((p) => ({ ...p, requestedFrom: e.target.value }))
                      }
                    >
                      <option value="customer">Customer</option>
                      <option value="surveyor">Surveyor</option>
                      <option value="specialist">Specialist</option>
                      <option value="authority">Local Authority</option>
                    </select>
                    <Button type="submit" size="small" variant="outline" loading={busy}>
                      Request Missing Info
                    </Button>
                  </div>
                  <input
                    type="text"
                    className="input-control"
                    placeholder="Detailed description of required document or clarification..."
                    value={missingInfoForm.description}
                    onChange={(e) =>
                      setMissingInfoForm((p) => ({ ...p, description: e.target.value }))
                    }
                    required
                  />
                </form>
              )}
          </div>

          {/* Required Specialist Investigations */}
          <div className="decision-box" style={{ marginBottom: '16px' }}>
            <h4 className="subsection-heading" style={{ marginTop: 0 }}>
              Required Specialist Investigations (
              {(selectedAssessment.specialistInvestigations || []).length})
            </h4>
            {(selectedAssessment.specialistInvestigations || []).length > 0 && (
              <div className="section-list" style={{ marginBottom: '12px' }}>
                {selectedAssessment.specialistInvestigations.map((inv) => (
                  <div key={inv.id} className="repeater-item">
                    <div className="doc-title-row">
                      <div>
                        <strong>
                          [{inv.discipline.toUpperCase()}] {inv.title}
                        </strong>
                        {inv.requiredBeforeProgression && (
                          <span className="status-pill pill-amber">Blocks Progression</span>
                        )}
                        <div className="muted-note">Reason: {inv.reason}</div>
                        {inv.findingsSummary && (
                          <div className="muted-note">
                            Findings: {inv.findingsSummary} (Certified by: {inv.certifiedByRole})
                          </div>
                        )}
                      </div>
                      <span className={`status-pill ${statusPillClass(inv.status)}`}>
                        {inv.status}
                      </span>
                    </div>

                    {isAdmin && inv.status !== 'completed' && inv.status !== 'waived' && (
                      <div className="inline-add-row" style={{ marginTop: '8px' }}>
                        <input
                          type="text"
                          className="input-control"
                          placeholder="Certification findings summary..."
                          value={investigationResolutionDraft[inv.id] || ''}
                          onChange={(e) =>
                            setInvestigationResolutionDraft((p) => ({
                              ...p,
                              [inv.id]: e.target.value,
                            }))
                          }
                        />
                        <Button
                          type="button"
                          size="small"
                          variant="primary"
                          loading={busy}
                          onClick={() => handleResolveInvestigation(inv.id, 'completed')}
                        >
                          Certify Completed
                        </Button>
                        <Button
                          type="button"
                          size="small"
                          variant="outline"
                          loading={busy}
                          onClick={() => handleResolveInvestigation(inv.id, 'waived')}
                        >
                          Waive
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {isArchitect &&
              !['accepted', 'superseded'].includes(selectedAssessment.status) && (
                <form onSubmit={handleRequestInvestigation} className="section-list">
                  <div className="three-col-grid">
                    <select
                      className="input-control select-control"
                      value={investigationForm.discipline}
                      onChange={(e) =>
                        setInvestigationForm((p) => ({ ...p, discipline: e.target.value }))
                      }
                    >
                      {SPECIALIST_DISCIPLINES.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      className="input-control"
                      placeholder="Investigation title..."
                      value={investigationForm.title}
                      onChange={(e) =>
                        setInvestigationForm((p) => ({ ...p, title: e.target.value }))
                      }
                      required
                    />
                    <Button type="submit" size="small" variant="outline" loading={busy}>
                      Flag Specialist Investigation
                    </Button>
                  </div>
                  <input
                    type="text"
                    className="input-control"
                    placeholder="Technical justification for structural, geotechnical, or MEP check..."
                    value={investigationForm.reason}
                    onChange={(e) =>
                      setInvestigationForm((p) => ({ ...p, reason: e.target.value }))
                    }
                    required
                  />
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={investigationForm.requiredBeforeProgression}
                      onChange={(e) =>
                        setInvestigationForm((p) => ({
                          ...p,
                          requiredBeforeProgression: e.target.checked,
                        }))
                      }
                    />
                    <span>Hold architectural design progression until completed</span>
                  </label>
                </form>
              )}
          </div>

          {/* Site Photographs, Survey Drawings & Supporting Documents */}
          <div className="decision-box" style={{ marginBottom: '16px' }}>
            <h4 className="subsection-heading" style={{ marginTop: 0 }}>
              Site Photographs, Survey Drawings &amp; Documents (
              {(selectedAssessment.supportingDocuments || []).length})
            </h4>
            {(selectedAssessment.supportingDocuments || []).length > 0 && (
              <div className="doc-list" style={{ marginBottom: '12px' }}>
                {selectedAssessment.supportingDocuments.map((d) => (
                  <div key={d.id} className="doc-row">
                    <div>
                      <strong>{d.title}</strong> ({d.category}) · {d.originalFileName}
                      <div className="admin-user-meta">
                        Uploaded by {d.uploadedByRole} ·{' '}
                        {d.customerVisible ? 'Visible to Customer' : 'Internal Architect Only'}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="small"
                      variant="outline"
                      onClick={() => handleDownloadDocument(d.id)}
                    >
                      Download
                    </Button>
                  </div>
                ))}
              </div>
            )}
            {isArchitect && selectedAssessment.status !== 'superseded' && (
              <form onSubmit={handleUploadDocument} className="section-list">
                <div className="three-col-grid">
                  <input
                    type="text"
                    className="input-control"
                    placeholder="Document / photo title..."
                    value={uploadForm.title}
                    onChange={(e) =>
                      setUploadForm((p) => ({ ...p, title: e.target.value }))
                    }
                    required
                  />
                  <select
                    className="input-control select-control"
                    value={uploadForm.category}
                    onChange={(e) =>
                      setUploadForm((p) => ({ ...p, category: e.target.value }))
                    }
                  >
                    {DOC_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="file"
                    className="input-control"
                    onChange={(e) =>
                      setUploadForm((p) => ({ ...p, file: e.target.files?.[0] || null }))
                    }
                    required
                  />
                </div>
                <div className="doc-title-row">
                  <label className="checkbox-row" style={{ marginBottom: 0 }}>
                    <input
                      type="checkbox"
                      checked={uploadForm.customerVisible}
                      onChange={(e) =>
                        setUploadForm((p) => ({ ...p, customerVisible: e.target.checked }))
                      }
                    />
                    <span>Share with customer in R01 project workspace</span>
                  </label>
                  <Button type="submit" size="small" variant="primary" loading={busy}>
                    Upload Document
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* Independent Reviewer / Admin Report Review Controls */}
          {canReviewReport &&
            ['submitted', 'under_review', 'resubmitted'].includes(selectedAssessment.status) && (
              <form
                onSubmit={handleReviewDecision}
                className="decision-box"
                style={{ marginBottom: '16px' }}
              >
                <h4 className="subsection-heading" style={{ marginTop: 0 }}>
                  Authorized Report Technical Review (Does Not Auto-Approve R01 Feasibility)
                </h4>
                <div className="two-col-grid">
                  <div className="input-group">
                    <label className="input-label" htmlFor="cp7-review-decision">
                      Review Decision
                    </label>
                    <select
                      id="cp7-review-decision"
                      className="input-control select-control"
                      value={reviewForm.decision}
                      onChange={(e) =>
                        setReviewForm((p) => ({ ...p, decision: e.target.value }))
                      }
                    >
                      <option value="under_review">Mark Under Review</option>
                      <option value="revision_required">Request Revision</option>
                      <option value="accepted">Accept Assessment Report</option>
                    </select>
                  </div>
                  <div className="input-group">
                    <label className="input-label" htmlFor="cp7-review-remarks">
                      Reviewer Remarks
                    </label>
                    <input
                      id="cp7-review-remarks"
                      className="input-control"
                      placeholder="Technical remarks or required corrections..."
                      value={reviewForm.remarks}
                      onChange={(e) =>
                        setReviewForm((p) => ({ ...p, remarks: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <Button type="submit" size="small" variant="primary" loading={busy}>
                  Record Report Review Decision
                </Button>
              </form>
            )}

          {/* Activity History */}
          <div>
            <h4 className="subsection-heading">Activity &amp; Revision Audit Trail</h4>
            <div className="section-list">
              {(selectedAssessment.activityHistory || []).map((entry) => (
                <div key={entry.id} className="activity-timeline-item">
                  <div className="doc-title-row">
                    <strong className="text-capitalize">
                      {String(entry.action || '').replaceAll('_', ' ')}
                    </strong>
                    <span className="muted-inline">
                      {formatDateTime(entry.occurredAt)} · {entry.actorRole}
                    </span>
                  </div>
                  {entry.remarks && <div className="muted-note">{entry.remarks}</div>}
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Site Assessment & Visit Notifications */}
      {notifications.length > 0 && (
        <Card className="dashboard-card" title={`Site Assessment & Visit Notifications (${notifications.length})`}>
          <div className="section-list">
            {notifications.slice(0, 8).map((n) => (
              <div key={n.id} className={`repeater-item ${n.isRead ? '' : 'notif-unread'}`}>
                <div className="doc-title-row">
                  <strong>{n.title}</strong>
                  <span className="muted-inline">{formatDateTime(n.createdAt)}</span>
                </div>
                <div className="muted-note">{n.message}</div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

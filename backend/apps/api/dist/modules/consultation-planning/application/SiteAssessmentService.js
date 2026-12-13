import { randomUUID } from 'node:crypto';
import { ConsultationPlanningDomainError } from '../domain/errors.js';
import { buildStructuredSiteAssessmentReportText, generateSiteAssessmentPdfBuffer, } from './siteAssessmentPdfBuilder.js';
const VALID_PLOT_SHAPES = new Set(['Rectangular', 'Square', 'Irregular']);
const VALID_DIM_UNITS = new Set(['Feet', 'Metres']);
const VALID_AREA_UNITS = new Set(['Square Feet', 'Square Metres']);
const VALID_FEASIBILITY_RECS = new Set([
    'feasible',
    'conditionally_feasible',
    'changes_requested',
    'further_investigation_required',
    'not_feasible',
]);
const VALID_DISCIPLINES = new Set([
    'structural',
    'geotechnical',
    'mep',
    'environmental',
    'survey',
    'other',
]);
const VALID_DOC_CATEGORIES = new Set([
    'site_photograph',
    'survey_drawing',
    'measurement_record',
    'specialist_report',
    'supporting_document',
]);
const SQ_FT_PER_SQ_METRE = 10.763910416709722;
function isValidIsoDate(dateStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr))
        return false;
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
function parseTimeToMinutes(timeStr) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(timeStr))
        return null;
    const [hh, mm] = timeStr.split(':').map(Number);
    return hh * 60 + mm;
}
function assertValidTimezone(timezone) {
    const trimmed = timezone.trim();
    if (!trimmed) {
        throw new ConsultationPlanningDomainError('Timezone is required.', 400, 'INVALID_TIMEZONE');
    }
    try {
        Intl.DateTimeFormat(undefined, { timeZone: trimmed });
        return trimmed;
    }
    catch {
        throw new ConsultationPlanningDomainError(`Unsupported IANA timezone "${trimmed}".`, 400, 'INVALID_TIMEZONE');
    }
}
function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
    const s1 = parseTimeToMinutes(aStart);
    const e1 = parseTimeToMinutes(aEnd);
    const s2 = parseTimeToMinutes(bStart);
    const e2 = parseTimeToMinutes(bEnd);
    if (s1 === null || e1 === null || s2 === null || e2 === null)
        return false;
    return s1 < e2 && s2 < e1;
}
function normalizeStringList(values) {
    if (!Array.isArray(values))
        return [];
    return [...new Set(values.map((v) => String(v).trim()).filter(Boolean))];
}
function toSqFt(area, unit) {
    return unit === 'Square Metres' ? area * SQ_FT_PER_SQ_METRE : area;
}
function toMetres(length, unit) {
    return unit === 'Feet' ? length * 0.3048 : length;
}
function computeMeasurementDiscrepancies(customerPlot, surveyed, policy) {
    const entries = [];
    const advisorySuffix = policy.standardsApprovalRef
        ? ''
        : ' (advisory comparison; configurable threshold, not an approved engineering standard)';
    if (customerPlot.plotShape &&
        surveyed.plotShape &&
        customerPlot.plotShape !== surveyed.plotShape) {
        entries.push({
            field: 'plotShape',
            customerValue: customerPlot.plotShape,
            surveyedValue: surveyed.plotShape,
            severity: 'significant',
            note: `Surveyed plot shape differs from customer-provided plot configuration${advisorySuffix}.`,
        });
    }
    if (typeof customerPlot.totalPlotArea === 'number' &&
        customerPlot.totalPlotArea > 0 &&
        typeof surveyed.surveyedArea === 'number' &&
        surveyed.surveyedArea > 0) {
        const custSqFt = typeof customerPlot.plotSizeSqFt === 'number' && customerPlot.plotSizeSqFt > 0
            ? customerPlot.plotSizeSqFt
            : toSqFt(customerPlot.totalPlotArea, customerPlot.areaUnit);
        const survSqFt = typeof surveyed.normalizedAreaSqFt === 'number' && surveyed.normalizedAreaSqFt > 0
            ? surveyed.normalizedAreaSqFt
            : toSqFt(surveyed.surveyedArea, surveyed.areaUnit);
        const diffPct = Math.abs(survSqFt - custSqFt) / custSqFt * 100;
        if (diffPct > policy.detectionPercent) {
            entries.push({
                field: 'totalPlotArea',
                customerValue: `${customerPlot.totalPlotArea} ${customerPlot.areaUnit || 'Square Feet'}`,
                surveyedValue: `${surveyed.surveyedArea} ${surveyed.areaUnit || 'Square Feet'}`,
                variancePercent: Number(diffPct.toFixed(2)),
                severity: diffPct >= policy.significantPercent ? 'significant' : 'minor',
                note: `Surveyed area differs by ${diffPct.toFixed(2)}% from customer-provided plot area${advisorySuffix}.`,
            });
        }
    }
    if (typeof customerPlot.plotLength === 'number' &&
        customerPlot.plotLength > 0 &&
        typeof surveyed.surveyedLength === 'number' &&
        surveyed.surveyedLength > 0) {
        const custM = toMetres(customerPlot.plotLength, customerPlot.dimensionUnit);
        const survM = toMetres(surveyed.surveyedLength, surveyed.dimensionUnit);
        const diffPct = Math.abs(survM - custM) / custM * 100;
        if (diffPct > policy.detectionPercent) {
            entries.push({
                field: 'plotLength',
                customerValue: `${customerPlot.plotLength} ${customerPlot.dimensionUnit || 'Feet'}`,
                surveyedValue: `${surveyed.surveyedLength} ${surveyed.dimensionUnit || 'Feet'}`,
                variancePercent: Number(diffPct.toFixed(2)),
                severity: diffPct >= policy.significantPercent ? 'significant' : 'minor',
            });
        }
    }
    if (typeof customerPlot.plotWidth === 'number' &&
        customerPlot.plotWidth > 0 &&
        typeof surveyed.surveyedWidth === 'number' &&
        surveyed.surveyedWidth > 0) {
        const custM = toMetres(customerPlot.plotWidth, customerPlot.dimensionUnit);
        const survM = toMetres(surveyed.surveyedWidth, surveyed.dimensionUnit);
        const diffPct = Math.abs(survM - custM) / custM * 100;
        if (diffPct > policy.detectionPercent) {
            entries.push({
                field: 'plotWidth',
                customerValue: `${customerPlot.plotWidth} ${customerPlot.dimensionUnit || 'Feet'}`,
                surveyedValue: `${surveyed.surveyedWidth} ${surveyed.dimensionUnit || 'Feet'}`,
                variancePercent: Number(diffPct.toFixed(2)),
                severity: diffPct >= policy.significantPercent ? 'significant' : 'minor',
            });
        }
    }
    return entries;
}
function sanitizeAssessmentForCustomer(entity) {
    const { supportingDocuments, ...rest } = entity;
    const sanitized = { ...rest };
    delete sanitized.createdByUserId;
    delete sanitized.lastUpdatedByUserId;
    delete sanitized.submittedByUserId;
    delete sanitized.acceptedByUserId;
    return {
        ...sanitized,
        supportingDocuments: supportingDocuments.filter((doc) => doc.customerVisible !== false),
    };
}
function sanitizeConsultationForCustomer(entity) {
    const { supportingDocuments, ...rest } = entity;
    const sanitized = { ...rest };
    delete sanitized.internalNotes;
    return {
        ...sanitized,
        supportingDocuments: supportingDocuments.filter((doc) => doc.customerVisible !== false),
    };
}
function generateReportReference() {
    const year = new Date().getUTCFullYear();
    const suffix = randomUUID().split('-')[0].toUpperCase();
    return `SAR-${year}-${suffix}`;
}
export class SiteAssessmentService {
    assessmentRepo;
    consultationRepo;
    projectContext;
    canonicalAdapter;
    availabilityPort;
    auditPort;
    notificationPort;
    documentStorage;
    discrepancyDetectionPercent;
    discrepancySignificantPercent;
    discrepancyStandardsApprovalRef;
    defaultTimezone;
    maxDocumentBytes;
    constructor(assessmentRepo, consultationRepo, projectContext, canonicalAdapter, availabilityPort, auditPort, notificationPort, documentStorage, options = {}) {
        this.assessmentRepo = assessmentRepo;
        this.consultationRepo = consultationRepo;
        this.projectContext = projectContext;
        this.canonicalAdapter = canonicalAdapter;
        this.availabilityPort = availabilityPort;
        this.auditPort = auditPort;
        this.notificationPort = notificationPort;
        this.documentStorage = documentStorage;
        this.discrepancyDetectionPercent = options.discrepancyDetectionPercent ?? 0.1;
        this.discrepancySignificantPercent = options.discrepancySignificantPercent ?? 5;
        this.discrepancyStandardsApprovalRef = (options.discrepancyStandardsApprovalRef ?? '').trim();
        this.defaultTimezone = (options.defaultTimezone || 'Asia/Kolkata').trim();
        this.maxDocumentBytes = options.maxDocumentBytes ?? 5 * 1024 * 1024;
    }
    getDiscrepancyPolicy() {
        return {
            detectionPercent: this.discrepancyDetectionPercent,
            significantPercent: this.discrepancySignificantPercent,
            standardsApprovalRef: this.discrepancyStandardsApprovalRef,
        };
    }
    validateAndNormalizeSurveyedMeasurements(raw, existing) {
        if (!raw && !existing)
            return {};
        const merged = {
            ...(existing || {}),
            ...(raw || {}),
        };
        const hasAnyPlotInput = merged.plotShape !== undefined ||
            merged.surveyedLength !== undefined ||
            merged.surveyedWidth !== undefined ||
            merged.surveyedArea !== undefined ||
            merged.dimensionUnit !== undefined ||
            merged.areaUnit !== undefined;
        if (!hasAnyPlotInput) {
            return {
                measurementSource: merged.measurementSource?.trim() || undefined,
                measurementNotes: merged.measurementNotes?.trim() || undefined,
            };
        }
        if (merged.plotShape && !VALID_PLOT_SHAPES.has(merged.plotShape)) {
            throw new ConsultationPlanningDomainError('Plot shape must be Rectangular, Square, or Irregular.', 400, 'INVALID_PLOT_SHAPE');
        }
        if (merged.dimensionUnit && !VALID_DIM_UNITS.has(merged.dimensionUnit)) {
            throw new ConsultationPlanningDomainError('Dimension unit must be Feet or Metres.', 400, 'INVALID_DIMENSION_UNIT');
        }
        if (merged.areaUnit && !VALID_AREA_UNITS.has(merged.areaUnit)) {
            throw new ConsultationPlanningDomainError('Area unit must be Square Feet or Square Metres.', 400, 'INVALID_AREA_UNIT');
        }
        const r01PlotCheck = this.canonicalAdapter.validatePlotMeasurements({
            plotShape: merged.plotShape,
            plotLength: merged.surveyedLength,
            plotWidth: merged.surveyedWidth,
            dimensionUnit: merged.dimensionUnit,
            totalPlotArea: merged.surveyedArea,
            areaUnit: merged.areaUnit,
        }, true);
        if (Object.keys(r01PlotCheck.fields).length > 0) {
            throw new ConsultationPlanningDomainError(Object.values(r01PlotCheck.fields).join(' '), 400, 'INVALID_SURVEY_MEASUREMENTS', { fields: r01PlotCheck.fields });
        }
        const val = r01PlotCheck.value || {};
        const normalizedArea = typeof val.totalPlotArea === 'number' ? val.totalPlotArea : merged.surveyedArea;
        const normalizedAreaSqFt = typeof val.plotSizeSqFt === 'number'
            ? val.plotSizeSqFt
            : typeof normalizedArea === 'number'
                ? toSqFt(normalizedArea, merged.areaUnit)
                : undefined;
        return {
            plotShape: val.plotShape ?? merged.plotShape,
            surveyedLength: val.plotLength ?? merged.surveyedLength,
            surveyedWidth: val.plotWidth ?? merged.surveyedWidth,
            dimensionUnit: val.dimensionUnit ?? merged.dimensionUnit,
            surveyedArea: normalizedArea,
            areaUnit: val.areaUnit ?? merged.areaUnit,
            normalizedAreaSqFt,
            measurementSource: merged.measurementSource?.trim() || undefined,
            measurementNotes: merged.measurementNotes?.trim() || undefined,
        };
    }
    normalizeObservations(raw, existing) {
        const merged = { ...(existing || {}), ...(raw || {}) };
        return {
            existingStructures: merged.existingStructures?.trim() || undefined,
            roadAccess: merged.roadAccess?.trim() || undefined,
            siteAccessibility: merged.siteAccessibility?.trim() || undefined,
            waterAvailability: merged.waterAvailability?.trim() || undefined,
            electricityAvailability: merged.electricityAvailability?.trim() || undefined,
            utilityRemarks: merged.utilityRemarks?.trim() || undefined,
            drainageConditions: merged.drainageConditions?.trim() || undefined,
            terrainConditions: merged.terrainConditions?.trim() || undefined,
            environmentalConditions: merged.environmentalConditions?.trim() || undefined,
            surroundingConditions: merged.surroundingConditions?.trim() || undefined,
            identifiedConstraints: normalizeStringList(merged.identifiedConstraints),
            additionalObservations: merged.additionalObservations?.trim() || undefined,
        };
    }
    normalizeRisks(raw) {
        if (!Array.isArray(raw))
            return [];
        const validSeverities = new Set(['low', 'medium', 'high', 'critical']);
        return raw.map((item) => {
            const title = String(item.title || '').trim();
            const description = String(item.description || '').trim();
            const recommendedAction = String(item.recommendedAction || '').trim();
            if (!title || !description || !recommendedAction) {
                throw new ConsultationPlanningDomainError('Each identified risk must include title, description, and recommendedAction.', 400, 'INVALID_RISK_ITEM');
            }
            const severity = validSeverities.has(String(item.severity))
                ? item.severity
                : 'medium';
            return {
                id: item.id?.trim() || randomUUID(),
                title,
                severity,
                description,
                recommendedAction,
            };
        });
    }
    async buildReadiness(canonical, ctx) {
        if (!canonical) {
            return {
                projectId: ctx.projectId,
                customerProjectId: ctx.customerProjectId,
                canProceedToArchitecturalDesign: false,
                feasibilityStatus: 'not_reviewed',
                scopeApproved: false,
                unresolvedBlockers: [
                    {
                        id: 'canonical_brief_missing',
                        message: 'Canonical R01 project context is unavailable.',
                    },
                ],
                progressionHolds: [],
            };
        }
        const canProceed = canonical.unresolvedBlockers.length === 0 &&
            ['feasible', 'conditionally_feasible'].includes(canonical.feasibility.status) &&
            canonical.feasibility.isCurrentVersionReviewed;
        return {
            projectId: ctx.projectId,
            customerProjectId: canonical.customerProjectId,
            canProceedToArchitecturalDesign: canProceed,
            feasibilityStatus: canonical.feasibility.status,
            scopeApproved: canonical.scopeApproved,
            unresolvedBlockers: canonical.unresolvedBlockers,
            progressionHolds: canonical.progressionHolds,
        };
    }
    async syncRequiredInvestigationsToCanonical(ctx, actorUserId, assessment) {
        const required = assessment.specialistInvestigations
            .filter((item) => item.requiredBeforeProgression)
            .map((item) => ({
            id: item.id,
            assessmentId: assessment.id,
            reportReference: assessment.reportReference,
            discipline: item.discipline,
            title: item.title,
            status: item.status,
            requiredBeforeProgression: item.requiredBeforeProgression,
        }));
        await this.canonicalAdapter.syncProgressionBlockers({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            actorUserId,
            investigations: required,
        });
    }
    async requireAssessmentWithContext(input) {
        const assessment = await this.assessmentRepo.findById(input.assessmentId);
        if (!assessment) {
            throw new ConsultationPlanningDomainError('Site assessment report not found.', 404, 'SITE_ASSESSMENT_NOT_FOUND');
        }
        const ctx = await this.projectContext.resolveProjectContext({
            actorUserId: input.actorUserId,
            projectIdOrCanonicalId: assessment.projectId,
            tenantIdHint: assessment.tenantId,
            engagementIdHint: assessment.engagementId,
            requireActiveForMutation: input.requireActiveForMutation,
            allowFeasibilityReviewer: input.allowFeasibilityReviewer,
        });
        return { assessment, ctx };
    }
    // =========================================================================
    // A. Project Context & Site Visit Scheduling (Items 01-07)
    // =========================================================================
    async getProjectSiteAssessmentContext(actorUserId, projectIdOrCanonicalId) {
        const ctx = await this.projectContext.resolveProjectContext({
            actorUserId,
            projectIdOrCanonicalId,
            requireActiveForMutation: false,
            allowFeasibilityReviewer: true,
        });
        const canonical = await this.canonicalAdapter.getCanonicalSiteAssessmentContext({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            architectPermissions: ctx.actorPermissions,
        });
        if (!canonical) {
            throw new ConsultationPlanningDomainError('Canonical R01 project requirements could not be resolved for this project.', 404, 'PROJECT_BRIEF_NOT_FOUND');
        }
        const [assessments, appointments, readiness] = await Promise.all([
            this.assessmentRepo.listByProject(ctx.tenantId, ctx.projectId),
            this.consultationRepo.listByProject(ctx.tenantId, ctx.projectId),
            this.buildReadiness(canonical, ctx),
        ]);
        const siteVisits = appointments.filter((a) => a.meetingMode === 'site_visit' || a.visitCategory === 'site_assessment');
        const visibleAssessments = ctx.actorRole === 'client'
            ? assessments
                .filter((a) => a.status !== 'draft')
                .map(sanitizeAssessmentForCustomer)
            : assessments;
        const visibleVisits = ctx.actorRole === 'client'
            ? siteVisits.map(sanitizeConsultationForCustomer)
            : siteVisits;
        return {
            project: {
                tenantId: ctx.tenantId,
                projectId: ctx.projectId,
                customerProjectId: canonical.customerProjectId,
                engagementId: ctx.engagementId,
                engagementCode: ctx.engagementCode,
                engagementStatus: ctx.engagementStatus,
                projectName: canonical.projectName,
                customerName: ctx.customerName,
                architectName: ctx.architectName,
                propertyAddress: canonical.formattedAddress,
                propertyType: canonical.propertyType,
                intendedUse: canonical.intendedUse,
                approvedRequirementsVersion: canonical.requirementsVersion,
                scopeVersion: canonical.scopeVersion,
                scopeApproved: canonical.scopeApproved,
                scopeApprovalStatus: canonical.scopeApprovalStatus,
                customerPlot: canonical.customerPlot,
            },
            feasibility: canonical.feasibility,
            readiness,
            discrepancyPolicy: {
                detectionThresholdPercent: this.discrepancyDetectionPercent,
                significantThresholdPercent: this.discrepancySignificantPercent,
                standardsApproved: Boolean(this.discrepancyStandardsApprovalRef),
                approvalReference: this.discrepancyStandardsApprovalRef || null,
                advisoryOnly: !this.discrepancyStandardsApprovalRef,
            },
            configurationStatus: {
                defaultTimezone: this.defaultTimezone,
                timezoneExplicitlyConfigured: Boolean(process.env.SITE_ASSESSMENT_DEFAULT_TIMEZONE),
                maxDocumentBytes: this.maxDocumentBytes,
                uploadSizeExplicitlyConfigured: Boolean(process.env.MAX_DOCUMENT_BYTES),
                pendingDecisions: [
                    ...(!process.env.SITE_ASSESSMENT_DEFAULT_TIMEZONE
                        ? [
                            `Default site visit timezone is using fallback "${this.defaultTimezone}" pending explicit SITE_ASSESSMENT_DEFAULT_TIMEZONE configuration.`,
                        ]
                        : []),
                    ...(!process.env.MAX_DOCUMENT_BYTES
                        ? [
                            `Site assessment upload limit is using fallback ${this.maxDocumentBytes} bytes pending explicit MAX_DOCUMENT_BYTES configuration.`,
                        ]
                        : []),
                    ...(!this.discrepancyStandardsApprovalRef
                        ? [
                            'Discrepancy variance thresholds are advisory only pending SITE_ASSESSMENT_DISCREPANCY_STANDARDS_APPROVAL_REF sign-off.',
                        ]
                        : []),
                ],
            },
            revisionRequests: canonical.revisionRequests,
            siteVisits: visibleVisits,
            assessments: visibleAssessments,
        };
    }
    async scheduleSiteVisit(architectUserId, input) {
        const ctx = await this.projectContext.resolveProjectContext({
            actorUserId: architectUserId,
            projectIdOrCanonicalId: input.projectId,
            tenantIdHint: input.tenantId,
            requireActiveForMutation: true,
        });
        if (ctx.actorRole !== 'architect') {
            throw new ConsultationPlanningDomainError('Only the assigned architect can schedule site assessment visits.', 403, 'FORBIDDEN_ROLE');
        }
        const visitDate = (input.visitDate || '').trim();
        if (!isValidIsoDate(visitDate)) {
            throw new ConsultationPlanningDomainError('Visit date must be a valid YYYY-MM-DD calendar date.', 400, 'INVALID_CONSULTATION_DATE');
        }
        const startTime = (input.startTime || '').trim();
        const endTime = (input.endTime || '').trim();
        const sMin = parseTimeToMinutes(startTime);
        const eMin = parseTimeToMinutes(endTime);
        if (sMin === null || eMin === null || sMin >= eMin) {
            throw new ConsultationPlanningDomainError('Visit startTime and endTime must be valid HH:mm values with endTime strictly after startTime.', 400, 'INVALID_TIME_RANGE');
        }
        const timezone = assertValidTimezone(input.timezone || this.defaultTimezone);
        const purpose = (input.purpose || '').trim();
        if (purpose.length < 3) {
            throw new ConsultationPlanningDomainError('Site visit purpose must be at least 3 characters.', 400, 'PURPOSE_REQUIRED');
        }
        await this.availabilityPort.assertArchitectAvailable({
            architectUserId: ctx.architectUserId,
            consultationDate: visitDate,
            meetingMode: 'site_visit',
        });
        const duplicate = await this.consultationRepo.findDuplicateBooking({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            consultationDate: visitDate,
            startTime,
            endTime,
        });
        if (duplicate) {
            throw new ConsultationPlanningDomainError('A site visit or consultation for this project is already scheduled at the selected slot.', 409, 'DUPLICATE_CONSULTATION_BOOKING');
        }
        const activeOnDate = await this.consultationRepo.findActiveForArchitectOnDate(ctx.architectUserId, visitDate);
        const overlapping = activeOnDate.find((existing) => intervalsOverlap(startTime, endTime, existing.startTime, existing.endTime));
        if (overlapping) {
            throw new ConsultationPlanningDomainError(`Architect already has an overlapping appointment (${overlapping.startTime}-${overlapping.endTime}) on ${visitDate}.`, 409, 'CONSULTATION_SLOT_CONFLICT', { conflictingConsultationId: overlapping.id });
        }
        const canonical = await this.canonicalAdapter.getCanonicalSiteAssessmentContext({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            architectPermissions: ctx.actorPermissions,
        });
        const siteLocation = input.siteLocation?.trim() || canonical?.formattedAddress || ctx.location;
        const assignedAssessorName = input.assignedAssessorName?.trim() || ctx.architectName;
        const title = (input.title?.trim() || `Site Assessment Visit: ${purpose}`).slice(0, 160);
        const created = await this.consultationRepo.create({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            customerProjectId: ctx.customerProjectId,
            engagementId: ctx.engagementId,
            projectName: ctx.projectName,
            customerUserId: ctx.customerUserId,
            customerName: ctx.customerName,
            architectUserId: ctx.architectUserId,
            architectName: ctx.architectName,
            title,
            purpose,
            agenda: input.agenda?.trim() || undefined,
            consultationDate: visitDate,
            requestedDate: visitDate,
            startTime,
            endTime,
            requestedTimeSlot: `${startTime} - ${endTime}`,
            timezone,
            meetingMode: 'site_visit',
            meetingLocationOrNote: siteLocation,
            visitCategory: 'site_assessment',
            assignedAssessorUserId: architectUserId,
            assignedAssessorName,
            siteLocation,
            initiatedBy: 'architect',
            status: 'confirmed',
            reschedulingHistory: [],
            pendingReschedule: null,
            associatedRequirementsVersion: ctx.currentRequirementsVersion,
            capturedPreferences: [],
            designExpectations: [],
            functionalRequirements: [],
            requiresBriefRevision: false,
            actionItems: [],
            supportingDocuments: [],
            createdByUserId: architectUserId,
            createdByRole: 'architect',
            lastUpdatedByUserId: architectUserId,
        });
        await Promise.all([
            this.auditPort.record({
                tenantId: ctx.tenantId,
                projectId: ctx.projectId,
                engagementId: ctx.engagementId,
                action: 'site_visit_scheduled',
                actorUserId: architectUserId,
                actorRole: 'architect',
                notes: `Site visit scheduled: ${visitDate} ${startTime}-${endTime} (${timezone}) at ${siteLocation}. Assessor: ${assignedAssessorName}`,
                metadata: {
                    consultationId: created.id,
                    visitCategory: 'site_assessment',
                    assignedAssessorName,
                    siteLocation,
                },
                occurredAt: new Date(),
            }),
            this.notificationPort.notify({
                recipientUserId: ctx.customerUserId,
                recipientRole: 'client',
                type: 'SITE_VISIT_SCHEDULED',
                title: `Site visit scheduled: ${ctx.projectName}`,
                message: `${assignedAssessorName} scheduled a site assessment visit on ${visitDate} (${startTime} - ${endTime} ${timezone}) at ${siteLocation}. Purpose: ${purpose}`,
                metadata: {
                    consultationId: created.id,
                    tenantId: ctx.tenantId,
                    projectId: ctx.projectId,
                    visitCategory: 'site_assessment',
                },
            }),
        ]);
        return created;
    }
    bucketSiteVisits(visits) {
        const todayIso = new Date().toISOString().slice(0, 10);
        const upcoming = [];
        const pending = [];
        const completed = [];
        const cancelled = [];
        for (const v of visits) {
            if (v.status === 'completed') {
                completed.push(v);
            }
            else if (v.status === 'cancelled' || v.status === 'declined') {
                cancelled.push(v);
            }
            else if (v.status === 'requested' || v.status === 'reschedule_requested') {
                pending.push(v);
                if (v.consultationDate >= todayIso)
                    upcoming.push(v);
            }
            else if (v.consultationDate >= todayIso) {
                upcoming.push(v);
            }
            else {
                // Past confirmed/rescheduled visit still awaiting completion
                pending.push(v);
            }
        }
        return { upcoming, pending, completed, cancelled, all: visits };
    }
    async listArchitectSiteVisits(architectUserId, filters) {
        const authorizedProjects = await this.projectContext.listAuthorizedArchitectProjects(architectUserId);
        let scopedProjectId = filters?.projectId?.trim() || undefined;
        if (scopedProjectId) {
            const ctx = await this.projectContext.resolveProjectContext({
                actorUserId: architectUserId,
                projectIdOrCanonicalId: scopedProjectId,
                requireActiveForMutation: false,
            });
            scopedProjectId = ctx.projectId;
        }
        const authorizedEngIds = new Set(authorizedProjects.map((p) => p.engagementId));
        const [allAppointments, notifications] = await Promise.all([
            this.consultationRepo.listByArchitect(architectUserId, {
                projectId: scopedProjectId,
                status: filters?.status?.trim() || undefined,
            }),
            this.notificationPort.listConsultationNotifications(architectUserId),
        ]);
        const visits = allAppointments.filter((a) => authorizedEngIds.has(a.engagementId) &&
            (a.meetingMode === 'site_visit' || a.visitCategory === 'site_assessment'));
        return {
            ...this.bucketSiteVisits(visits),
            notifications,
        };
    }
    async listCustomerSiteVisits(customerUserId, filters) {
        let scopedProjectId = filters?.projectId?.trim() || undefined;
        if (scopedProjectId) {
            const ctx = await this.projectContext.resolveProjectContext({
                actorUserId: customerUserId,
                projectIdOrCanonicalId: scopedProjectId,
                requireActiveForMutation: false,
            });
            scopedProjectId = ctx.projectId;
        }
        const [allAppointments, notifications] = await Promise.all([
            this.consultationRepo.listByCustomer(customerUserId),
            this.notificationPort.listConsultationNotifications(customerUserId),
        ]);
        const visits = allAppointments
            .filter((a) => a.meetingMode === 'site_visit' || a.visitCategory === 'site_assessment')
            .filter((a) => !scopedProjectId || a.projectId === scopedProjectId)
            .filter((a) => !filters?.status || a.status === filters.status)
            .map(sanitizeConsultationForCustomer);
        return {
            ...this.bucketSiteVisits(visits),
            notifications,
        };
    }
    // =========================================================================
    // B & C. Site Survey, Measurements & Site Assessment Report (Items 08-24)
    // =========================================================================
    async listArchitectAssessments(architectUserId, filters) {
        const account = await this.projectContext.resolveUserAccount(architectUserId);
        if (!account || account.role !== 'architect' || account.status !== 'active') {
            throw new ConsultationPlanningDomainError('Active architect account required.', 403, 'FORBIDDEN_ROLE');
        }
        const authorizedProjects = await this.projectContext.listAuthorizedArchitectProjects(architectUserId);
        const authorizedEngIds = new Set(authorizedProjects.map((p) => p.engagementId));
        let scopedProjectId = filters?.projectId?.trim() || undefined;
        if (scopedProjectId) {
            const ctx = await this.projectContext.resolveProjectContext({
                actorUserId: architectUserId,
                projectIdOrCanonicalId: scopedProjectId,
                requireActiveForMutation: false,
            });
            scopedProjectId = ctx.projectId;
        }
        const [items, notifications] = await Promise.all([
            this.assessmentRepo.listByArchitect(architectUserId, {
                projectId: scopedProjectId,
                status: filters?.status?.trim() || undefined,
            }),
            this.notificationPort.listConsultationNotifications(architectUserId),
        ]);
        return {
            assessments: items.filter((a) => authorizedEngIds.has(a.engagementId)),
            notifications,
        };
    }
    async listCustomerAssessments(customerUserId, filters) {
        const account = await this.projectContext.resolveUserAccount(customerUserId);
        if (!account || account.role !== 'client' || account.status !== 'active') {
            throw new ConsultationPlanningDomainError('Active customer account required.', 403, 'FORBIDDEN_ROLE');
        }
        let scopedProjectId = filters?.projectId?.trim() || undefined;
        if (scopedProjectId) {
            const ctx = await this.projectContext.resolveProjectContext({
                actorUserId: customerUserId,
                projectIdOrCanonicalId: scopedProjectId,
                requireActiveForMutation: false,
            });
            scopedProjectId = ctx.projectId;
        }
        const [items, notifications] = await Promise.all([
            this.assessmentRepo.listByCustomer(customerUserId, {
                projectId: scopedProjectId,
                status: filters?.status?.trim() || undefined,
            }),
            this.notificationPort.listConsultationNotifications(customerUserId),
        ]);
        return {
            assessments: items.map(sanitizeAssessmentForCustomer),
            notifications,
        };
    }
    async listReviewerAssessments(actorUserId, filters) {
        const account = await this.projectContext.resolveUserAccount(actorUserId);
        if (!account || account.status !== 'active') {
            throw new ConsultationPlanningDomainError('Authenticated active account required.', 401, 'UNAUTHORIZED');
        }
        if (account.role !== 'admin' && account.role !== 'architect') {
            throw new ConsultationPlanningDomainError('Forbidden: only administrators or assigned feasibility reviewers may access review queue.', 403, 'FORBIDDEN_ROLE');
        }
        const items = await this.assessmentRepo.listForReviewer(filters);
        if (account.role === 'admin')
            return items;
        // Architects only see reports on projects where they are explicitly the assigned R01 feasibilityReviewerId (and NOT the author)
        const allowed = [];
        for (const item of items) {
            if (item.architectUserId === actorUserId)
                continue;
            const canonical = await this.canonicalAdapter.getCanonicalSiteAssessmentContext({
                tenantId: item.tenantId,
                projectId: item.projectId,
                architectPermissions: [],
            });
            if (canonical?.feasibility.reviewerId === actorUserId) {
                allowed.push(item);
            }
        }
        return allowed;
    }
    async createDraftSiteAssessment(architectUserId, input) {
        const ctx = await this.projectContext.resolveProjectContext({
            actorUserId: architectUserId,
            projectIdOrCanonicalId: input.projectId,
            tenantIdHint: input.tenantId,
            requireActiveForMutation: true,
        });
        if (ctx.actorRole !== 'architect') {
            throw new ConsultationPlanningDomainError('Only the assigned architect can create site assessment drafts.', 403, 'FORBIDDEN_ROLE');
        }
        const canonical = await this.canonicalAdapter.getCanonicalSiteAssessmentContext({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            architectPermissions: ctx.actorPermissions,
        });
        if (!canonical) {
            throw new ConsultationPlanningDomainError('Canonical R01 project requirements must exist before creating a site assessment report.', 404, 'PROJECT_BRIEF_NOT_FOUND');
        }
        let linkedVisit = null;
        if (input.siteVisitId?.trim()) {
            linkedVisit = await this.consultationRepo.findById(input.siteVisitId.trim());
            if (!linkedVisit ||
                linkedVisit.tenantId !== ctx.tenantId ||
                linkedVisit.projectId !== ctx.projectId) {
                throw new ConsultationPlanningDomainError('Referenced site visit does not belong to this project.', 404, 'SITE_VISIT_NOT_FOUND');
            }
            if (linkedVisit.status === 'cancelled' || linkedVisit.status === 'declined') {
                throw new ConsultationPlanningDomainError('Cannot associate a cancelled or declined site visit with a site assessment report.', 409, 'INVALID_SITE_VISIT_STATUS');
            }
        }
        if (input.feasibilityRecommendation &&
            !VALID_FEASIBILITY_RECS.has(input.feasibilityRecommendation)) {
            throw new ConsultationPlanningDomainError('Unsupported feasibility recommendation.', 400, 'INVALID_FEASIBILITY_RECOMMENDATION');
        }
        const surveyedMeasurements = this.validateAndNormalizeSurveyedMeasurements(input.surveyedMeasurements);
        const discrepancies = computeMeasurementDiscrepancies(canonical.customerPlot, surveyedMeasurements, this.getDiscrepancyPolicy());
        const observations = this.normalizeObservations(input.observations);
        const identifiedRisks = this.normalizeRisks(input.identifiedRisks);
        const now = new Date();
        const reportReference = generateReportReference();
        const historyEntry = {
            id: randomUUID(),
            action: 'draft_created',
            toStatus: 'draft',
            actorUserId: architectUserId,
            actorRole: 'architect',
            remarks: `Draft ${reportReference} rev 1 created for requirements v${canonical.requirementsVersion}.`,
            occurredAt: now,
        };
        const created = await this.assessmentRepo.create({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            customerProjectId: canonical.customerProjectId,
            engagementId: ctx.engagementId,
            siteVisitId: linkedVisit?.id,
            siteVisitReference: linkedVisit ? `SV-${linkedVisit.id.slice(-6).toUpperCase()}` : undefined,
            siteVisitDate: linkedVisit?.consultationDate,
            siteVisitTimeSlot: linkedVisit?.requestedTimeSlot,
            assignedAssessorName: linkedVisit?.assignedAssessorName || ctx.architectName,
            customerUserId: ctx.customerUserId,
            customerName: ctx.customerName,
            architectUserId: ctx.architectUserId,
            architectName: ctx.architectName,
            reportReference,
            revisionNumber: 1,
            associatedRequirementsVersion: canonical.requirementsVersion,
            status: 'draft',
            projectSnapshot: {
                projectName: canonical.projectName,
                customerName: ctx.customerName,
                propertyAddress: canonical.formattedAddress,
                propertyType: canonical.propertyType,
                intendedUse: canonical.intendedUse,
                requirementsVersion: canonical.requirementsVersion,
                customerPlotShape: canonical.customerPlot.plotShape,
                customerPlotLength: canonical.customerPlot.plotLength,
                customerPlotWidth: canonical.customerPlot.plotWidth,
                customerDimensionUnit: canonical.customerPlot.dimensionUnit,
                customerTotalPlotArea: canonical.customerPlot.totalPlotArea,
                customerAreaUnit: canonical.customerPlot.areaUnit,
                customerPlotSizeSqFt: canonical.customerPlot.plotSizeSqFt,
            },
            surveyedMeasurements,
            measurementDiscrepancies: discrepancies,
            manualDiscrepancyNotes: input.manualDiscrepancyNotes?.trim() || undefined,
            observations,
            missingInformationRequests: [],
            specialistInvestigations: [],
            assessmentSummary: input.assessmentSummary?.trim() || undefined,
            identifiedRisks,
            recommendedActions: normalizeStringList(input.recommendedActions),
            feasibilityRecommendation: input.feasibilityRecommendation,
            applicableConditions: normalizeStringList(input.applicableConditions),
            supportingDocuments: [],
            activityHistory: [historyEntry],
            createdByUserId: architectUserId,
            lastUpdatedByUserId: architectUserId,
        });
        await this.auditPort.record({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            engagementId: ctx.engagementId,
            action: 'site_assessment_draft_created',
            actorUserId: architectUserId,
            actorRole: 'architect',
            notes: `Created draft site assessment ${created.reportReference} rev ${created.revisionNumber}`,
            metadata: {
                assessmentId: created.id,
                reportReference: created.reportReference,
                revisionNumber: created.revisionNumber,
            },
            occurredAt: now,
        });
        return created;
    }
    async updateDraftSiteAssessment(architectUserId, assessmentId, input) {
        const { assessment, ctx } = await this.requireAssessmentWithContext({
            actorUserId: architectUserId,
            assessmentId,
            requireActiveForMutation: true,
        });
        if (ctx.actorRole !== 'architect') {
            throw new ConsultationPlanningDomainError('Only the assigned architect can update draft site assessments.', 403, 'FORBIDDEN_ROLE');
        }
        if (assessment.status !== 'draft') {
            throw new ConsultationPlanningDomainError(`Site assessment ${assessment.reportReference} rev ${assessment.revisionNumber} is in "${assessment.status}" status and cannot be overwritten. Create a new revision draft instead.`, 409, 'IMMUTABLE_ASSESSMENT_RECORD');
        }
        const canonical = await this.canonicalAdapter.getCanonicalSiteAssessmentContext({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            architectPermissions: ctx.actorPermissions,
        });
        let siteVisitId = assessment.siteVisitId;
        let siteVisitReference = assessment.siteVisitReference;
        let siteVisitDate = assessment.siteVisitDate;
        let siteVisitTimeSlot = assessment.siteVisitTimeSlot;
        let assignedAssessorName = assessment.assignedAssessorName;
        if (input.siteVisitId === null) {
            siteVisitId = undefined;
            siteVisitReference = undefined;
            siteVisitDate = undefined;
            siteVisitTimeSlot = undefined;
        }
        else if (typeof input.siteVisitId === 'string' && input.siteVisitId.trim()) {
            const visit = await this.consultationRepo.findById(input.siteVisitId.trim());
            if (!visit || visit.tenantId !== ctx.tenantId || visit.projectId !== ctx.projectId) {
                throw new ConsultationPlanningDomainError('Referenced site visit does not belong to this project.', 404, 'SITE_VISIT_NOT_FOUND');
            }
            if (visit.status === 'cancelled' || visit.status === 'declined') {
                throw new ConsultationPlanningDomainError('Cannot associate a cancelled or declined site visit.', 409, 'INVALID_SITE_VISIT_STATUS');
            }
            siteVisitId = visit.id;
            siteVisitReference = `SV-${visit.id.slice(-6).toUpperCase()}`;
            siteVisitDate = visit.consultationDate;
            siteVisitTimeSlot = visit.requestedTimeSlot;
            assignedAssessorName = visit.assignedAssessorName || ctx.architectName;
        }
        if (input.feasibilityRecommendation !== undefined &&
            input.feasibilityRecommendation !== null &&
            !VALID_FEASIBILITY_RECS.has(input.feasibilityRecommendation)) {
            throw new ConsultationPlanningDomainError('Unsupported feasibility recommendation.', 400, 'INVALID_FEASIBILITY_RECOMMENDATION');
        }
        const surveyedMeasurements = input.surveyedMeasurements !== undefined
            ? this.validateAndNormalizeSurveyedMeasurements(input.surveyedMeasurements, assessment.surveyedMeasurements)
            : assessment.surveyedMeasurements;
        const customerPlot = canonical?.customerPlot || {
            plotShape: assessment.projectSnapshot.customerPlotShape,
            plotLength: assessment.projectSnapshot.customerPlotLength,
            plotWidth: assessment.projectSnapshot.customerPlotWidth,
            dimensionUnit: assessment.projectSnapshot.customerDimensionUnit,
            totalPlotArea: assessment.projectSnapshot.customerTotalPlotArea,
            areaUnit: assessment.projectSnapshot.customerAreaUnit,
            plotSizeSqFt: assessment.projectSnapshot.customerPlotSizeSqFt,
        };
        const discrepancies = computeMeasurementDiscrepancies(customerPlot, surveyedMeasurements, this.getDiscrepancyPolicy());
        const observations = input.observations !== undefined
            ? this.normalizeObservations(input.observations, assessment.observations)
            : assessment.observations;
        const identifiedRisks = input.identifiedRisks !== undefined
            ? this.normalizeRisks(input.identifiedRisks)
            : assessment.identifiedRisks;
        const now = new Date();
        const updated = await this.assessmentRepo.save({
            ...assessment,
            siteVisitId,
            siteVisitReference,
            siteVisitDate,
            siteVisitTimeSlot,
            assignedAssessorName,
            associatedRequirementsVersion: canonical?.requirementsVersion ?? assessment.associatedRequirementsVersion,
            surveyedMeasurements,
            measurementDiscrepancies: discrepancies,
            manualDiscrepancyNotes: input.manualDiscrepancyNotes !== undefined
                ? input.manualDiscrepancyNotes.trim() || undefined
                : assessment.manualDiscrepancyNotes,
            observations,
            assessmentSummary: input.assessmentSummary !== undefined
                ? input.assessmentSummary.trim() || undefined
                : assessment.assessmentSummary,
            identifiedRisks,
            recommendedActions: input.recommendedActions !== undefined
                ? normalizeStringList(input.recommendedActions)
                : assessment.recommendedActions,
            feasibilityRecommendation: input.feasibilityRecommendation === null
                ? undefined
                : input.feasibilityRecommendation ?? assessment.feasibilityRecommendation,
            applicableConditions: input.applicableConditions !== undefined
                ? normalizeStringList(input.applicableConditions)
                : assessment.applicableConditions,
            activityHistory: [
                ...assessment.activityHistory,
                {
                    id: randomUUID(),
                    action: 'draft_updated',
                    fromStatus: 'draft',
                    toStatus: 'draft',
                    actorUserId: architectUserId,
                    actorRole: 'architect',
                    remarks: 'Draft assessment observations/measurements updated.',
                    occurredAt: now,
                },
            ],
            lastUpdatedByUserId: architectUserId,
        });
        await this.auditPort.record({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            engagementId: ctx.engagementId,
            action: 'site_assessment_draft_updated',
            actorUserId: architectUserId,
            actorRole: 'architect',
            notes: `Updated draft ${updated.reportReference} rev ${updated.revisionNumber}`,
            metadata: { assessmentId: updated.id },
            occurredAt: now,
        });
        return updated;
    }
    async requestMissingInformation(architectUserId, assessmentId, input) {
        const { assessment, ctx } = await this.requireAssessmentWithContext({
            actorUserId: architectUserId,
            assessmentId,
            requireActiveForMutation: true,
        });
        if (ctx.actorRole !== 'architect') {
            throw new ConsultationPlanningDomainError('Only the assigned architect can request missing site information.', 403, 'FORBIDDEN_ROLE');
        }
        if (assessment.status === 'superseded' || assessment.status === 'accepted') {
            throw new ConsultationPlanningDomainError(`Cannot add missing information requests to an "${assessment.status}" report.`, 409, 'IMMUTABLE_ASSESSMENT_RECORD');
        }
        const title = (input.title || '').trim();
        const description = (input.description || '').trim();
        if (title.length < 3 || description.length < 5) {
            throw new ConsultationPlanningDomainError('Missing information request requires a valid title and description.', 400, 'VALIDATION_ERROR');
        }
        const now = new Date();
        const item = {
            id: randomUUID(),
            title,
            description,
            requestedFrom: input.requestedFrom || 'customer',
            status: 'open',
            requestedByUserId: architectUserId,
            requestedAt: now,
        };
        const updated = await this.assessmentRepo.save({
            ...assessment,
            missingInformationRequests: [...assessment.missingInformationRequests, item],
            activityHistory: [
                ...assessment.activityHistory,
                {
                    id: randomUUID(),
                    action: 'missing_info_requested',
                    actorUserId: architectUserId,
                    actorRole: 'architect',
                    remarks: `${item.title} (${item.requestedFrom})`,
                    occurredAt: now,
                },
            ],
            lastUpdatedByUserId: architectUserId,
        });
        await this.auditPort.record({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            engagementId: ctx.engagementId,
            action: 'site_assessment_missing_info_requested',
            actorUserId: architectUserId,
            actorRole: 'architect',
            notes: `Requested missing info: ${item.title}`,
            metadata: { assessmentId: updated.id, missingInfoId: item.id },
            occurredAt: now,
        });
        if (item.requestedFrom === 'customer') {
            await this.notificationPort.notify({
                recipientUserId: ctx.customerUserId,
                recipientRole: 'client',
                type: 'SITE_ASSESSMENT_MISSING_INFO_REQUESTED',
                title: `Missing site information requested: ${ctx.projectName}`,
                message: `${ctx.architectName} requested additional site information (${item.title}): ${item.description}`,
                metadata: {
                    assessmentId: updated.id,
                    projectId: ctx.projectId,
                    tenantId: ctx.tenantId,
                },
            });
        }
        return updated;
    }
    async updateMissingInformationStatus(actorUserId, assessmentId, missingInfoId, input) {
        const { assessment, ctx } = await this.requireAssessmentWithContext({
            actorUserId,
            assessmentId,
            requireActiveForMutation: true,
        });
        const idx = assessment.missingInformationRequests.findIndex((m) => m.id === missingInfoId);
        if (idx < 0) {
            throw new ConsultationPlanningDomainError('Missing information request not found.', 404, 'MISSING_INFO_NOT_FOUND');
        }
        const existing = assessment.missingInformationRequests[idx];
        if (ctx.actorRole === 'client') {
            if (assessment.status === 'draft') {
                throw new ConsultationPlanningDomainError('Draft site assessment reports are not accessible to customers.', 403, 'FORBIDDEN_DRAFT_ACCESS');
            }
            if (input.status === 'resolved') {
                throw new ConsultationPlanningDomainError('Customers may mark missing information as provided, not resolved.', 403, 'FORBIDDEN_ACTION');
            }
        }
        const now = new Date();
        const updatedItem = {
            ...existing,
            status: input.status,
            responseNotes: input.responseNotes !== undefined
                ? input.responseNotes.trim() || undefined
                : existing.responseNotes,
            ...(input.status === 'resolved'
                ? { resolvedByUserId: actorUserId, resolvedAt: now }
                : {}),
        };
        const nextList = assessment.missingInformationRequests.map((m, i) => i === idx ? updatedItem : m);
        const updated = await this.assessmentRepo.save({
            ...assessment,
            missingInformationRequests: nextList,
            activityHistory: [
                ...assessment.activityHistory,
                {
                    id: randomUUID(),
                    action: 'missing_info_updated',
                    actorUserId,
                    actorRole: ctx.actorRole === 'client' ? 'customer' : ctx.actorRole,
                    remarks: `${updatedItem.title} -> ${updatedItem.status}`,
                    occurredAt: now,
                },
            ],
            lastUpdatedByUserId: actorUserId,
        });
        return ctx.actorRole === 'client' ? sanitizeAssessmentForCustomer(updated) : updated;
    }
    async requestSpecialistInvestigation(architectUserId, assessmentId, input) {
        const { assessment, ctx } = await this.requireAssessmentWithContext({
            actorUserId: architectUserId,
            assessmentId,
            requireActiveForMutation: true,
        });
        if (ctx.actorRole !== 'architect') {
            throw new ConsultationPlanningDomainError('Only the assigned architect can flag required specialist investigations.', 403, 'FORBIDDEN_ROLE');
        }
        if (assessment.status === 'superseded' || assessment.status === 'accepted') {
            throw new ConsultationPlanningDomainError(`Cannot request specialist investigations on an "${assessment.status}" report.`, 409, 'IMMUTABLE_ASSESSMENT_RECORD');
        }
        if (!VALID_DISCIPLINES.has(input.discipline)) {
            throw new ConsultationPlanningDomainError('Invalid specialist discipline.', 400, 'INVALID_DISCIPLINE');
        }
        const title = (input.title || '').trim();
        const reason = (input.reason || '').trim();
        if (title.length < 3 || reason.length < 5) {
            throw new ConsultationPlanningDomainError('Specialist investigation requires title and reason.', 400, 'VALIDATION_ERROR');
        }
        const now = new Date();
        const item = {
            id: randomUUID(),
            discipline: input.discipline,
            title,
            reason,
            requiredBeforeProgression: input.requiredBeforeProgression !== false,
            status: 'open',
            requestedByUserId: architectUserId,
            requestedAt: now,
        };
        const updated = await this.assessmentRepo.save({
            ...assessment,
            specialistInvestigations: [...assessment.specialistInvestigations, item],
            activityHistory: [
                ...assessment.activityHistory,
                {
                    id: randomUUID(),
                    action: 'specialist_investigation_requested',
                    actorUserId: architectUserId,
                    actorRole: 'architect',
                    remarks: `[${item.discipline}] ${item.title} (blocks progression: ${item.requiredBeforeProgression})`,
                    occurredAt: now,
                },
            ],
            lastUpdatedByUserId: architectUserId,
        });
        if (updated.status !== 'draft') {
            await this.syncRequiredInvestigationsToCanonical(ctx, architectUserId, updated);
        }
        await Promise.all([
            this.auditPort.record({
                tenantId: ctx.tenantId,
                projectId: ctx.projectId,
                engagementId: ctx.engagementId,
                action: 'site_assessment_investigation_requested',
                actorUserId: architectUserId,
                actorRole: 'architect',
                notes: `Requested ${item.discipline} investigation: ${item.title}`,
                metadata: { assessmentId: updated.id, investigationId: item.id },
                occurredAt: now,
            }),
            this.notificationPort.notify({
                recipientUserId: ctx.customerUserId,
                recipientRole: 'client',
                type: 'SITE_ASSESSMENT_INVESTIGATION_REQUESTED',
                title: `Specialist investigation flagged: ${ctx.projectName}`,
                message: `${ctx.architectName} flagged a ${item.discipline} investigation (${item.title}): ${item.reason}`,
                metadata: {
                    assessmentId: updated.id,
                    investigationId: item.id,
                    projectId: ctx.projectId,
                },
            }),
        ]);
        return updated;
    }
    async resolveSpecialistInvestigation(actorUserId, assessmentId, investigationId, input) {
        const { assessment, ctx } = await this.requireAssessmentWithContext({
            actorUserId,
            assessmentId,
            requireActiveForMutation: false,
            allowFeasibilityReviewer: true,
        });
        const isCertifying = input.status === 'completed' || input.status === 'waived';
        // Item 29: Prevent architects and customers from issuing specialist certifications unless explicitly authorized under existing RBAC rules
        if (ctx.actorRole === 'client') {
            throw new ConsultationPlanningDomainError('Forbidden: customers cannot certify or waive specialist investigations.', 403, 'FORBIDDEN_SPECIALIST_CERTIFICATION');
        }
        if (ctx.actorRole === 'architect') {
            const hasExplicitCertPerm = ctx.actorPermissions.includes('specialist:certify') ||
                ctx.actorPermissions.includes('feasibility:approve');
            if (isCertifying && !hasExplicitCertPerm) {
                await this.auditPort.record({
                    tenantId: ctx.tenantId,
                    projectId: ctx.projectId,
                    engagementId: ctx.engagementId,
                    action: 'site_assessment_tamper_blocked',
                    actorUserId,
                    actorRole: 'architect',
                    reason: 'Unauthorized specialist certification attempt without specialist:certify RBAC permission.',
                    metadata: { assessmentId: assessment.id, investigationId },
                    occurredAt: new Date(),
                });
                throw new ConsultationPlanningDomainError('Forbidden: architects cannot issue specialist certifications or waive required investigations without explicit RBAC authorization.', 403, 'FORBIDDEN_SPECIALIST_CERTIFICATION');
            }
        }
        const idx = assessment.specialistInvestigations.findIndex((s) => s.id === investigationId);
        if (idx < 0) {
            throw new ConsultationPlanningDomainError('Specialist investigation item not found.', 404, 'INVESTIGATION_NOT_FOUND');
        }
        const existing = assessment.specialistInvestigations[idx];
        const now = new Date();
        const updatedItem = {
            ...existing,
            status: input.status,
            findingsSummary: input.findingsSummary !== undefined
                ? input.findingsSummary.trim() || undefined
                : existing.findingsSummary,
            ...(isCertifying
                ? {
                    certifiedByUserId: actorUserId,
                    certifiedByRole: ctx.actorRole,
                    certifiedAt: now,
                }
                : {}),
        };
        const nextList = assessment.specialistInvestigations.map((s, i) => i === idx ? updatedItem : s);
        const updated = await this.assessmentRepo.save({
            ...assessment,
            specialistInvestigations: nextList,
            activityHistory: [
                ...assessment.activityHistory,
                {
                    id: randomUUID(),
                    action: 'specialist_investigation_updated',
                    actorUserId,
                    actorRole: ctx.actorRole,
                    remarks: `[${updatedItem.discipline}] ${updatedItem.title} -> ${updatedItem.status}`,
                    occurredAt: now,
                },
            ],
            lastUpdatedByUserId: actorUserId,
        });
        if (updated.status !== 'draft') {
            await this.syncRequiredInvestigationsToCanonical(ctx, actorUserId, updated);
        }
        await Promise.all([
            this.auditPort.record({
                tenantId: ctx.tenantId,
                projectId: ctx.projectId,
                engagementId: ctx.engagementId,
                action: 'site_assessment_investigation_updated',
                actorUserId,
                actorRole: ctx.actorRole,
                notes: `Specialist investigation "${updatedItem.title}" updated to ${updatedItem.status}`,
                metadata: { assessmentId: updated.id, investigationId: updatedItem.id, status: updatedItem.status },
                occurredAt: now,
            }),
            this.notificationPort.notify({
                recipientUserId: ctx.architectUserId,
                recipientRole: 'architect',
                type: 'SITE_ASSESSMENT_INVESTIGATION_UPDATED',
                title: `Specialist investigation updated: ${ctx.projectName}`,
                message: `${updatedItem.title} (${updatedItem.discipline}) marked ${updatedItem.status}.`,
                metadata: { assessmentId: updated.id, investigationId: updatedItem.id },
            }),
        ]);
        return updated;
    }
    async uploadSiteAssessmentDocument(actorUserId, assessmentId, input) {
        const { assessment, ctx } = await this.requireAssessmentWithContext({
            actorUserId,
            assessmentId,
            requireActiveForMutation: true,
        });
        if (ctx.actorRole === 'client' && assessment.status === 'draft') {
            throw new ConsultationPlanningDomainError('Cannot upload documents to an unpublished draft assessment report.', 403, 'FORBIDDEN_DRAFT_ACCESS');
        }
        if (assessment.status === 'superseded') {
            throw new ConsultationPlanningDomainError('Cannot upload documents to a superseded assessment revision.', 409, 'IMMUTABLE_ASSESSMENT_RECORD');
        }
        const category = input.category || 'supporting_document';
        if (!VALID_DOC_CATEGORIES.has(category)) {
            throw new ConsultationPlanningDomainError('Unsupported site assessment document category.', 400, 'INVALID_DOCUMENT_CATEGORY');
        }
        const stored = await this.documentStorage.saveFile({
            projectId: ctx.projectId,
            originalFileName: input.originalFileName,
            declaredMimeType: input.declaredMimeType,
            buffer: input.buffer,
        });
        const now = new Date();
        const actorRoleMapped = ctx.actorRole === 'client' ? 'customer' : ctx.actorRole;
        const customerVisible = ctx.actorRole === 'client' ? true : input.customerVisible ?? true;
        const docRecord = {
            id: randomUUID(),
            title: input.title.trim(),
            category,
            originalFileName: input.originalFileName,
            storageKey: stored.storageKey,
            mimeType: stored.mimeType,
            sizeBytes: stored.sizeBytes,
            sha256: stored.sha256,
            uploadedByUserId: actorUserId,
            uploadedByRole: actorRoleMapped,
            uploadedAt: now,
            customerVisible,
        };
        const updated = await this.assessmentRepo.save({
            ...assessment,
            supportingDocuments: [...assessment.supportingDocuments, docRecord],
            activityHistory: [
                ...assessment.activityHistory,
                {
                    id: randomUUID(),
                    action: 'document_uploaded',
                    actorUserId,
                    actorRole: actorRoleMapped,
                    remarks: `Uploaded ${docRecord.category}: ${docRecord.title}`,
                    occurredAt: now,
                },
            ],
            lastUpdatedByUserId: actorUserId,
        });
        await this.auditPort.record({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            engagementId: ctx.engagementId,
            action: 'site_assessment_document_uploaded',
            actorUserId,
            actorRole: actorRoleMapped,
            notes: `Uploaded "${docRecord.title}" (${docRecord.category})`,
            metadata: {
                assessmentId: updated.id,
                documentId: docRecord.id,
                category: docRecord.category,
                customerVisible,
            },
            occurredAt: now,
        });
        return ctx.actorRole === 'client' ? sanitizeAssessmentForCustomer(updated) : updated;
    }
    async downloadSiteAssessmentDocument(actorUserId, assessmentId, documentId) {
        const { assessment, ctx } = await this.requireAssessmentWithContext({
            actorUserId,
            assessmentId,
            requireActiveForMutation: false,
            allowFeasibilityReviewer: true,
        });
        if (ctx.actorRole === 'client' && assessment.status === 'draft') {
            throw new ConsultationPlanningDomainError('Draft site assessment documents are not accessible to customers.', 403, 'FORBIDDEN_DRAFT_ACCESS');
        }
        const doc = assessment.supportingDocuments.find((d) => d.id === documentId);
        if (!doc) {
            throw new ConsultationPlanningDomainError('Site assessment document not found.', 404, 'DOCUMENT_NOT_FOUND');
        }
        if (ctx.actorRole === 'client' && doc.customerVisible === false) {
            throw new ConsultationPlanningDomainError('Forbidden: this internal site assessment document is restricted.', 403, 'FORBIDDEN_DOCUMENT_ACCESS');
        }
        const buffer = await this.documentStorage.readFile(doc.storageKey);
        return {
            fileName: doc.originalFileName,
            mimeType: doc.mimeType,
            buffer,
        };
    }
    async submitSiteAssessment(architectUserId, assessmentId) {
        const { assessment, ctx } = await this.requireAssessmentWithContext({
            actorUserId: architectUserId,
            assessmentId,
            requireActiveForMutation: true,
        });
        if (ctx.actorRole !== 'architect') {
            throw new ConsultationPlanningDomainError('Only the assigned architect can submit a site assessment report.', 403, 'FORBIDDEN_ROLE');
        }
        if (assessment.status !== 'draft') {
            throw new ConsultationPlanningDomainError(`Only a draft site assessment report can be submitted (current status: "${assessment.status}").`, 409, 'INVALID_STATE_TRANSITION');
        }
        const summary = (assessment.assessmentSummary || '').trim();
        if (summary.length < 10) {
            throw new ConsultationPlanningDomainError('Assessment summary of at least 10 characters is required before submitting the report.', 400, 'ASSESSMENT_SUMMARY_REQUIRED');
        }
        if (!assessment.feasibilityRecommendation) {
            throw new ConsultationPlanningDomainError('Feasibility recommendation is required before submitting the site assessment report.', 400, 'FEASIBILITY_RECOMMENDATION_REQUIRED');
        }
        const surv = assessment.surveyedMeasurements || {};
        if (!surv.plotShape || !surv.surveyedArea || !surv.areaUnit) {
            throw new ConsultationPlanningDomainError('Actual surveyed plot shape, area, and area unit must be recorded before submission.', 400, 'SURVEY_MEASUREMENTS_REQUIRED');
        }
        const isResubmission = Boolean(assessment.parentAssessmentId || assessment.revisionNumber > 1);
        const nextStatus = isResubmission ? 'resubmitted' : 'submitted';
        const now = new Date();
        // Mark prior non-superseded revisions for this reportReference as superseded without overwriting their data
        if (isResubmission) {
            const priorRevisions = await this.assessmentRepo.listByReportReference(ctx.tenantId, ctx.projectId, assessment.reportReference);
            for (const prior of priorRevisions) {
                if (prior.id !== assessment.id && prior.status !== 'superseded' && prior.status !== 'draft') {
                    await this.assessmentRepo.save({
                        ...prior,
                        status: 'superseded',
                        supersededByAssessmentId: assessment.id,
                        activityHistory: [
                            ...prior.activityHistory,
                            {
                                id: randomUUID(),
                                action: 'superseded',
                                fromStatus: prior.status,
                                toStatus: 'superseded',
                                actorUserId: architectUserId,
                                actorRole: 'architect',
                                remarks: `Superseded by ${assessment.reportReference} revision #${assessment.revisionNumber}.`,
                                occurredAt: now,
                            },
                        ],
                    });
                }
            }
        }
        const updated = await this.assessmentRepo.save({
            ...assessment,
            status: nextStatus,
            submittedAt: now,
            submittedByUserId: architectUserId,
            activityHistory: [
                ...assessment.activityHistory,
                {
                    id: randomUUID(),
                    action: isResubmission ? 'resubmitted' : 'submitted',
                    fromStatus: 'draft',
                    toStatus: nextStatus,
                    actorUserId: architectUserId,
                    actorRole: 'architect',
                    remarks: `Report ${assessment.reportReference} rev ${assessment.revisionNumber} ${nextStatus} for authorized review.`,
                    occurredAt: now,
                },
            ],
            lastUpdatedByUserId: architectUserId,
        });
        // Sync any required specialist investigations to R01 progression holds
        await this.syncRequiredInvestigationsToCanonical(ctx, architectUserId, updated);
        const canonical = await this.canonicalAdapter.getCanonicalSiteAssessmentContext({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            architectPermissions: ctx.actorPermissions,
        });
        await Promise.all([
            this.auditPort.record({
                tenantId: ctx.tenantId,
                projectId: ctx.projectId,
                engagementId: ctx.engagementId,
                action: isResubmission ? 'site_assessment_resubmitted' : 'site_assessment_submitted',
                actorUserId: architectUserId,
                actorRole: 'architect',
                notes: `${updated.reportReference} rev ${updated.revisionNumber} ${nextStatus}. Recommendation: ${updated.feasibilityRecommendation}`,
                metadata: {
                    assessmentId: updated.id,
                    reportReference: updated.reportReference,
                    revisionNumber: updated.revisionNumber,
                },
                occurredAt: now,
            }),
            this.notificationPort.notify({
                recipientUserId: ctx.customerUserId,
                recipientRole: 'client',
                type: isResubmission ? 'SITE_ASSESSMENT_RESUBMITTED' : 'SITE_ASSESSMENT_SUBMITTED',
                title: `Site assessment report ${nextStatus}: ${ctx.projectName}`,
                message: `${ctx.architectName} ${nextStatus} Site Assessment Report ${updated.reportReference} (Rev #${updated.revisionNumber}). Feasibility recommendation: ${updated.feasibilityRecommendation?.replaceAll('_', ' ')}.`,
                metadata: {
                    assessmentId: updated.id,
                    reportReference: updated.reportReference,
                    revisionNumber: updated.revisionNumber,
                    projectId: ctx.projectId,
                },
            }),
            ...(canonical?.feasibility.reviewerId
                ? [
                    this.notificationPort.notify({
                        recipientUserId: canonical.feasibility.reviewerId,
                        recipientRole: 'architect',
                        type: isResubmission ? 'SITE_ASSESSMENT_RESUBMITTED' : 'SITE_ASSESSMENT_SUBMITTED',
                        title: `Site assessment ready for review: ${ctx.projectName}`,
                        message: `Report ${updated.reportReference} Rev #${updated.revisionNumber} was ${nextStatus} for authorized feasibility review.`,
                        metadata: {
                            assessmentId: updated.id,
                            projectId: ctx.projectId,
                        },
                    }),
                ]
                : []),
        ]);
        return updated;
    }
    async createRevisionFromAssessment(architectUserId, sourceAssessmentId) {
        const { assessment: source, ctx } = await this.requireAssessmentWithContext({
            actorUserId: architectUserId,
            assessmentId: sourceAssessmentId,
            requireActiveForMutation: true,
        });
        if (ctx.actorRole !== 'architect') {
            throw new ConsultationPlanningDomainError('Only the assigned architect can create a site assessment revision.', 403, 'FORBIDDEN_ROLE');
        }
        if (source.status === 'draft') {
            throw new ConsultationPlanningDomainError('The selected report is already an editable draft.', 409, 'ALREADY_DRAFT');
        }
        const existingRevisions = await this.assessmentRepo.listByReportReference(ctx.tenantId, ctx.projectId, source.reportReference);
        const existingDraft = existingRevisions.find((r) => r.status === 'draft');
        if (existingDraft) {
            throw new ConsultationPlanningDomainError(`A draft revision (Rev #${existingDraft.revisionNumber}) already exists for ${source.reportReference}.`, 409, 'DRAFT_REVISION_ALREADY_EXISTS', { existingDraftId: existingDraft.id });
        }
        const maxRev = existingRevisions.reduce((max, r) => (r.revisionNumber > max ? r.revisionNumber : max), source.revisionNumber);
        const nextRevisionNumber = maxRev + 1;
        const canonical = await this.canonicalAdapter.getCanonicalSiteAssessmentContext({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            architectPermissions: ctx.actorPermissions,
        });
        const now = new Date();
        const created = await this.assessmentRepo.create({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            customerProjectId: source.customerProjectId,
            engagementId: ctx.engagementId,
            siteVisitId: source.siteVisitId,
            siteVisitReference: source.siteVisitReference,
            siteVisitDate: source.siteVisitDate,
            siteVisitTimeSlot: source.siteVisitTimeSlot,
            assignedAssessorName: source.assignedAssessorName,
            customerUserId: ctx.customerUserId,
            customerName: ctx.customerName,
            architectUserId: ctx.architectUserId,
            architectName: ctx.architectName,
            reportReference: source.reportReference,
            revisionNumber: nextRevisionNumber,
            parentAssessmentId: source.id,
            associatedRequirementsVersion: canonical?.requirementsVersion ?? source.associatedRequirementsVersion,
            status: 'draft',
            projectSnapshot: canonical
                ? {
                    projectName: canonical.projectName,
                    customerName: ctx.customerName,
                    propertyAddress: canonical.formattedAddress,
                    propertyType: canonical.propertyType,
                    intendedUse: canonical.intendedUse,
                    requirementsVersion: canonical.requirementsVersion,
                    customerPlotShape: canonical.customerPlot.plotShape,
                    customerPlotLength: canonical.customerPlot.plotLength,
                    customerPlotWidth: canonical.customerPlot.plotWidth,
                    customerDimensionUnit: canonical.customerPlot.dimensionUnit,
                    customerTotalPlotArea: canonical.customerPlot.totalPlotArea,
                    customerAreaUnit: canonical.customerPlot.areaUnit,
                    customerPlotSizeSqFt: canonical.customerPlot.plotSizeSqFt,
                }
                : source.projectSnapshot,
            surveyedMeasurements: { ...source.surveyedMeasurements },
            measurementDiscrepancies: source.measurementDiscrepancies.map((d) => ({ ...d })),
            manualDiscrepancyNotes: source.manualDiscrepancyNotes,
            observations: {
                ...source.observations,
                identifiedConstraints: source.observations.identifiedConstraints
                    ? [...source.observations.identifiedConstraints]
                    : [],
            },
            missingInformationRequests: source.missingInformationRequests.map((m) => ({ ...m })),
            specialistInvestigations: source.specialistInvestigations.map((s) => ({ ...s })),
            assessmentSummary: source.assessmentSummary,
            identifiedRisks: source.identifiedRisks.map((r) => ({ ...r })),
            recommendedActions: [...source.recommendedActions],
            feasibilityRecommendation: source.feasibilityRecommendation,
            applicableConditions: [...source.applicableConditions],
            supportingDocuments: source.supportingDocuments.map((d) => ({ ...d })),
            requirementsRevisionRequestId: source.requirementsRevisionRequestId,
            activityHistory: [
                {
                    id: randomUUID(),
                    action: 'revision_draft_created',
                    toStatus: 'draft',
                    actorUserId: architectUserId,
                    actorRole: 'architect',
                    remarks: `Created correction/revision draft #${nextRevisionNumber} from Rev #${source.revisionNumber} without overwriting prior submission.`,
                    occurredAt: now,
                },
            ],
            createdByUserId: architectUserId,
            lastUpdatedByUserId: architectUserId,
        });
        await this.auditPort.record({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            engagementId: ctx.engagementId,
            action: 'site_assessment_revision_created',
            actorUserId: architectUserId,
            actorRole: 'architect',
            notes: `Created ${created.reportReference} Rev #${created.revisionNumber} from Rev #${source.revisionNumber}`,
            metadata: {
                assessmentId: created.id,
                parentAssessmentId: source.id,
                revisionNumber: created.revisionNumber,
            },
            occurredAt: now,
        });
        return created;
    }
    // =========================================================================
    // D & E. Authorized Review, Revision Routing & Report Download (Items 22-35)
    // =========================================================================
    async reviewSiteAssessmentReport(reviewerUserId, assessmentId, input) {
        const { assessment, ctx } = await this.requireAssessmentWithContext({
            actorUserId: reviewerUserId,
            assessmentId,
            requireActiveForMutation: false,
            allowFeasibilityReviewer: true,
        });
        if (ctx.actorRole === 'client') {
            throw new ConsultationPlanningDomainError('Forbidden: customers cannot review or accept site assessment reports.', 403, 'FORBIDDEN_ROLE');
        }
        if (assessment.architectUserId === reviewerUserId) {
            throw new ConsultationPlanningDomainError('Forbidden: an architect cannot review or accept their own site assessment report.', 403, 'SELF_REVIEW_FORBIDDEN');
        }
        const canonical = await this.canonicalAdapter.getCanonicalSiteAssessmentContext({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            architectPermissions: ctx.actorPermissions,
        });
        if (ctx.actorRole === 'architect' && canonical?.feasibility.reviewerId !== reviewerUserId) {
            throw new ConsultationPlanningDomainError('Forbidden: only an administrator or assigned independent feasibility reviewer can review site assessment reports.', 403, 'FORBIDDEN_REVIEWER');
        }
        if (!['submitted', 'resubmitted', 'under_review'].includes(assessment.status)) {
            throw new ConsultationPlanningDomainError(`Cannot review a site assessment report in "${assessment.status}" status.`, 409, 'INVALID_STATE_TRANSITION');
        }
        const remarks = (input.remarks || '').trim();
        if (input.decision === 'revision_required' && remarks.length < 5) {
            throw new ConsultationPlanningDomainError('Reviewer remarks (at least 5 characters) are required when requesting revisions.', 400, 'REVIEWER_REMARKS_REQUIRED');
        }
        const reviewerAcc = await this.projectContext.resolveUserAccount(reviewerUserId);
        const now = new Date();
        const updated = await this.assessmentRepo.save({
            ...assessment,
            status: input.decision,
            reviewerUserId,
            reviewerName: reviewerAcc?.name || 'Authorized Reviewer',
            reviewerRemarks: remarks || assessment.reviewerRemarks,
            reviewedAt: now,
            ...(input.decision === 'accepted'
                ? { acceptedAt: now, acceptedByUserId: reviewerUserId }
                : {}),
            activityHistory: [
                ...assessment.activityHistory,
                {
                    id: randomUUID(),
                    action: `review_${input.decision}`,
                    fromStatus: assessment.status,
                    toStatus: input.decision,
                    actorUserId: reviewerUserId,
                    actorRole: ctx.actorRole,
                    remarks: remarks || `Report marked ${input.decision}.`,
                    occurredAt: now,
                },
            ],
            lastUpdatedByUserId: reviewerUserId,
        });
        // Note: Accepting the site assessment report does NOT auto-approve R01 feasibilityStatus!
        const auditAction = input.decision === 'accepted'
            ? 'site_assessment_accepted'
            : input.decision === 'revision_required'
                ? 'site_assessment_revision_required'
                : 'site_assessment_review_started';
        await Promise.all([
            this.auditPort.record({
                tenantId: ctx.tenantId,
                projectId: ctx.projectId,
                engagementId: ctx.engagementId,
                action: auditAction,
                actorUserId: reviewerUserId,
                actorRole: ctx.actorRole,
                reason: remarks || undefined,
                notes: `${updated.reportReference} Rev #${updated.revisionNumber} marked ${input.decision}`,
                metadata: { assessmentId: updated.id, decision: input.decision },
                occurredAt: now,
            }),
            this.notificationPort.notify({
                recipientUserId: ctx.architectUserId,
                recipientRole: 'architect',
                type: input.decision === 'accepted'
                    ? 'SITE_ASSESSMENT_ACCEPTED'
                    : 'SITE_ASSESSMENT_REVISION_REQUIRED',
                title: `Site assessment ${input.decision.replaceAll('_', ' ')}: ${ctx.projectName}`,
                message: `${updated.reportReference} Rev #${updated.revisionNumber} was marked ${input.decision.replaceAll('_', ' ')}.${remarks ? ` Remarks: ${remarks}` : ''}`,
                metadata: { assessmentId: updated.id, projectId: ctx.projectId },
            }),
            ...(input.decision !== 'under_review'
                ? [
                    this.notificationPort.notify({
                        recipientUserId: ctx.customerUserId,
                        recipientRole: 'client',
                        type: input.decision === 'accepted'
                            ? 'SITE_ASSESSMENT_ACCEPTED'
                            : 'SITE_ASSESSMENT_REVISION_REQUIRED',
                        title: `Site assessment review update: ${ctx.projectName}`,
                        message: `${updated.reportReference} Rev #${updated.revisionNumber} review status: ${input.decision.replaceAll('_', ' ')}.`,
                        metadata: { assessmentId: updated.id, projectId: ctx.projectId },
                    }),
                ]
                : []),
        ]);
        return updated;
    }
    async routeRequirementsRevisionFromAssessment(architectUserId, assessmentId, input) {
        const { assessment, ctx } = await this.requireAssessmentWithContext({
            actorUserId: architectUserId,
            assessmentId,
            requireActiveForMutation: true,
        });
        if (ctx.actorRole !== 'architect') {
            throw new ConsultationPlanningDomainError('Only the assigned architect can route site assessment scope/measurement revisions.', 403, 'FORBIDDEN_ROLE');
        }
        const routed = await this.canonicalAdapter.routeRequirementsRevision({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            architectUserId,
            assessmentId: assessment.id,
            reportReference: assessment.reportReference,
            summary: input.summary,
            reason: input.reason,
            impact: input.impact,
            proposedChanges: input.proposedChanges,
        });
        const now = new Date();
        const updated = await this.assessmentRepo.save({
            ...assessment,
            requirementsRevisionRequestId: routed.requestId,
            activityHistory: [
                ...assessment.activityHistory,
                {
                    id: randomUUID(),
                    action: 'requirements_revision_routed',
                    actorUserId: architectUserId,
                    actorRole: 'architect',
                    remarks: `Routed to R01 revision workflow (${routed.requestId}): ${input.summary}`,
                    occurredAt: now,
                },
            ],
            lastUpdatedByUserId: architectUserId,
        });
        await this.auditPort.record({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            engagementId: ctx.engagementId,
            action: 'site_assessment_requirements_revision_routed',
            actorUserId: architectUserId,
            actorRole: 'architect',
            notes: `Routed scope/measurement revision ${routed.requestId} to R01 without mutating requirements v${routed.currentRequirementsVersion}`,
            metadata: { assessmentId: updated.id, revisionRequestId: routed.requestId },
            occurredAt: now,
        });
        return { assessment: updated, revisionReferral: routed };
    }
    async getSiteAssessmentDetail(actorUserId, assessmentId) {
        const { assessment, ctx } = await this.requireAssessmentWithContext({
            actorUserId,
            assessmentId,
            requireActiveForMutation: false,
            allowFeasibilityReviewer: true,
        });
        if (ctx.actorRole === 'client' && assessment.status === 'draft') {
            throw new ConsultationPlanningDomainError('Forbidden: draft site assessment reports are not yet published for customer review.', 403, 'FORBIDDEN_DRAFT_ACCESS');
        }
        const [canonical, revisions, auditHistory] = await Promise.all([
            this.canonicalAdapter.getCanonicalSiteAssessmentContext({
                tenantId: ctx.tenantId,
                projectId: ctx.projectId,
                architectPermissions: ctx.actorPermissions,
            }),
            this.assessmentRepo.listByReportReference(ctx.tenantId, ctx.projectId, assessment.reportReference),
            this.auditPort.listBySiteAssessment
                ? this.auditPort.listBySiteAssessment(ctx.tenantId, ctx.projectId, assessment.id)
                : Promise.resolve([]),
        ]);
        const readiness = await this.buildReadiness(canonical, ctx);
        const feasibility = canonical?.feasibility || {
            status: 'not_reviewed',
            submissionStatus: 'draft',
            isCurrentVersionReviewed: false,
            conditions: [],
            history: [],
        };
        const visibleRevisions = ctx.actorRole === 'client'
            ? revisions.filter((r) => r.status !== 'draft').map(sanitizeAssessmentForCustomer)
            : revisions;
        return {
            assessment: ctx.actorRole === 'client'
                ? sanitizeAssessmentForCustomer(assessment)
                : assessment,
            revisions: visibleRevisions,
            feasibility,
            readiness,
            engagementStatus: ctx.engagementStatus,
            currentRequirementsVersion: canonical?.requirementsVersion ?? ctx.currentRequirementsVersion,
            auditHistory,
        };
    }
    async generateDownloadableReport(actorUserId, assessmentId, format = 'pdf') {
        const detail = await this.getSiteAssessmentDetail(actorUserId, assessmentId);
        const a = detail.assessment;
        // Only allow downloadable report from persisted assessments; draft download allowed for architect/admin only (customer already blocked above)
        const baseName = `${a.reportReference}_rev${a.revisionNumber}`.replace(/[^a-zA-Z0-9_-]/g, '_');
        if (format === 'json') {
            const payload = {
                generatedAt: new Date().toISOString(),
                reportReference: a.reportReference,
                revisionNumber: a.revisionNumber,
                status: a.status,
                project: a.projectSnapshot,
                siteVisit: {
                    siteVisitId: a.siteVisitId,
                    siteVisitReference: a.siteVisitReference,
                    siteVisitDate: a.siteVisitDate,
                    siteVisitTimeSlot: a.siteVisitTimeSlot,
                    assignedAssessorName: a.assignedAssessorName,
                },
                author: {
                    architectUserId: a.architectUserId,
                    architectName: a.architectName,
                },
                timestamps: {
                    createdAt: a.createdAt,
                    submittedAt: a.submittedAt,
                    reviewedAt: a.reviewedAt,
                    acceptedAt: a.acceptedAt,
                },
                surveyedMeasurements: a.surveyedMeasurements,
                measurementDiscrepancies: a.measurementDiscrepancies,
                manualDiscrepancyNotes: a.manualDiscrepancyNotes,
                observations: a.observations,
                missingInformationRequests: a.missingInformationRequests,
                specialistInvestigations: a.specialistInvestigations,
                assessmentSummary: a.assessmentSummary,
                identifiedRisks: a.identifiedRisks,
                recommendedActions: a.recommendedActions,
                feasibilityRecommendation: a.feasibilityRecommendation,
                applicableConditions: a.applicableConditions,
                reviewerRemarks: a.reviewerRemarks,
                authorizedFeasibilityDecision: detail.feasibility,
                progressionReadiness: detail.readiness,
            };
            return {
                fileName: `${baseName}.json`,
                mimeType: 'application/json; charset=utf-8',
                buffer: Buffer.from(JSON.stringify(payload, null, 2), 'utf8'),
            };
        }
        if (format === 'txt') {
            const textLines = buildStructuredSiteAssessmentReportText({
                assessment: a,
                feasibility: detail.feasibility,
                readiness: detail.readiness,
            });
            return {
                fileName: `${baseName}.txt`,
                mimeType: 'text/plain; charset=utf-8',
                buffer: Buffer.from(textLines.join('\n'), 'utf8'),
            };
        }
        const pdfBuffer = generateSiteAssessmentPdfBuffer({
            assessment: a,
            feasibility: detail.feasibility,
            readiness: detail.readiness,
        });
        return {
            fileName: `${baseName}.pdf`,
            mimeType: 'application/pdf',
            buffer: pdfBuffer,
        };
    }
    async getProjectProgressionReadiness(actorUserId, projectIdOrCanonicalId) {
        const ctx = await this.projectContext.resolveProjectContext({
            actorUserId,
            projectIdOrCanonicalId,
            requireActiveForMutation: false,
            allowFeasibilityReviewer: true,
        });
        const canonical = await this.canonicalAdapter.getCanonicalSiteAssessmentContext({
            tenantId: ctx.tenantId,
            projectId: ctx.projectId,
            architectPermissions: ctx.actorPermissions,
        });
        return this.buildReadiness(canonical, ctx);
    }
    async assertDesignProgressionAllowed(actorUserId, projectIdOrCanonicalId) {
        const readiness = await this.getProjectProgressionReadiness(actorUserId, projectIdOrCanonicalId);
        if (!readiness.canProceedToArchitecturalDesign) {
            throw new ConsultationPlanningDomainError(`Architectural design progression is blocked: ${readiness.unresolvedBlockers.map((b) => b.message).join(' ')}`, 409, 'PROJECT_PROGRESSION_BLOCKED', { blockers: readiness.unresolvedBlockers, readiness });
        }
        return readiness;
    }
    async recordTamperAttempt(input) {
        try {
            if (input.projectId) {
                const ctx = await this.projectContext.resolveProjectContext({
                    actorUserId: input.actorUserId,
                    projectIdOrCanonicalId: input.projectId,
                    requireActiveForMutation: false,
                });
                await this.auditPort.record({
                    tenantId: ctx.tenantId,
                    projectId: ctx.projectId,
                    engagementId: ctx.engagementId,
                    action: 'site_assessment_tamper_blocked',
                    actorUserId: input.actorUserId,
                    actorRole: input.actorRole,
                    reason: `Protected fields rejected: ${input.attemptedFields.join(', ')}`,
                    metadata: {
                        assessmentId: input.assessmentId,
                        attemptedFields: input.attemptedFields,
                    },
                    occurredAt: new Date(),
                });
            }
        }
        catch {
            // Ignore context lookup errors during tamper audit
        }
    }
}

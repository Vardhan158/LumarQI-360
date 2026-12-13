import type {
  CustomerVisibleSiteAssessmentView,
  ProjectProgressionReadinessView,
  SiteAssessmentEntity,
  SiteAssessmentFeasibilityContext,
} from '../domain/siteAssessmentTypes.js';

function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLine(text: string, maxChars = 90): string[] {
  const cleaned = String(text || '').replace(/\r\n/g, '\n');
  const paragraphs = cleaned.split('\n');
  const result: string[] = [];
  for (const para of paragraphs) {
    const trimmed = para.trimEnd();
    if (!trimmed) {
      result.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current += ` ${word}`;
      } else {
        result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

function buildSimpleMultiPagePdf(lines: string[]): Buffer {
  const linesPerPage = 48;
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += linesPerPage) {
    pages.push(lines.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push(['Site Assessment Report']);

  const objects: string[] = [];
  // Object 1: Catalog
  // Object 2: Pages
  // Object 3: Helvetica font
  // Pages start at object 4 (content + page pairs)
  const fontObjId = 3;
  const pageObjIds: number[] = [];

  for (let p = 0; p < pages.length; p++) {
    const pageLines = pages[p];
    const contentObjId = 4 + p * 2;
    const pageObjId = 5 + p * 2;
    pageObjIds.push(pageObjId);

    const streamCommands: string[] = [
      'BT',
      '/F1 10 Tf',
      '14 TL',
      '46 760 Td',
    ];
    for (let idx = 0; idx < pageLines.length; idx++) {
      const line = escapePdfText(pageLines[idx]);
      if (idx === 0) {
        streamCommands.push(`(${line}) Tj`);
      } else {
        streamCommands.push('T*');
        streamCommands.push(`(${line}) Tj`);
      }
    }
    streamCommands.push('ET');
    const streamStr = streamCommands.join('\n');
    const streamLen = Buffer.byteLength(streamStr, 'utf8');

    objects[contentObjId] =
      `${contentObjId} 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamStr}\nendstream\nendobj\n`;
    objects[pageObjId] =
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`;
  }

  objects[1] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`;
  objects[3] =
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n';

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = Buffer.byteLength(pdf, 'utf8');
    pdf += objects[id];
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length}\n`;
  pdf += '0000000000 65535 f \n';
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

export function buildStructuredSiteAssessmentReportText(input: {
  assessment: SiteAssessmentEntity | CustomerVisibleSiteAssessmentView;
  feasibility: SiteAssessmentFeasibilityContext;
  readiness: ProjectProgressionReadinessView;
}): string[] {
  const { assessment: a, feasibility, readiness } = input;
  const snap = a.projectSnapshot;
  const surv = a.surveyedMeasurements || {};
  const obs = a.observations || {};

  const lines: string[] = [];
  const addSection = (title: string) => {
    lines.push('');
    lines.push(`=== ${title} ===`);
  };
  const addKV = (label: string, val?: unknown) => {
    const rendered =
      val === undefined || val === null || val === '' ? 'Not recorded' : String(val);
    lines.push(...wrapLine(`${label}: ${rendered}`));
  };

  lines.push('LUMARQI SITE ASSESSMENT & SURVEY REPORT');
  addKV('Report Reference', `${a.reportReference} (Revision #${a.revisionNumber})`);
  addKV('Report Status', a.status.toUpperCase());
  addKV('Author (Architect)', `${a.architectName || a.architectUserId}`);
  addKV('Created At', a.createdAt ? new Date(a.createdAt).toISOString() : undefined);
  addKV('Submitted At', a.submittedAt ? new Date(a.submittedAt).toISOString() : undefined);
  addKV('Reviewed At', a.reviewedAt ? new Date(a.reviewedAt).toISOString() : undefined);

  addSection('1. CANONICAL PROJECT INFORMATION (READ-ONLY)');
  addKV('Canonical Project ID', a.customerProjectId);
  addKV('Project Name', snap.projectName);
  addKV('Customer Name', snap.customerName);
  addKV('Property Address', snap.propertyAddress);
  addKV('Property Type / Intended Use', `${snap.propertyType} / ${snap.intendedUse}`);
  addKV('Associated Requirements Version', `v${a.associatedRequirementsVersion}`);
  addKV(
    'Customer-Provided Plot',
    `${snap.customerPlotShape || 'N/A'} | ${snap.customerPlotLength ?? '-'} x ${snap.customerPlotWidth ?? '-'} ${snap.customerDimensionUnit || ''} | Area: ${snap.customerTotalPlotArea ?? '-'} ${snap.customerAreaUnit || ''}`
  );

  addSection('2. SITE VISIT INFORMATION');
  addKV('Site Visit Reference', a.siteVisitReference || a.siteVisitId);
  addKV('Visit Date & Slot', `${a.siteVisitDate || '-'} ${a.siteVisitTimeSlot || ''}`.trim());
  addKV('Assigned Assessor', a.assignedAssessorName || a.architectName);

  addSection('3. ACTUAL SURVEY MEASUREMENTS & DISCREPANCIES');
  addKV('Surveyed Plot Shape', surv.plotShape);
  addKV(
    'Surveyed Dimensions',
    `${surv.surveyedLength ?? '-'} x ${surv.surveyedWidth ?? '-'} ${surv.dimensionUnit || ''}`.trim()
  );
  addKV(
    'Surveyed Area',
    `${surv.surveyedArea ?? '-'} ${surv.areaUnit || ''} (${surv.normalizedAreaSqFt ? `${surv.normalizedAreaSqFt.toFixed(2)} sq ft` : 'N/A'})`
  );
  addKV('Measurement Source', surv.measurementSource);
  addKV('Measurement Notes', surv.measurementNotes);
  if (a.measurementDiscrepancies.length > 0) {
    for (const d of a.measurementDiscrepancies) {
      addKV(
        `Discrepancy [${d.field}] (${d.severity})`,
        `Customer="${d.customerValue}" vs Surveyed="${d.surveyedValue}"${d.variancePercent !== undefined ? ` (${d.variancePercent.toFixed(2)}% diff)` : ''}${d.note ? ` - ${d.note}` : ''}`
      );
    }
  } else {
    addKV('Measurement Discrepancies', 'None recorded');
  }
  addKV('Manual Discrepancy Notes', a.manualDiscrepancyNotes);

  addSection('4. SITE OBSERVATIONS & CONSTRAINTS');
  addKV('Existing Structures', obs.existingStructures);
  addKV('Road Access', obs.roadAccess);
  addKV('Site Accessibility', obs.siteAccessibility);
  addKV('Water Availability', obs.waterAvailability);
  addKV('Electricity Availability', obs.electricityAvailability);
  addKV('Drainage Conditions', obs.drainageConditions);
  addKV('Terrain Conditions', obs.terrainConditions);
  addKV('Environmental Conditions', obs.environmentalConditions);
  addKV('Surrounding Conditions', obs.surroundingConditions);
  addKV(
    'Identified Constraints',
    obs.identifiedConstraints?.length ? obs.identifiedConstraints.join('; ') : 'None recorded'
  );
  addKV('Additional Observations', obs.additionalObservations);

  addSection('5. ASSESSMENT OUTCOME, RISKS & RECOMMENDATIONS');
  addKV('Assessment Summary', a.assessmentSummary);
  addKV('Architect Feasibility Recommendation', a.feasibilityRecommendation);
  addKV(
    'Applicable Conditions',
    a.applicableConditions.length ? a.applicableConditions.join('; ') : 'None'
  );
  addKV(
    'Recommended Actions',
    a.recommendedActions.length ? a.recommendedActions.join('; ') : 'None'
  );
  if (a.identifiedRisks.length > 0) {
    for (const r of a.identifiedRisks) {
      addKV(`Risk [${r.severity}] ${r.title}`, `${r.description} -> Action: ${r.recommendedAction}`);
    }
  } else {
    addKV('Identified Risks', 'None recorded');
  }

  addSection('6. MISSING INFORMATION & SPECIALIST INVESTIGATIONS');
  if (a.missingInformationRequests.length > 0) {
    for (const m of a.missingInformationRequests) {
      addKV(`Missing Info [${m.status}]`, `${m.title} (${m.requestedFrom}) - ${m.description}`);
    }
  } else {
    addKV('Missing Information Requests', 'None');
  }
  if (a.specialistInvestigations.length > 0) {
    for (const s of a.specialistInvestigations) {
      addKV(
        `Specialist [${s.discipline} / ${s.status}]`,
        `${s.title} (Blocks progression: ${s.requiredBeforeProgression ? 'Yes' : 'No'}) - ${s.reason}`
      );
    }
  } else {
    addKV('Specialist Investigations', 'None');
  }

  addSection('7. AUTHORIZED FEASIBILITY DECISION & PROGRESSION STATUS (R01)');
  addKV('Authorized Feasibility Status', feasibility.status);
  addKV('Feasibility Remarks', feasibility.remarks);
  addKV('Reviewer Remarks on Report', a.reviewerRemarks);
  addKV(
    'Design Progression Enabled',
    readiness.canProceedToArchitecturalDesign ? 'YES' : 'BLOCKED'
  );
  if (readiness.unresolvedBlockers.length > 0) {
    for (const b of readiness.unresolvedBlockers) {
      addKV('Progression Blocker', b.message);
    }
  }

  return lines;
}

export function generateSiteAssessmentPdfBuffer(input: {
  assessment: SiteAssessmentEntity | CustomerVisibleSiteAssessmentView;
  feasibility: SiteAssessmentFeasibilityContext;
  readiness: ProjectProgressionReadinessView;
}): Buffer {
  const lines = buildStructuredSiteAssessmentReportText(input);
  return buildSimpleMultiPagePdf(lines);
}

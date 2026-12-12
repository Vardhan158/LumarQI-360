const ACTIVE_STATUSES = new Set(['pending', 'in_progress', 'blocked', 'completed', 'cancelled']);

function hasRequiredCertification(milestone, inspections = []) {
  if (!milestone.requiresQualityCertification) return true;
  return inspections.some((inspection) => inspection &&
    inspection.status === 'passed' &&
    Boolean(inspection.certifiedAt) &&
    (inspection.milestoneId === milestone.id || inspection.id === milestone.qualityCertificationId)
  );
}

function clampPercent(value, max = 99) {
  if (value === null || value === undefined || value === '') return null;
  const percent = Number(value);
  if (!Number.isFinite(percent)) return null;
  return Math.max(0, Math.min(max, percent));
}

export function getProjectMilestoneRecords(project) {
  const milestones = Array.isArray(project?.milestones) ? project.milestones.filter((milestone) => milestone && typeof milestone === 'object') : [];
  const inspections = Array.isArray(project?.inspections) ? project.inspections.filter(Boolean) : [];

  return milestones.map((milestone) => {
    const status = ACTIVE_STATUSES.has(milestone.status) ? milestone.status : null;
    const certified = hasRequiredCertification(milestone, inspections);
    if (status === null) return { ...milestone, status: null, progressPercent: null, qualityCertificationSatisfied: certified };
    if (status === 'cancelled') return { ...milestone, progressPercent: 0, qualityCertificationSatisfied: certified };
    if (status === 'completed' && !certified) {
      return { ...milestone, status: 'blocked', progressPercent: clampPercent(milestone.progressPercent), qualityCertificationSatisfied: false };
    }
    if (status === 'completed') return { ...milestone, progressPercent: 100, qualityCertificationSatisfied: true };
    if (status === 'pending') return { ...milestone, progressPercent: 0, qualityCertificationSatisfied: certified };
    return { ...milestone, progressPercent: clampPercent(milestone.progressPercent), qualityCertificationSatisfied: certified };
  });
}

// Equal-weight progress: average each saved milestone's effective completion percentage.
export function getProjectMilestoneProgress(project) {
  const milestones = getProjectMilestoneRecords(project)
    .filter((milestone) => milestone.status && milestone.status !== 'cancelled' && Number.isFinite(milestone.progressPercent));
  if (milestones.length === 0) return null;
  return Math.round(milestones.reduce((sum, milestone) => sum + milestone.progressPercent, 0) / milestones.length);
}

function asDate(value) {
  if (!value || typeof value !== 'string') return null;
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function getUpcomingProjectActivities(projects, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const activities = [];

  for (const project of Array.isArray(projects) ? projects.filter(Boolean) : []) {
    if (['cancelled', 'canceled', 'on_hold', 'on-hold', 'on hold'].includes(String(project.status || '').toLowerCase())) continue;
    for (const [index, milestone] of getProjectMilestoneRecords(project).entries()) {
      if (!milestone.status) continue;
      if (milestone.status === 'completed' || milestone.status === 'cancelled') continue;
      const originalDate = asDate(milestone.dueDate);
      const revisedDate = asDate(milestone.revisedDueDate);
      const scheduledDate = revisedDate || originalDate;
      if (!scheduledDate) continue;

      const isOverdue = scheduledDate < today;
      const isDelayed = !isOverdue && Boolean(milestone.delayReason || (revisedDate && originalDate && revisedDate > originalDate));
      activities.push({
        id: `${project._id || 'project'}:${milestone.id || index}`,
        projectId: project._id,
        projectName: project.name || 'Project name unavailable',
        title: milestone.title || 'Milestone details unavailable',
        status: milestone.status,
        dueDate: milestone.dueDate,
        revisedDueDate: milestone.revisedDueDate,
        scheduledDate,
        delayReason: milestone.delayReason,
        isOverdue,
        isDelayed,
      });
    }
  }

  return activities.sort((a, b) => a.scheduledDate - b.scheduledDate);
}

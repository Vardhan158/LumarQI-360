const PENDING_OWNERSHIP_STATUSES = new Set(['pending', 'pending review', 'pending verification']);

export function getOwnershipVerificationState(project) {
  const ownershipStatus = String(project?.ownershipVerificationStatus || '').trim().toLowerCase();
  const ownershipBlocker = Array.isArray(project?.progressionBlockers)
    ? project.progressionBlockers.find((blocker) => blocker?.id === 'ownership_evidence')
    : null;
  const ownershipDocuments = Array.isArray(project?.ownershipDocuments)
    ? project.ownershipDocuments.filter((document) => !document?.coOwnerId && document?.verificationStatus !== 'Superseded')
    : [];
  const documentStatuses = ownershipDocuments.map((document) => String(document?.verificationStatus || '').trim().toLowerCase());
  const blockerMessage = String(ownershipBlocker?.message || '');
  const isPending = PENDING_OWNERSHIP_STATUSES.has(ownershipStatus)
    || documentStatuses.some((status) => PENDING_OWNERSHIP_STATUSES.has(status))
    || /awaiting authorized reviewer verification/i.test(blockerMessage);
  const isVerified = !isPending && (ownershipStatus
    ? ownershipStatus === 'verified'
    : project?.titleEvidenceVerified === true);

  return {
    blocker: ownershipBlocker,
    documents: ownershipDocuments,
    isPending,
    isVerified,
    isBlocked: Boolean(ownershipBlocker) || !isVerified,
    label: isPending
      ? 'Blocked · Ownership Verification Pending'
      : ownershipStatus === 'rejected' || documentStatuses.includes('rejected')
        ? 'Blocked · Ownership Evidence Rejected'
        : 'Blocked · Ownership Evidence Required',
  };
}

export function getReadableWorkflowStatus(value, fallback = 'Not provided') {
  if (typeof value !== 'string' || !value.trim()) return fallback;
  return value.trim().replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

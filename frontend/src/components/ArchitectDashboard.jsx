import { useCallback, useEffect, useRef, useState } from 'react';
import { onboardingService } from '../services/onboardingService';
import { Button } from './Button';
import { Card } from './Card';

const CREDENTIAL_STATUS_META = {
  draft: { label: 'Draft', pillClass: 'pill-slate' },
  pending_verification: { label: 'Pending Verification', pillClass: 'pill-amber' },
  under_review: { label: 'Under Review', pillClass: 'pill-blue' },
  verified: { label: 'Verified', pillClass: 'pill-green' },
  rejected: { label: 'Rejected', pillClass: 'pill-red' },
  expired: { label: 'Expired', pillClass: 'pill-red' },
};

const ACCOUNT_STATUS_META = {
  pending_verification: { label: 'Pending Verification', pillClass: 'pill-amber' },
  active: { label: 'Active', pillClass: 'pill-green' },
  suspended: { label: 'Suspended', pillClass: 'pill-red' },
  deactivated: { label: 'Deactivated', pillClass: 'pill-slate' },
};

const ACTIVITY_LABELS = {
  profile_saved: 'Profile updated',
  document_uploaded: 'Credential document uploaded',
  document_deleted: 'Credential document removed',
  submitted_for_verification: 'Submitted for credential verification',
  resubmitted_for_verification: 'Resubmitted credentials for verification',
  review_started: 'Administrator started review',
  approved: 'Credentials approved',
  rejected: 'Credentials rejected',
  expired: 'Credentials marked expired',
  expiry_reminder_issued: 'Renewal reminder issued',
  tamper_attempt_blocked: 'Unauthorized status change blocked',
  engagement_blocked: 'Project engagement blocked (ineligible)',
  engagement_accepted: 'Project engagement accepted',
  policy_updated: 'Eligibility policy updated',
};

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function ArchitectDashboard({
  onNavigateToOnboardingTab,
  onNavigateToAccount,
  onNavigateToSection,
}) {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const initialRequest = useRef(null);
  useEffect(() => {
    let active = true;
    // Share the pending load across React Strict Mode's effect replay.
    initialRequest.current ??= onboardingService.getArchitectDashboard().finally(() => {
      initialRequest.current = null;
    });
    initialRequest.current
      .then((res) => {
        if (active) {
          setDashboard(res);
          setErrorMsg('');
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err.message || 'Failed to load architect dashboard.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshDashboard = useCallback(async () => {
    setRefreshing(true);
    setErrorMsg('');
    try {
      const res = await onboardingService.getArchitectDashboard();
      setDashboard(res);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to refresh architect dashboard.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handleMarkNotificationRead = async (notificationId) => {
    setActionMsg('');
    setErrorMsg('');
    try {
      await onboardingService.markNotificationRead(notificationId);
      setActionMsg('Notification marked as read.');
      await refreshDashboard();
    } catch (err) {
      setErrorMsg(err.message || 'Could not mark notification as read.');
    }
  };

  if (loading) {
    return (
      <Card className="dashboard-card" title="Architect Workspace Dashboard">
        <div className="loading-inline" data-testid="dashboard-loading">
          <div className="loader-spinner small"></div>
          <span>Loading your live dashboard metrics, credential status, and notifications...</span>
        </div>
      </Card>
    );
  }

  if (!dashboard && errorMsg) {
    return (
      <Card className="dashboard-card" title="Architect Workspace Dashboard">
        <div className="alert alert-danger" role="alert" data-testid="dashboard-error">
          <span>⚠️ {errorMsg}</span>
        </div>
        <Button type="button" variant="primary" onClick={refreshDashboard} loading={refreshing}>
          Retry Loading Dashboard
        </Button>
      </Card>
    );
  }

  if (!dashboard) return null;

  const {
    architect,
    credentialOverview,
    liveMetrics,
    pipelineMetrics,
    projectAccess,
    recentActivities,
    notifications,
    moduleDependencies,
    generatedAt,
  } = dashboard;

  const credMeta =
    CREDENTIAL_STATUS_META[credentialOverview.credentialStatus] || CREDENTIAL_STATUS_META.draft;
  const acctMeta = ACCOUNT_STATUS_META[architect.accountStatus] || ACCOUNT_STATUS_META.active;
  const isEligible = credentialOverview.eligibility?.eligible;

  return (
    <div className="workspace-stack" data-testid="architect-dashboard">
      {errorMsg && (
        <div className="alert alert-danger" role="alert">
          <span>⚠️ {errorMsg}</span>
        </div>
      )}
      {actionMsg && (
        <div className="alert alert-success" role="status">
          <span>✅ {actionMsg}</span>
        </div>
      )}

      {/* Professional Credential Verification & Expiry Status Banner */}
      <Card className="dashboard-card banner-status-card">
        <div className="overview-header">
          <div>
            <div className="eyebrow-label">Architect Command Center · Checkpoint 3</div>
            <h1 className="section-heading" data-testid="dashboard-architect-name">
              Welcome, {architect.name}
            </h1>
            <p className="muted-subtitle">
              {architect.email} · {architect.mobileNumber || 'No mobile registered'} · Last synced{' '}
              {formatDateTime(generatedAt)}
            </p>
          </div>

          <div className="badge-cluster">
            <div className="badge-block">
              <span className="badge-caption">Account Status</span>
              <span className={`status-pill ${acctMeta.pillClass}`} data-testid="dash-account-status">
                {acctMeta.label}
              </span>
            </div>
            <div className="badge-block">
              <span className="badge-caption">Credential Status</span>
              <span
                className={`status-pill ${credMeta.pillClass}`}
                data-testid="dash-credential-status"
              >
                {credMeta.label}
              </span>
            </div>
            <div className="badge-block">
              <span className="badge-caption">Engagement Eligibility</span>
              <span
                className={`status-pill ${isEligible ? 'pill-green' : 'pill-amber'}`}
                data-testid="dash-eligibility-status"
              >
                {isEligible ? 'Eligible' : 'Restricted'}
              </span>
            </div>
          </div>
        </div>

        <div className="completion-box">
          <div className="completion-header">
            <span>
              Profile Completion &amp; Credential Readiness (Revision #
              {credentialOverview.submittedRevisionNumber})
            </span>
            <strong data-testid="dash-completion-percentage">
              {credentialOverview.completionPercentage}%
            </strong>
          </div>
          <div className="progress-track" aria-label="Profile completion progress">
            <div
              className="progress-fill"
              style={{ width: `${credentialOverview.completionPercentage}%` }}
            ></div>
          </div>
          <div className="missing-sections-list">
            {credentialOverview.licenseApplicable ? (
              <span>
                License:{' '}
                <strong>{credentialOverview.licenseNumber || 'Not entered'}</strong> · Expiry:{' '}
                <strong>{credentialOverview.licenseExpiryDate || 'Not set'}</strong>
                {credentialOverview.expiry?.daysUntilExpiry !== null &&
                credentialOverview.expiry?.daysUntilExpiry !== undefined
                  ? ` (${credentialOverview.expiry.daysUntilExpiry} day(s) remaining)`
                  : ''}
              </span>
            ) : (
              <span>License marked as not applicable for this practice profile.</span>
            )}
          </div>
        </div>

        {/* Rejection Alert (Checkpoint 2 Integration) */}
        {credentialOverview.credentialStatus === 'rejected' && (
          <div className="alert alert-danger" data-testid="dash-rejection-alert">
            <div className="banner-alert-row">
              <div>
                <strong>Credential Verification Rejected</strong>
                {credentialOverview.reviewerName ? ` by ${credentialOverview.reviewerName}` : ''}:{' '}
                <span>{credentialOverview.rejectionReason}</span>
              </div>
              {onNavigateToOnboardingTab && (
                <Button
                  type="button"
                  size="small"
                  variant="primary"
                  onClick={() => onNavigateToOnboardingTab('profile')}
                >
                  Correct &amp; Resubmit
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Expiry & Renewal Alert (Checkpoint 2 Integration) */}
        {(credentialOverview.expiry?.isExpired ||
          credentialOverview.expiry?.renewalReminderActive) && (
          <div
            className={`alert ${
              credentialOverview.expiry.isExpired ? 'alert-danger' : 'alert-warning'
            }`}
            data-testid="dash-expiry-alert"
          >
            <div className="banner-alert-row">
              <div>
                <strong>
                  {credentialOverview.expiry.isExpired
                    ? 'Credentials Expired:'
                    : 'Renewal Reminder:'}
                </strong>{' '}
                <span>{credentialOverview.expiry.reminderMessage}</span>
              </div>
              {onNavigateToOnboardingTab && (
                <Button
                  type="button"
                  size="small"
                  variant="primary"
                  onClick={() => onNavigateToOnboardingTab('profile')}
                >
                  Update License &amp; Renew
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Eligibility Notice when not verified */}
        {!isEligible && credentialOverview.eligibility?.reasons?.length > 0 && (
          <div className="alert alert-info" data-testid="dash-eligibility-notice">
            <span>
              <strong>New Engagement Gate:</strong>{' '}
              {credentialOverview.eligibility.reasons.join(' ')}
            </span>
          </div>
        )}

        <div className="overview-actions">
          {onNavigateToSection && (
            <>
              <Button
                type="button"
                variant="primary"
                onClick={() => onNavigateToSection('project-requests')}
              >
                Project Requests
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => onNavigateToSection('my-projects')}
              >
                My Projects
              </Button>
            </>
          )}
          {onNavigateToOnboardingTab && (
            <>
              <Button
                type="button"
                variant={onNavigateToSection ? 'outline' : 'primary'}
                onClick={() => onNavigateToOnboardingTab('profile')}
              >
                Manage Professional Profile
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => onNavigateToOnboardingTab('documents')}
              >
                Credentials &amp; Documents ({liveMetrics.uploadedDocumentsCount})
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => onNavigateToOnboardingTab('engagement')}
              >
                Eligibility &amp; Audit History
              </Button>
            </>
          )}
          {onNavigateToAccount && (
            <Button type="button" variant="outline" onClick={onNavigateToAccount}>
              Account &amp; Security
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={refreshDashboard}
            loading={refreshing}
          >
            Refresh Dashboard
          </Button>
        </div>

        <p className="muted-note" style={{ marginTop: '12px' }}>
          {credentialOverview.statutoryDisclaimer}
        </p>
      </Card>

      {/* Live Implemented Metrics (Dynamic from MongoDB) */}
      <div>
        <div className="section-title-row">
          <div>
            <h2 className="subsection-heading">Active Platform &amp; Credential Summary</h2>
            <p className="muted-subtitle">
              Real-time metrics calculated dynamically from your MongoDB account, onboarding, and
              project membership records.
            </p>
          </div>
        </div>
        <div className="live-metrics-grid" data-testid="live-metrics-grid">
          <div className="metric-card">
            <div className="metric-card-top">
              <span className="metric-label">Profile Completion</span>
              <span className="status-pill pill-blue">Live</span>
            </div>
            <div className="metric-value" data-testid="metric-completion">
              {liveMetrics.profileCompletionPercentage}%
            </div>
            <p className="metric-subtext">
              Revision #{liveMetrics.submittedRevisionsCount} submitted
            </p>
            {onNavigateToOnboardingTab && (
              <button
                type="button"
                className="metric-nav-btn"
                onClick={() => onNavigateToOnboardingTab('profile')}
              >
                Open Profile &rarr;
              </button>
            )}
          </div>

          <div className="metric-card">
            <div className="metric-card-top">
              <span className="metric-label">Credential Documents</span>
              <span className="status-pill pill-blue">Live</span>
            </div>
            <div className="metric-value" data-testid="metric-documents">
              {liveMetrics.uploadedDocumentsCount}
            </div>
            <p className="metric-subtext">
              {liveMetrics.uploadedDocumentsCount === 0
                ? 'No documents uploaded yet'
                : 'Stored securely in document vault'}
            </p>
            {onNavigateToOnboardingTab && (
              <button
                type="button"
                className="metric-nav-btn"
                onClick={() => onNavigateToOnboardingTab('documents')}
              >
                Manage Documents &rarr;
              </button>
            )}
          </div>

          <div className="metric-card">
            <div className="metric-card-top">
              <span className="metric-label">Unread Notifications</span>
              <span className="status-pill pill-blue">Live</span>
            </div>
            <div className="metric-value" data-testid="metric-unread-notifications">
              {liveMetrics.unreadNotificationsCount}
            </div>
            <p className="metric-subtext">
              {liveMetrics.totalNotificationsCount} total notification(s)
            </p>
            {onNavigateToOnboardingTab && (
              <button
                type="button"
                className="metric-nav-btn"
                onClick={() => onNavigateToOnboardingTab('notifications')}
              >
                View Notifications &rarr;
              </button>
            )}
          </div>

          <div className="metric-card">
            <div className="metric-card-top">
              <span className="metric-label">Authorized Project Scopes</span>
              <span className="status-pill pill-blue">Live</span>
            </div>
            <div className="metric-value" data-testid="metric-authorized-projects">
              {liveMetrics.authorizedProjectsCount}
            </div>
            <p className="metric-subtext">
              {liveMetrics.authorizedProjectsCount === 0
                ? 'No active RBAC project assignments'
                : 'Verified tenant/project memberships'}
            </p>
            {onNavigateToOnboardingTab && (
              <button
                type="button"
                className="metric-nav-btn"
                onClick={() => onNavigateToOnboardingTab('engagement')}
              >
                Check Eligibility &rarr;
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Project & Execution Pipeline (Live Checkpoint 4 + Deferred Future Modules) */}
      <Card className="dashboard-card">
        <div className="section-title-row">
          <div>
            <div className="eyebrow-label">Project &amp; Execution Pipeline</div>
            <h2 className="subsection-heading">
              Project Requests, Active Engagements &amp; Execution Pipeline
            </h2>
            <p className="muted-subtitle">
              <strong>Pending Project Requests</strong> and <strong>Assigned &amp; Active Projects</strong>{' '}
              are live and backed by MongoDB. The remaining 7 operational areas depend on future
              workflow checkpoints and remain honestly marked <strong>Module Pending</strong>.
            </p>
          </div>
        </div>

        <div className="pipeline-metrics-grid" data-testid="pipeline-metrics-grid">
          {pipelineMetrics.map((card) => {
            const isAvailable = card.availability === 'available';
            const navTarget =
              card.key === 'pendingProjectRequests'
                ? 'project-requests'
                : card.key === 'assignedActiveProjects'
                  ? 'my-projects'
                  : null;
            return (
              <div
                key={card.key}
                className={`pipeline-card ${isAvailable ? 'pipeline-card-live' : ''}`}
                data-testid={`pipeline-card-${card.key}`}
              >
                <div className="pipeline-card-header">
                  <span className="pipeline-card-title">{card.label}</span>
                  <span className={`status-pill ${isAvailable ? 'pill-green' : 'pill-slate'}`}>
                    {card.statusLabel}
                  </span>
                </div>
                <div
                  className={`pipeline-card-count ${isAvailable ? 'live' : ''}`}
                  aria-label={isAvailable ? `${card.label} count` : 'Unavailable metric'}
                >
                  {card.count === null ? '—' : card.count}
                </div>
                <div className="pipeline-card-meta">
                  <span>
                    Module: <code>{card.owningModule}</code>
                  </span>
                  <span>Target: {card.targetCheckpoint}</span>
                </div>
                <p className="pipeline-card-reason">{card.reason}</p>
                {isAvailable && card.navigable && navTarget && onNavigateToSection && (
                  <button
                    type="button"
                    className="metric-nav-btn"
                    data-testid={`pipeline-nav-${card.key}`}
                    onClick={() => onNavigateToSection(navTarget)}
                  >
                    {navTarget === 'project-requests'
                      ? 'Open Project Requests →'
                      : 'Open My Projects →'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Authorized Project Memberships */}
      <Card className="dashboard-card" title="Authorized Project Memberships (RBAC Scope)">
        {projectAccess.authorizedProjects.length === 0 ? (
          <div className="empty-state" data-testid="authorized-projects-empty">
            No active project memberships are currently assigned to your account. Project-scoped
            access is enforced server-side and isolated per architect.
          </div>
        ) : (
          <div className="doc-list" data-testid="authorized-projects-list">
            {projectAccess.authorizedProjects.map((scope) => (
              <div
                key={`${scope.tenantId}:${scope.projectId}`}
                className="doc-row"
              >
                <div>
                  <strong>Project:</strong> <code>{scope.projectId}</code>
                  <div className="muted-note">
                    Tenant: <code>{scope.tenantId}</code>
                  </div>
                </div>
                <div className="doc-actions">
                  {scope.permissions.map((perm) => (
                    <span key={perm} className="status-pill pill-green">
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Two-Column Feed: Recent Activities & Notifications */}
      <div className="dashboard-split-grid">
        <Card className="dashboard-card" title={`Recent Activities (${liveMetrics.recentActivitiesCount})`}>
          {recentActivities.length === 0 ? (
            <div className="empty-state" data-testid="recent-activities-empty">
              No verification or onboarding activities recorded yet. Save your professional profile
              or upload a document to begin.
            </div>
          ) : (
            <div className="section-list" data-testid="recent-activities-list">
              {recentActivities.map((entry) => (
                <div key={entry.id} className="activity-timeline-item">
                  <div className="doc-title-row">
                    <strong>{ACTIVITY_LABELS[entry.action] || entry.action}</strong>
                    <span className="muted-inline">{formatDateTime(entry.occurredAt)}</span>
                  </div>
                  {(entry.fromStatus || entry.toStatus) && (
                    <div className="muted-note">
                      Status: <code>{entry.fromStatus || '—'}</code> &rarr;{' '}
                      <code>{entry.toStatus || '—'}</code>
                    </div>
                  )}
                  {entry.reason && <div className="muted-note">Reason: {entry.reason}</div>}
                  {entry.notes && <div className="muted-note">{entry.notes}</div>}
                </div>
              ))}
            </div>
          )}
          {onNavigateToOnboardingTab && (
            <div className="overview-actions">
              <Button
                type="button"
                size="small"
                variant="outline"
                onClick={() => onNavigateToOnboardingTab('engagement')}
              >
                View Full Audit History
              </Button>
            </div>
          )}
        </Card>

        <Card
          className="dashboard-card"
          title={`Notifications (${liveMetrics.unreadNotificationsCount} unread)`}
        >
          {notifications.length === 0 ? (
            <div className="empty-state" data-testid="dashboard-notifications-empty">
              You have no notifications yet. Verification updates and renewal reminders will appear
              here.
            </div>
          ) : (
            <div className="section-list" data-testid="dashboard-notifications-list">
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`repeater-item ${notif.isRead ? '' : 'notif-unread'}`}
                >
                  <div className="doc-title-row">
                    <strong>{notif.title}</strong>
                    <span className={`status-pill ${notif.isRead ? 'pill-slate' : 'pill-blue'}`}>
                      {notif.isRead ? 'Read' : 'Unread'}
                    </span>
                  </div>
                  <p className="muted-note">{notif.message}</p>
                  <div className="doc-title-row" style={{ marginTop: '8px' }}>
                    <span className="muted-inline">{formatDateTime(notif.createdAt)}</span>
                    {!notif.isRead && (
                      <Button
                        type="button"
                        size="small"
                        variant="outline"
                        onClick={() => handleMarkNotificationRead(notif.id)}
                      >
                        Mark as Read
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {onNavigateToOnboardingTab && (
            <div className="overview-actions">
              <Button
                type="button"
                size="small"
                variant="outline"
                onClick={() => onNavigateToOnboardingTab('notifications')}
              >
                Open Notifications Center
              </Button>
            </div>
          )}
        </Card>
      </div>

      {/* Module Dependencies Disclosure */}
      <Card className="dashboard-card" title="Platform Module Integration & Dependencies">
        <div className="dependency-grid" data-testid="module-dependencies-grid">
          {moduleDependencies.map((dep) => (
            <div key={dep.moduleName} className="repeater-item">
              <div className="doc-title-row">
                <strong>{dep.label}</strong>
                <span
                  className={`status-pill ${
                    dep.status === 'implemented' ? 'pill-green' : 'pill-slate'
                  }`}
                >
                  {dep.status === 'implemented' ? 'Implemented' : 'Pending Future Checkpoint'}
                </span>
              </div>
              <div className="muted-note">
                Module: <code>{dep.moduleName}</code> · Checkpoint: {dep.targetCheckpoint}
              </div>
              <div className="muted-note">Covers: {dep.coversMetrics.join(', ')}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

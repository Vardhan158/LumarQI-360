import { useEffect, useState } from 'react';
import { AdminEngagementGovernancePanel } from '../components/AdminEngagementGovernancePanel';
import { AdminVerificationPanel } from '../components/AdminVerificationPanel';
import { ArchitectConsultationsPanel } from '../components/ArchitectConsultationsPanel';
import { ArchitectDashboard } from '../components/ArchitectDashboard';
import { ArchitectOnboardingWorkspace } from '../components/ArchitectOnboardingWorkspace';
import { ArchitectProjectRequestsWorkspace } from '../components/ArchitectProjectRequestsWorkspace';
import { ArchitectProjectsWorkspace } from '../components/ArchitectProjectsWorkspace';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CustomerConsultationsPanel } from '../components/CustomerConsultationsPanel';
import { CustomerProjectsWorkspace } from '../components/CustomerProjectsWorkspace';
import { CustomerSelectionWorkspace } from '../components/CustomerSelectionWorkspace';
import { FeasibilityOwnershipPanel } from '../components/FeasibilityOwnershipPanel';
import { InputField } from '../components/InputField';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';

export function DashboardPage() {
  const { user, logout, logoutAll, updateProfile } = useAuth();
  const [selectedSection, setSelectedSection] = useState(null);
  const [onboardingTab, setOnboardingTab] = useState('profile');
  const [preselectedR01ProjectId, setPreselectedR01ProjectId] = useState('');
  const [sessions, setSessions] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    firmName: user?.architectProfile?.firmName || '',
    licenseNumber: user?.architectProfile?.licenseNumber || '',
  });
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const section = (() => {
    if (user?.role === 'architect') {
      if (
        selectedSection === 'account' ||
        selectedSection === 'onboarding' ||
        selectedSection === 'project-requests' ||
        selectedSection === 'my-projects' ||
        selectedSection === 'consultations' ||
        selectedSection === 'feasibility-reviews'
      ) {
        return selectedSection;
      }
      return 'dashboard';
    }
    if (user?.role === 'client') {
      if (
        selectedSection === 'account' ||
        selectedSection === 'customer-briefs' ||
        selectedSection === 'customer-projects' ||
        selectedSection === 'customer-consultations'
      ) {
        return selectedSection;
      }
      return 'customer-requests';
    }
    if (user?.role === 'admin') {
      if (
        selectedSection === 'account' ||
        selectedSection === 'admin-governance' ||
        selectedSection === 'admin-engagements' ||
        selectedSection === 'admin-r01-governance'
      ) {
        return selectedSection;
      }
      return 'admin-verification';
    }
    return 'account';
  })();
  const setSection = setSelectedSection;

  const handleNavigateToOnboardingTab = (tab) => {
    setOnboardingTab(tab || 'profile');
    setSelectedSection('onboarding');
  };

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await authService.getSessions();
        if (active) setSessions(res.sessions || []);
      } catch {
        // ignore session fetch error
      }
      if (user?.role === 'admin') {
        try {
          const usersRes = await authService.adminListUsers();
          if (active) setAdminUsers(usersRes.users || []);
        } catch {
          // ignore
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user?.role]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setFeedback('');
    setErrorMsg('');
    try {
      await updateProfile({
        name: profileForm.name,
        architectProfile: {
          firmName: profileForm.firmName || undefined,
          licenseNumber: profileForm.licenseNumber || undefined,
        },
      });
      setFeedback('Account profile updated.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not update profile');
    }
  };

  const handleAdminStatusChange = async (targetUserId, status) => {
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await authService.adminUpdateUserStatus(
        targetUserId,
        status,
        status === 'suspended' ? 'Suspended by administrator' : 'Activated by administrator'
      );
      setAdminUsers((prev) => prev.map((u) => (u.id === targetUserId ? res.user : u)));
      setFeedback(
        `Updated status to ${status}. Revoked sessions: ${res.revokedSessions ?? 0}.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Status update failed');
    }
  };

  const handleAdminRoleChange = async (targetUserId, role) => {
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await authService.adminAssignRole(targetUserId, role);
      setAdminUsers((prev) => prev.map((u) => (u.id === targetUserId ? res.user : u)));
      setFeedback(`Assigned role ${role} to ${res.user.email}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Role assignment failed');
    }
  };

  const isWideWorkspace =
    user?.role === 'architect' || user?.role === 'admin' || user?.role === 'client';

  return (
    <div className={`simple-dashboard-container ${isWideWorkspace ? 'wide-dashboard' : ''}`}>
      {/* Top Workspace Switcher */}
      <div className="dashboard-top-bar">
        <div className="top-nav-pills">
          {user?.role === 'architect' && (
            <>
              <button
                type="button"
                className={`top-nav-pill ${section === 'dashboard' ? 'active' : ''}`}
                onClick={() => setSection('dashboard')}
              >
                Architect Dashboard
              </button>
              <button
                type="button"
                className={`top-nav-pill ${section === 'project-requests' ? 'active' : ''}`}
                onClick={() => setSection('project-requests')}
              >
                Project Requests
              </button>
              <button
                type="button"
                className={`top-nav-pill ${section === 'my-projects' ? 'active' : ''}`}
                onClick={() => setSection('my-projects')}
              >
                My Projects
              </button>
              <button
                type="button"
                className={`top-nav-pill ${section === 'consultations' ? 'active' : ''}`}
                onClick={() => setSection('consultations')}
              >
                Consultations
              </button>
              <button
                type="button"
                className={`top-nav-pill ${section === 'feasibility-reviews' ? 'active' : ''}`}
                onClick={() => setSection('feasibility-reviews')}
              >
                Feasibility Reviews
              </button>
              <button
                type="button"
                className={`top-nav-pill ${section === 'onboarding' ? 'active' : ''}`}
                onClick={() => setSection('onboarding')}
              >
                Profile &amp; Verification
              </button>
            </>
          )}
          {user?.role === 'client' && (
            <>
              <button
                type="button"
                className={`top-nav-pill ${section === 'customer-briefs' ? 'active' : ''}`}
                onClick={() => setSection('customer-briefs')}
              >
                My Projects &amp; Briefs (R01)
              </button>
              <button
                type="button"
                className={`top-nav-pill ${section === 'customer-requests' ? 'active' : ''}`}
                onClick={() => setSection('customer-requests')}
              >
                Find Architects &amp; Requests
              </button>
              <button
                type="button"
                className={`top-nav-pill ${section === 'customer-projects' ? 'active' : ''}`}
                onClick={() => setSection('customer-projects')}
              >
                My Engagements
              </button>
              <button
                type="button"
                className={`top-nav-pill ${section === 'customer-consultations' ? 'active' : ''}`}
                onClick={() => setSection('customer-consultations')}
              >
                Consultations
              </button>
            </>
          )}
          {user?.role === 'admin' && (
            <>
              <button
                type="button"
                className={`top-nav-pill ${section === 'admin-verification' ? 'active' : ''}`}
                onClick={() => setSection('admin-verification')}
              >
                Credential Verification &amp; Policy
              </button>
              <button
                type="button"
                className={`top-nav-pill ${section === 'admin-r01-governance' ? 'active' : ''}`}
                onClick={() => setSection('admin-r01-governance')}
              >
                Ownership &amp; Feasibility (R01)
              </button>
              <button
                type="button"
                className={`top-nav-pill ${section === 'admin-engagements' ? 'active' : ''}`}
                onClick={() => setSection('admin-engagements')}
              >
                Engagement Governance
              </button>
              <button
                type="button"
                className={`top-nav-pill ${section === 'admin-governance' ? 'active' : ''}`}
                onClick={() => setSection('admin-governance')}
              >
                Account &amp; Role Governance
              </button>
            </>
          )}
          <button
            type="button"
            className={`top-nav-pill ${section === 'account' ? 'active' : ''}`}
            onClick={() => setSection('account')}
          >
            Account &amp; Security
          </button>
        </div>

        <div className="top-bar-actions">
          <Button size="small" variant="outline" onClick={logout}>
            Sign Out
          </Button>
        </div>
      </div>

      {feedback && (
        <div className="alert alert-success">
          <span>✅ {feedback}</span>
        </div>
      )}
      {errorMsg && (
        <div className="alert alert-danger">
          <span>⚠️ {errorMsg}</span>
        </div>
      )}

      {section === 'dashboard' && user?.role === 'architect' && (
        <ArchitectDashboard
          onNavigateToOnboardingTab={handleNavigateToOnboardingTab}
          onNavigateToAccount={() => setSection('account')}
          onNavigateToSection={setSection}
        />
      )}

      {section === 'project-requests' && user?.role === 'architect' && (
        <ArchitectProjectRequestsWorkspace
          onNavigateToMyProjects={() => setSection('my-projects')}
          onBackToDashboard={() => setSection('dashboard')}
        />
      )}

      {section === 'my-projects' && user?.role === 'architect' && (
        <ArchitectProjectsWorkspace
          onNavigateToRequests={() => setSection('project-requests')}
          onBackToDashboard={() => setSection('dashboard')}
        />
      )}

      {section === 'consultations' && user?.role === 'architect' && (
        <ArchitectConsultationsPanel onBackToDashboard={() => setSection('dashboard')} />
      )}

      {section === 'feasibility-reviews' && user?.role === 'architect' && (
        <FeasibilityOwnershipPanel role="architect" />
      )}

      {section === 'onboarding' && user?.role === 'architect' && (
        <ArchitectOnboardingWorkspace
          activeTab={onboardingTab}
          onTabChange={setOnboardingTab}
          onBackToDashboard={() => setSection('dashboard')}
        />
      )}

      {section === 'customer-briefs' && user?.role === 'client' && (
        <CustomerProjectsWorkspace
          onSelectForArchitectRequest={(projectId) => {
            setPreselectedR01ProjectId(projectId);
            setSection('customer-requests');
          }}
        />
      )}

      {(section === 'customer-requests' || section === 'customer-projects') &&
        user?.role === 'client' && (
          <CustomerSelectionWorkspace
            mode={section === 'customer-projects' ? 'engagements' : 'requests'}
            user={user}
            preselectedCustomerProjectId={preselectedR01ProjectId}
          />
        )}

      {section === 'customer-consultations' && user?.role === 'client' && (
        <CustomerConsultationsPanel
          onNavigateToEngagements={() => setSection('customer-projects')}
        />
      )}

      {section === 'admin-verification' && user?.role === 'admin' && (
        <AdminVerificationPanel />
      )}

      {section === 'admin-r01-governance' && user?.role === 'admin' && (
        <FeasibilityOwnershipPanel role="admin" />
      )}

      {section === 'admin-engagements' && user?.role === 'admin' && (
        <AdminEngagementGovernancePanel />
      )}

      {section === 'admin-governance' && user?.role === 'admin' && (
        <Card className="dashboard-card" title="Admin Account Status & Role Governance">
          <div className="admin-users-list">
            {adminUsers.map((account) => (
              <div key={account.id} className="admin-user-row">
                <div>
                  <strong>{account.name}</strong> ({account.email})
                  <div className="admin-user-meta">
                    Role: <code>{account.role}</code> · Status: <code>{account.status}</code>
                  </div>
                </div>
                <div className="admin-user-controls">
                  <select
                    aria-label={`Role for ${account.email}`}
                    value={account.role}
                    onChange={(e) => handleAdminRoleChange(account.id, e.target.value)}
                    className="input-control select-control"
                  >
                    <option value="client">client</option>
                    <option value="architect">architect</option>
                    <option value="contractor">contractor</option>
                    <option value="admin">admin</option>
                  </select>
                  {account.status === 'suspended' ? (
                    <Button
                      size="small"
                      variant="primary"
                      onClick={() => handleAdminStatusChange(account.id, 'active')}
                    >
                      Activate
                    </Button>
                  ) : (
                    <Button
                      size="small"
                      variant="outline"
                      onClick={() => handleAdminStatusChange(account.id, 'suspended')}
                    >
                      Suspend
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {section === 'account' && (
        <Card className="dashboard-card" title={`Welcome, ${user?.name || 'User'}!`}>
          <div className="user-info-box">
            <p>
              <strong>Email:</strong> {user?.email}{' '}
              <span className={`status-pill ${user?.emailVerified ? 'pill-green' : 'pill-amber'}`}>
                {user?.emailVerified ? 'Verified' : 'Unverified'}
              </span>
            </p>
            <p>
              <strong>Mobile:</strong> {user?.mobileNumber || 'Not provided'}{' '}
              {user?.mobileNumber && (
                <span
                  className={`status-pill ${user?.mobileVerified ? 'pill-green' : 'pill-amber'}`}
                >
                  {user?.mobileVerified ? 'Verified' : 'Unverified'}
                </span>
              )}
            </p>
            <p>
              <strong>Role:</strong>{' '}
              <span className="status-pill pill-blue text-capitalize">{user?.role}</span>
            </p>
            <p>
              <strong>Account Status:</strong>{' '}
              <span className="status-pill pill-green text-capitalize">{user?.status}</span>
            </p>
            <p>
              <strong>Auth Provider:</strong>{' '}
              <span className="text-capitalize">{user?.authProvider || 'local'}</span>
            </p>
            <p>
              <strong>Active Sessions:</strong> {sessions.length}
            </p>
            <p>
              <strong>Account ID:</strong> <code>{user?.id}</code>
            </p>
          </div>

          <form onSubmit={handleSaveProfile} className="auth-form" style={{ marginBottom: '20px' }}>
            <InputField
              id="dash-name"
              name="name"
              label="Full Name"
              value={profileForm.name}
              onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
            />
            {user?.role === 'architect' && (
              <div className="two-col-grid">
                <InputField
                  id="dash-license"
                  name="licenseNumber"
                  label="COA / License No."
                  value={profileForm.licenseNumber}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, licenseNumber: e.target.value }))
                  }
                />
                <InputField
                  id="dash-firm"
                  name="firmName"
                  label="Firm Name"
                  value={profileForm.firmName}
                  onChange={(e) => setProfileForm((p) => ({ ...p, firmName: e.target.value }))}
                />
              </div>
            )}
            <Button type="submit" variant="primary" fullWidth>
              Save Account Details
            </Button>
          </form>

          <div className="dashboard-actions two-col-grid">
            <Button variant="outline" onClick={logout} fullWidth>
              Sign Out
            </Button>
            <Button variant="outline" onClick={logoutAll} fullWidth>
              Sign Out All Devices
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

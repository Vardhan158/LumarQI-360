import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { selectionService } from '../services/selectionService';
import { Button } from './Button';
import { Card } from './Card';
import { ArchitectDashboard } from './ArchitectDashboard';
import { ArchitectOnboardingWorkspace } from './ArchitectOnboardingWorkspace';
import { ArchitectProjectRequestsWorkspace } from './ArchitectProjectRequestsWorkspace';
import { AdminVerificationPanel } from './AdminVerificationPanel';
import { AdminEngagementGovernancePanel } from './AdminEngagementGovernancePanel';
import { FeasibilityReviewPanel } from './customer/FeasibilityReviewPanel';

const workspaceTabs = {
  architect: [
    ['overview', 'Overview'],
    ['project-requests', 'Project Requests'],
    ['my-projects', 'My Projects'],
    ['profile', 'Profile & Verification'],
  ],
  admin: [
    ['verification', 'Credential Verification'],
    ['ownership', 'Ownership & Feasibility'],
    ['engagements', 'Engagement Governance'],
  ],
};

function ArchitectProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await selectionService.architectListEngagements();
      setProjects(result.engagements || result.data || []);
    } catch (requestError) {
      setError(requestError.message || 'Could not load assigned projects.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  return (
    <Card title="My Projects">
      {loading ? <p>Loading assigned projects…</p> : error ? (
        <div role="alert" className="alert alert-danger">{error}</div>
      ) : projects.length ? (
        <div className="role-project-list">
          {projects.map((project) => (
            <article key={project.id || project._id} className="role-project-row">
              <div>
                <h3>{project.projectName || project.project?.name || 'Project engagement'}</h3>
                <p>{project.location || project.project?.location || 'Location not provided'}</p>
              </div>
              <span className="status-pill pill-blue">{String(project.status || 'active').replaceAll('_', ' ')}</span>
            </article>
          ))}
        </div>
      ) : <p>No active project engagements yet.</p>}
      <Button type="button" variant="outline" onClick={refresh} disabled={loading}>Refresh</Button>
    </Card>
  );
}

export function RoleWorkspace({ role }) {
  const { user, logout } = useAuth();
  const [section, setSection] = useState(role === 'architect' ? 'overview' : 'verification');
  const [profileTab, setProfileTab] = useState('profile');
  const tabs = workspaceTabs[role] || [];

  const navigateProfile = (tab = 'profile') => {
    setProfileTab(tab);
    setSection('profile');
  };

  return (
    <div className="role-workspace">
      <header className="role-workspace-header">
        <div>
          <p className="role-workspace-eyebrow">{role === 'architect' ? 'Professional workspace' : 'Administration'}</p>
          <h1>{user?.name || (role === 'architect' ? 'Architect' : 'Administrator')}</h1>
        </div>
        <Button type="button" variant="outline" onClick={logout}>Sign Out</Button>
      </header>

      <nav className="role-workspace-tabs" aria-label={`${role} workspace sections`}>
        {tabs.map(([id, label]) => (
          <button key={id} type="button" className={section === id ? 'active' : ''} aria-current={section === id ? 'page' : undefined} onClick={() => setSection(id)}>
            {label}
          </button>
        ))}
      </nav>

      <section className="role-workspace-content">
        {role === 'architect' && section === 'overview' && (
          <ArchitectDashboard onNavigateToOnboardingTab={navigateProfile} onNavigateToSection={setSection} />
        )}
        {role === 'architect' && section === 'project-requests' && (
          <ArchitectProjectRequestsWorkspace onNavigateToMyProjects={() => setSection('my-projects')} onBackToDashboard={() => setSection('overview')} />
        )}
        {role === 'architect' && section === 'my-projects' && <ArchitectProjects />}
        {role === 'architect' && section === 'profile' && (
          <ArchitectOnboardingWorkspace activeTab={profileTab} onTabChange={setProfileTab} onBackToDashboard={() => setSection('overview')} />
        )}
        {role === 'admin' && section === 'verification' && <AdminVerificationPanel />}
        {role === 'admin' && section === 'ownership' && <FeasibilityReviewPanel role="admin" />}
        {role === 'admin' && section === 'engagements' && <AdminEngagementGovernancePanel />}
      </section>
    </div>
  );
}

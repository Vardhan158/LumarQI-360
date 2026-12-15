import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { selectionService } from '../services/selectionService';
import { Button } from './Button';
import { Card } from './Card';
import { ArchitectDashboard } from './ArchitectDashboard';
import { ArchitectOnboardingWorkspace } from './ArchitectOnboardingWorkspace';
import { ArchitectProjectRequestsWorkspace } from './ArchitectProjectRequestsWorkspace';
import { ArchitectStudioProjectWorkspace } from './ArchitectStudioProjectWorkspace';
import { AdminVerificationPanel } from './AdminVerificationPanel';
import { AdminEngagementGovernancePanel } from './AdminEngagementGovernancePanel';
import { FeasibilityReviewPanel } from './customer/FeasibilityReviewPanel';
import { Building2, Compass, FileText, CheckCircle2, ShieldCheck, UserCheck, RefreshCw } from 'lucide-react';

const workspaceTabs = {
  architect: [
    ['overview', 'Studio Overview'],
    ['project-requests', 'Project Requests'],
    ['design-studio', 'Design & Blueprint Studio'],
    ['my-projects', 'My Active Engagements'],
    ['profile', 'Profile & Credentials'],
  ],
  admin: [
    ['verification', 'Credential Verification'],
    ['ownership', 'Ownership & Feasibility'],
    ['engagements', 'Engagement Governance'],
  ],
};

function ArchitectProjects({ onNavigateToStudio }) {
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
    <div className="space-y-6 text-left font-sans">
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <Building2 size={22} className="text-blue-700" />
            <span>My Active Project Engagements</span>
          </h2>
          <p className="text-xs text-slate-600 mt-1">Confirmed customer architectural design contracts and on-going projects.</p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-xl border border-blue-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Engagements</span>
        </button>
      </div>

      {loading ? (
        <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-500 font-medium">
          Loading assigned project engagements...
        </div>
      ) : error ? (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl font-medium">
          {error}
        </div>
      ) : projects.length ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((project) => (
            <div key={project.id || project._id} className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Active Engagement
                  </span>
                  <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 size={13} /> {String(project.status || 'active').replaceAll('_', ' ')}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900">{project.projectName || project.project?.name || 'Project Engagement'}</h3>
                <p className="text-xs text-slate-500">{project.location || project.project?.location || 'Location not provided'}</p>
              </div>
              {onNavigateToStudio && (
                <button
                  type="button"
                  onClick={onNavigateToStudio}
                  className="px-3.5 py-2 bg-blue-700 text-white font-bold text-xs rounded-xl hover:bg-blue-800 transition-colors cursor-pointer w-full text-center"
                >
                  Open Design &amp; Blueprint Studio →
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-2">
          <Building2 size={32} className="mx-auto text-slate-300" />
          <p className="text-sm font-bold text-slate-800">No active project engagements yet.</p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">Check the "Project Requests" tab to view pending invitations and submit engagement offers to property owners.</p>
        </div>
      )}
    </div>
  );
}

export function RoleWorkspace({ role }) {
  const { user, logout } = useAuth();
  const [section, setSection] = useState(role === 'architect' ? 'overview' : 'verification');
  const [profileTab, setProfileTab] = useState('profile');
  const tabs = workspaceTabs[role] || workspaceTabs.architect;

  const navigateProfile = (tab = 'profile') => {
    setProfileTab(tab);
    setSection('profile');
  };

  return (
    <div className="w-full min-h-screen bg-[#F6F7F9] p-4 sm:p-6 lg:p-8 space-y-6 text-left">
      {/* Workspace Header */}
      <header className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-700 block mb-1">
            {role === 'architect' ? 'Architect Studio Workspace' : 'Enterprise Administration'}
          </span>
          <h1 className="text-2xl font-black text-slate-900 leading-tight">
            {user?.name || (role === 'architect' ? 'Ar. Rajesh Sharma' : 'Administrator')}
          </h1>
        </div>
        <Button type="button" variant="outline" onClick={logout} className="text-xs font-bold px-4 py-2 border-slate-300 text-slate-700 hover:bg-slate-100">
          Sign Out
        </Button>
      </header>

      {/* Navigation Tabs */}
      <nav className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto text-xs font-semibold" aria-label={`${role} workspace sections`}>
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              section === id
                ? 'bg-blue-700 text-white font-bold shadow-xs'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
            aria-current={section === id ? 'page' : undefined}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Content Panels */}
      <section className="w-full">
        {role === 'architect' && section === 'overview' && (
          <ArchitectDashboard onNavigateToOnboardingTab={navigateProfile} onNavigateToSection={setSection} />
        )}
        {role === 'architect' && section === 'project-requests' && (
          <ArchitectProjectRequestsWorkspace onNavigateToMyProjects={() => setSection('my-projects')} onBackToDashboard={() => setSection('overview')} />
        )}
        {role === 'architect' && section === 'design-studio' && (
          <ArchitectStudioProjectWorkspace />
        )}
        {role === 'architect' && section === 'my-projects' && (
          <ArchitectProjects onNavigateToStudio={() => setSection('design-studio')} />
        )}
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

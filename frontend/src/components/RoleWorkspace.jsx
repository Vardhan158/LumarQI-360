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
import { AdminOperationsPanel } from './AdminOperationsPanel';
import { AdminOperationsSection } from './AdminPlatformManagement';
import { AdminSessionPolicyPanel } from './AdminSessionPolicyPanel';
import { AdminCustomerManagementPanel } from './AdminCustomerManagementPanel';
import { AdminArchitectManagementPanel } from './AdminArchitectManagementPanel';
import { AdminContractorManagementPanel } from './AdminContractorManagementPanel';
import { AdminMaterialSupplierManagementPanel } from './AdminMaterialSupplierManagementPanel';
import { AdminGovernmentAssistantManagementPanel } from './AdminGovernmentAssistantManagementPanel';
import { AdminInteriorDesignerManagementPanel } from './AdminInteriorDesignerManagementPanel';
import { AdminProjectManagementPanel } from './AdminProjectManagementPanel';
import { AdminApprovalsCompliancePanel } from './AdminApprovalsCompliancePanel';
import { AdminPaymentsTransactionsPanel } from './AdminPaymentsTransactionsPanel';
import { AdminSupportDisputePanel } from './AdminSupportDisputePanel';
import { FeasibilityReviewPanel } from './customer/FeasibilityReviewPanel';
import { ContractorExecutionStudio } from './ContractorExecutionStudio';
import { MaterialSupplierStudio } from './MaterialSupplierStudio';
import { GovernmentAssistantDashboard } from './GovernmentAssistantDashboard';
import { InteriorDesignerStudio } from './InteriorDesignerStudio';
import {
  Building2,
  Compass,
  FileText,
  CheckCircle2,
  ShieldCheck,
  UserCheck,
  RefreshCw,
  Handshake,
  LayoutDashboard,
  Inbox,
  FolderKanban,
  PencilRuler,
  FileSpreadsheet,
  Users,
  CheckSquare,
  Landmark,
  MapPin,
  HelpCircle,
  GitPullRequest,
  CalendarDays,
  BadgeIndianRupee,
  FileStack,
  Bell,
  BarChart3,
  LifeBuoy,
  User,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Layers,
  HardHat,
  Wrench,
  Truck,
  Package,
  Palette,
  FolderCheck,
  ClipboardCheck,
  ChevronDown
} from 'lucide-react';

const ARCHITECT_SIDEBAR_ITEMS = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard, category: 'OVERVIEW', initialTab: 'brief' },
  { id: 'project-requests', label: 'Project Requests', icon: Inbox, category: 'PROJECT ENGAGEMENT', initialTab: 'brief' },
  { id: 'proposals', label: 'Proposals & Quotations', icon: FileText, category: 'PROJECT ENGAGEMENT', initialTab: 'brief' },
  { id: 'contracts', label: 'Contracts & Agreements', icon: Building2, category: 'PROJECT ENGAGEMENT', initialTab: 'brief' },
  { id: 'my-projects', label: 'My Projects', icon: FolderKanban, category: 'PROJECT ENGAGEMENT', initialTab: 'brief' },
  { id: 'project-requirements', label: 'Project Requirements', icon: Layers, category: 'DESIGN & PLANNING', initialTab: 'brief' },
  { id: 'site-assessment', label: 'Site Assessment', icon: ClipboardCheck, category: 'DESIGN & PLANNING', initialTab: 'brief' },
  { id: 'concept-design', label: 'Concept Design', icon: Palette, category: 'DESIGN & PLANNING', initialTab: 'concept' },
  { id: 'drawing-register', label: 'Architectural Drawings', icon: FileSpreadsheet, category: 'DESIGN & PLANNING', initialTab: 'drawings' },
  { id: 'visualization-3d', label: '3D Visualization', icon: Layers, category: 'DESIGN & PLANNING', initialTab: 'concept' },
  { id: 'boq-estimation', label: 'BOQ & Cost Estimation', icon: BadgeIndianRupee, category: 'DESIGN & PLANNING', initialTab: 'handover' },
  { id: 'design-schedule', label: 'Design Schedule', icon: CalendarDays, category: 'DESIGN & PLANNING', initialTab: 'schematic' },
  { id: 'approvals-reviews', label: 'Design Approvals', icon: CheckSquare, category: 'APPROVALS & COORDINATION', initialTab: 'approvals' },
  { id: 'design-revisions', label: 'Design Revisions', icon: RefreshCw, category: 'APPROVALS & COORDINATION', initialTab: 'concept' },
  { id: 'statutory-approvals', label: 'Government Approvals', icon: Landmark, category: 'APPROVALS & COORDINATION', initialTab: 'permits' },
  { id: 'consultant-coordination', label: 'Contractor Coordination', icon: Users, category: 'APPROVALS & COORDINATION', initialTab: 'coordination' },
  { id: 'site-visits', label: 'Site Visits & Inspections', icon: MapPin, category: 'APPROVALS & COORDINATION', initialTab: 'construction' },
  { id: 'change-requests', label: 'Issues & Change Requests', icon: GitPullRequest, category: 'APPROVALS & COORDINATION', initialTab: 'changes' },
  { id: 'invoices', label: 'Invoices', icon: FileText, category: 'FINANCE', initialTab: 'handover' },
  { id: 'professional-fees', label: 'Payments', icon: BadgeIndianRupee, category: 'FINANCE', initialTab: 'handover' },
  { id: 'design-handover', label: 'Design Handover', icon: CheckCircle2, category: 'PROJECT CLOSURE', initialTab: 'handover' },
  { id: 'documents', label: 'Documents', icon: FileStack, category: 'GENERAL', initialTab: 'handover' },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3, category: 'GENERAL', initialTab: 'handover' },
  { id: 'notifications', label: 'Notifications', icon: Bell, category: 'GENERAL', initialTab: 'brief' },
  { id: 'support', label: 'Support', icon: LifeBuoy, category: 'GENERAL', initialTab: 'brief' },
  { id: 'profile', label: 'My Profile', icon: User, category: 'GENERAL', initialTab: 'brief' },
];

const CONTRACTOR_SIDEBAR_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, category: 'OVERVIEW' },
  { id: 'tenders', label: 'Project Tenders', icon: Inbox, category: 'PROJECT MANAGEMENT' },
  { id: 'my-bids', label: 'Bids & Proposals', icon: FileText, category: 'PROJECT MANAGEMENT' },
  { id: 'contracts', label: 'Contracts', icon: Building2, category: 'PROJECT MANAGEMENT' },
  { id: 'my-projects', label: 'My Projects', icon: FolderKanban, category: 'PROJECT MANAGEMENT' },
  { id: 'schedule-milestones', label: 'Schedule & Milestones', icon: CalendarDays, category: 'CONSTRUCTION EXECUTION' },
  { id: 'tasks-wbs', label: 'Tasks & WBS', icon: Layers, category: 'CONSTRUCTION EXECUTION' },
  { id: 'labour-management', label: 'Labour Management', icon: HardHat, category: 'CONSTRUCTION EXECUTION' },
  { id: 'equipment-management', label: 'Equipment Management', icon: Wrench, category: 'CONSTRUCTION EXECUTION' },
  { id: 'daily-reports', label: 'Daily Progress Reports', icon: FileSpreadsheet, category: 'CONSTRUCTION EXECUTION' },
  { id: 'material-requirements', label: 'Material Requirements', icon: Package, category: 'MATERIAL MANAGEMENT' },
  { id: 'procurement-orders', label: 'Procurement & Orders', icon: Truck, category: 'MATERIAL MANAGEMENT' },
  { id: 'site-inventory', label: 'Site Inventory', icon: Layers, category: 'MATERIAL MANAGEMENT' },
  { id: 'quality-inspections', label: 'Quality Inspections', icon: ShieldCheck, category: 'QUALITY & SAFETY' },
  { id: 'site-safety', label: 'Site Safety', icon: CheckSquare, category: 'QUALITY & SAFETY' },
  { id: 'change-orders', label: 'Issues & Change Orders', icon: GitPullRequest, category: 'QUALITY & SAFETY' },
  { id: 'cost-tracking', label: 'Project Cost Tracking', icon: BadgeIndianRupee, category: 'FINANCE' },
  { id: 'milestone-billing', label: 'Milestone Billing', icon: FileSpreadsheet, category: 'FINANCE' },
  { id: 'payments', label: 'Payments', icon: BadgeIndianRupee, category: 'FINANCE' },
  { id: 'snag-management', label: 'Snag Management', icon: CheckCircle2, category: 'PROJECT CLOSURE' },
  { id: 'project-handover', label: 'Project Handover', icon: CheckSquare, category: 'PROJECT CLOSURE' },
  { id: 'documents', label: 'Documents & Drawings', icon: FileStack, category: 'GENERAL' },
  { id: 'reports-analytics', label: 'Reports & Analytics', icon: BarChart3, category: 'GENERAL' },
  { id: 'notifications', label: 'Notifications', icon: Bell, category: 'GENERAL' },
  { id: 'support', label: 'Support', icon: LifeBuoy, category: 'GENERAL' },
  { id: 'profile', label: 'My Profile', icon: User, category: 'GENERAL' },
];

const SUPPLIER_SIDEBAR_ITEMS = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard, category: 'OVERVIEW' },
  { id: 'catalogue', label: 'Material Catalogue', icon: Package, category: 'MATERIAL MANAGEMENT' },
  { id: 'inventory', label: 'Inventory & Stock', icon: Layers, category: 'MATERIAL MANAGEMENT' },
  { id: 'rfqs', label: 'Material Requests / RFQs', icon: Inbox, category: 'PROCUREMENT' },
  { id: 'my-quotations', label: 'Quotations', icon: FileText, category: 'PROCUREMENT' },
  { id: 'orders', label: 'Purchase Orders', icon: FolderKanban, category: 'PROCUREMENT' },
  { id: 'dispatch', label: 'Dispatch & Deliveries', icon: Truck, category: 'DELIVERY & QUALITY' },
  { id: 'quality-compliance', label: 'Quality & Inspections', icon: ShieldCheck, category: 'DELIVERY & QUALITY' },
  { id: 'returns-replacements', label: 'Returns & Replacements', icon: RefreshCw, category: 'DELIVERY & QUALITY' },
  { id: 'invoicing', label: 'Invoices', icon: FileSpreadsheet, category: 'FINANCE' },
  { id: 'payments', label: 'Payments', icon: BadgeIndianRupee, category: 'FINANCE' },
  { id: 'documents', label: 'Documents', icon: FileStack, category: 'GENERAL' },
  { id: 'performance', label: 'Reports & Analytics', icon: BarChart3, category: 'GENERAL' },
  { id: 'notifications', label: 'Notifications', icon: Bell, category: 'GENERAL' },
  { id: 'support', label: 'Support', icon: LifeBuoy, category: 'GENERAL' },
  { id: 'profile', label: 'My Profile', icon: User, category: 'GENERAL' },
];

const GOVERNMENT_ASSISTANT_SIDEBAR_ITEMS = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'project-requests', label: 'Project Requests', icon: Inbox },
  { id: 'my-projects', label: 'My Projects', icon: FolderKanban },
  { id: 'assessments', label: 'Regulatory Assessments', icon: ShieldCheck },
  { id: 'applications', label: 'Government Applications', icon: FileText },
  { id: 'permits', label: 'Permits & Approvals', icon: Landmark },
  { id: 'nocs', label: 'NOCs & Clearances', icon: CheckSquare },
  { id: 'queries', label: 'Queries & Objections', icon: HelpCircle },
  { id: 'inspections', label: 'Inspections', icon: CalendarDays },
  { id: 'compliance', label: 'Compliance Monitoring', icon: CheckCircle2 },
  { id: 'renewals', label: 'Renewals & Amendments', icon: RefreshCw },
  { id: 'cc-oc', label: 'Completion & Occupancy', icon: ShieldCheck },
  { id: 'fees', label: 'Fees & Billing', icon: BadgeIndianRupee },
  { id: 'documents', label: 'Documents', icon: FileStack },
  { id: 'calendar', label: 'Calendar & Deadlines', icon: CalendarDays },
  { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'support', label: 'Support', icon: LifeBuoy },
  { id: 'profile', label: 'My Profile', icon: User },
];

const INTERIOR_DESIGNER_SIDEBAR_ITEMS = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'project-requests', label: 'Project Requests', icon: Inbox },
  { id: 'my-projects', label: 'My Projects', icon: FolderKanban },
  { id: 'assessments', label: 'Site Assessments', icon: PencilRuler },
  { id: 'design-studio', label: 'Design Studio', icon: Palette },
  { id: 'drawings-2d', label: '2D Drawings', icon: FileText },
  { id: 'renders-3d', label: '3D Visualizations', icon: Layers },
  { id: 'materials', label: 'Material Library', icon: Package },
  { id: 'boq', label: 'BOQ & Estimates', icon: BadgeIndianRupee },
  { id: 'approvals', label: 'Customer Approvals', icon: CheckSquare },
  { id: 'procurement', label: 'Procurement', icon: Truck },
  { id: 'execution', label: 'Execution & Scheduling', icon: Wrench },
  { id: 'contractors', label: 'Contractors & Teams', icon: Building2 },
  { id: 'variations', label: 'Change Requests', icon: RefreshCw },
  { id: 'snags', label: 'Quality & Snags', icon: ShieldCheck },
  { id: 'billing', label: 'Billing & Payments', icon: FileSpreadsheet },
  { id: 'handover', label: 'Handover & Warranty', icon: FolderCheck },
  { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'portfolio', label: 'My Portfolio', icon: UserCheck },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'My Profile', icon: User },
];

const ADMIN_SIDEBAR_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, category: 'OVERVIEW' },
  { id: 'account-provisioning', label: 'Account Provisioning', icon: UserCheck, category: 'USER MANAGEMENT' },
  { id: 'customers', label: 'Customers', icon: Users, category: 'USER MANAGEMENT' },
  {
    id: 'stakeholders-directory',
    label: 'Stakeholders Directory',
    icon: Building2,
    category: 'USER MANAGEMENT',
    isGroup: true,
    children: [
      { id: 'architects', label: 'Architects', icon: Compass },
      { id: 'contractors', label: 'Contractors', icon: Building2 },
      { id: 'material-suppliers', label: 'Material Suppliers', icon: Truck },
      { id: 'gov-assistants', label: 'Government Assistants', icon: Landmark },
      { id: 'interior-designers', label: 'Interior Designers', icon: Palette },
    ],
  },
  { id: 'verification', label: 'Credential Verification', icon: CheckSquare, category: 'PLATFORM OPERATIONS' },
  { id: 'projects', label: 'Project Monitoring', icon: FolderKanban, category: 'PLATFORM OPERATIONS' },
  { id: 'ownership', label: 'Ownership & Feasibility', icon: FileText, category: 'PLATFORM OPERATIONS' },
  { id: 'engagements', label: 'Engagements', icon: Handshake, category: 'PLATFORM OPERATIONS' },
  { id: 'approvals-compliance', label: 'Approvals & Compliance', icon: ShieldCheck, category: 'PLATFORM OPERATIONS' },
  { id: 'payments-transactions', label: 'Payments & Transactions', icon: BadgeIndianRupee, category: 'PLATFORM OPERATIONS' },
  { id: 'support-disputes', label: 'Support & Disputes', icon: LifeBuoy, category: 'PLATFORM OPERATIONS' },
  { id: 'notifications', label: 'Notifications', icon: Bell, category: 'ADMINISTRATION' },
  { id: 'reports-analytics', label: 'Reports & Analytics', icon: BarChart3, category: 'ADMINISTRATION' },
  { id: 'audit-logs', label: 'Audit Logs', icon: FileStack, category: 'ADMINISTRATION' },
  { id: 'settings', label: 'Settings', icon: Wrench, category: 'ADMINISTRATION' },
  { id: 'profile', label: 'My Profile', icon: User, category: 'ADMINISTRATION' },
];

const workspaceTabs = {
  admin: [
    ['verification', 'Credential Verification'],
    ['ownership', 'Ownership & Feasibility'],
    ['engagements', 'Engagement Governance'],
    ['operations', 'Platform Operations'],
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
                  onClick={() => onNavigateToStudio('overview')}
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
  const [section, setSection] = useState(
    role === 'admin'
      ? 'dashboard'
      : ['supplier', 'material_supplier'].includes(role) || role === 'architect'
        ? 'overview'
        : 'verification'
  );
  const [studioInitialTab, setStudioInitialTab] = useState('overview');
  const [profileTab, setProfileTab] = useState('profile');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [adminSidebarCollapsed, setAdminSidebarCollapsed] = useState(false);
  const [stakeholdersOpen, setStakeholdersOpen] = useState(true);

  if (role === 'interior_designer') {
    const designerTabMap = {
      overview: 'overview',
      'project-requests': 'overview',
      'my-projects': 'overview',
      assessments: 'spaces',
      'design-studio': 'spaces',
      'drawings-2d': 'spaces',
      'renders-3d': 'spaces',
      materials: 'selections',
      boq: 'boq',
      approvals: 'boq',
      procurement: 'selections',
      execution: 'execution',
      contractors: 'execution',
      variations: 'boq',
      snags: 'handover',
      billing: 'boq',
      handover: 'handover',
      analytics: 'overview',
      portfolio: 'profile',
      notifications: 'overview',
      profile: 'profile',
    };

    return (
      <div className="min-h-screen bg-[#F6F7F9] flex flex-col md:flex-row text-left font-sans w-full">
        {/* Mobile Header Bar */}
        <div className="md:hidden p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-teal-400 block">LumarQI Build360</span>
            <span className="text-sm font-extrabold text-white">INTERIOR DESIGNER WORKSPACE</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            className="p-2 text-slate-300 hover:text-white"
          >
            {mobileSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Interior Designer Left Sidebar Navigation */}
        <aside
          className={`${
            mobileSidebarOpen ? 'block' : 'hidden'
          } md:block w-full md:w-64 bg-slate-900 text-slate-300 shrink-0 border-r border-slate-800 flex flex-col justify-between`}
        >
          <div>
            {/* Sidebar Brand Header */}
            <div className="p-5 border-b border-slate-800 hidden md:block">
              <span className="text-[10px] font-black uppercase tracking-widest text-teal-400 block">LumarQI Build360</span>
              <h2 className="text-base font-black text-white tracking-tight mt-0.5 flex items-center gap-2">
                <Palette className="w-5 h-5 text-teal-400" /> INTERIOR STUDIO
              </h2>
            </div>

            {/* Top-Level Navigation Items */}
            <nav className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-160px)]">
              {INTERIOR_DESIGNER_SIDEBAR_ITEMS.map((item) => {
                const IconComp = item.icon;
                const isActive = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                      isActive
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <IconComp size={16} className={isActive ? 'text-white' : 'text-slate-400'} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* User Profile Footer */}
          <div className="p-4 border-t border-slate-800 flex items-center justify-between bg-slate-950/50">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-teal-600 text-white font-extrabold flex items-center justify-center text-xs shrink-0">
                {user?.name?.[0] || 'D'}
              </div>
              <div className="overflow-hidden text-xs">
                <span className="font-extrabold text-white block truncate">{user?.name || 'Priya Mehta'}</span>
                <span className="text-[10px] text-slate-400 block truncate">{user?.email || 'designer@lumarqi.com'}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 overflow-y-auto">
          <InteriorDesignerStudio activeTab={designerTabMap[section] || 'overview'} />
        </main>
      </div>
    );
  }
  if (role === 'government_assistant') {
    const govTabMap = {
      overview: 'applications',
      'project-requests': 'applications',
      'my-projects': 'applications',
      assessments: 'checklist',
      applications: 'applications',
      permits: 'work-holds',
      nocs: 'work-holds',
      queries: 'applications',
      inspections: 'inspections',
      compliance: 'work-holds',
      renewals: 'work-holds',
      'cc-oc': 'oc-cc',
      fees: 'fees',
      documents: 'documents',
      calendar: 'inspections',
      analytics: 'analytics',
      notifications: 'applications',
      support: 'applications',
      profile: 'profile',
    };

    return (
      <div className="min-h-screen bg-[#F6F7F9] flex flex-col md:flex-row text-left font-sans w-full">
        {/* Mobile Header Bar */}
        <div className="md:hidden p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 block">LumarQI Build360</span>
            <span className="text-sm font-extrabold text-white">GOVERNMENT APPROVAL ASSISTANT</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            className="p-2 text-slate-300 hover:text-white"
          >
            {mobileSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Government Assistant Left Sidebar Navigation */}
        <aside
          className={`${
            mobileSidebarOpen ? 'block' : 'hidden'
          } md:block w-full md:w-64 bg-slate-900 text-slate-300 shrink-0 border-r border-slate-800 flex flex-col justify-between`}
        >
          <div>
            {/* Sidebar Brand Header */}
            <div className="p-5 border-b border-slate-800 hidden md:block">
              <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 block">LumarQI Build360</span>
              <h2 className="text-base font-black text-white tracking-tight mt-0.5 flex items-center gap-2">
                <Landmark className="w-5 h-5 text-indigo-400" /> TOWN PLANNING DEPT
              </h2>
            </div>

            {/* Top-Level Navigation Items */}
            <nav className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-160px)]">
              {GOVERNMENT_ASSISTANT_SIDEBAR_ITEMS.map((item) => {
                const IconComp = item.icon;
                const isActive = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <IconComp size={16} className={isActive ? 'text-white' : 'text-slate-400'} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* User Profile Footer */}
          <div className="p-4 border-t border-slate-800 flex items-center justify-between bg-slate-950/50">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-extrabold flex items-center justify-center text-xs shrink-0">
                {user?.name?.[0] || 'G'}
              </div>
              <div className="overflow-hidden text-xs">
                <span className="font-extrabold text-white block truncate">{user?.name || 'Shri K. V. Raman'}</span>
                <span className="text-[10px] text-slate-400 block truncate">{user?.email || 'govassistant@lumarqi.com'}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 overflow-y-auto">
          <GovernmentAssistantDashboard activeTab={govTabMap[section] || 'applications'} />
        </main>
      </div>
    );
  }

  if (role === 'supplier' || role === 'material_supplier') {
    const supplierTabMap = {
      overview: 'overview',
      catalogue: 'catalogue',
      pricing: 'catalogue',
      rfqs: 'rfqs',
      'my-quotations': 'rfqs',
      orders: 'orders',
      availability: 'catalogue',
      dispatch: 'dispatch',
      'delivery-tracking': 'dispatch',
      'quality-compliance': 'quality',
      'returns-replacements': 'quality',
      invoicing: 'invoicing',
      payments: 'invoicing',
      warranty: 'quality',
      performance: 'performance',
      documents: 'profile',
      notifications: 'overview',
      support: 'overview',
      profile: 'profile',
    };

    return (
      <div className="min-h-screen bg-[#F6F7F9] flex flex-col md:flex-row text-left font-sans w-full">
        {/* Mobile Header Bar */}
        <div className="md:hidden p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 block">LumarQI Build360</span>
            <span className="text-sm font-extrabold text-white">MATERIAL SUPPLIER WORKSPACE</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            className="p-2 text-slate-300 hover:text-white"
          >
            {mobileSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Supplier Left Sidebar Navigation */}
        <aside
          className={`${
            mobileSidebarOpen ? 'block' : 'hidden'
          } md:block w-full md:w-64 bg-slate-900 text-slate-300 shrink-0 border-r border-slate-800 flex flex-col justify-between`}
        >
          <div>
            {/* Sidebar Brand Header */}
            <div className="p-5 border-b border-slate-800 hidden md:block">
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 block">LumarQI Build360</span>
              <h2 className="text-base font-black text-white tracking-tight mt-0.5">MATERIAL SUPPLIER</h2>
            </div>

            {/* Categorized Navigation Items */}
            <nav className="p-3 space-y-4 overflow-y-auto max-h-[calc(100vh-160px)]">
              {['OVERVIEW', 'MATERIAL MANAGEMENT', 'PROCUREMENT', 'DELIVERY & QUALITY', 'FINANCE', 'GENERAL'].map((cat) => {
                const items = SUPPLIER_SIDEBAR_ITEMS.filter((i) => i.category === cat);
                if (!items.length) return null;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="px-3 text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                      {cat}
                    </div>
                    {items.map((item) => {
                      const IconComp = item.icon;
                      const isActive = section === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSection(item.id);
                            setMobileSidebarOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                            isActive
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                          }`}
                        >
                          <IconComp size={16} className={isActive ? 'text-white' : 'text-slate-400'} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </nav>
          </div>

          {/* User Profile Footer */}
          <div className="p-4 border-t border-slate-800 flex items-center justify-between bg-slate-950/50">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-amber-600 text-white font-extrabold flex items-center justify-center text-xs shrink-0">
                {user?.name?.[0] || 'S'}
              </div>
              <div className="overflow-hidden text-xs">
                <span className="font-extrabold text-white block truncate">{user?.name || 'Apex Material Supplies'}</span>
                <span className="text-[10px] text-slate-400 block truncate">{user?.email || 'supplier@lumarqi.com'}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 overflow-y-auto">
          <MaterialSupplierStudio activeTab={supplierTabMap[section] || 'overview'} />
        </main>
      </div>
    );
  }

  const navigateProfile = (tab = 'profile') => {
    setProfileTab(tab);
    setSection('profile');
  };

  const handleNavClick = (navItem) => {
    setSection(navItem.id);
    if (navItem.initialTab) {
      setStudioInitialTab(navItem.initialTab);
    }
    setMobileSidebarOpen(false);
  };

  if (role === 'architect') {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex flex-col md:flex-row text-left font-sans">
        {/* Mobile Header Bar */}
        <div className="md:hidden p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-blue-400 block">LumarQI Build360</span>
            <span className="text-sm font-extrabold text-white">ARCHITECT WORKSPACE</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            className="p-2 text-slate-300 hover:text-white"
          >
            {mobileSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Architect Dedicated Left Sidebar Navigation */}
        <aside
          className={`${
            mobileSidebarOpen ? 'block' : 'hidden'
          } md:block w-full md:w-64 bg-slate-900 text-slate-300 shrink-0 border-r border-slate-800 flex flex-col justify-between`}
        >
          <div>
            {/* Sidebar Brand Header */}
            <div className="p-5 border-b border-slate-800 hidden md:block">
              <span className="text-[10px] font-black uppercase tracking-widest text-blue-400 block">LumarQI Build360</span>
              <h2 className="text-base font-black text-white tracking-tight mt-0.5">ARCHITECT WORKSPACE</h2>
            </div>

            {/* Categorized Navigation Items */}
            <nav className="p-3 space-y-4 overflow-y-auto max-h-[calc(100vh-160px)]">
              {['OVERVIEW', 'PROJECT ENGAGEMENT', 'DESIGN & PLANNING', 'APPROVALS & COORDINATION', 'FINANCE', 'PROJECT CLOSURE', 'GENERAL'].map((cat) => {
                const items = ARCHITECT_SIDEBAR_ITEMS.filter((i) => i.category === cat);
                if (!items.length) return null;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="px-3 text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                      {cat}
                    </div>
                    {items.map((item) => {
                      const IconComp = item.icon;
                      const isActive = section === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavClick(item)}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                            isActive
                              ? 'bg-blue-700 text-white shadow-xs'
                              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                          }`}
                        >
                          <IconComp size={16} className={isActive ? 'text-white' : 'text-slate-400'} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </nav>
          </div>

          {/* User Profile Footer */}
          <div className="p-4 border-t border-slate-800 flex items-center justify-between bg-slate-950/50">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-extrabold flex items-center justify-center text-xs shrink-0">
                {user?.name?.[0] || 'A'}
              </div>
              <div className="overflow-hidden text-xs">
                <span className="font-extrabold text-white block truncate">{user?.name || 'Ar. Rajesh Sharma'}</span>
                <span className="text-[10px] text-slate-400 block truncate">{user?.email || 'architect@lumarqi.com'}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {section === 'overview' && (
            <ArchitectDashboard onNavigateToOnboardingTab={navigateProfile} onNavigateToSection={setSection} />
          )}
          {section === 'project-requests' && (
            <ArchitectProjectRequestsWorkspace onNavigateToMyProjects={() => setSection('my-projects')} onBackToDashboard={() => setSection('overview')} />
          )}
          {section === 'my-projects' && (
            <ArchitectProjects onNavigateToStudio={(tab) => { setStudioInitialTab(tab); setSection('design-studio'); }} />
          )}
          {section === 'feasibility-reviews' && (
            <FeasibilityReviewPanel role="architect" />
          )}

          {/* Architect Dedicated Studio / Project Workspace mapping to specific section */}
          {['design-studio', 'drawing-register', 'consultant-coordination', 'approvals-reviews', 'statutory-approvals', 'site-visits', 'rfis-clarifications', 'change-requests', 'calendar-milestones', 'professional-fees', 'documents', 'reports'].includes(section) && (
            <ArchitectStudioProjectWorkspace initialTab={
              section === 'drawing-register' ? 'drawings' :
              section === 'consultant-coordination' ? 'coordination' :
              section === 'approvals-reviews' ? 'approvals' :
              section === 'statutory-approvals' ? 'permits' :
              section === 'site-visits' ? 'construction' :
              section === 'rfis-clarifications' ? 'rfis' :
              section === 'change-requests' ? 'changes' :
              section === 'calendar-milestones' ? 'schematic' :
              section === 'professional-fees' ? 'approvals' :
              section === 'documents' ? 'drawings' :
              section === 'reports' ? 'handover' :
              studioInitialTab || 'concept'
            } />
          )}

          {section === 'notifications' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Bell size={20} className="text-blue-700" /> Notifications &amp; System Alerts
              </h2>
              <p className="text-xs text-slate-500">Project invitations, offer reviews, client approvals, and RFI notifications.</p>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600">
                All recent selection and project notifications are active.
              </div>
            </div>
          )}

          {section === 'support' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <LifeBuoy size={20} className="text-blue-700" /> Architect Technical Support &amp; Help Desk
              </h2>
              <p className="text-xs text-slate-500">Get technical assistance with CAD blueprint uploads, COA credential verification, and client contract management.</p>
              <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-200 text-xs text-blue-900 space-y-2">
                <span className="font-bold block">Support Channels:</span>
                <p>📧 Email Support: support-architect@lumarqi.com</p>
                <p>📞 Dedicated Line: +91 (040) 800-LUMAR-ARC</p>
              </div>
            </div>
          )}

          {section === 'profile' && (
            <ArchitectOnboardingWorkspace activeTab={profileTab} onTabChange={setProfileTab} onBackToDashboard={() => setSection('overview')} />
          )}
        </main>
      </div>
    );
  }

  // Contractor Workspace Shell
  if (role === 'contractor') {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex flex-col md:flex-row text-left font-sans w-full">
        {/* Mobile Header Bar */}
        <div className="md:hidden p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 block">LumarQI Build360</span>
            <span className="text-sm font-extrabold text-white">CONTRACTOR WORKSPACE</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            className="p-2 text-slate-300 hover:text-white"
          >
            {mobileSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Contractor Left Sidebar Navigation */}
        <aside
          className={`${
            mobileSidebarOpen ? 'block' : 'hidden'
          } md:block w-full md:w-64 bg-slate-900 text-slate-300 shrink-0 border-r border-slate-800 flex flex-col justify-between`}
        >
          <div>
            {/* Sidebar Brand Header */}
            <div className="p-5 border-b border-slate-800 hidden md:block">
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 block">LumarQI Build360</span>
              <h2 className="text-base font-black text-white tracking-tight mt-0.5">CONTRACTOR WORKSPACE</h2>
            </div>

            {/* Categorized Navigation Items */}
            <nav className="p-3 space-y-4 overflow-y-auto max-h-[calc(100vh-160px)]">
              {['OVERVIEW', 'PROJECT MANAGEMENT', 'CONSTRUCTION EXECUTION', 'MATERIAL MANAGEMENT', 'QUALITY & SAFETY', 'FINANCE', 'PROJECT CLOSURE', 'GENERAL'].map((cat) => {
                const items = CONTRACTOR_SIDEBAR_ITEMS.filter((i) => i.category === cat);
                if (!items.length) return null;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="px-3 text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                      {cat}
                    </div>
                    {items.map((item) => {
                      const IconComp = item.icon;
                      const isActive = section === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => { setSection(item.id); setMobileSidebarOpen(false); }}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                            isActive
                              ? 'bg-emerald-700 text-white shadow-xs'
                              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                          }`}
                        >
                          <IconComp size={16} className={isActive ? 'text-white' : 'text-slate-400'} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </nav>
          </div>

          {/* User Profile Footer */}
          <div className="p-4 border-t border-slate-800 flex items-center justify-between bg-slate-950/50">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-extrabold flex items-center justify-center text-xs shrink-0">
                {user?.name?.[0] || 'C'}
              </div>
              <div className="overflow-hidden text-xs">
                <span className="font-extrabold text-white block truncate">{user?.name || 'Vikram Singh (Apex Civil)'}</span>
                <span className="text-[10px] text-slate-400 block truncate">{user?.email || 'contractor@lumarqi.com'}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto space-y-6">
          <ContractorExecutionStudio initialTab={
            section === 'dashboard' ? 'overview' :
            ['tenders', 'my-bids'].includes(section) ? 'tenders' :
            ['contracts', 'my-projects'].includes(section) ? 'contracts' :
            ['schedule-milestones', 'tasks-wbs'].includes(section) ? 'wbs' :
            ['labour-management', 'equipment-management'].includes(section) ? 'labour' :
            ['material-requirements', 'procurement-orders', 'site-inventory'].includes(section) ? 'materials' :
            ['quality-inspections', 'site-safety'].includes(section) ? 'quality' :
            ['change-orders', 'cost-tracking', 'milestone-billing', 'payments'].includes(section) ? 'billing' :
            ['snag-management', 'project-handover', 'documents', 'reports-analytics'].includes(section) ? 'handover' :
            'overview'
          } />
        </main>
      </div>
    );
  }

  // Admin Workspace Shell
  return (
    <div className="admin-workspace w-full h-full flex flex-col bg-slate-50 overflow-hidden text-left font-sans">
      {/* Mobile Header Bar */}
      <div className="md:hidden p-4 bg-white text-slate-900 flex items-center justify-between border-b border-slate-200">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-blue-700 block">LumarQI Build360</span>
          <span className="text-sm font-extrabold text-slate-900">ADMIN WORKSPACE</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          className="p-2 text-slate-500 hover:text-blue-700"
        >
          {mobileSidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Admin Left Sidebar Navigation */}
        <aside
          className={`${
            mobileSidebarOpen ? 'block' : 'hidden'
          } md:block w-full ${adminSidebarCollapsed ? 'md:w-[76px]' : 'md:w-60'} bg-white text-slate-600 shrink-0 border-r border-slate-200 flex flex-col justify-between transition-all duration-300 ease-in-out`}
        >
          <div>
            {/* Sidebar Brand Header */}
            <div className={`p-4 border-b border-slate-200 hidden md:flex items-center ${adminSidebarCollapsed ? 'justify-center' : 'justify-between'}`}>
              {!adminSidebarCollapsed && <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-blue-400 block">LumarQI Build360</span>
              <h2 className="text-base font-black text-slate-900 tracking-tight mt-0.5">ADMIN WORKSPACE</h2>
              </div>}
              <button type="button" title={adminSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-label={adminSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setAdminSidebarCollapsed((collapsed) => !collapsed)} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-blue-700">
                {adminSidebarCollapsed ? <ChevronRight size={16}/> : <ChevronLeft size={16}/>}
              </button>
            </div>

            {/* Categorized Navigation Items */}
            <nav className={`p-3 space-y-4 overflow-y-auto max-h-[calc(100vh-160px)] ${adminSidebarCollapsed ? 'md:px-2' : ''}`}>
              {['OVERVIEW', 'USER MANAGEMENT', 'PLATFORM OPERATIONS', 'ADMINISTRATION'].map((cat) => {
                const items = ADMIN_SIDEBAR_ITEMS.filter((i) => i.category === cat);
                if (!items.length) return null;
                return (
                  <div key={cat} className="space-y-1">
                    <div className={`px-3 text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1 ${adminSidebarCollapsed ? 'md:hidden' : ''}`}>
                      {cat}
                    </div>
                    {items.map((item) => {
                      if (item.isGroup) {
                        const isGroupActive = item.children.some((child) => section === child.id);
                        return (
                          <div key={item.id} className="space-y-1">
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setStakeholdersOpen((prev) => !prev)}
                              title={adminSidebarCollapsed ? item.label : undefined}
                              className={`w-full flex items-center justify-between text-left ${adminSidebarCollapsed ? 'justify-center px-2' : 'px-3'} py-2.5 rounded-xl font-semibold text-xs cursor-pointer ${
                                isGroupActive ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <item.icon size={16} className={isGroupActive ? 'text-blue-700' : 'text-slate-400'} />
                                <span className={adminSidebarCollapsed ? 'md:hidden' : ''}>{item.label}</span>
                              </div>
                              {!adminSidebarCollapsed && (stakeholdersOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
                            </button>
                            {(!adminSidebarCollapsed && stakeholdersOpen) && (
                              <div className="pl-6 space-y-1 pt-1 transition-all duration-200">
                                {item.children.map((child) => {
                                  const ChildIcon = child.icon;
                                  const isChildActive = section === child.id;
                                  return (
                                    <button
                                      key={child.id}
                                      type="button"
                                      onClick={() => { setSection(child.id); setMobileSidebarOpen(false); }}
                                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium text-xs text-left cursor-pointer transition-colors ${
                                        isChildActive ? 'bg-blue-100 text-blue-800 font-semibold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                                      }`}
                                    >
                                      <ChildIcon size={14} className={isChildActive ? 'text-blue-700' : 'text-slate-400'} />
                                      <span>{child.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      }
                      const IconComp = item.icon;
                      const isActive = section === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => { setSection(item.id); setMobileSidebarOpen(false); }}
                          title={adminSidebarCollapsed ? item.label : undefined}
                          className={`w-full flex items-center text-left ${adminSidebarCollapsed ? 'justify-center px-2' : 'justify-start gap-3 px-3'} py-2.5 rounded-xl font-semibold text-xs cursor-pointer ${
                            isActive
                              ? 'bg-blue-50 text-blue-700'
                              : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          <IconComp size={16} className={isActive ? 'text-blue-700' : 'text-slate-400'} />
                          <span className={adminSidebarCollapsed ? 'md:hidden' : ''}>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </nav>
          </div>

          {/* User Profile Footer */}
          <div className={`p-4 border-t border-slate-200 flex items-center ${adminSidebarCollapsed ? 'justify-center' : 'justify-between'} bg-slate-50`}>
            {!adminSidebarCollapsed && <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-blue-700 text-white font-extrabold flex items-center justify-center text-xs shrink-0">
                {user?.name?.[0] || 'A'}
              </div>
              <div className="overflow-hidden text-xs">
                <span className="font-extrabold text-slate-900 block truncate">{user?.name || 'Build360 System Administrator'}</span>
                <span className="text-[10px] text-slate-500 block truncate">{user?.email || 'admin@lumarqi.com'}</span>
              </div>
            </div>}
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto space-y-6 bg-slate-50 text-left">
          {section === 'customers' && <AdminCustomerManagementPanel />}
          {section === 'architects' && <AdminArchitectManagementPanel />}
          {section === 'contractors' && <AdminContractorManagementPanel />}
          {section === 'material-suppliers' && <AdminMaterialSupplierManagementPanel />}
          {section === 'gov-assistants' && <AdminGovernmentAssistantManagementPanel />}
          {section === 'interior-designers' && <AdminInteriorDesignerManagementPanel />}
          {['dashboard', 'operations'].includes(section) && (
            <AdminOperationsPanel onNavigate={(sec) => setSection(sec)} />
          )}
          {section === 'settings' && <><AdminOperationsSection section="settings" /><AdminSessionPolicyPanel /></>}
          {['account-provisioning', 'notifications', 'reports-analytics', 'audit-logs', 'profile'].includes(section) && (
            <AdminOperationsSection section={section} />
          )}
          {section === 'verification' && <AdminVerificationPanel />}
          {section === 'projects' && <AdminProjectManagementPanel />}
          {section === 'ownership' && <FeasibilityReviewPanel role="admin" />}
          {section === 'approvals-compliance' && <AdminApprovalsCompliancePanel />}
          {section === 'engagements' && <AdminEngagementGovernancePanel />}
          {section === 'payments-transactions' && <AdminPaymentsTransactionsPanel />}
          {section === 'support-disputes' && <AdminSupportDisputePanel />}
        </main>
      </div>
    </div>
  );
}

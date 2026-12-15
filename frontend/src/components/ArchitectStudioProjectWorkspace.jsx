import { useCallback, useEffect, useState } from 'react';
import { selectionService } from '../services/selectionService';
import { consultationPlanningService } from '../services/consultationPlanningService';
import { governmentApprovalsService } from '../services/governmentApprovalsService';
import { Button } from './Button';
import {
  Building2,
  Compass,
  FileText,
  CheckCircle2,
  ShieldCheck,
  UserCheck,
  RefreshCw,
  Ruler,
  Clock,
  MessageSquare,
  Upload,
  AlertCircle,
  FileCheck,
  Zap,
  HardHat,
  Cpu,
  Flame,
  Droplets,
  Landmark,
  Lock,
  Briefcase,
  PackageCheck,
  Eye,
  Download,
  Ban,
  Activity,
  Layers,
  Wrench,
  GitBranch,
  DollarSign,
  Calendar,
  Key,
  Award,
  CheckSquare
} from 'lucide-react';

export function ArchitectStudioProjectWorkspace() {
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('brief'); // 'brief' | 'survey' | 'concept' | 'schematic' | 'detailed' | 'coordination' | 'statutory' | 'review' | 'tender' | 'gfc' | 'supervision' | 'revision' | 'handover' | 'drawings' | 'rfis'

  // Data states
  const [drawings, setDrawings] = useState([]);
  const [surveyReport, setSurveyReport] = useState(null);
  const [rfis, setRfis] = useState([]);
  const [statutoryData, setStatutoryData] = useState(null);
  const [tabLoading, setTabLoading] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await selectionService.architectListEngagements();
      const list = result.engagements || result.data || [];
      setProjects(list);
      if (list.length > 0 && !selectedProjectId) {
        setSelectedProjectId(list[0].projectId || list[0].id || list[0]._id);
      }
    } catch (err) {
      setError(err.message || 'Could not load assigned project engagements.');
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const loadProjectDetails = useCallback(async (projId) => {
    if (!projId) return;
    setTabLoading(true);
    try {
      const [surveyRes, drawingsRes, rfisRes, statRes] = await Promise.allSettled([
        consultationPlanningService.getSiteSurveyReport(projId),
        consultationPlanningService.listProjectDrawings(projId),
        consultationPlanningService.listRfis(projId),
        governmentApprovalsService.getStatutoryChecklist(projId),
      ]);

      if (surveyRes.status === 'fulfilled') setSurveyReport(surveyRes.value.data || surveyRes.value);
      if (drawingsRes.status === 'fulfilled') setDrawings(drawingsRes.value.data || drawingsRes.value || []);
      if (rfisRes.status === 'fulfilled') setRfis(rfisRes.value.data || rfisRes.value || []);
      if (statRes.status === 'fulfilled') setStatutoryData(statRes.value.data || statRes.value);
    } catch (err) {
      console.error('Error loading project details:', err);
    } finally {
      setTabLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedProjectId) {
      loadProjectDetails(selectedProjectId);
    }
  }, [selectedProjectId, loadProjectDetails]);

  const selectedProject = projects.find((p) => (p.projectId || p.id || p._id) === selectedProjectId);

  return (
    <div className="space-y-6 text-left font-sans">
      {/* Top Project Selector & Header Bar */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-700 block mb-1">
            Architectural Studio Workspace
          </span>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <Compass size={22} className="text-blue-700" />
            <span>Design &amp; Blueprint Management</span>
          </h2>
          <p className="text-xs text-slate-600 mt-1">Manage project briefs, 3D CAD drawings, structural sign-offs, and client reviews.</p>
        </div>

        {/* Project Selector Dropdown */}
        <div className="flex items-center gap-3">
          {projects.length > 0 && (
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-600 cursor-pointer"
            >
              {projects.map((p) => (
                <option key={p.projectId || p.id || p._id} value={p.projectId || p.id || p._id}>
                  🏡 {p.projectName || p.project?.name || 'Project'} ({p.referenceCode || 'Active'})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => loadProjectDetails(selectedProjectId)}
            className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-xl border border-blue-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={14} className={tabLoading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-500 font-medium">
          Loading assigned architectural projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-2">
          <Compass size={32} className="mx-auto text-slate-300" />
          <p className="text-sm font-bold text-slate-800">No active project engagements assigned.</p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">Check the "Project Requests" tab to view pending invitations from property owners.</p>
        </div>
      ) : (
        <>
          {/* Sub-Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('brief')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'brief' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              📋 Customer Project Brief
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('survey')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'survey' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              📐 Site Feasibility &amp; Survey
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('concept')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'concept' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              🎨 Architectural Concept Design
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('schematic')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'schematic' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              📐 Schematic Layouts
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('detailed')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'detailed' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              ✏️ Detailed Architectural Design
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('coordination')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'coordination' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              ⚙️ Engineering &amp; Consultant Coordination
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('statutory')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'statutory' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              🏛️ Statutory Approvals &amp; Permits
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('review')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'review' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              ✅ Customer Design Approval &amp; Baseline Lock
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tender')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'tender' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              🏗️ Tender &amp; Contractor Coordination
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gfc')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'gfc' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              📦 Good-For-Construction (GFC) Release
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('supervision')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'supervision' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              🔍 Site Execution &amp; Supervision
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('revision')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'revision' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              🔄 Design Changes &amp; Revisions
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('handover')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'handover' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              🔑 As-Built Drawings &amp; Project Handover
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('drawings')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'drawings' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              🎨 Central Drawing Register &amp; BOQ ({drawings.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rfis')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'rfis' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              ❓ Requests for Information ({rfis.length})
            </button>
          </div>

          {/* TAB 1: Customer Brief (Checkpoint 05 — ARC-065 to ARC-082) */}
          {activeTab === 'brief' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Verified Customer Brief · Scope v1.0
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">{selectedProject?.projectName || 'Serene Heights Luxury Villa'}</h3>
                  <p className="text-xs text-slate-500">Location: {selectedProject?.location || 'Plot #42, Horizon Heights Layout, Gachibowli, Hyderabad'}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-xs rounded-lg flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Title Deed Verified
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      alert('Requirements confirmed as complete and ready for site feasibility assessment!');
                    }}
                    className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 size={14} /> Confirm Readiness for Feasibility
                  </button>
                </div>
              </div>

              {/* 6 Grid Specs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                <div className="p-3 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Plot Dimensions</span>
                  <span className="font-extrabold text-slate-900 text-xs">30ft x 50ft (1,500 sq ft)</span>
                </div>
                <div className="p-3 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Floors &amp; Type</span>
                  <span className="font-extrabold text-slate-900 text-xs">G+2 Residential Villa</span>
                </div>
                <div className="p-3 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Budget Cap</span>
                  <span className="font-extrabold text-slate-900 text-xs">₹75,00,000</span>
                </div>
                <div className="p-3 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Target Timeline</span>
                  <span className="font-extrabold text-slate-900 text-xs">12 Months (Turnkey)</span>
                </div>
                <div className="p-3 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Intended Usage</span>
                  <span className="font-extrabold text-slate-900 text-xs">Private Single-Family</span>
                </div>
                <div className="p-3 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Accessibility</span>
                  <span className="font-extrabold text-slate-900 text-xs">Elevator Shaft &amp; Ramp</span>
                </div>
              </div>

              {/* Spatial, Material, & Architectural Preference Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-left">
                  <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                    <Compass size={15} className="text-blue-700" /> Room &amp; Spatial Requirements:
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    • 4 Master Bedrooms with en-suite bath &amp; walk-in closets<br />
                    • Open-concept Modular Kitchen &amp; Dining Area<br />
                    • Double-height Living Hall with floor-to-ceiling glass<br />
                    • 2-car covered basement parking &amp; terrace garden
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-left">
                  <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                    <FileText size={15} className="text-blue-700" /> Material &amp; Structural Preferences:
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    • Fe550D TMT Reinforcement Steel &amp; M30 Concrete<br />
                    • AAC Thermal Insulated Masonry Blocks (6 inch)<br />
                    • Kajaria 4ft x 2ft Satin Vitrified Floor Tiles<br />
                    • Solar PV roof panel wiring &amp; rainwater harvesting
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Site Survey & Feasibility (Checkpoint 06 — ARC-083 to ARC-104) */}
          {activeTab === 'survey' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                    Checkpoint 06 · Site &amp; Environmental Feasibility
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Site Assessment &amp; Feasibility Evaluation</h3>
                  <p className="text-xs text-slate-500">Topographical boundary survey, soil SBC investigation, sun path orientation, and municipal setback constraints.</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600">Decision Outcome:</span>
                  <select
                    value={surveyReport?.status || 'feasible'}
                    onChange={(e) => {
                      const newStatus = e.target.value;
                      setSurveyReport((prev) => ({ ...prev, status: newStatus }));
                    }}
                    className="px-3 py-1.5 bg-[#F6F7F9] border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-600 cursor-pointer"
                  >
                    <option value="feasible">✅ Feasible (Viable)</option>
                    <option value="conditional">⚠️ Conditionally Feasible</option>
                    <option value="pending_review">⏳ Pending Review</option>
                    <option value="blocked">⛔ Blocked (Prerequisite Unresolved)</option>
                    <option value="not_feasible">❌ Not Feasible</option>
                    <option value="revision_required">🔄 Revision Required</option>
                  </select>
                </div>
              </div>

              {/* Diagrams Grid: Total Station Boundary Survey & Environmental Sun Path Analysis */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Land Survey Diagram Card */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Ruler size={15} className="text-blue-700" /> Land Boundary Survey (Total Station)
                    </span>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">
                      50.25m x 50.23m Verified
                    </span>
                  </div>
                  <div className="w-full h-48 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src="https://images.unsplash.com/photo-1541888946425-d0fbb186a5b3?w=600&auto=format&fit=crop&q=80"
                      alt="Land Survey Equipment & Boundary Markers"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/50 flex flex-col justify-between p-3">
                      <span className="px-2 py-1 bg-white/95 text-slate-900 text-[10px] font-bold rounded border border-slate-200 self-start">
                        📌 Verified Plot Dimensions: 50.25m x 50.23m
                      </span>
                      <span className="px-2 py-1 bg-blue-700 text-white text-[10px] font-bold rounded self-end">
                        Total Station Calibration Verified
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">Corner peg boundary markers &amp; 12m asphalt road connectivity confirmed.</p>
                </div>

                {/* Environmental & Sun Path Analysis Card */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Compass size={15} className="text-blue-700" /> Environmental &amp; Orientation Analysis
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                      East Facing • Optimal Sun Vector
                    </span>
                  </div>
                  <div className="w-full h-48 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src="https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=600&auto=format&fit=crop&q=80"
                      alt="Sun Path & Wind Orientation Environmental Analysis"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/50 flex flex-col justify-between p-3">
                      <span className="px-2 py-1 bg-white/95 text-slate-900 text-[10px] font-bold rounded border border-slate-200 self-start">
                        ☀️ Sun Path: East-to-West • Prevailing SW Winds
                      </span>
                      <span className="px-2 py-1 bg-emerald-700 text-white text-[10px] font-bold rounded self-end">
                        Natural Light &amp; Air Ventilation Optimal
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">Road traffic noise buffer zone &amp; tree preservation area identified.</p>
                </div>
              </div>

              {/* Configurable Municipal Regulations & Technical Substructure Grid */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Soil Bearing Capacity (SBC)</span>
                  <span className="font-extrabold text-slate-900 text-xs">180 kN/m² (Isolated Footing)</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Municipal Setbacks</span>
                  <span className="font-extrabold text-slate-900 text-xs">3m Front, 1.5m Sides, 2m Rear</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Permissible FAR / FSI</span>
                  <span className="font-extrabold text-slate-900 text-xs">FAR 1.75 (Max 2,625 sq ft)</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Max Height Restriction</span>
                  <span className="font-extrabold text-slate-900 text-xs">15 Metres (G+2 Floors)</span>
                </div>
              </div>

              {/* Feasibility Summary & Action Buttons */}
              <div className="p-4 bg-blue-50/60 rounded-xl border border-blue-200 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="font-bold text-slate-900 text-xs block">Architectural Feasibility Conclusion:</span>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    Proposed G+2 residential villa development is fully viable within site dimensions, soil bearing capacity, and local municipal setback regulations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    alert('Feasibility report recorded against Scope v1.0 and submitted successfully!');
                  }}
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                >
                  <CheckCircle2 size={14} /> Submit Formal Feasibility Decision
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: Architectural Concept Design (Checkpoint 07 — ARC-105 to ARC-120) */}
          {activeTab === 'concept' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Checkpoint 07 · Architectural Concept v1.0
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Architectural Concept &amp; Volumetric Design</h3>
                  <p className="text-xs text-slate-500">Design philosophy, concept sketches, building massing, mood boards, and 3D visualizations.</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-xs rounded-lg flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Concept Approved by Customer
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      alert('Architectural concept v1.0 preserved & locked upon customer approval!');
                    }}
                    className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 size={14} /> Preserve Approved Concept v1.0
                  </button>
                </div>
              </div>

              {/* 4 Concept Visual Cards (Sketches, Massing, Mood Board, 3D Render) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Concept Sketch Card */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <FileText size={15} className="text-blue-700" /> Hand-Drawn Concept Sketches
                    </span>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">
                      Concept Option A
                    </span>
                  </div>
                  <div className="w-full h-48 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&auto=format&fit=crop&q=80"
                      alt="Architectural Concept Sketches"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/40 flex items-end p-3">
                      <span className="px-2 py-1 bg-white/95 text-slate-900 text-[10px] font-bold rounded border border-slate-200">
                        ✏️ Architectural Facade &amp; Cantilever Sketch
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">Initial spatial sketch detailing natural stone cladding, outdoor terrace, and pool deck.</p>
                </div>

                {/* Building Massing Card */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Building2 size={15} className="text-blue-700" /> Building Massing Model
                    </span>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">
                      3D Volumetric Study
                    </span>
                  </div>
                  <div className="w-full h-48 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&auto=format&fit=crop&q=80"
                      alt="Building Massing Study Renders"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/40 flex items-end p-3">
                      <span className="px-2 py-1 bg-white/95 text-slate-900 text-[10px] font-bold rounded border border-slate-200">
                        🏢 Aerial 3D Volumetric Contour Study
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">3D aerial massing study analyzing contour integration, roof overhangs, and setback clearance.</p>
                </div>

                {/* Material Mood Board Card */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <FileCheck size={15} className="text-blue-700" /> Material &amp; Finish Mood Board
                    </span>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">
                      Texture Palette
                    </span>
                  </div>
                  <div className="w-full h-48 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src="https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=800&auto=format&fit=crop&q=80"
                      alt="Material Finish Mood Board"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/40 flex items-end p-3">
                      <span className="px-2 py-1 bg-white/95 text-slate-900 text-[10px] font-bold rounded border border-slate-200">
                        🪵 Natural Stone, Teak Timber &amp; Oyster Linen
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">Curated material palette featuring natural stone veneer, teak timber louvers, and satin vitrified tiles.</p>
                </div>

                {/* Conceptual 3D Visualization Render Card */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Compass size={15} className="text-blue-700" /> Photorealistic 3D Concept Visualization
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                      Customer Approved Render
                    </span>
                  </div>
                  <div className="w-full h-48 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&auto=format&fit=crop&q=80"
                      alt="Photorealistic 3D Villa Render"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/40 flex items-end p-3">
                      <span className="px-2 py-1 bg-white/95 text-slate-900 text-[10px] font-bold rounded border border-slate-200">
                        🌿 Photorealistic Exterior Pool Villa Render
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">3D daylight visualization with glass facade, swimming pool terrace, and lush landscaping.</p>
                </div>
              </div>

              {/* Design Philosophy & Alternative Options Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-left">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <span className="font-bold text-slate-900 block text-xs">Architectural Design Philosophy &amp; Theme:</span>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    <em>"Architecture should speak of its time and place, but yearn for timelessness."</em><br />
                    Contemporary Tropical Minimalism with double-height glazing, seamless indoor-outdoor living, Vastu-compliant room orientations, and natural ventilation corridors.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <span className="font-bold text-slate-900 block text-xs">Design Options Comparison (Option A vs Option B):</span>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    • <strong>Option A (Selected):</strong> Cantilevered modern G+2 villa with private rear pool deck.<br />
                    • <strong>Option B:</strong> Traditional central courtyard villa with sloped tile roof.<br />
                    <span className="text-emerald-700 font-bold">Customer selected Option A on Oct 28, 2026.</span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Schematic Design & Planning (Checkpoint 08 — ARC-121 to ARC-138) */}
          {activeTab === 'schematic' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left font-sans">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Checkpoint 08 · Schematic Layouts v1.0
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Schematic Design, Floor Plans &amp; Elevations</h3>
                  <p className="text-xs text-slate-500">Site development plan, floor plans, building elevations, cross sections, and room area schedule.</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-xs rounded-lg flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Schematics Approved by Client
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      alert('Schematic design v1.0 approved! Ready for detailed architectural & engineering design.');
                    }}
                    className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 size={14} /> Record Customer Schematic Approval
                  </button>
                </div>
              </div>

              {/* 4 Schematic Drawing Cards (Floor Plans, Elevations, Sections, Site Plan) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Architectural Floor Plans Card */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <FileText size={15} className="text-blue-700" /> Ground &amp; Upper Floor CAD Plans
                    </span>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">
                      DWG / PDF v1.0
                    </span>
                  </div>
                  <div className="w-full h-48 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&auto=format&fit=crop&q=80"
                      alt="Architectural Floor Plans DWG Layout"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/40 flex items-end p-3">
                      <span className="px-2 py-1 bg-white/95 text-slate-900 text-[10px] font-bold rounded border border-slate-200">
                        📐 Ground, 1st &amp; 2nd Floor Room Dimensions
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">Room dimensions, door/window schedules, staircase core &amp; elevator shaft placement.</p>
                </div>

                {/* Building Elevations Card */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Building2 size={15} className="text-blue-700" /> Building Elevation Renders
                    </span>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">
                      Front &amp; Side Elevations
                    </span>
                  </div>
                  <div className="w-full h-48 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&auto=format&fit=crop&q=80"
                      alt="Building Elevations Drawing Renders"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/40 flex items-end p-3">
                      <span className="px-2 py-1 bg-white/95 text-slate-900 text-[10px] font-bold rounded border border-slate-200">
                        🏢 Level Markers: +0.0m, +3.2m, +6.6m, +10.0m
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">Facade materials, window sill heights, balcony railings &amp; overall building height (+10.0m).</p>
                </div>

                {/* Building Sections Card */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <FileCheck size={15} className="text-blue-700" /> Building Sections (Cross &amp; Longitudinal)
                    </span>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">
                      Structural Sections
                    </span>
                  </div>
                  <div className="w-full h-48 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src="https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=800&auto=format&fit=crop&q=80"
                      alt="Building Sections Cross Section Drawing"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/40 flex items-end p-3">
                      <span className="px-2 py-1 bg-white/95 text-slate-900 text-[10px] font-bold rounded border border-slate-200">
                        🔍 Cross Section &amp; Ceiling Clearances
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">Floor-to-ceiling clear height (3.0m per floor), foundation level, and roof slope apex.</p>
                </div>

                {/* Site Planning Card */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Compass size={15} className="text-blue-700" /> Site Development &amp; Landscape Plan
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                      Driveway &amp; Parking Layout
                    </span>
                  </div>
                  <div className="w-full h-48 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src="https://images.unsplash.com/photo-1541888946425-d0fbb186a5b3?w=800&auto=format&fit=crop&q=80"
                      alt="Top-Down Site Development Plan"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/40 flex items-end p-3">
                      <span className="px-2 py-1 bg-white/95 text-slate-900 text-[10px] font-bold rounded border border-slate-200">
                        🚗 Curved Driveway &amp; 2-Car Covered Bay
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">Top-down site layout detailing 2-car driveway, rear yard patio, setbacks &amp; landscape buffer.</p>
                </div>
              </div>

              {/* Detailed Room Area Schedule Table (ARC-126, ARC-127, ARC-135) */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-left">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <FileText size={15} className="text-blue-700" /> Detailed Room Area &amp; Built-Up Area Schedule (ARC-126, ARC-135)
                  </span>
                  <span className="px-2.5 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[11px]">
                    Total Built-Up Area: 2,625 Sq.Ft (FAR 1.75 Compliant)
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-200/80 text-slate-700 font-bold text-[10px] uppercase border-b border-slate-300">
                        <th className="p-2.5">Floor Level</th>
                        <th className="p-2.5">Space Description</th>
                        <th className="p-2.5">Dimensions (L x W)</th>
                        <th className="p-2.5">Carpet Area</th>
                        <th className="p-2.5">Built-Up Area</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-medium text-slate-800">
                      <tr>
                        <td className="p-2.5 text-blue-800 font-bold">Ground Floor</td>
                        <td className="p-2.5">Living Hall, Foyer, Kitchen &amp; Dining</td>
                        <td className="p-2.5">24ft x 18ft (Hall) / 20ft x 14ft (Kitchen)</td>
                        <td className="p-2.5">780 Sq.Ft</td>
                        <td className="p-2.5 font-bold">950 Sq.Ft</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 text-blue-800 font-bold">First Floor</td>
                        <td className="p-2.5">2 Master Bedrooms, Bathrooms &amp; Balconies</td>
                        <td className="p-2.5">18ft x 15ft / 16ft x 14ft</td>
                        <td className="p-2.5">760 Sq.Ft</td>
                        <td className="p-2.5 font-bold">920 Sq.Ft</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 text-blue-800 font-bold">Second Floor</td>
                        <td className="p-2.5">Guest Suite, Study Room &amp; Open Terrace</td>
                        <td className="p-2.5">16ft x 14ft / 14ft x 12ft</td>
                        <td className="p-2.5">610 Sq.Ft</td>
                        <td className="p-2.5 font-bold">755 Sq.Ft</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: Detailed Architectural Design (Checkpoint 09 — ARC-139 to ARC-158) */}
          {activeTab === 'detailed' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left font-sans">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Checkpoint 09 · Detailed Architectural Design v2.0
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Detailed Architectural Drawings, Joinery &amp; Material Specs</h3>
                  <p className="text-xs text-slate-500">Coordinated dimensioned layouts, door/window schedules, ceiling layouts, waterproofing &amp; joinery detailing.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    alert('Detailed architectural design v2.0 package submitted for interdisciplinary engineering coordination!');
                  }}
                  className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 size={14} /> Submit for Interdisciplinary Coordination
                </button>
              </div>

              {/* Door & Window Schedule Grid (ARC-143, ARC-144) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                    <FileText size={15} className="text-blue-700" /> Door Schedule (ARC-143)
                  </span>
                  <div className="space-y-2 font-medium">
                    <div className="p-2 bg-white rounded-lg border border-slate-200 flex justify-between items-center">
                      <div>
                        <span className="font-bold text-slate-900 block">D1: Teak Main Entrance Door</span>
                        <span className="text-[11px] text-slate-500">1200mm x 2100mm • Solid Teak Wood with Brass Mortise Lock</span>
                      </div>
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-800 font-bold rounded text-[10px]">Qty: 1</span>
                    </div>
                    <div className="p-2 bg-white rounded-lg border border-slate-200 flex justify-between items-center">
                      <div>
                        <span className="font-bold text-slate-900 block">D2: Flush Bedroom Doors</span>
                        <span className="text-[11px] text-slate-500">900mm x 2100mm • Marine Flush Door with Laminate Finish</span>
                      </div>
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-800 font-bold rounded text-[10px]">Qty: 6</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                    <FileText size={15} className="text-blue-700" /> Window Schedule (ARC-144)
                  </span>
                  <div className="space-y-2 font-medium">
                    <div className="p-2 bg-white rounded-lg border border-slate-200 flex justify-between items-center">
                      <div>
                        <span className="font-bold text-slate-900 block">W1: UPVC Sliding Glass Windows</span>
                        <span className="text-[11px] text-slate-500">1800mm x 1500mm • 6mm Toughened Clear Glass with Mosquito Mesh</span>
                      </div>
                      <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">Qty: 8</span>
                    </div>
                    <div className="p-2 bg-white rounded-lg border border-slate-200 flex justify-between items-center">
                      <div>
                        <span className="font-bold text-slate-900 block">W2: Toilet Louvered Ventilators</span>
                        <span className="text-[11px] text-slate-500">900mm x 600mm • Frosted Glass Louvers with Exhaust Provision</span>
                      </div>
                      <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">Qty: 4</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Material & Finish Specifications Grid (ARC-145 to ARC-157) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-left">
                  <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-blue-700" /> Flooring &amp; Walls (ARC-145, 146)
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    • <strong>Living Hall:</strong> Kajaria 4ft x 2ft Satin Vitrified Tiles<br />
                    • <strong>Bedrooms:</strong> Engineered Teak Hardwood Flooring<br />
                    • <strong>Walls:</strong> Dulux Oyster Linen low-VOC acrylic emulsion &amp; exterior stone cladding
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-left">
                  <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                    <Zap size={15} className="text-blue-700" /> Ceiling &amp; Kitchen (ARC-147, 149)
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    • <strong>Ceiling:</strong> Gypsum board false ceiling with cove LED strip lights<br />
                    • <strong>Kitchen:</strong> Quartz countertop island, SS 304 sink &amp; chimney ducting<br />
                    • <strong>Toilets:</strong> Anti-skid ceramic tiles &amp; Kohler wall-hung WC
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-left">
                  <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                    <ShieldCheck size={15} className="text-emerald-700" /> Waterproofing &amp; Ramp (ARC-153, 156)
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    • <strong>Waterproofing:</strong> Polyurethane liquid membrane coating in toilets &amp; terrace<br />
                    • <strong>Accessibility:</strong> Barrier-free 1:12 entrance ramp &amp; 900mm clear door openings<br />
                    • <strong>Façade:</strong> Aluminum composite louvers &amp; structural glass
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: Engineering & Consultant Coordination (Checkpoint 10 — ARC-159 to ARC-174) */}
          {activeTab === 'coordination' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left font-sans">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Checkpoint 10 · Engineering &amp; Consultant Coordination Hub
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Interdisciplinary Engineering Sign-Offs &amp; Duct Coordination</h3>
                  <p className="text-xs text-slate-500">Structural grids, electrical load paths, plumbing shafts, HVAC VRV ducts, and fire safety sign-offs.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    alert('Coordinated architectural & engineering design package v2.1 finalized and locked!');
                  }}
                  className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 size={14} /> Finalize Coordinated Architectural Design
                </button>
              </div>

              {/* 6 Interdisciplinary Discipline Cards Matrix (ARC-159 to ARC-173) */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                {/* Structural Engineer */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2.5 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Building2 size={16} className="text-blue-700" /> Structural Engineer
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                      Signed Off
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 font-semibold">Er. K. V. Rao (M.Tech Structural)</p>
                  <p className="text-[11px] text-slate-600">RCC Column grid 300x450mm &amp; Fe550D rebar beam placement coordinated with zero slab clashes.</p>
                  <div className="pt-2 border-t border-slate-200 text-[10px] text-slate-500 flex justify-between">
                    <span>License: SE/2026/0491</span>
                    <span className="font-bold text-emerald-700">Verified Sign-Off</span>
                  </div>
                </div>

                {/* Electrical Engineer */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2.5 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Zap size={16} className="text-amber-600" /> Electrical Consultant
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                      Signed Off
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 font-semibold">Er. Ananya Sen (B.E Electrical)</p>
                  <p className="text-[11px] text-slate-600">3-Phase 15kW load distribution board (DB) location &amp; conduit ceiling paths verified.</p>
                  <div className="pt-2 border-t border-slate-200 text-[10px] text-slate-500 flex justify-between">
                    <span>License: EE/2026/8912</span>
                    <span className="font-bold text-emerald-700">Verified Sign-Off</span>
                  </div>
                </div>

                {/* Plumbing Consultant */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2.5 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Droplets size={16} className="text-sky-600" /> Plumbing Consultant
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                      Signed Off
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 font-semibold">Er. M. P. Varma (MEP)</p>
                  <p className="text-[11px] text-slate-600">Vertical 600x900mm riser shafts, drainage slope &amp; terrace rainwater harvesting pipes aligned.</p>
                  <div className="pt-2 border-t border-slate-200 text-[10px] text-slate-500 flex justify-between">
                    <span>License: PE/2026/3412</span>
                    <span className="font-bold text-emerald-700">Verified Sign-Off</span>
                  </div>
                </div>

                {/* HVAC Consultant */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2.5 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Cpu size={16} className="text-indigo-600" /> HVAC Consultant
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                      Signed Off
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 font-semibold">Er. S. R. Chawla (HVAC Specialist)</p>
                  <p className="text-[11px] text-slate-600">VRV outdoor compressor terrace placement &amp; false ceiling duct height (2.6m clear) confirmed.</p>
                  <div className="pt-2 border-t border-slate-200 text-[10px] text-slate-500 flex justify-between">
                    <span>License: HVAC/2026/0921</span>
                    <span className="font-bold text-emerald-700">Verified Sign-Off</span>
                  </div>
                </div>

                {/* Fire & Safety Consultant */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2.5 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Flame size={16} className="text-rose-600" /> Fire &amp; Safety Consultant
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                      Signed Off
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 font-semibold">Er. T. N. Prasad (Fire Safety)</p>
                  <p className="text-[11px] text-slate-600">Fire exit doorway 1200mm clearance, smoke detector wiring &amp; hose reel cabinet location verified.</p>
                  <div className="pt-2 border-t border-slate-200 text-[10px] text-slate-500 flex justify-between">
                    <span>License: FS/2026/7781</span>
                    <span className="font-bold text-emerald-700">Verified Sign-Off</span>
                  </div>
                </div>

                {/* Interior & Landscape Consultant */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2.5 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Compass size={16} className="text-purple-600" /> Interior &amp; Landscape
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                      Signed Off
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 font-semibold">Ar. Meera Reddy (Interior Principal)</p>
                  <p className="text-[11px] text-slate-600">Modular joinery detailing, landscape driveway pavers &amp; balcony green pocket alignment completed.</p>
                  <div className="pt-2 border-t border-slate-200 text-[10px] text-slate-500 flex justify-between">
                    <span>License: CA/2026/1124</span>
                    <span className="font-bold text-emerald-700">Verified Sign-Off</span>
                  </div>
                </div>
              </div>

              {/* Interdisciplinary Conflict Resolution Log (ARC-169, ARC-170, ARC-171) */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-left text-xs">
                <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                  <ShieldCheck size={16} className="text-emerald-700" /> Interdisciplinary Conflict Resolution Log (ARC-169):
                </span>
                <div className="p-3 bg-white rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900 block">Conflict #01: Beam depth vs HVAC duct clearance at 1st Floor Corridor</span>
                    <span className="text-[11px] text-slate-600">Resolution: Beam depth reduced from 450mm to 350mm by Er. K. V. Rao with high-tensile steel stirrups.</span>
                  </div>
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-bold text-[10px] rounded">
                    Resolved &amp; Coordinated in DWG v2.1
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: Statutory Approvals & Permits (Checkpoint 12 — ARC-195 to ARC-212) */}
          {activeTab === 'statutory' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left font-sans">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Checkpoint 12 · Statutory Permits &amp; Municipal Clearances
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Municipal Building Plan Sanctions &amp; Statutory NOCs</h3>
                  <p className="text-xs text-slate-500">Track building plan sanctions, zoning compliance, environmental NOCs, and municipal work-hold statuses.</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-xs rounded-lg flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Municipal Building Permit Active
                  </span>
                </div>
              </div>

              {/* Statutory Permits Grid (ARC-195 to ARC-210) */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                {/* Municipal Plan Sanction */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Landmark size={15} className="text-blue-700" /> Building Plan Sanction
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">Approved</span>
                  </div>
                  <p className="text-[11px] text-slate-600">GHMC Municipal Ref: <code>GHMC/2026/AP-8912</code></p>
                  <p className="text-[11px] text-slate-500">Submitted: Nov 02, 2026 · Valid Until: Nov 14, 2029</p>
                </div>

                {/* Fire NOC */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Flame size={15} className="text-rose-600" /> Fire Dept NOC
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">NOC Issued</span>
                  </div>
                  <p className="text-[11px] text-slate-600">Fire Ref: <code>TS-FIRE/2026/0491</code></p>
                  <p className="text-[11px] text-slate-500">1200mm Exit Corridors &amp; Hose Reel Clearances Approved</p>
                </div>

                {/* Environmental PCB NOC */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Droplets size={15} className="text-sky-600" /> Environmental NOC
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">Cleared</span>
                  </div>
                  <p className="text-[11px] text-slate-600">PCB Ref: <code>TS-PCB/2026/7712</code></p>
                  <p className="text-[11px] text-slate-500">Rainwater Harvesting Pit &amp; Solar PV Wiring Approved</p>
                </div>

                {/* Structural Safety Certificate */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <ShieldCheck size={15} className="text-emerald-700" /> Structural Safety Cert
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">Certified</span>
                  </div>
                  <p className="text-[11px] text-slate-600">Safety Ref: <code>SSC/2026/9841</code></p>
                  <p className="text-[11px] text-slate-500">Certified by Er. K. V. Rao (Chartered Structural Engineer)</p>
                </div>
              </div>

              {/* Work-Hold Status & Legal Disclaimer Banner (ARC-211, ARC-212) */}
              <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                    <CheckCircle2 size={16} className="text-emerald-700" /> Construction Work-Hold Lifted · Statutory Approvals Verified:
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    All mandatory building permits and statutory NOCs are recorded and verified. Construction activity is fully authorized.
                  </p>
                  <p className="text-[10px] text-slate-500 italic">
                    * Disclaimer: The platform tracks statutory permit submissions and verifies official documents; actual municipal permits are issued by the authorized government body (GHMC / Town Planning Dept).
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 8: Customer Design Review & Baseline Lock (Checkpoint 13 — ARC-213 to ARC-228) */}
          {activeTab === 'review' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left font-sans">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Checkpoint 13 · Customer Design Approval &amp; Baseline Lock
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Formal Customer Approval &amp; Baseline Version Protection</h3>
                  <p className="text-xs text-slate-500">Version-specific design authorization, cost/timeline impact disclosures, and baseline locking.</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-xs rounded-lg flex items-center gap-1.5">
                    <Lock size={14} className="text-emerald-700" /> Approved Baseline Locked (v2.0)
                  </span>
                </div>
              </div>

              {/* Design Approval Package Card (ARC-213 to ARC-218) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <FileText size={15} className="text-blue-700" /> Submitted Design Package Version
                    </span>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">
                      Version v2.0 (GFC CAD Package)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">Attached Drawings: Ground Floor DWG, Upper Floor DWG, Facade Elevation DWG &amp; MEP Riser Shafts.</p>
                  <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-600 space-y-1">
                    <div><strong>Design Scope:</strong> Full Architectural, Structural, MEP &amp; Turnkey Villa Design</div>
                    <div><strong>Cost Impact:</strong> <span className="text-emerald-700 font-bold">₹0 (Within Approved Budget Ceiling ₹75,00,000)</span></div>
                    <div><strong>Schedule Impact:</strong> <span className="text-emerald-700 font-bold">0 Days (Within 12-Month Construction Schedule)</span></div>
                  </div>
                </div>

                {/* Customer Decision & Identity Stamp (ARC-219 to ARC-228) */}
                <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <ShieldCheck size={15} className="text-emerald-700" /> Customer Approval Identity &amp; Timestamp
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                      APPROVED &amp; LOCKED
                    </span>
                  </div>
                  <div className="space-y-1 text-[11px] text-slate-700 font-medium">
                    <div><strong>Approved By:</strong> Harshavardhan Devang (Property Owner / Client)</div>
                    <div><strong>User ID:</strong> <code>507f1f77bcf86cd799439099</code></div>
                    <div><strong>Timestamp:</strong> Oct 28, 2026 14:32:18 IST</div>
                    <div><strong>IP Address &amp; Session:</strong> 127.0.0.1 (Verified Signed Cookie)</div>
                  </div>
                  <div className="p-3 bg-white rounded-lg border border-slate-200 text-[11px] text-slate-600 font-normal">
                    <strong>Customer Review Comment (ARC-219):</strong><br />
                    <em>"Approved Option A cantilevered villa design. Please proceed with Good-For-Construction (GFC) drawing releases and contractor bidding packages."</em>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 9: Tender & Contractor Coordination (Checkpoint 14 — ARC-229 to ARC-240) */}
          {activeTab === 'tender' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left font-sans">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Checkpoint 14 · Tender &amp; Contractor Coordination
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Architectural Tender Package &amp; Contractor Bidding Evaluation</h3>
                  <p className="text-xs text-slate-500">Provide technical scope of work, material requirements, contractor candidate comparisons, and contract drawing linkages.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    alert('Architectural tender evaluation report & contractor recommendations submitted to client!');
                  }}
                  className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                >
                  <Briefcase size={14} /> Submit Contractor Technical Recommendation
                </button>
              </div>

              {/* Tender Package Specifications (ARC-229 to ARC-232, ARC-238) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2 text-left">
                  <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                    <FileText size={15} className="text-blue-700" /> Architectural Tender Package (ARC-229)
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    • <strong>Tender Drawings:</strong> GFC Architectural Floor Plans, Elevations &amp; Section Drawings (ARC-DR-001 to 005)<br />
                    • <strong>Scope of Work:</strong> Complete Civil Substructure, RCC Superstructure, Masonry &amp; Turnkey MEP Installation
                  </p>
                </div>

                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2 text-left">
                  <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-blue-700" /> Material Specs &amp; Standards (ARC-231, 232)
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    • <strong>Concrete &amp; Rebar:</strong> UltraTech M30 RMC &amp; Tata Tiscon Fe550D TMT Steel<br />
                    • <strong>Masonry &amp; Paint:</strong> Ultratech 6" AAC Blocks &amp; Dulux Weathershield Paint<br />
                    • <strong>Waterproofing:</strong> Dr. Fixit Polyurethane liquid membrane
                  </p>
                </div>

                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2 text-left">
                  <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                    <AlertCircle size={15} className="text-amber-600" /> Scope Exclusions &amp; Assumptions (ARC-238)
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    • <strong>Excluded:</strong> Dewatering during deep excavation &amp; high-tension electrical line relocation<br />
                    • <strong>Assumptions:</strong> 12m access road cleared for heavy transit mixer trucks &amp; 3-phase power grid available
                  </p>
                </div>
              </div>

              {/* Contractor Bids Comparison & Technical Recommendation (ARC-233 to ARC-237) */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-left text-xs">
                <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                  <HardHat size={16} className="text-blue-700" /> Contractor Candidate Technical Evaluation &amp; Compliance Comparison (ARC-236, 237)
                </span>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Candidate 1 */}
                  <div className="p-3.5 bg-white rounded-xl border-2 border-emerald-500 space-y-2 text-left relative">
                    <span className="px-2 py-0.5 bg-emerald-600 text-white font-bold text-[9px] rounded uppercase tracking-wider absolute top-3 right-3">
                      Architect Recommended for Award
                    </span>
                    <h4 className="font-extrabold text-slate-900 text-sm">Apex Civil Infra Pvt Ltd</h4>
                    <div className="space-y-1 text-slate-600 text-[11px]">
                      <div><strong>Technical Compliance Score:</strong> <span className="text-emerald-700 font-extrabold">98% (High Compliance)</span></div>
                      <div><strong>Quoted Turnkey Rate:</strong> ₹2,450 / Sq.Ft (₹64,31,250 total for 2,625 sq ft)</div>
                      <div><strong>Equipment &amp; Safety Audit:</strong> RMC Batching plant access, tower crane &amp; ISO 9001 certified</div>
                    </div>
                  </div>

                  {/* Candidate 2 */}
                  <div className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-2 text-left">
                    <h4 className="font-extrabold text-slate-900 text-sm">Zenith Construction Solutions</h4>
                    <div className="space-y-1 text-slate-600 text-[11px]">
                      <div><strong>Technical Compliance Score:</strong> <span className="text-blue-700 font-bold">92% (Qualified)</span></div>
                      <div><strong>Quoted Turnkey Rate:</strong> ₹2,580 / Sq.Ft (₹67,72,500 total for 2,625 sq ft)</div>
                      <div><strong>Equipment &amp; Safety Audit:</strong> Standard mobile mixers &amp; safety harness compliance</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 10: Good For Construction (GFC) Drawing Release (Checkpoint 15 — ARC-241 to ARC-252) */}
          {activeTab === 'gfc' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left font-sans">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Checkpoint 15 · Good For Construction (GFC) Drawing Release
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Authorized GFC Drawing Package &amp; Site Transmittals</h3>
                  <p className="text-xs text-slate-500">Ensure contractors execute work exclusively using authorized GFC drawings; obsolete drawings marked superseded.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    alert('GFC Drawing Transmittal #GFC-TRANS-2026-001 issued to site engineering teams!');
                  }}
                  className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                >
                  <PackageCheck size={14} /> Release Approved GFC Drawing Package
                </button>
              </div>

              {/* GFC Pre-Release Validation Gate (ARC-242, 243, 244) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 space-y-1">
                  <span className="font-bold text-emerald-900 block flex items-center gap-1 text-xs">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Customer Design Approval
                  </span>
                  <span className="text-[11px] text-emerald-800 block font-medium">Design Baseline v2.0 Approved &amp; Locked</span>
                </div>

                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 space-y-1">
                  <span className="font-bold text-emerald-900 block flex items-center gap-1 text-xs">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Engineering Sign-Offs
                  </span>
                  <span className="text-[11px] text-emerald-800 block font-medium">All 6 Disciplines Verified &amp; Signed Off</span>
                </div>

                <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 space-y-1">
                  <span className="font-bold text-emerald-900 block flex items-center gap-1 text-xs">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Statutory Permits
                  </span>
                  <span className="text-[11px] text-emerald-800 block font-medium">GHMC Building Permit Ref: GHMC-8912 Active</span>
                </div>
              </div>

              {/* Active GFC Transmittal & Authorized Site Recipients (ARC-245 to ARC-249) */}
              <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <FileText size={15} className="text-blue-700" /> Active GFC Transmittal: #GFC-TRANS-2026-001 (ARC-246)
                  </span>
                  <span className="px-2.5 py-0.5 bg-emerald-600 text-white font-extrabold rounded text-[10px]">
                    STAMPED GOOD FOR CONSTRUCTION
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <div><strong>Release Package Title:</strong> GFC Architectural &amp; Structural CAD Drawings v2.0</div>
                    <div><strong>Transmittal Release Date:</strong> Nov 16, 2026 09:00 IST</div>
                    <div><strong>Transmittal Authority:</strong> Ar. Rajesh Sharma (Lead Architect)</div>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <div><strong>Authorized Site Recipient:</strong> Vikram Singh (Apex Civil Infra Site Manager)</div>
                    <div><strong>Contractor Digital Acknowledgment:</strong> <span className="text-emerald-700 font-bold">Acknowledged Nov 16, 2026 09:15 IST</span></div>
                    <div><strong>QA/QC Inspector Recipient:</strong> Suresh Kumar (QA/QC Auditor)</div>
                  </div>
                </div>
              </div>

              {/* Superseded Obsolete Drawing Protection (ARC-250, ARC-251) */}
              <div className="p-4 bg-rose-50/70 rounded-xl border border-rose-200 space-y-2 text-left text-xs">
                <span className="font-bold text-rose-900 block text-xs flex items-center gap-1.5">
                  <Ban size={15} className="text-rose-700" /> Obsolete Drawing Safeguard &amp; Superseded Lock (ARC-250, 251):
                </span>
                <p className="text-xs text-rose-800 leading-relaxed font-normal">
                  Drawing revisions <code>R01</code> (Schematic Drafts) are marked <strong>SUPERSEDED</strong>. Downloading or printing superseded drawings for active site execution is strictly blocked by the system to prevent construction defects.
                </p>
              </div>
            </div>
          )}

          {/* TAB 11: Site Execution & Architectural Supervision (Checkpoint 16 — ARC-253 to ARC-272) */}
          {activeTab === 'supervision' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left font-sans">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Checkpoint 16 · Architectural Site Supervision &amp; RFIs
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Site Inspection Reports, RFIs &amp; Non-Conformance Tracking</h3>
                  <p className="text-xs text-slate-500">Monitor construction alignment with GFC blueprints, issue site observation reports, and resolve contractor RFIs.</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 bg-blue-50 text-blue-800 border border-blue-200 font-bold text-xs rounded-lg flex items-center gap-1.5">
                    <Activity size={14} className="text-blue-700" /> 68.4% Construction Execution Progress
                  </span>
                </div>
              </div>

              {/* Site Photos & Inspection Renders Grid (ARC-256, 257, 258) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Site Inspection Review Photo */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <HardHat size={15} className="text-blue-700" /> Architectural Site Review (Visit #04)
                    </span>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">
                      Nov 18, 2026
                    </span>
                  </div>
                  <div className="w-full h-48 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src="https://images.unsplash.com/photo-1541888946425-d0fbb186a5b3?w=800&auto=format&fit=crop&q=80"
                      alt="Architect On-Site Blueprint Review"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/40 flex items-end p-3">
                      <span className="px-2 py-1 bg-white/95 text-slate-900 text-[10px] font-bold rounded border border-slate-200">
                        👷 On-Site Blueprint Review with Site Manager
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">Attendance: Ar. Rajesh Sharma, Site Manager Vikram Singh &amp; Inspector Suresh Kumar.</p>
                </div>

                {/* Tablet Site Observation CAD Overlay */}
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Layers size={15} className="text-blue-700" /> Digital Site Observation Reporting
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                      Tablet CAD Overlay
                    </span>
                  </div>
                  <div className="w-full h-48 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden relative group">
                    <img
                      src="https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=800&auto=format&fit=crop&q=80"
                      alt="Digital Tablet Site Observation CAD Markup"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-slate-900/40 flex items-end p-3">
                      <span className="px-2 py-1 bg-white/95 text-slate-900 text-[10px] font-bold rounded border border-slate-200">
                        📱 Real-Time CAD Location Marker &amp; Photo Callout
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">Digital observation pin #01: Window sill level alignment verified at 1st floor elevation.</p>
                </div>
              </div>

              {/* Shop Drawings & Material Sample Reviews Grid (ARC-266, 267, 268) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-left">
                  <span className="font-bold text-slate-900 block flex items-center gap-1 text-xs">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Contractor Shop Drawings
                  </span>
                  <span className="text-[11px] text-slate-700 block font-medium">Aluminum Sliding Window Frame Shop DWG = <strong>APPROVED</strong></span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-left">
                  <span className="font-bold text-slate-900 block flex items-center gap-1 text-xs">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Material Sample Review
                  </span>
                  <span className="text-[11px] text-slate-700 block font-medium">Kajaria Vitrified Tile Batch #772 = <strong>APPROVED</strong></span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-left">
                  <span className="font-bold text-slate-900 block flex items-center gap-1 text-xs">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Architectural Mock-Up
                  </span>
                  <span className="text-[11px] text-slate-700 block font-medium">1:1 Toilet Tile &amp; Plumbing Mock-up = <strong>APPROVED</strong></span>
                </div>
              </div>

              {/* Corrective Action & Non-Conformance Log (ARC-259 to 271) */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-left text-xs">
                <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                  <Wrench size={15} className="text-blue-700" /> Architectural Deviation &amp; Corrective Action Log (ARC-259, 261, 270):
                </span>
                <div className="p-3 bg-white rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900 block">Observation #01: Window Sill Level Variant (+25mm at 1st Floor East Elevation)</span>
                    <span className="text-[11px] text-slate-600">Corrective Action Assigned to Apex Civil Infra: Surface grinding &amp; sill leveling completed.</span>
                  </div>
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-bold text-[10px] rounded">
                    VERIFIED RESOLVED BY ARCHITECT
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 12: Design Changes & Revision Management (Checkpoint 17 — ARC-273 to ARC-290) */}
          {activeTab === 'revision' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left font-sans">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Checkpoint 17 · Design Changes &amp; Revision Management
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Design Change Orders (DCO) &amp; Revision Control</h3>
                  <p className="text-xs text-slate-500">Control changes to approved baselines, evaluate cost/schedule impacts, and generate versioned GFC drawings.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    alert('Design Change Order #DCO-2026-003 submitted for customer review and engineer sign-off!');
                  }}
                  className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                >
                  <GitBranch size={14} /> Create New Design Change Order (DCO)
                </button>
              </div>

              {/* Active Design Change Order (DCO) Card (ARC-273 to ARC-282) */}
              <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-4 text-left text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <span className="font-bold text-slate-900 text-sm block">Design Change Order: #DCO-2026-003 (ARC-273)</span>
                    <span className="text-[11px] text-slate-500">Initiator: Harshavardhan Devang (Customer Requested) · Date: Nov 22, 2026</span>
                  </div>
                  <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 font-extrabold rounded text-[10px]">
                    APPROVED &amp; REVISED v2.1 (R03)
                  </span>
                </div>

                <div className="space-y-2">
                  <div><strong>Reason for Change (ARC-275):</strong> Convert 2nd floor open terrace into covered aluminum pergolas with 8mm laminated glass skylight.</div>
                  <div><strong>Affected Drawings (ARC-276):</strong> <code>ARC-DR-003</code> (First Floor) &amp; <code>ARC-DR-005</code> (Roof Plan)</div>
                  <div><strong>Architectural &amp; Structural Impact (ARC-278, 279):</strong> Structural steel load re-checked by Er. K. V. Rao; +120 sq ft shaded terrace area added.</div>
                </div>

                {/* Cost, Schedule & Statutory Impact Grid (ARC-280, 281, 282) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <span className="font-bold text-slate-900 block flex items-center gap-1 text-[11px]">
                      <DollarSign size={13} className="text-emerald-700" /> Cost Impact Assessment
                    </span>
                    <span className="text-xs font-extrabold text-emerald-700">+₹1,85,000</span>
                    <span className="text-[10px] text-slate-500 block">Aluminum pergolas &amp; 8mm glass skylight</span>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <span className="font-bold text-slate-900 block flex items-center gap-1 text-[11px]">
                      <Calendar size={13} className="text-blue-700" /> Schedule Impact Assessment
                    </span>
                    <span className="text-xs font-extrabold text-blue-700">+4 Days Extension</span>
                    <span className="text-[10px] text-slate-500 block">Skylight fabrication &amp; waterproofing</span>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <span className="font-bold text-slate-900 block flex items-center gap-1 text-[11px]">
                      <ShieldCheck size={13} className="text-emerald-700" /> Statutory &amp; Zoning Check
                    </span>
                    <span className="text-xs font-extrabold text-emerald-700">FAR Compliant</span>
                    <span className="text-[10px] text-slate-500 block">Within 15m height cap; no re-filing needed</span>
                  </div>
                </div>

                {/* Authorized Sign-offs & Superseded Revision Release (ARC-283 to ARC-290) */}
                <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-700 font-bold flex items-center gap-1">
                      <CheckCircle2 size={13} /> Customer Change Approved (Nov 22)
                    </span>
                    <span className="text-slate-300">•</span>
                    <span className="text-emerald-700 font-bold flex items-center gap-1">
                      <CheckCircle2 size={13} /> Structural Engineer Signed Off
                    </span>
                  </div>
                  <span className="font-mono text-slate-600 font-bold">
                    Revised GFC Drawing Released: ARC-DR-005 Rev R03 (v2.1)
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 13: As-Built Drawings & Project Handover (Checkpoint 18 — ARC-291 to ARC-306) */}
          {activeTab === 'handover' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left font-sans">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Checkpoint 18 · As-Built Drawings &amp; Project Handover
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Final Architectural As-Built Records &amp; Key Handover Package</h3>
                  <p className="text-xs text-slate-500">Deliver accurate as-built blueprints, verify 100% snag list resolutions, and record customer completion acknowledgment.</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-3.5 py-1 bg-emerald-600 text-white font-extrabold text-xs rounded-xl shadow-xs flex items-center gap-1.5">
                    <Award size={14} /> FINAL PROJECT HANDOVER COMPLETE
                  </span>
                </div>
              </div>

              {/* As-Built Drawing Packages & Final Measurements (ARC-291 to ARC-298, ARC-302) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <FileText size={15} className="text-blue-700" /> As-Built CAD Drawing Package v3.0 (ARC-294 to 298)
                    </span>
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">
                      Final As-Built v3.0
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">3D Laser Total Station measurements completed on Dec 10, 2026. All approved changes (DCO #003) incorporated.</p>
                  <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-700 space-y-1 font-medium">
                    <div>• As-Built Floor Plans (Ground, 1st &amp; 2nd Floor): <code>ARC-AB-001.DWG</code></div>
                    <div>• As-Built Elevations &amp; Sections: <code>ARC-AB-002.DWG</code></div>
                    <div>• As-Installed MEP Riser Shafts &amp; Structural Grid: <code>MEP-AB-003.DWG</code></div>
                  </div>
                </div>

                {/* Final Completion Report & Handover Package (ARC-302 to ARC-306) */}
                <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-200 space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Key size={15} className="text-emerald-700" /> Customer Handover Acknowledgment (ARC-306)
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                      HANDOVER ACCEPTED
                    </span>
                  </div>
                  <div className="space-y-1 text-[11px] text-slate-700 font-medium">
                    <div><strong>Completion Report:</strong> <code>#ACR-2026-FINAL</code> (Certified Dec 14, 2026)</div>
                    <div><strong>Handover Acknowledged By:</strong> Harshavardhan Devang (Property Owner)</div>
                    <div><strong>Handover Acceptance Date:</strong> Dec 15, 2026 16:45 IST</div>
                    <div><strong>Transferred Assets:</strong> As-Built Blueprints, Occupancy Cert, O&amp;M Manuals &amp; Warranty Cards</div>
                  </div>
                </div>
              </div>

              {/* Architectural Snag List Resolution Tracker (ARC-299, 300, 301) */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-left text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <CheckSquare size={16} className="text-emerald-700" /> Final Architectural Snag List Verification (ARC-299 to 301)
                  </span>
                  <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                    100% SNAGS RESOLVED (0 OPEN ITEMS)
                  </span>
                </div>

                <div className="p-3 bg-white rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900 block">Snag #01: Minor paint touch-up at 1st floor balcony ceiling corner</span>
                    <span className="text-[11px] text-slate-600">Rectified by Apex Civil Infra painters on Dec 12, 2026; inspected &amp; signed off by Ar. Rajesh Sharma.</span>
                  </div>
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-bold text-[10px] rounded">
                    VERIFIED RESOLVED &amp; SIGNED OFF
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 14: Central Drawing Register & BOQ Coordination (Checkpoint 11 — ARC-175 to ARC-194) */}
          {activeTab === 'drawings' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6 text-left font-sans">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Checkpoint 11 · Central Architectural Drawing Register
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-1">Controlled Drawing Repository &amp; BOQ Quantity Inputs</h3>
                  <p className="text-xs text-slate-500">Version-controlled DWG/PDF/BIM drawing register, QS quantity reconciliation, and BOQ item linkages.</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-xs rounded-lg flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-emerald-700" /> Drawing Register Version-Controlled
                  </span>
                </div>
              </div>

              {/* Central Drawing Register Table (ARC-175 to ARC-182) */}
              <div className="space-y-3">
                <span className="font-bold text-slate-900 text-xs block flex items-center gap-1.5">
                  <FileText size={15} className="text-blue-700" /> Central Drawing Register (Example Register Table)
                </span>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold text-[10px] uppercase border-b border-slate-200">
                        <th className="p-3">Drawing No.</th>
                        <th className="p-3">Drawing Title</th>
                        <th className="p-3">Discipline / Category</th>
                        <th className="p-3">Floor / Zone</th>
                        <th className="p-3">Scale &amp; Sheet</th>
                        <th className="p-3">Rev.</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Format</th>
                        <th className="p-3 text-right">BOQ Linkage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-medium text-slate-800">
                      <tr>
                        <td className="p-3 font-mono font-bold text-blue-800">ARC-DR-001</td>
                        <td className="p-3 font-bold text-slate-900">Site Plan</td>
                        <td className="p-3 text-slate-600">Architectural / Site Plan</td>
                        <td className="p-3 text-slate-600">Site Ground Level</td>
                        <td className="p-3 text-slate-600">1:100 (A1)</td>
                        <td className="p-3 font-bold">R02</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">Approved</span>
                        </td>
                        <td className="p-3 font-mono text-[11px]">PDF / DWG</td>
                        <td className="p-3 text-right text-slate-600">BOQ #001 (Site Prep)</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-mono font-bold text-blue-800">ARC-DR-002</td>
                        <td className="p-3 font-bold text-slate-900">Ground Floor Plan</td>
                        <td className="p-3 text-slate-600">Architectural / Floor Plan</td>
                        <td className="p-3 text-slate-600">Ground Floor (+0.0m)</td>
                        <td className="p-3 text-slate-600">1:50 (A1)</td>
                        <td className="p-3 font-bold">R03</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">Under Review</span>
                        </td>
                        <td className="p-3 font-mono text-[11px]">PDF / IFC (BIM)</td>
                        <td className="p-3 text-right text-slate-600">BOQ #002 (RMC Concrete)</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-mono font-bold text-blue-800">ARC-DR-003</td>
                        <td className="p-3 font-bold text-slate-900">First Floor Plan</td>
                        <td className="p-3 text-slate-600">Architectural / Floor Plan</td>
                        <td className="p-3 text-slate-600">First Floor (+3.2m)</td>
                        <td className="p-3 text-slate-600">1:50 (A1)</td>
                        <td className="p-3 font-bold">R01</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-bold rounded text-[10px]">Draft</span>
                        </td>
                        <td className="p-3 font-mono text-[11px]">DWG</td>
                        <td className="p-3 text-right text-slate-600">BOQ #003 (AAC Blocks)</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-mono font-bold text-blue-800">ARC-DR-004</td>
                        <td className="p-3 font-bold text-slate-900">Front Elevation</td>
                        <td className="p-3 text-slate-600">Architectural / Elevation</td>
                        <td className="p-3 text-slate-600">Exterior Facade</td>
                        <td className="p-3 text-slate-600">1:50 (A1)</td>
                        <td className="p-3 font-bold">R02</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">Approved</span>
                        </td>
                        <td className="p-3 font-mono text-[11px]">PDF / DWG</td>
                        <td className="p-3 text-right text-slate-600">BOQ #004 (Stone Cladding)</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-mono font-bold text-blue-800">ARC-DR-005</td>
                        <td className="p-3 font-bold text-slate-900">Building Section</td>
                        <td className="p-3 text-slate-600">Architectural / Section</td>
                        <td className="p-3 text-slate-600">Cross Section A-A</td>
                        <td className="p-3 text-slate-600">1:50 (A1)</td>
                        <td className="p-3 font-bold">R01</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold rounded text-[10px]">Revision Required</span>
                        </td>
                        <td className="p-3 font-mono text-[11px]">PDF / DWG</td>
                        <td className="p-3 text-right text-slate-600">BOQ #005 (Waterproofing)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Quantity Surveyor BOQ Alignment Grid (ARC-190 to ARC-194) */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-left text-xs">
                <span className="font-bold text-slate-900 block text-xs flex items-center gap-1.5">
                  <ShieldCheck size={16} className="text-emerald-700" /> Quantity Surveyor (QS) Quantity Inputs &amp; BOQ Reconciliation (ARC-191 to 194)
                </span>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <span className="font-bold text-slate-900 block">Fe550D Steel Tonnage Input</span>
                    <span className="text-xs text-emerald-700 font-extrabold">18.5 Metric Tons</span>
                    <span className="text-[10px] text-slate-500 block">Reconciled with BOQ Line #1193</span>
                  </div>
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <span className="font-bold text-slate-900 block">M30 Ready-Mix Concrete</span>
                    <span className="text-xs text-emerald-700 font-extrabold">140 Cubic Metres</span>
                    <span className="text-[10px] text-slate-500 block">Reconciled with BOQ Line #728</span>
                  </div>
                  <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                    <span className="font-bold text-slate-900 block">AAC Masonry Blocks 6"</span>
                    <span className="text-xs text-emerald-700 font-extrabold">4,200 Units</span>
                    <span className="text-[10px] text-slate-500 block">Reconciled with BOQ Line #302</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 15: RFIs */}
          {activeTab === 'rfis' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <h3 className="text-lg font-extrabold text-slate-900">Requests for Information (RFIs)</h3>
                <p className="text-xs text-slate-500 mt-0.5">Design clarifications requested by general contractors and site inspection teams.</p>
              </div>

              {rfis.length > 0 ? (
                <div className="space-y-3">
                  {rfis.map((rfi) => (
                    <div key={rfi.id || rfi._id} className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                        <span>Subject: {rfi.subject || 'Design Query'}</span>
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] rounded">
                          {rfi.status || 'Pending Response'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{rfi.question || 'Clarification needed regarding structural column rebar specification.'}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-slate-500">
                  <MessageSquare size={32} className="mx-auto text-slate-300 mb-2" />
                  <p className="font-bold text-slate-800">No open RFIs for this project.</p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

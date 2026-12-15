import { useCallback, useEffect, useState } from 'react';
import { selectionService } from '../services/selectionService';
import { consultationPlanningService } from '../services/consultationPlanningService';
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
  Droplets
} from 'lucide-react';

export function ArchitectStudioProjectWorkspace() {
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('brief'); // 'brief' | 'survey' | 'concept' | 'schematic' | 'detailed' | 'coordination' | 'drawings' | 'rfis'

  // Data states
  const [drawings, setDrawings] = useState([]);
  const [surveyReport, setSurveyReport] = useState(null);
  const [rfis, setRfis] = useState([]);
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
      const [surveyRes, drawingsRes, rfisRes] = await Promise.allSettled([
        consultationPlanningService.getSiteSurveyReport(projId),
        consultationPlanningService.listProjectDrawings(projId),
        consultationPlanningService.listRfis(projId),
      ]);

      if (surveyRes.status === 'fulfilled') setSurveyReport(surveyRes.value.data || surveyRes.value);
      if (drawingsRes.status === 'fulfilled') setDrawings(drawingsRes.value.data || drawingsRes.value || []);
      if (rfisRes.status === 'fulfilled') setRfis(rfisRes.value.data || rfisRes.value || []);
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
              onClick={() => setActiveTab('drawings')}
              className={`px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'drawings' ? 'bg-blue-700 text-white font-bold shadow-xs' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              🎨 3D CAD Blueprint Packages ({drawings.length})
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

          {/* TAB 7: 3D CAD Drawings & Blueprint Packages */}
          {activeTab === 'drawings' && (
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-6">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">Architectural 3D CAD Blueprint Packages</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Version-controlled 2D floor plans, 3D renders, elevation, structural &amp; MEP drawings.</p>
                </div>
              </div>

              {drawings.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {drawings.map((dwg) => (
                    <div key={dwg.id || dwg._id} className="p-4 bg-[#F6F7F9] rounded-xl border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                          <FileText size={15} className="text-blue-700" />
                          <span>{dwg.title}</span>
                        </span>
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold rounded text-[10px]">
                          {dwg.revisionVersion || 'v1.0'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{dwg.description || 'Architectural floor plan layout & structural details.'}</p>
                      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                        <span className="text-slate-500 text-[11px]">Category: {dwg.drawingCategory || 'Architectural'}</span>
                        <span className="text-emerald-700 font-bold text-[11px] flex items-center gap-1">
                          <CheckCircle2 size={12} /> Approved by Client
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                  <FileText size={32} className="mx-auto text-slate-300" />
                  <p className="font-bold text-slate-800">Drawing packages will display here upon upload.</p>
                </div>
              )}
            </div>
          )}

          {/* TAB 8: RFIs */}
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

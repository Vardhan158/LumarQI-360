import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { interiorDesignService } from '../services/interiorDesignService';
import { Card } from './Card';
import { Button } from './Button';
import { InputField } from './InputField';
import {
  PencilRuler,
  Palette,
  Layers,
  FileText,
  BadgeIndianRupee,
  CheckCircle2,
  Clock,
  Sparkles,
  Building2,
  Image as ImageIcon,
  FolderCheck,
  ShieldCheck,
  UserCheck,
  Plus,
  X,
  Search,
  Wrench,
  Package
} from 'lucide-react';

export function InteriorDesignerStudio({ activeTab = 'overview' }) {
  const { user } = useAuth();
  const [currentTab, setCurrentTab] = useState(activeTab);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [profile, setProfile] = useState(null);
  const [boq, setBoq] = useState(null);
  const [handover, setHandover] = useState(null);

  useEffect(() => {
    if (activeTab) setCurrentTab(activeTab);
  }, [activeTab]);

  useEffect(() => {
    async function loadData() {
      try {
        const [profData, boqData, handoverData] = await Promise.all([
          interiorDesignService.getDesignerProfile(),
          interiorDesignService.getItemizedBoq('607f1f77bcf86cd799439008'),
          interiorDesignService.getHandoverWorkspace('607f1f77bcf86cd799439008'),
        ]);
        setProfile(profData);
        setBoq(boqData);
        setHandover(handoverData);
      } catch (err) {
        setErrorMsg('Failed to load interior studio data.');
      }
    }
    loadData();
  }, []);

  // Mock Space Planning & Mood Boards
  const [spaces] = useState([
    {
      id: 'space-1',
      roomName: 'Master Bedroom Suite',
      dimensions: '16 ft × 14 ft',
      theme: 'Modern Scandinavian Warm Oak',
      woodwork: '8-Door Floor-to-Ceiling Wardrobe with Fluted Panel Backdrop',
      lighting: 'Warm 3000K LED Strip Cove Lighting & Brass Pendant Lights',
      status: 'APPROVED',
    },
    {
      id: 'space-2',
      roomName: 'Modular Island Kitchen',
      dimensions: '14 ft × 12 ft',
      theme: 'Minimalist Matte Charcoal & Calacatta Quartz',
      woodwork: 'Soft-close Tandem Drawers with Hafele Cargo Pullouts',
      lighting: 'Under-Cabinet Profile Lights & Breakfast Counter Pendants',
      status: 'APPROVED',
    },
    {
      id: 'space-3',
      roomName: 'Grand Living & Dining Hall',
      dimensions: '24 ft × 18 ft',
      theme: 'Luxury Italian Veneer & Statuario Marble',
      woodwork: 'Floating TV Console with Louvered Accent Wall',
      lighting: 'Custom Chandelier & Dimmable Smart Ceiling Panels',
      status: 'IN_REVIEW',
    },
  ]);

  // Mock Finishes & Selections
  const [selections] = useState([
    { category: 'Woodwork Veneer', name: 'Smoked Teak Natural Wood Veneer', finish: 'Matte PU Polish', status: 'SELECTED' },
    { category: 'Kitchen Countertop', name: 'Calacatta Gold Engineered Quartz', finish: 'Polished 20mm', status: 'SELECTED' },
    { category: 'Wardrobe Hardware', name: 'Hafele Soft-Close Hinge Systems', finish: 'Black Anodized', status: 'APPROVED' },
    { category: 'Accent Paint', name: 'Asian Paints Royale Luxury Emulsion', finish: 'Velvet Touch (Soft Linen)', status: 'APPROVED' },
  ]);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-800 font-sans flex flex-col w-full text-left">
      {/* Top Header Banner */}
      <div className="bg-white border-b border-slate-200 px-6 py-5 shadow-xs">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 bg-teal-50 text-teal-700 font-extrabold rounded text-[10px] tracking-wider uppercase">
                INTERIOR PLANNING, DESIGN &amp; EXECUTION STUDIO
              </span>
              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-bold rounded text-[10px]">
                STUDIO VERIFIED
              </span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 mt-1 flex items-center gap-2">
              <Palette className="w-6 h-6 text-teal-600" /> {profile?.companyName || 'LumarQI Luxury Interior Design Studio'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Room-by-room space planning, 3D renders, mood boards, itemized BOQ estimates, custom woodwork &amp; turnkey interior execution.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <span className="text-slate-400 block text-[10px]">Lead Designer</span>
              <span className="font-extrabold text-slate-900 block">{profile?.designerName || 'Priya Mehta'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Workspace Sub-Tabs Navigation */}
      <div className="bg-white border-b border-slate-200 px-6 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: 'overview', label: 'Studio Overview', icon: Layers },
            { id: 'spaces', label: 'Space Planning & Renders', icon: Palette },
            { id: 'boq', label: 'Itemized BOQ Estimates', icon: BadgeIndianRupee },
            { id: 'selections', label: 'Material & Finish Catalog', icon: Package },
            { id: 'execution', label: 'Site Execution Packages', icon: Wrench },
            { id: 'handover', label: 'Snagging & Warranty Handover', icon: ShieldCheck },
            { id: 'profile', label: 'Studio Profile', icon: UserCheck },
          ].map((tab) => {
            const IconComp = tab.icon;
            const isActive = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setCurrentTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3.5 text-xs font-bold border-b-2 transition cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-teal-600 text-teal-600 bg-teal-50/50'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <IconComp className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Viewport */}
      <main className="max-w-7xl mx-auto w-full p-6 flex-1 space-y-6">
        {/* 1. OVERVIEW TAB */}
        {currentTab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <span className="text-xs font-semibold text-slate-500">Active Interior Projects</span>
                <div className="text-2xl font-black text-slate-900 mt-2">12 Projects</div>
                <p className="text-[11px] text-teal-600 mt-1">Turnkey Execution &amp; Design</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <span className="text-xs font-semibold text-slate-500">Total Committed BOQ Value</span>
                <div className="text-2xl font-black text-slate-900 mt-2">₹9.14 Lakhs</div>
                <p className="text-[11px] text-emerald-600 mt-1">Customer Approved Budget</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <span className="text-xs font-semibold text-slate-500">Spaces Designed &amp; Rendered</span>
                <div className="text-2xl font-black text-teal-600 mt-2">3 Spaces</div>
                <p className="text-[11px] text-slate-400 mt-1">Master Suite, Kitchen, Living</p>
              </Card>

              <Card className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                <span className="text-xs font-semibold text-slate-500">Quality &amp; Handover Status</span>
                <div className="text-2xl font-black text-emerald-600 mt-2">COMPLETED</div>
                <p className="text-[11px] text-emerald-600 mt-1">10-Year OEM Warranty Active</p>
              </Card>
            </div>

            {/* Featured Active Project Card */}
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <span className="px-2.5 py-0.5 bg-teal-100 text-teal-800 font-extrabold rounded text-[10px]">
                    ACTIVE INTERIOR PROJECT
                  </span>
                  <h3 className="text-base font-black text-slate-900 mt-1">Green Valley Villa — Luxury Interior Turnkey Package</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Plot 42, Green Valley Enclave, Bengaluru • Client: Authorized Property Owner</p>
                </div>
                <span className="px-3 py-1 bg-emerald-50 text-emerald-800 font-bold rounded-xl text-xs border border-emerald-200">
                  ✓ BOQ Approved (₹9.14L)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block text-[10px]">Interior Scope</span>
                  <span className="font-extrabold text-slate-900">Custom Woodwork, Modular Kitchen, False Ceiling, Lighting &amp; Decor</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Lead Designer</span>
                  <span className="font-extrabold text-slate-900">Priya Mehta</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Estimated Handover Date</span>
                  <span className="font-extrabold text-teal-700">30th April 2026</span>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* 2. SPACES & RENDERS TAB */}
        {currentTab === 'spaces' && (
          <div className="space-y-6">
            <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Palette className="w-5 h-5 text-teal-600" /> Room-by-Room Space Planning &amp; Renders
              </h3>

              <div className="space-y-4">
                {spaces.map((space) => (
                  <div key={space.id} className="p-5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-xs text-slate-900">{space.roomName}</span>
                          <span className="px-2 py-0.5 bg-teal-100 text-teal-800 font-extrabold rounded text-[10px]">
                            {space.dimensions}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-700 mt-1">Theme: {space.theme}</h4>
                      </div>
                      <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-black rounded-lg text-[10px]">
                        ✓ {space.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-white p-3 rounded-lg border border-slate-200">
                      <div>
                        <span className="text-slate-400 block text-[10px]">Custom Woodwork &amp; Cabinetry</span>
                        <span className="font-semibold text-slate-900">{space.woodwork}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Lighting &amp; Ambience</span>
                        <span className="font-semibold text-slate-900">{space.lighting}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* 3. ITEMIZED BOQ TAB */}
        {currentTab === 'boq' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <BadgeIndianRupee className="w-5 h-5 text-teal-600" /> Itemized Interior BOQ &amp; Cost Estimates
            </h3>

            {boq?.boqCategories && (
              <div className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-900 font-bold">
                      <tr>
                        <th className="p-3">Interior Category</th>
                        <th className="p-3">Scope Description</th>
                        <th className="p-3">Estimated Amount</th>
                        <th className="p-3 text-right">Approval Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {boq.boqCategories.map((cat, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900">{cat.category}</td>
                          <td className="p-3">{cat.description}</td>
                          <td className="p-3 font-bold text-slate-900">₹{cat.estimatedAmount.toLocaleString('en-IN')}</td>
                          <td className="p-3 text-right">
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                              ✓ {cat.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-right text-xs">
                  <div>Subtotal: <strong>₹{boq.subtotal?.toLocaleString('en-IN')}</strong></div>
                  <div>GST (18%): <strong>₹{boq.gstTaxAmount?.toLocaleString('en-IN')}</strong></div>
                  <div className="text-sm font-black text-slate-900">Total Committed BOQ: ₹{boq.totalCommittedBoqAmount?.toLocaleString('en-IN')}</div>
                </div>
              </div>
            )}
          </Card>
        )}

        {/* 4. SELECTIONS TAB */}
        {currentTab === 'selections' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-teal-600" /> Material &amp; Finish Selections Catalog
            </h3>

            <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden text-xs">
              {selections.map((item, idx) => (
                <div key={idx} className="p-4 flex justify-between items-center hover:bg-slate-50">
                  <div>
                    <span className="font-extrabold text-slate-900 block">{item.name}</span>
                    <span className="text-slate-500 text-[11px]">{item.category} • Finish: {item.finish}</span>
                  </div>
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-black rounded-lg text-[10px]">
                    ✓ {item.status}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* 5. EXECUTION TAB */}
        {currentTab === 'execution' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Wrench className="w-5 h-5 text-teal-600" /> Interior Execution Work Packages
            </h3>

            <div className="space-y-3 text-xs">
              {[
                { package: 'WP-INT-01: False Ceiling & Electrical Rough-in', progress: '100% Completed', status: 'QUALITY_CERTIFIED' },
                { package: 'WP-INT-02: Custom Woodwork & Carcass Carving', progress: '85% In Progress', status: 'IN_PROGRESS' },
                { package: 'WP-INT-03: Modular Kitchen & Wardrobe Shutter Assembly', progress: 'Scheduled for Apr 5', status: 'SCHEDULED' },
              ].map((wp, idx) => (
                <div key={idx} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center">
                  <div>
                    <span className="font-bold text-slate-900 block">{wp.package}</span>
                    <span className="text-slate-500 text-[11px]">{wp.progress}</span>
                  </div>
                  <span className="px-2.5 py-1 bg-teal-100 text-teal-800 font-bold rounded-lg text-[10px]">
                    {wp.status}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* 6. HANDOVER & WARRANTY TAB */}
        {currentTab === 'handover' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" /> Snagging Punch List &amp; Interior Warranty Handover
            </h3>

            {handover && (
              <div className="space-y-4 text-xs">
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                  <div className="font-extrabold text-emerald-900">✓ Turnkey Interior Client Handover Completed</div>
                  <p className="text-emerald-800 text-[11px]">
                    All snagging punch list items are resolved. As-built interior CAD layouts and manufacturer warranty cards are formally handed over to the property owner.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <span className="font-bold text-slate-900 block">Active Material &amp; Hardware Warranties</span>
                  {handover.warrantyCards.map((w, idx) => (
                    <div key={idx} className="flex justify-between items-center bg-white p-2.5 rounded-lg border border-slate-200">
                      <div>
                        <span className="font-bold text-slate-900 block">{w.item}</span>
                        <span className="text-slate-500 text-[11px]">{w.term}</span>
                      </div>
                      <span className="font-bold text-emerald-700">Valid till {w.validTill}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}

        {/* 7. PROFILE TAB */}
        {currentTab === 'profile' && (
          <Card className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-teal-600" /> Studio Identity &amp; Credentials
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="font-extrabold text-slate-900 block">Designer Identity &amp; Experience</span>
                <p><strong>Name:</strong> {profile?.designerName || 'Priya Mehta'}</p>
                <p><strong>Studio:</strong> {profile?.companyName}</p>
                <p><strong>Registration ID:</strong> {profile?.registrationNumber}</p>
                <p><strong>Experience:</strong> {profile?.experienceYears} Years in Luxury Residential Interiors</p>
              </div>

              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 space-y-2">
                <span className="font-extrabold text-emerald-900 block">Verification &amp; Accreditation</span>
                <p className="text-emerald-800">✓ Studio Verification Status: Verified</p>
                <p className="text-emerald-800">✓ Completed Projects: 38 Turnkey Residencies</p>
                <p className="text-emerald-800">✓ Specializations: Residential, Custom Woodwork, Modular Kitchens</p>
              </div>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}

import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Building2, ShieldCheck, FileCheck, Layers, ArrowRight, CheckCircle2, Zap, Sparkles, HardHat, Landmark, CreditCard, ChevronRight } from 'lucide-react';

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="w-full min-h-screen bg-slate-950 text-slate-100 font-[Poppins] flex flex-col selection:bg-blue-600 selection:text-white">
      {/* Background Decorative Glows */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-gradient-to-b from-blue-600/20 via-indigo-600/10 to-transparent rounded-full blur-3xl opacity-70"></div>
        <div className="absolute top-1/3 -left-40 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-10 -right-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl"></div>
      </div>

      {/* Main Content Viewport */}
      <div className="relative z-10 flex-1 flex flex-col justify-between max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 gap-12 sm:gap-16">

        {/* Top Hero Section */}
        <section className="flex flex-col items-center text-center pt-4 sm:pt-8 max-w-4xl mx-auto space-y-6">
          {/* Announcement Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs sm:text-sm font-bold tracking-wide backdrop-blur-md shadow-xs">
            <Sparkles size={16} className="text-blue-400 animate-pulse" />
            <span>Next-Gen Construction Operating System</span>
            <span className="hidden sm:inline-block px-2 py-0.5 bg-blue-500/20 text-blue-300 text-[10px] uppercase rounded-md font-bold">Enterprise v2.0</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white leading-[1.1]">
            Turnkey Construction & <span className="bg-gradient-to-r from-blue-400 via-indigo-300 to-blue-500 bg-clip-text text-transparent">AI Quality Control</span>
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-xl text-slate-400 max-w-2xl font-normal leading-relaxed">
            Real-time BIM blueprint versioning, municipal permit clearances, automated BOQ reconciliation, and autonomous quality inspection gates in one unified platform.
          </p>

          {/* Call to Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4 w-full sm:w-auto">
            <Button
              variant="primary"
              size="large"
              onClick={() => navigate('/login')}
              className="w-full sm:w-auto min-w-[200px] shadow-lg shadow-blue-600/30 text-base py-3.5"
            >
              <span className="flex items-center justify-center gap-2 font-bold">
                <span>Sign In to Portal</span>
                <ArrowRight size={18} />
              </span>
            </Button>
            <Button
              variant="outline"
              size="large"
              onClick={() => navigate('/register')}
              className="w-full sm:w-auto min-w-[200px] border-slate-700 text-slate-200 hover:bg-slate-900/80 hover:text-white text-base py-3.5"
            >
              Create Account
            </Button>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-8 pt-8 border-t border-slate-800/80 w-full text-left sm:text-center text-xs sm:text-sm">
            <div>
              <div className="text-xl sm:text-2xl font-black text-white">100%</div>
              <div className="text-slate-400 text-xs mt-0.5">Statutory Compliance</div>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-white">Real-Time</div>
              <div className="text-slate-400 text-xs mt-0.5">BOQ Reconciliation</div>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-white">Zero-NCR</div>
              <div className="text-slate-400 text-xs mt-0.5">Quality Inspection Gates</div>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-white">Role-Based</div>
              <div className="text-slate-400 text-xs mt-0.5">R01 - R04 Workflows</div>
            </div>
          </div>
        </section>

        {/* Feature Grid Section (Full-Width Responsive Cards) */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <Zap size={20} className="text-blue-400" />
              <span>Enterprise Platform Capabilities</span>
            </h2>
            <span className="text-xs text-slate-500 hidden sm:inline-block">End-to-End Construction Governance</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-blue-500/50 transition-all group space-y-3 shadow-lg">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold border border-blue-500/20 group-hover:scale-110 transition-transform">
                <Layers size={20} />
              </div>
              <h3 className="text-base font-bold text-white group-hover:text-blue-400 transition-colors">BIM & Blueprint Versioning</h3>
              <p className="text-xs text-slate-400 leading-relaxed">Real-time version control, spatial CAD coordination, and structural RFIs across civil and architectural engineering.</p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-blue-500/50 transition-all group space-y-3 shadow-lg">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold border border-blue-500/20 group-hover:scale-110 transition-transform">
                <ShieldCheck size={20} />
              </div>
              <h3 className="text-base font-bold text-white group-hover:text-blue-400 transition-colors">Autonomous Quality Gates</h3>
              <p className="text-xs text-slate-400 leading-relaxed">Automated inspection checklists, Non-Conformance Report (NCR) tracking, and milestone quality verification.</p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-blue-500/50 transition-all group space-y-3 shadow-lg">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold border border-blue-500/20 group-hover:scale-110 transition-transform">
                <Landmark size={20} />
              </div>
              <h3 className="text-base font-bold text-white group-hover:text-blue-400 transition-colors">Municipal Permitting</h3>
              <p className="text-xs text-slate-400 leading-relaxed">Statutory work-holds, municipal clearances, regulatory document vaults, and government clearance tracking.</p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-blue-500/50 transition-all group space-y-3 shadow-lg">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold border border-blue-500/20 group-hover:scale-110 transition-transform">
                <CreditCard size={20} />
              </div>
              <h3 className="text-base font-bold text-white group-hover:text-blue-400 transition-colors">Supply Chain & Payments</h3>
              <p className="text-xs text-slate-400 leading-relaxed">Automated BOQ reconciliation, purchase orders, contractor bidding, milestone billing, and escrow payments.</p>
            </div>
          </div>
        </section>

        {/* Footer Bar */}
        <footer className="pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 font-medium">
          <div className="flex items-center gap-2">
            <Building2 size={16} className="text-blue-500" />
            <span>LumarQI Build360 Enterprise Platform</span>
          </div>
          <div>© 2026 LumarQI Technologies Inc. • All Rights Reserved</div>
        </footer>

      </div>
    </div>
  );
}

import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="w-full min-h-[calc(100vh-72px)] flex flex-col items-center justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-4xl w-full mx-auto text-center space-y-8 bg-white rounded-3xl shadow-2xl border border-slate-200/80 p-8 sm:p-12 lg:p-16 relative overflow-hidden">

        {/* Background Gradient & Pattern */}
        <div className="absolute inset-0 bg-gradient-to-br from-blue-950/5 via-slate-900/5 to-blue-900/10 z-0"></div>
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10 space-y-4 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 rounded-full text-blue-600 text-xs font-bold tracking-wide">
            <span>🏗️ Enterprise Construction & AI Governance</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight">
            LumarQI <span className="text-blue-600">Build360</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-600 font-normal leading-relaxed">
            Heavy civil, commercial architecture, and turnkey construction execution powered by autonomous quality gates and statutory compliance.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="relative z-10 flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <Button
            variant="primary"
            size="large"
            onClick={() => navigate('/login')}
            className="w-full sm:w-auto min-w-[180px]"
          >
            Sign In to Portal →
          </Button>
          <Button
            variant="outline"
            size="large"
            onClick={() => navigate('/register')}
            className="w-full sm:w-auto min-w-[180px]"
          >
            Create Account
          </Button>
        </div>

        {/* Core Pillars Grid */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-8 border-t border-slate-100 text-left">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span className="text-blue-600">📐</span> BIM & Blueprint Versioning
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">Real-time version control and spatial coordination across architecture and civil engineering.</p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span className="text-blue-600">🛡️</span> Autonomous Quality Gates
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">Automated inspection checklists, NCR tracking, and compliance verification.</p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span className="text-blue-600">🏛️</span> Municipal Permitting
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">Statutory work-holds, regulatory document vaults, and approval workflows.</p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span className="text-blue-600">⚡</span> Supply Chain & Procurement
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">AI-powered material tracking, automated purchase orders, and vendor bidding.</p>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400 font-medium pt-4">
          © 2026 LumarQI Technologies Inc. • Secure Enterprise Construction Platform
        </div>

      </div>
    </div>
  );
}

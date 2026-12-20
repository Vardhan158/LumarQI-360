import { Building2 } from 'lucide-react';

export function AuthLayout({ title, subtitle, children, headerAction, cardClassName = '', typographyClassName = '' }) {
  return (
    <div className={`w-full flex items-center justify-center font-sans mx-auto my-auto py-4 px-3 sm:px-6 lg:px-8 ${typographyClassName}`}>
      <div className={`max-w-[1050px] w-full grid grid-cols-1 md:grid-cols-12 bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden mx-auto items-stretch ${cardClassName}`}>

        {/* Left Construction-Specific Branding Panel */}
        <div className="hidden md:flex md:col-span-5 bg-slate-900 text-white flex flex-col justify-center relative overflow-hidden h-full min-h-[580px] p-6 md:p-8" style={{ gap: '20px' }}>
          <div className="absolute inset-0 bg-gradient-to-br from-blue-950 via-slate-900 to-slate-950 z-0"></div>
          <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-blue-600/20 rounded-full blur-3xl"></div>

          {/* Blueprint Grid Overlay Pattern */}
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:16px_16px] z-0"></div>

          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-500/10 border border-blue-400/20 rounded-full text-blue-400 text-xs font-semibold tracking-wide">
              <span className="inline-flex items-center gap-1.5"><Building2 size={14} strokeWidth={1.75} aria-hidden="true" />Enterprise Construction Platform</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
              LumarQI <span className="text-blue-500">Build360</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 font-normal leading-relaxed">
              Manage project details, work with your project team, and follow key milestones in one place.
            </p>
          </div>

          {/* Enterprise Platform Governance Card */}
          <div className="relative z-10 p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/80 backdrop-blur-sm text-left space-y-1">
            <p className="text-[11px] font-bold text-blue-400 tracking-wide uppercase">Your Project Workspace</p>
            <p className="text-xs text-slate-300 leading-relaxed">Keep project information and documents together as you move through each stage.</p>
          </div>

          <div className="relative z-10 space-y-2 pt-3 border-t border-slate-800 text-xs text-slate-300 font-medium">
            <div className="flex items-center gap-2.5">
              <span className="text-blue-400 font-bold">✓</span> Manage project details and requirements
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-blue-400 font-bold">✓</span> Submit ownership documents for review
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-blue-400 font-bold">✓</span> Review project plans and approvals
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-blue-400 font-bold">✓</span> Track milestones and project updates
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 flex flex-col justify-between bg-white h-full min-h-[580px] px-8 py-6">
          <div>
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <div className="md:hidden flex items-center gap-2 mb-2">
                  <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg"><Building2 size={16} strokeWidth={1.75} aria-hidden="true" /></span>
                  <span className="font-black text-slate-900 text-sm tracking-tight">LumarQI Build360</span>
                </div>
                <h2 className={`text-xl sm:text-2xl ${typographyClassName ? 'font-semibold' : 'font-black'} text-slate-900 tracking-tight text-left`}>
                  {title}
                </h2>
                <p className="text-xs text-slate-500 font-normal mt-1 text-left leading-relaxed">
                  {subtitle}
                </p>
              </div>
              {headerAction}
            </div>

            <div className="w-full">
              {children}
            </div>
          </div>

          <div className="border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600 font-medium pt-3 mt-4">
            <span>© 2026 LumarQI Technologies Inc.</span>
            <div className="flex items-center gap-3 text-slate-600">
              <span className="hover:text-slate-900 transition-colors cursor-pointer">Privacy Policy</span>
              <span aria-hidden="true">•</span>
              <span className="hover:text-slate-900 transition-colors cursor-pointer">Terms of Service</span>
              <span aria-hidden="true">•</span>
              <span className="hover:text-slate-900 transition-colors cursor-pointer">Support</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

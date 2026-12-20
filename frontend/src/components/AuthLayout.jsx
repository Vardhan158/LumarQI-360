import { Building2, ShieldCheck, FileCheck2, ClipboardCheck, Clock3 } from 'lucide-react';
import './AuthTheme.css';

export function AuthLayout({ title, subtitle, children, headerAction, cardClassName = '', typographyClassName = '', registerMode = false, centerForm = false }) {
  return (
    <div className={`w-full flex flex-col items-center justify-center font-sans mx-auto my-auto ${registerMode ? 'min-h-screen py-1' : 'py-2'} px-3 sm:px-6 lg:px-8 ${typographyClassName}`}>
      <div className={`max-w-[1050px] w-full grid grid-cols-1 md:grid-cols-12 bg-white rounded-3xl shadow-xl shadow-slate-900/10 border border-slate-200/90 overflow-hidden mx-auto items-stretch ${cardClassName}`}>

        {/* Left Construction-Specific Branding Panel */}
        <div className={`hidden md:flex md:col-span-5 bg-slate-900 text-white flex-col justify-start relative overflow-hidden h-full ${registerMode ? 'min-h-0 p-6 md:p-7' : 'min-h-[580px] p-6 pt-10 md:p-8 md:pt-10'}`} style={{ gap: registerMode ? '20px' : '28px' }}>
          <div className="absolute inset-0 bg-gradient-to-br from-blue-950 via-slate-900 to-slate-950 z-0"></div>
          <div className="relative z-10 space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-950/30">
                <Building2 size={22} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">
                LumarQI <span className="text-blue-400">Build360</span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 font-normal leading-relaxed">
              {registerMode
                ? 'Set up your first project in minutes. Bring your plans, team, and construction updates into one workspace.'
                : 'Plan your build, coordinate professionals, review decisions, and follow construction progress from one workspace.'}
            </p>
          </div>

          <div className="relative z-10 border-t border-slate-700/80 pt-5">
            <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-blue-300">Accountability built into the workflow</p>
            <div className="space-y-3 text-xs text-slate-200">
              <div className="flex items-start gap-3">
                <ShieldCheck size={17} strokeWidth={1.75} className="mt-0.5 shrink-0 text-blue-300" aria-hidden="true" />
                <span><strong className="font-semibold text-white">Professional credential review</strong><br />Provider profiles move through documented verification.</span>
              </div>
              <div className="flex items-start gap-3">
                <FileCheck2 size={17} strokeWidth={1.75} className="mt-0.5 shrink-0 text-blue-300" aria-hidden="true" />
                <span><strong className="font-semibold text-white">Project document review</strong><br />Ownership evidence and project submissions have clear review states.</span>
              </div>
              <div className="flex items-start gap-3">
                <ClipboardCheck size={17} strokeWidth={1.75} className="mt-0.5 shrink-0 text-blue-300" aria-hidden="true" />
                <span><strong className="font-semibold text-white">Visible approvals and progress</strong><br />Teams can follow decisions, milestones, and quality checks.</span>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-auto border-t border-slate-700/80 pt-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-medium text-slate-300">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck size={13} strokeWidth={1.75} aria-hidden="true" />Role-based access</span>
              <span className="inline-flex items-center gap-1.5"><ClipboardCheck size={13} strokeWidth={1.75} aria-hidden="true" />Admin audit history</span>
              <span className="inline-flex items-center gap-1.5"><Clock3 size={13} strokeWidth={1.75} aria-hidden="true" />Configurable session lengths</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className={`md:col-span-7 flex flex-col justify-between bg-white h-full ${registerMode ? 'min-h-0 px-6 py-4 md:px-7 md:py-4' : 'min-h-[580px] px-8 py-6'}`}>
          <div className={centerForm ? 'flex flex-1 flex-col justify-center' : ''}>
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <div className="md:hidden flex items-center gap-2 mb-2">
                  <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg"><Building2 size={16} strokeWidth={1.75} aria-hidden="true" /></span>
                  <span className="font-black text-slate-900 text-sm tracking-tight">LumarQI Build360</span>
                </div>
                <h2 className={`auth-heading text-xl sm:text-2xl ${typographyClassName ? 'font-semibold' : 'font-black'} text-slate-900 tracking-tight text-left`}>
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

        </div>

      </div>
      <footer className="mt-3 flex w-full max-w-[1050px] flex-col items-center justify-center gap-1 whitespace-nowrap text-center text-[11px] text-slate-600 sm:flex-row sm:gap-3">
        <span>© 2026 LumarQI Technologies Inc.</span>
        <span className="hidden sm:inline" aria-hidden="true">·</span>
        <nav aria-label="Legal and support links" className="flex items-center gap-3 whitespace-nowrap">
          <span className="whitespace-nowrap hover:text-slate-800 transition-colors cursor-pointer">Privacy Policy</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap hover:text-slate-800 transition-colors cursor-pointer">Terms of Service</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap hover:text-slate-800 transition-colors cursor-pointer">Support</span>
        </nav>
      </footer>
    </div>
  );
}

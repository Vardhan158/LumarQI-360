import { useState } from 'react';
import { LoginForm } from '../components/LoginForm';
import { RegisterForm } from '../components/RegisterForm';
import { ForgotPasswordForm } from '../components/ForgotPasswordForm';
import { VerifyOtpForm } from '../components/VerifyOtpForm';

export function LoginPage() {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot' | 'verify'
  const [verificationEmail, setVerificationEmail] = useState('');

  const getHeaderTitle = () => {
    if (mode === 'register') return 'Create Account';
    if (mode === 'forgot') return 'Password Recovery';
    if (mode === 'verify') return 'Account Verification';
    return 'Welcome Back';
  };

  const getHeaderSubtitle = () => {
    if (mode === 'register') return 'Create your secure enterprise or property owner account to access real-time construction analytics';
    if (mode === 'forgot') return 'Securely reset your enterprise credentials via encrypted email OTP';
    if (mode === 'verify') return 'Enter your 6-digit verification code to activate your account';
    return 'Sign in to access your secure enterprise construction and project governance portal';
  };

  return (
    <div className="w-full flex items-center justify-center font-sans mx-auto my-auto py-8">
      <div className="max-w-[1100px] w-full grid grid-cols-1 md:grid-cols-12 bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden mx-auto">

        {/* Left Construction-Specific Branding Panel */}
        <div className="hidden md:flex md:col-span-5 bg-slate-900 text-white flex-col relative overflow-hidden h-full" style={{ padding: '40px', gap: '32px' }}>
          <div className="absolute inset-0 bg-gradient-to-br from-blue-950 via-slate-900 to-slate-950 z-0"></div>
          <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-blue-600/20 rounded-full blur-3xl"></div>

          {/* Blueprint Grid Overlay Pattern */}
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:16px_16px] z-0"></div>

          <div className="relative z-10 space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-blue-500/10 border border-blue-400/20 rounded-full text-blue-400 text-xs font-semibold tracking-wide">
              <span>🏗️ Enterprise Construction Platform</span>
            </div>
            <h1 className="text-3xl font-black tracking-tight leading-tight">
              LumarQI <span className="text-blue-500">Build360</span>
            </h1>
            <p className="text-sm text-slate-300 font-normal leading-relaxed">
              Heavy civil, commercial architecture, and turnkey construction execution with autonomous quality gates and statutory compliance.
            </p>
          </div>

          {/* Enterprise Platform Governance Card */}
          <div className="relative z-10 p-4 rounded-2xl bg-slate-800/60 border border-slate-700/80 backdrop-blur-sm text-left space-y-1.5">
            <p className="text-xs font-bold text-blue-400 tracking-wide uppercase">Enterprise Security & Governance</p>
            <p className="text-xs text-slate-300 leading-relaxed">Role-based project governance, encrypted audit trails, and automated municipal work-holds.</p>
          </div>

          <div className="relative z-10 space-y-3 pt-4 border-t border-slate-800 text-xs text-slate-300 font-medium mt-auto">
            <div className="flex items-center gap-3">
              <span className="text-blue-400 font-bold">✓</span> Real-Time BIM & Blueprint Versioning
            </div>
            <div className="flex items-center gap-3">
              <span className="text-blue-400 font-bold">✓</span> Automated Quality Inspection & NCR Tracking
            </div>
            <div className="flex items-center gap-3">
              <span className="text-blue-400 font-bold">✓</span> Municipal Permitting & Statutory Work-Holds
            </div>
            <div className="flex items-center gap-3">
              <span className="text-blue-400 font-bold">✓</span> AI-Powered Material Procurement & Supply Chain
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 flex flex-col justify-between bg-white h-full" style={{ padding: '40px' }}>
          <div>
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <div className="md:hidden flex items-center gap-2 mb-2.5">
                  <span className="p-2 bg-blue-50 text-blue-600 rounded-xl font-bold">🏗️</span>
                  <span className="font-black text-slate-900 text-base tracking-tight">LumarQI Build360</span>
                </div>
                <h2 className="text-2xl font-black text-slate-900 tracking-tight text-left">
                  {getHeaderTitle()}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 font-normal mt-1.5 text-left leading-relaxed">
                  {getHeaderSubtitle()}
                </p>
              </div>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => setMode('verify')}
                  className="text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  Have OTP? Verify
                </button>
              )}
            </div>

            <div className="w-full">
              {mode === 'register' && (
                <RegisterForm
                  onSwitchToLogin={() => setMode('login')}
                  onRegistrationSuccess={(email) => {
                    setVerificationEmail(email);
                    setMode('verify');
                  }}
                />
              )}

              {mode === 'forgot' && (
                <ForgotPasswordForm onBackToLogin={() => setMode('login')} />
              )}

              {mode === 'verify' && (
                <VerifyOtpForm initialEmail={verificationEmail} onBackToLogin={() => setMode('login')} />
              )}

              {mode === 'login' && (
                <LoginForm
                  onSwitchToRegister={() => setMode('register')}
                  onForgotPassword={() => setMode('forgot')}
                />
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400 font-medium" style={{ marginTop: '24px', paddingTop: '24px' }}>
            <span>© 2026 LumarQI Technologies Inc.</span>
            <span>Secure Enterprise Authentication</span>
          </div>
        </div>

      </div>
    </div>
  );
}

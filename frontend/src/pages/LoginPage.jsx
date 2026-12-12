import { useState } from 'react';
import { LoginForm } from '../components/LoginForm';
import { RegisterForm } from '../components/RegisterForm';
import { ForgotPasswordForm } from '../components/ForgotPasswordForm';
import { VerifyOtpForm } from '../components/VerifyOtpForm';

export function LoginPage() {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot' | 'verify'

  const getHeaderTitle = () => {
    if (mode === 'register') return 'Create Account';
    if (mode === 'forgot') return 'Password Recovery';
    if (mode === 'verify') return 'Account Verification';
    return 'Welcome Back';
  };

  const getHeaderSubtitle = () => {
    if (mode === 'register') return 'Register your organization to access real-time construction analytics';
    if (mode === 'forgot') return 'Securely reset your enterprise credentials via encrypted email OTP';
    if (mode === 'verify') return 'Enter your 6-digit verification code to activate your account';
    return 'Sign in to access your secure enterprise construction and project governance portal';
  };

  return (
    <div className="min-h-[calc(100vh-5rem)] w-full flex items-center justify-center py-8 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-5xl w-full grid grid-cols-1 md:grid-cols-12 bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden my-auto">

        {/* Left Construction-Specific Branding Panel */}
        <div className="hidden md:flex md:col-span-5 bg-slate-900 text-white p-10 sm:p-14 lg:p-16 flex-col justify-between relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-950 via-slate-900 to-slate-950 z-0"></div>
          <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-blue-600/20 rounded-full blur-3xl"></div>

          {/* Blueprint Grid Overlay Pattern */}
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:16px_16px] z-0"></div>

          <div className="relative z-10 space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500/10 border border-blue-400/20 rounded-full text-blue-400 text-xs font-semibold tracking-wide">
              <span>🏗️ Enterprise Construction Platform</span>
            </div>
            <h1 className="text-3xl font-black tracking-tight leading-tight">
              LumarQI <span className="text-blue-500">Build360</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 font-normal leading-relaxed">
              Heavy civil, commercial architecture, and turnkey construction execution with autonomous quality gates and statutory compliance.
            </p>
          </div>

          <div className="relative z-10 space-y-4 pt-10 border-t border-slate-800 text-xs text-slate-300 font-medium">
            <div className="flex items-center gap-3">
              <span className="text-blue-400 font-bold text-sm">✓</span> Real-Time BIM & Blueprint Versioning
            </div>
            <div className="flex items-center gap-3">
              <span className="text-blue-400 font-bold text-sm">✓</span> Automated Quality Inspection & NCR Tracking
            </div>
            <div className="flex items-center gap-3">
              <span className="text-blue-400 font-bold text-sm">✓</span> Municipal Permitting & Statutory Work-Holds
            </div>
            <div className="flex items-center gap-3">
              <span className="text-blue-400 font-bold text-sm">✓</span> AI-Powered Material Procurement & Supply Chain
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-10 sm:p-14 lg:p-16 flex flex-col justify-center bg-white">
          <div className="mb-8 flex items-center justify-between gap-4">
            <div>
              <div className="md:hidden flex items-center gap-2 mb-3">
                <span className="p-2.5 bg-blue-50 text-blue-600 rounded-xl font-bold">🏗️</span>
                <span className="font-black text-slate-900 text-lg tracking-tight">LumarQI Build360</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight text-left">
                {getHeaderTitle()}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 font-normal mt-2 text-left">
                {getHeaderSubtitle()}
              </p>
            </div>
            {mode === 'login' && (
              <button
                type="button"
                onClick={() => setMode('verify')}
                className="text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-4 py-2.5 rounded-xl transition-colors cursor-pointer shrink-0"
              >
                Have OTP? Verify
              </button>
            )}
          </div>

          <div className="w-full">
            {mode === 'register' && (
              <RegisterForm onSwitchToLogin={() => setMode('login')} />
            )}

            {mode === 'forgot' && (
              <ForgotPasswordForm onBackToLogin={() => setMode('login')} />
            )}

            {mode === 'verify' && (
              <VerifyOtpForm onBackToLogin={() => setMode('login')} />
            )}

            {mode === 'login' && (
              <LoginForm
                onSwitchToRegister={() => setMode('register')}
                onForgotPassword={() => setMode('forgot')}
                onVerifyOtp={() => setMode('verify')}
              />
            )}
          </div>

          <div className="mt-10 pt-6 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400 font-medium">
            <span>© 2026 LumarQI Technologies Inc.</span>
            <span>Secure Enterprise Authentication</span>
          </div>
        </div>

      </div>
    </div>
  );
}

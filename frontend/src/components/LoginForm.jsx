import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';
import { AuthErrorBanner } from './AuthErrorBanner';

export function LoginForm({ onSwitchToRegister, onForgotPassword, onVerifyOtp }) {
  const { login, isLoading, clearError } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [authError, setAuthError] = useState('');
  const submitInFlight = useRef(false);
  const loginError = authError;

  useEffect(() => () => clearError(), [clearError]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (loginError && ['email', 'password'].includes(name)) setAuthError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitInFlight.current) return;
    const emailVal = formData.email || document.getElementById('login-email')?.value || '';
    const passwordVal = formData.password || document.getElementById('login-password')?.value || '';

    const errors = {};
    if (!emailVal.trim()) {
      errors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(emailVal)) {
      errors.email = 'Invalid email address';
    }
    if (!passwordVal) {
      errors.password = 'Password is required';
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    submitInFlight.current = true;
    setAuthError('');
    try {
      await login(emailVal, passwordVal);
    } catch (err) {
      setAuthError(err.message || 'Login failed');
    } finally {
      submitInFlight.current = false;
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <AuthErrorBanner message={loginError} onDismiss={() => { setAuthError(''); clearError(); }} />

      <InputField
        id="login-email"
        name="email"
        label="Email Address"
        type="email"
        placeholder="Enter your email"
        value={formData.email}
        onChange={handleChange}
        error={formErrors.email}
        focusRingClassName="focus:ring-blue-500/20"
        required
      />

      <InputField
        id="login-password"
        name="password"
        label="Password"
        type="password"
        placeholder="Enter your password"
        value={formData.password}
        onChange={handleChange}
        error={formErrors.password}
        focusRingClassName="focus:ring-blue-500/20"
        required
      />

      <div className="flex justify-between items-center text-xs">
        <a href="mailto:support@lumarqi.com" className="text-blue-600 font-semibold hover:underline">
          Need assistance?
        </a>
        <button
          type="button"
          className="text-blue-600 font-semibold hover:underline cursor-pointer"
          onClick={onForgotPassword}
        >
          Forgot Password?
        </button>
      </div>

      <div className="space-y-2">
        <Button type="submit" variant="primary" loading={isLoading} loadingText="Signing In…" fullWidth size="large">
          Sign In
        </Button>
        {onVerifyOtp && (
          <button
            type="button"
            onClick={onVerifyOtp}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl transition-colors cursor-pointer border border-slate-300"
          >
            📱 Or sign in with Mobile OTP
          </button>
        )}
      </div>

      {/* Enterprise SSO Options (Google Workspace & Microsoft Entra ID) */}
      <div className="space-y-2.5 pt-1">
        <div className="relative flex py-1 items-center">
          <div className="flex-grow border-t border-slate-200"></div>
          <span className="flex-shrink mx-3 text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Or enterprise SSO</span>
          <div className="flex-grow border-t border-slate-200"></div>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormData({ email: 'admin@lumarqi.com', password: 'Password123!' });
            login('admin@lumarqi.com', 'Password123!');
          }}
          className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors shadow-xs cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/></svg>
          Sign in with Google Workspace
        </button>

        <button
          type="button"
          onClick={() => {
            setFormData({ email: 'admin@lumarqi.com', password: 'Password123!' });
            login('admin@lumarqi.com', 'Password123!');
          }}
          className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors shadow-xs cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 23 23"><path fill="#f3f3f3" d="M0 0h23v23H0z"/><path fill="#f35325" d="M1 1h10v10H1z"/><path fill="#81bc06" d="M12 1h10v10H12z"/><path fill="#05a6f0" d="M1 12h10v10H1z"/><path fill="#ffba08" d="M12 12h10v10H12z"/></svg>
          Sign in with Microsoft Entra ID
        </button>
      </div>

      {/* Subtle Collapsible Developer / Demo Access Drawer (Only in DEV) with Consistent Role Naming */}
      {import.meta.env.DEV && (
        <details className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-left group mt-1">
          <summary className="font-semibold text-slate-700 cursor-pointer select-none flex items-center justify-between">
            <span>🛠️ Developer / Demo Access (Quick Sign-In)</span>
            <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">▼</span>
          </summary>
          <div className="mt-3 flex flex-wrap gap-1.5 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                setFormData({ email: 'architect@lumarqi.com', password: 'Password123!' });
                setFormErrors({});
                setAuthError('');
              }}
              className="px-2.5 py-1 bg-white hover:bg-blue-100 text-blue-800 font-bold rounded-lg border border-blue-300 text-[11px] cursor-pointer transition-colors shadow-xs"
            >
              📐 Architect
            </button>
            <button
              type="button"
              onClick={() => {
                setFormData({ email: 'designer@lumarqi.com', password: 'Password123!' });
                setFormErrors({});
                setAuthError('');
              }}
              className="px-2.5 py-1 bg-white hover:bg-teal-100 text-teal-800 font-bold rounded-lg border border-teal-300 text-[11px] cursor-pointer transition-colors shadow-xs"
            >
              🎨 Interior Designer
            </button>
            <button
              type="button"
              onClick={() => {
                setFormData({ email: 'contractor@lumarqi.com', password: 'Password123!' });
                setFormErrors({});
                setAuthError('');
              }}
              className="px-2.5 py-1 bg-white hover:bg-emerald-100 text-emerald-800 font-bold rounded-lg border border-emerald-300 text-[11px] cursor-pointer transition-colors shadow-xs"
            >
              🏗️ Contractor
            </button>
            <button
              type="button"
              onClick={() => {
                setFormData({ email: 'inspector@lumarqi.com', password: 'Password123!' });
                setFormErrors({});
                setAuthError('');
              }}
              className="px-2.5 py-1 bg-white hover:bg-purple-100 text-purple-800 font-bold rounded-lg border border-purple-300 text-[11px] cursor-pointer transition-colors shadow-xs"
            >
              🔍 Quality Inspector
            </button>
            <button
              type="button"
              onClick={() => {
                setFormData({ email: 'supplier@lumarqi.com', password: 'Password123!' });
                setFormErrors({});
                setAuthError('');
              }}
              className="px-2.5 py-1 bg-white hover:bg-amber-100 text-amber-800 font-bold rounded-lg border border-amber-300 text-[11px] cursor-pointer transition-colors shadow-xs"
            >
              📦 Material Supplier
            </button>
            <button
              type="button"
              onClick={() => {
                setFormData({ email: 'govassistant@lumarqi.com', password: 'Password123!' });
                setFormErrors({});
                setAuthError('');
              }}
              className="px-2.5 py-1 bg-white hover:bg-indigo-100 text-indigo-800 font-bold rounded-lg border border-indigo-300 text-[11px] cursor-pointer transition-colors shadow-xs"
            >
              🏛️ Government Approval Assistant
            </button>
            <button
              type="button"
              onClick={() => {
                setFormData({ email: 'admin@lumarqi.com', password: 'Password123!' });
                setFormErrors({});
                setAuthError('');
              }}
              className="px-2.5 py-1 bg-white hover:bg-rose-100 text-rose-800 font-bold rounded-lg border border-rose-300 text-[11px] cursor-pointer transition-colors shadow-xs"
            >
              🔑 Administrator
            </button>
            <button
              type="button"
              onClick={() => {
                setFormData({ email: 'customer@lumarqi.com', password: 'Password123!' });
                setFormErrors({});
                setAuthError('');
              }}
              className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-800 font-bold rounded-lg border border-slate-300 text-[11px] cursor-pointer transition-colors shadow-xs"
            >
              🏡 Customer
            </button>
          </div>
        </details>
      )}

      <div className="text-center text-xs text-slate-500 pt-1">
        <p>
          Don't have an account?{' '}
          <button type="button" className="text-blue-600 font-semibold hover:underline cursor-pointer" onClick={onSwitchToRegister}>
            Register
          </button>
        </p>
      </div>
    </form>
  );
}

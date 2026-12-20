import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';
import { AuthErrorBanner } from './AuthErrorBanner';
import { useToast } from '../context/ToastContext';
import { Phone } from 'lucide-react';

export function LoginForm({ onSwitchToRegister, onForgotPassword, onVerifyOtp, notice }) {
  const { login, isLoading, clearError } = useAuth();
  const { addToast } = useToast();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [authError, setAuthError] = useState('');
  const [keepSignedIn, setKeepSignedIn] = useState(false);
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
      await login(emailVal, passwordVal, keepSignedIn);
    } catch (err) {
      setAuthError(err.message || 'Login failed');
    } finally {
      submitInFlight.current = false;
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      {notice && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800" role="status">{notice}</p>}
      <AuthErrorBanner message={loginError} onDismiss={() => { setAuthError(''); clearError(); }} />

      <InputField
        id="login-email"
        name="email"
        label="Email address"
        type="email"
        placeholder="Enter your email"
        value={formData.email}
        onChange={handleChange}
        error={formErrors.email}
        inputClassName="!h-11"
        showRequiredIndicator={false}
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
        inputClassName="!h-11"
        showRequiredIndicator={false}
        labelAction={(
          <button
            type="button"
            className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
            onClick={onForgotPassword}
          >
            Forgot password?
          </button>
        )}
        required
      />

      <label htmlFor="login-keep-signed-in" className="-mt-1 flex w-fit cursor-pointer items-center gap-2 text-xs text-slate-600">
        <input
          id="login-keep-signed-in"
          type="checkbox"
          checked={keepSignedIn}
          onChange={(event) => setKeepSignedIn(event.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
        />
        Keep me signed in
      </label>

      <div className="space-y-2">
        <Button type="submit" variant="primary" loading={isLoading} loadingText="Signing In…" fullWidth size="medium" className="auth-login-control !h-11 !text-sm !font-semibold">
          Sign in
        </Button>
      </div>

      {/* Enterprise SSO Options (Google Workspace & Microsoft Entra ID) */}
      <div className="space-y-2 pt-1">
        <div className="relative flex py-1 items-center">
          <div className="flex-grow border-t border-slate-200"></div>
          <span className="flex-shrink mx-3 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Or continue with</span>
          <div className="flex-grow border-t border-slate-200"></div>
        </div>

        <button
          type="button"
          onClick={() => addToast({ type: 'info', message: 'SSO coming soon — use email or Mobile OTP.' })}
          className="auth-login-control w-full h-11 flex items-center justify-center gap-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors shadow-xs cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/></svg>
          Sign in with Google
        </button>

        <button
          type="button"
          onClick={() => addToast({ type: 'info', message: 'SSO coming soon — use email or Mobile OTP.' })}
          className="auth-login-control w-full h-11 flex items-center justify-center gap-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors shadow-xs cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 23 23"><path fill="#f3f3f3" d="M0 0h23v23H0z"/><path fill="#f35325" d="M1 1h10v10H1z"/><path fill="#81bc06" d="M12 1h10v10H12z"/><path fill="#05a6f0" d="M1 12h10v10H1z"/><path fill="#ffba08" d="M12 12h10v10H12z"/></svg>
          Sign in with Microsoft
        </button>
        {onVerifyOtp && (
          <button
            type="button"
            onClick={onVerifyOtp}
            className="auth-login-control w-full h-11 flex items-center justify-center gap-2 px-4 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl transition-colors cursor-pointer border border-slate-200 shadow-xs"
          >
            <Phone size={15} strokeWidth={1.75} aria-hidden="true" />
            Sign in with Mobile OTP
          </button>
        )}
      </div>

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

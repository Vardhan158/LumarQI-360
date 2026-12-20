import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';
import { AuthErrorBanner } from './AuthErrorBanner';

export function LoginForm({ onSwitchToRegister, onForgotPassword }) {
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
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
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
        required
      />

      <div className="flex justify-between items-center text-xs">
        <span className="text-slate-500">Need assistance?</span>
        <button
          type="button"
          className="text-blue-600 font-semibold hover:underline cursor-pointer"
          onClick={onForgotPassword}
        >
          Forgot Password?
        </button>
      </div>

      <div>
        <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
          Sign In
        </Button>
      </div>

      {/* Subtle Collapsible Developer / Demo Access Drawer (Only in DEV) with Consistent Role Naming */}
      {import.meta.env.DEV && (
        <details className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-left group">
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

      <div className="text-center text-xs text-slate-500">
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

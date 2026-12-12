import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';

export function LoginForm({ onSwitchToRegister, onForgotPassword, onVerifyOtp }) {
  const { login, isLoading, error, clearError } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [formErrors, setFormErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (error) clearError();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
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

    try {
      await login(emailVal, passwordVal);
    } catch {
      // Handled in AuthContext
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm rounded-xl flex items-center gap-2">
          <span>⚠️ {error}</span>
        </div>
      )}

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

      <div className="flex justify-between items-center text-xs sm:text-sm pt-1">
        <span className="text-slate-500">Need assistance?</span>
        <button
          type="button"
          className="text-blue-600 font-semibold hover:underline cursor-pointer"
          onClick={onForgotPassword}
        >
          Forgot Password?
        </button>
      </div>

      <div className="pt-2 flex flex-col gap-3">
        <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
          Sign In
        </Button>
        {onVerifyOtp && (
          <button
            type="button"
            onClick={onVerifyOtp}
            className="w-full h-11 px-4 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>🔑</span>
            <span>Have a verification OTP? Activate account</span>
          </button>
        )}
      </div>

      <div className="text-center text-xs sm:text-sm text-slate-500 pt-3">
        <p>
          Don't have an enterprise account?{' '}
          <button type="button" className="text-blue-600 font-semibold hover:underline cursor-pointer" onClick={onSwitchToRegister}>
            Register
          </button>
        </p>
      </div>
    </form>
  );
}

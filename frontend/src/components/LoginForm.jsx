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

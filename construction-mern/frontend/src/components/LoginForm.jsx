import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Button } from './Button';
import { InputField } from './InputField';

export function LoginForm({ onSwitchToRegister, onSwitchToForgot, onNeedsVerification }) {
  const { login, isLoading, error, clearError } = useAuth();
  const [formData, setFormData] = useState({
    identifier: '',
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

  const validateForm = () => {
    const errors = {};
    if (!formData.identifier.trim()) {
      errors.identifier = 'Email or mobile number is required';
    }
    if (!formData.password) {
      errors.password = 'Password is required';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    try {
      await login(formData.identifier.trim(), formData.password);
    } catch (err) {
      if (err.code === 'ACCOUNT_PENDING_VERIFICATION') {
        onNeedsVerification?.();
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className="auth-form" noValidate>
      {error && (
        <div className="alert alert-danger" role="alert">
          <span>⚠️ {error}</span>
        </div>
      )}

      <InputField
        id="login-identifier"
        name="identifier"
        label="Email or Mobile Number"
        placeholder="architect@studio.com or +919876543210"
        value={formData.identifier}
        onChange={handleChange}
        error={formErrors.identifier}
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

      <div style={{ textAlign: 'right', marginBottom: '16px', marginTop: '-8px' }}>
        <button type="button" className="text-link-btn" onClick={onSwitchToForgot}>
          Forgot Password?
        </button>
      </div>

      <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
        Sign In
      </Button>

      <div className="form-footer">
        <p>
          New Architect?{' '}
          <button type="button" className="text-link-btn" onClick={onSwitchToRegister}>
            Register Architect Account
          </button>
        </p>
      </div>
    </form>
  );
}

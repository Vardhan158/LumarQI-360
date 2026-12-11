import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';

export function RegisterForm({ onSwitchToLogin }) {
  const { register, isLoading, error, clearError } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'client',
  });
  const [formErrors, setFormErrors] = useState({});

  const roleOptions = [
    { value: 'client', label: 'Client / Property Owner' },
    { value: 'contractor', label: 'General Contractor' },
    { value: 'architect', label: 'Architect / Designer' },
    { value: 'admin', label: 'Project Administrator' },
  ];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors((prev) => ({ ...prev, [name]: '' }));
    if (error) clearError();
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) {
      errors.name = 'Full name is required';
    }
    if (!formData.email.trim()) {
      errors.email = 'Email address is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      errors.email = 'Invalid email address';
    }
    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    try {
      await register(formData.name, formData.email, formData.password, formData.role);
    } catch {
      // Handled in AuthContext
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
        id="register-name"
        name="name"
        label="Full Name"
        placeholder="Enter your name"
        value={formData.name}
        onChange={handleChange}
        error={formErrors.name}
        required
      />

      <InputField
        id="register-email"
        name="email"
        label="Email"
        type="email"
        placeholder="Enter your email"
        value={formData.email}
        onChange={handleChange}
        error={formErrors.email}
        required
      />

      <InputField
        id="register-role"
        name="role"
        label="Role"
        type="select"
        options={roleOptions}
        value={formData.role}
        onChange={handleChange}
      />

      <InputField
        id="register-password"
        name="password"
        label="Password"
        type="password"
        placeholder="Minimum 6 characters"
        value={formData.password}
        onChange={handleChange}
        error={formErrors.password}
        required
      />

      <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
        Create Account
      </Button>

      <div className="form-footer">
        <p>
          Already have an account?{' '}
          <button type="button" className="text-link-btn" onClick={onSwitchToLogin}>
            Sign In
          </button>
        </p>
      </div>
    </form>
  );
}

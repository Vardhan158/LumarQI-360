import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Button } from './Button';
import { InputField } from './InputField';

export function RegisterForm({ onSwitchToLogin, onRequiresOtp }) {
  const { registerArchitect, authenticateIdpArchitect, isLoading, error, clearError } = useAuth();
  const [authMode, setAuthMode] = useState('password');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    mobileNumber: '',
    password: '',
    confirmPassword: '',
    verificationChannel: 'email',
    licenseNumber: '',
    firmName: '',
    provider: 'google',
    idToken: '',
  });
  const [formErrors, setFormErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors((prev) => ({ ...prev, [name]: '' }));
    if (error) clearError();
  };

  const validateForm = () => {
    const errors = {};
    if (authMode === 'password') {
      if (!formData.name.trim() || formData.name.trim().length < 2) {
        errors.name = 'Full name must be at least 2 characters';
      }
      if (!formData.email.trim() || !/\S+@\S+\.\S+/.test(formData.email)) {
        errors.email = 'Valid email address is required';
      }
      if (!formData.mobileNumber.trim() || !/^\+?[1-9]\d{7,14}$/.test(formData.mobileNumber.replace(/[\s\-().]/g, ''))) {
        errors.mobileNumber = 'Valid mobile number is required (e.g. +919876543210)';
      }
      if (!formData.password) {
        errors.password = 'Password is required';
      } else if (
        formData.password.length < 8 ||
        !/[A-Z]/.test(formData.password) ||
        !/[a-z]/.test(formData.password) ||
        !/\d/.test(formData.password) ||
        !/[^A-Za-z0-9]/.test(formData.password)
      ) {
        errors.password =
          'Password must be 8+ chars with uppercase, lowercase, number, and special character';
      }
      if (formData.password !== formData.confirmPassword) {
        errors.confirmPassword = 'Passwords do not match';
      }
    } else {
      if (!formData.mobileNumber.trim() || !/^\+?[1-9]\d{7,14}$/.test(formData.mobileNumber.replace(/[\s\-().]/g, ''))) {
        errors.mobileNumber = 'Valid mobile number is required (e.g. +919876543210)';
      }
      if (!formData.idToken.trim()) {
        errors.idToken = 'Verified OIDC ID token is required';
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    const architectProfile =
      formData.licenseNumber.trim() || formData.firmName.trim()
        ? {
            ...(formData.licenseNumber.trim()
              ? { licenseNumber: formData.licenseNumber.trim() }
              : {}),
            ...(formData.firmName.trim() ? { firmName: formData.firmName.trim() } : {}),
          }
        : undefined;

    try {
      if (authMode === 'password') {
        await registerArchitect({
          name: formData.name.trim(),
          email: formData.email.trim(),
          mobileNumber: formData.mobileNumber.trim(),
          password: formData.password,
          confirmPassword: formData.confirmPassword,
          verificationChannel: formData.verificationChannel,
          architectProfile,
        });
        onRequiresOtp?.();
      } else {
        const res = await authenticateIdpArchitect({
          provider: formData.provider,
          idToken: formData.idToken.trim(),
          mobileNumber: formData.mobileNumber.trim(),
          name: formData.name.trim() || undefined,
          architectProfile,
        });
        if (res.requiresVerification) {
          onRequiresOtp?.();
        }
      }
    } catch {
      // Handled in AuthContext
    }
  };

  return (
    <form onSubmit={handleSubmit} className="auth-form" noValidate>
      <div className="mode-tabs" role="tablist">
        <button
          type="button"
          className={`mode-tab ${authMode === 'password' ? 'active' : ''}`}
          onClick={() => {
            setAuthMode('password');
            clearError();
          }}
        >
          Email &amp; Password
        </button>
        <button
          type="button"
          className={`mode-tab ${authMode === 'idp' ? 'active' : ''}`}
          onClick={() => {
            setAuthMode('idp');
            clearError();
          }}
        >
          Approved Identity Provider
        </button>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          <span>⚠️ {error}</span>
        </div>
      )}

      <div className="alert alert-info">
        <span>
          🏛️ <strong>Architect Onboarding:</strong> Role assignment (<code>architect</code>) is
          enforced by authorized backend logic after OTP verification.
        </span>
      </div>

      <InputField
        id="register-name"
        name="name"
        label="Full Name"
        placeholder="e.g. Arjun Mehta"
        value={formData.name}
        onChange={handleChange}
        error={formErrors.name}
        required={authMode === 'password'}
      />

      {authMode === 'password' ? (
        <>
          <InputField
            id="register-email"
            name="email"
            label="Work Email"
            type="email"
            placeholder="architect@studio.com"
            value={formData.email}
            onChange={handleChange}
            error={formErrors.email}
            required
          />

          <InputField
            id="register-mobile"
            name="mobileNumber"
            label="Mobile Number"
            type="tel"
            placeholder="+919876543210"
            value={formData.mobileNumber}
            onChange={handleChange}
            error={formErrors.mobileNumber}
            required
          />

          <InputField
            id="register-channel"
            name="verificationChannel"
            label="OTP Verification Channel"
            type="select"
            value={formData.verificationChannel}
            onChange={handleChange}
            options={[
              { value: 'email', label: 'Verify via Email OTP' },
              { value: 'mobile', label: 'Verify via Mobile SMS OTP' },
            ]}
          />

          <InputField
            id="register-password"
            name="password"
            label="Password"
            type="password"
            placeholder="Min 8 chars, upper, lower, digit, symbol"
            value={formData.password}
            onChange={handleChange}
            error={formErrors.password}
            required
          />

          <InputField
            id="register-confirm-password"
            name="confirmPassword"
            label="Confirm Password"
            type="password"
            placeholder="Re-enter your password"
            value={formData.confirmPassword}
            onChange={handleChange}
            error={formErrors.confirmPassword}
            required
          />
        </>
      ) : (
        <>
          <InputField
            id="register-idp-provider"
            name="provider"
            label="Approved Identity Provider"
            type="select"
            value={formData.provider}
            onChange={handleChange}
            options={[
              { value: 'google', label: 'Google Workspace (OIDC)' },
              { value: 'microsoft', label: 'Microsoft Entra ID (OIDC)' },
              { value: 'oidc', label: 'Enterprise OIDC Provider' },
            ]}
          />

          <InputField
            id="register-idp-mobile"
            name="mobileNumber"
            label="Mobile Number (for OTP verification)"
            type="tel"
            placeholder="+919876543210"
            value={formData.mobileNumber}
            onChange={handleChange}
            error={formErrors.mobileNumber}
            required
          />

          <InputField
            id="register-idp-token"
            name="idToken"
            label="OIDC ID Token (JWT)"
            placeholder="Paste verified RS256 ID token"
            value={formData.idToken}
            onChange={handleChange}
            error={formErrors.idToken}
            required
          />
        </>
      )}

      <div className="two-col-grid">
        <InputField
          id="register-license"
          name="licenseNumber"
          label="License / COA No."
          placeholder="Optional"
          value={formData.licenseNumber}
          onChange={handleChange}
        />
        <InputField
          id="register-firm"
          name="firmName"
          label="Practice / Firm"
          placeholder="Optional"
          value={formData.firmName}
          onChange={handleChange}
        />
      </div>

      <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
        Register Architect Account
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

import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';

export function RegisterForm({ onSwitchToLogin, onRegistrationSuccess, onRequiresOtp }) {
  const {
    register,
    registerArchitect,
    authenticateIdpArchitect,
    verifyAccount,
    resendOtp,
    isLoading,
    error,
    clearError,
  } = useAuth();
  const [accountType, setAccountType] = useState('client'); // 'client' | 'architect'
  const [architectAuthMode, setArchitectAuthMode] = useState('password'); // 'password' | 'idp'
  const [step, setStep] = useState('register'); // 'register' | 'verification' | 'success'
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    verificationChannel: 'email',
    licenseNumber: '',
    firmName: '',
    provider: 'google',
    idToken: '',
  });
  const [verificationCode, setVerificationCode] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors((prev) => ({ ...prev, [name]: '' }));
    if (error) clearError();
  };

  const validatePhone = (rawPhone) => {
    if (!rawPhone || !rawPhone.trim()) return 'Mobile number is required';
    const stripped = rawPhone.replace(/[\s\-\(\)\.]/g, '');
    if (!stripped) return 'Mobile number cannot contain only spaces or symbols';
    if (!/^\+?[0-9]+$/.test(stripped)) return 'Mobile number contains invalid characters';
    const digits = stripped.replace(/\+/g, '');
    if (digits.length < 10) return 'Mobile number contains insufficient digits (minimum 10 digits)';
    if (digits.length > 15) return 'Mobile number contains excessive digits (maximum 15 digits)';
    if (!/^\+?[1-9]\d{9,14}$/.test(stripped)) return 'Invalid phone number format for supported service regions';
    return null;
  };

  const validateForm = () => {
    const errors = {};
    if (accountType === 'client' || architectAuthMode === 'password') {
      if (!formData.name.trim()) {
        errors.name = 'Full name is required';
      } else if (accountType === 'architect' && formData.name.trim().length < 2) {
        errors.name = 'Full name must be at least 2 characters';
      }
      if (!formData.email.trim()) {
        errors.email = 'Email address is required';
      } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
        errors.email = 'Invalid email address';
      }
      const phoneErr = validatePhone(formData.phone);
      if (phoneErr) {
        errors.phone = phoneErr;
      }
      const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
      if (!formData.password) {
        errors.password = 'Password is required';
      } else if (!strongPasswordRegex.test(formData.password)) {
        errors.password = 'Password must be at least 8 characters and include 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character';
      }
      if (formData.password !== formData.confirmPassword) {
        errors.confirmPassword = 'Passwords do not match';
      }
    } else {
      const phoneErr = validatePhone(formData.phone);
      if (phoneErr) {
        errors.phone = phoneErr;
      }
      if (!formData.idToken.trim()) {
        errors.idToken = 'Verified OIDC ID token is required';
      }
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      if (accountType === 'client') {
        const data = await register(
          formData.name,
          formData.email,
          formData.phone,
          formData.password,
          'client'
        );
        if (data.requireVerification || data.requiresVerification) {
          onRegistrationSuccess?.(data.email || formData.email.trim());
        }
        return;
      }

      const architectProfile =
        formData.licenseNumber.trim() || formData.firmName.trim()
          ? {
              ...(formData.licenseNumber.trim()
                ? { licenseNumber: formData.licenseNumber.trim() }
                : {}),
              ...(formData.firmName.trim() ? { firmName: formData.firmName.trim() } : {}),
            }
          : undefined;

      if (architectAuthMode === 'password') {
        const res = await registerArchitect({
          name: formData.name.trim(),
          email: formData.email.trim(),
          mobileNumber: formData.phone.trim(),
          password: formData.password,
          confirmPassword: formData.confirmPassword,
          verificationChannel: formData.verificationChannel,
          architectProfile,
        });
        if (onRequiresOtp) {
          onRequiresOtp();
        } else {
          onRegistrationSuccess?.(res.user?.email || formData.email.trim());
        }
      } else {
        const res = await authenticateIdpArchitect({
          provider: formData.provider,
          idToken: formData.idToken.trim(),
          mobileNumber: formData.phone.trim(),
          name: formData.name.trim() || undefined,
          architectProfile,
        });
        if (res.requiresVerification) {
          if (onRequiresOtp) {
            onRequiresOtp();
          } else {
            onRegistrationSuccess?.(res.user?.email || '');
          }
        }
      }
    } catch {
      // Handled in AuthContext
    }
  };

  const handleVerificationSubmit = async (e) => {
    e.preventDefault();
    if (!verificationCode) return;
    try {
      await verifyAccount(formData.email, verificationCode);
      setStep('success');
      setSuccessMsg('Account verified successfully! You may now sign in.');
    } catch {
      // Handled in AuthContext
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0) return;
    try {
      await resendOtp(formData.email);
      setCooldown(60);
      setSuccessMsg('A new verification OTP has been dispatched to your contact details.');
    } catch {
      // Handled in AuthContext
    }
  };

  if (step === 'verification') {
    return (
      <form onSubmit={handleVerificationSubmit} className="flex flex-col" style={{ gap: '20px' }}>
        {successMsg && (
          <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 text-xs rounded-lg font-medium">
            ℹ️ {successMsg}
          </div>
        )}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
            <span>⚠️ {error}</span>
          </div>
        )}

        <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
          <p>Verification OTP was dispatched to <strong>{formData.email}</strong> / <strong>{formData.phone}</strong>.</p>
          <p className="text-[11px] text-slate-500">Enter the 6-digit OTP delivered by SMS/Email provider.</p>
        </div>

        <InputField
          id="verification-code"
          name="verificationCode"
          label="6-Digit Verification OTP"
          placeholder="Enter 6-digit OTP code"
          value={verificationCode}
          onChange={(e) => setVerificationCode(e.target.value)}
          required
        />

        <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
          Verify & Activate Account
        </Button>

        <div className="flex justify-between items-center text-xs pt-2">
          <button
            type="button"
            className="text-slate-500 hover:text-slate-800 cursor-pointer"
            onClick={() => setStep('register')}
          >
            ← Back to Registration
          </button>

          <button
            type="button"
            disabled={cooldown > 0 || isLoading}
            className={`font-semibold cursor-pointer ${
              cooldown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-blue-600 hover:underline'
            }`}
            onClick={handleResendOtp}
          >
            {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
          </button>
        </div>
      </form>
    );
  }

  if (step === 'success') {
    return (
      <div className="space-y-4 text-center">
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold rounded-xl space-y-2">
          <div className="text-2xl">✅</div>
          <p>{successMsg}</p>
        </div>
        <Button variant="primary" onClick={onSwitchToLogin} fullWidth size="large">
          Proceed to Sign In →
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleRegisterSubmit} className="flex flex-col" style={{ gap: '20px' }} noValidate>
      {/* Account Type Switcher: Customer (R01) vs Architect Studio (R02) */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={accountType === 'client'}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            accountType === 'client'
              ? 'bg-white text-blue-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
          onClick={() => {
            setAccountType('client');
            setFormErrors({});
            clearError();
          }}
        >
          Property Owner / Client
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={accountType === 'architect'}
          className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            accountType === 'architect'
              ? 'bg-white text-blue-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
          onClick={() => {
            setAccountType('architect');
            setFormErrors({});
            clearError();
          }}
        >
          Architect Studio
        </button>
      </div>

      {accountType === 'architect' && (
        <div className="mode-tabs" role="tablist">
          <button
            type="button"
            className={`mode-tab ${architectAuthMode === 'password' ? 'active' : ''}`}
            onClick={() => {
              setArchitectAuthMode('password');
              setFormErrors({});
              clearError();
            }}
          >
            Email &amp; Password
          </button>
          <button
            type="button"
            className={`mode-tab ${architectAuthMode === 'idp' ? 'active' : ''}`}
            onClick={() => {
              setArchitectAuthMode('idp');
              setFormErrors({});
              clearError();
            }}
          >
            Approved Identity Provider
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
          <span>⚠️ {error}</span>
        </div>
      )}

      {accountType === 'architect' && (
        <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 text-xs rounded-lg">
          🏛️ <strong>Architect Onboarding:</strong> Role assignment (<code>architect</code>) is
          enforced by authorized backend logic after OTP verification.
        </div>
      )}

      <InputField
        id="register-name"
        name="name"
        label="Full Name"
        placeholder={accountType === 'architect' ? 'e.g. Arjun Mehta' : 'Enter your name'}
        value={formData.name}
        onChange={handleChange}
        error={formErrors.name}
        required={accountType === 'client' || architectAuthMode === 'password'}
      />

      {(accountType === 'client' || architectAuthMode === 'password') ? (
        <>
          <InputField
            id="register-email"
            name="email"
            label={accountType === 'architect' ? 'Work Email' : 'Email Address'}
            type="email"
            placeholder={accountType === 'architect' ? 'architect@studio.com' : 'Enter your email'}
            value={formData.email}
            onChange={handleChange}
            error={formErrors.email}
            required
          />

          <InputField
            id="register-phone"
            name="phone"
            label="Mobile Number"
            type="tel"
            placeholder={accountType === 'architect' ? '+919876543210' : 'Enter 10-digit mobile number'}
            value={formData.phone}
            onChange={handleChange}
            error={formErrors.phone}
            required
          />

          {accountType === 'architect' && (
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
          )}

          <InputField
            id="register-password"
            name="password"
            label="Password"
            type="password"
            placeholder="Enter your password"
            value={formData.password}
            onChange={handleChange}
            error={formErrors.password}
            helperText="Must be at least 8 chars with uppercase, lowercase, number & special character"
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
            name="phone"
            label="Mobile Number (for OTP verification)"
            type="tel"
            placeholder="+919876543210"
            value={formData.phone}
            onChange={handleChange}
            error={formErrors.phone}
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

      {accountType === 'architect' && (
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
      )}

      <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
        {accountType === 'architect'
          ? 'Register Architect Account'
          : 'Create Account & Send Verification Code'}
      </Button>

      <div className="text-center text-xs text-slate-500 pt-2">
        <p>
          Already have an account?{' '}
          <button type="button" className="text-blue-600 font-semibold hover:underline cursor-pointer" onClick={onSwitchToLogin}>
            Sign In
          </button>
        </p>
      </div>
    </form>
  );
}

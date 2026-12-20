import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';
import { AuthErrorBanner } from './AuthErrorBanner';

export function RegisterForm({ onSwitchToLogin, onRegistrationSuccess }) {
  const { register, verifyAccount, resendOtp, isLoading, clearError } = useAuth();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const initialRoleParam = queryParams.get('role');
  const providerInterest = initialRoleParam && initialRoleParam !== 'client';

  const [step, setStep] = useState('register');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    termsConsent: false,
  });
  const [verificationCode, setVerificationCode] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');
  const [registrationError, setRegistrationError] = useState('');
  const [verificationError, setVerificationError] = useState('');
  const [verificationErrorType, setVerificationErrorType] = useState(null);
  const [cooldown, setCooldown] = useState(0);
  const verificationInFlight = useRef(false);
  const resendInFlight = useRef(false);
  const registrationInFlight = useRef(false);
  const passwordRequirements = [
    { label: 'At least 8 characters', met: formData.password.length >= 8 },
    { label: 'Uppercase letter', met: /[A-Z]/.test(formData.password) },
    { label: 'Lowercase letter', met: /[a-z]/.test(formData.password) },
    { label: 'Number + symbol', met: /\d/.test(formData.password) && /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]/.test(formData.password) },
  ];

  useEffect(() => () => clearError(), [clearError]);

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
    const { name, value, type, checked } = e.target;
    const val = type === 'checkbox'
      ? checked
      : name === 'phone'
        ? value.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').slice(0, 10)
        : value;
    setFormData((prev) => ({ ...prev, [name]: val }));
    if (formErrors[name]) setFormErrors((prev) => ({ ...prev, [name]: '' }));
    if (registrationError) setRegistrationError('');
  };

  const validatePhone = (rawPhone) => {
    if (!rawPhone || !rawPhone.trim()) return 'Mobile number is required';
    const stripped = rawPhone.replace(/[\s\-\(\)\.]/g, '');
    if (!stripped) return 'Mobile number cannot contain only spaces or symbols';
    if (!/^\+?[0-9]+$/.test(stripped)) return 'Mobile number contains invalid characters';
    const digits = stripped.replace(/\D/g, '');
    if (digits.length !== 10) return 'Enter a valid 10-digit Indian mobile number';
    return null;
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
    if (!formData.termsConsent) {
      errors.termsConsent = 'You must accept the Terms of Service and Privacy Policy';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (registrationInFlight.current) return;
    if (!validateForm()) return;
    registrationInFlight.current = true;
    setRegistrationError('');
    try {
      const data = await register(
        formData.name,
        formData.email,
        `+91${formData.phone}`,
        formData.password,
        'client'
      );
      if (data?.requireVerification) {
        setStep('verification');
        setCooldown(60);
        setSuccessMsg(`A 6-digit verification OTP has been sent to ${formData.email}.`);
        if (onRegistrationSuccess) {
          onRegistrationSuccess(data.email || formData.email.trim());
        }
      } else if (data?.user) {
        setStep('success');
        setSuccessMsg('Account created and activated successfully!');
      }
    } catch (err) {
      setRegistrationError(err.message || 'Registration failed');
    } finally {
      registrationInFlight.current = false;
    }
  };

  const handleVerificationSubmit = async (e) => {
    e.preventDefault();
    if (verificationInFlight.current || !/^\d{6}$/.test(verificationCode)) return;
    verificationInFlight.current = true;
    setVerificationError('');
    try {
      await verifyAccount(formData.email, verificationCode);
      setStep('success');
      setSuccessMsg('Account verified successfully! You may now sign in.');
    } catch (err) {
      setVerificationError(err.message || 'Verification failed');
      setVerificationErrorType('verify');
    } finally {
      verificationInFlight.current = false;
    }
  };

  const handleResendOtp = async () => {
    if (resendInFlight.current || cooldown > 0) return;
    resendInFlight.current = true;
    setVerificationError('');
    try {
      await resendOtp(formData.email);
      setCooldown(60);
      setSuccessMsg('A new verification OTP has been dispatched to your contact details.');
    } catch (err) {
      setVerificationError(err.message || 'Resend OTP failed');
      setVerificationErrorType('resend');
    } finally {
      resendInFlight.current = false;
    }
  };

  if (step === 'verification') {
    return (
      <form onSubmit={handleVerificationSubmit} className="flex flex-col" style={{ gap: '20px' }}>
        {successMsg && (
          <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 text-xs rounded-lg font-medium">
            â„¹ï¸ {successMsg}
          </div>
        )}
        <AuthErrorBanner message={verificationError} onDismiss={() => { setVerificationError(''); clearError(); }} />

        <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
          <p>Verification OTP was dispatched to <strong>{formData.email}</strong> / <strong>{formData.phone}</strong>.</p>
          <p className="text-[11px] text-slate-500">Enter the 6-digit OTP delivered by SMS/Email provider.</p>
          <p className="text-[11px] text-slate-500">The code expires 10 minutes after it is sent. Use the email entered during registration; contact support if you need help correcting it.</p>
        </div>

        <InputField
          id="verification-code"
          name="verificationCode"
          label="6-Digit Verification OTP"
          placeholder="Enter 6-digit OTP code"
          value={verificationCode}
          onChange={(e) => {
            setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6));
            if (verificationErrorType === 'verify') setVerificationError('');
          }}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          pattern="[0-9]{6}"
          required
        />

        <Button type="submit" variant="primary" loading={isLoading} disabled={verificationCode.length !== 6} fullWidth size="large">
          Verify & Activate Account
        </Button>

        <div className="flex justify-between items-center text-xs">
          <button
            type="button"
            className="text-slate-500 hover:text-slate-800 cursor-pointer"
            onClick={() => setStep('register')}
          >
            â† Back to Registration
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
          <div className="text-2xl">âœ…</div>
          <p>{successMsg}</p>
        </div>
        <Button variant="primary" onClick={onSwitchToLogin} fullWidth size="large">
          Proceed to sign in â†’
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-5" noValidate>
      <AuthErrorBanner message={registrationError} onDismiss={() => { setRegistrationError(''); clearError(); }} />

      {providerInterest && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900" role="status">
          Professional accounts are provisioned by an authorized LumarQI administrator. This public form creates customer accounts only.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4 gap-y-5">
        <InputField
          id="register-name"
          name="name"
          label="Full name"
          placeholder="Enter your name"
          value={formData.name}
          onChange={handleChange}
          error={formErrors.name}
          showRequiredIndicator={false}
          required
        />

        <InputField
          id="register-email"
          name="email"
          label="Email address"
          type="email"
          placeholder="Enter your email"
          value={formData.email}
          onChange={handleChange}
          error={formErrors.email}
          showRequiredIndicator={false}
          required
        />

        <div className="lg:col-span-2">
          <InputField
            id="register-phone"
            name="phone"
            label="Mobile number"
            type="tel"
            placeholder="Enter 10-digit mobile number"
            value={formData.phone}
            onChange={handleChange}
            error={formErrors.phone}
            showRequiredIndicator={false}
            icon={<span aria-hidden="true" className="flex h-full items-center rounded-l-xl border-r border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-600">+91</span>}
            iconContainerClassName="absolute inset-y-0 left-0 z-10 flex items-center"
            iconPaddingLeft={72}
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={10}
            required
          />
        </div>

        <div>
          <InputField
            id="register-password"
            name="password"
            label="Password"
            type="password"
            placeholder="Enter your password"
            value={formData.password}
            onChange={handleChange}
            error={formErrors.password}
          showRequiredIndicator={false}
            required
          />
        </div>

        <InputField
          id="register-confirm-password"
          name="confirmPassword"
          label="Confirm password"
          type="password"
          placeholder="Re-enter your password"
          value={formData.confirmPassword}
          onChange={handleChange}
          error={formErrors.confirmPassword}
          showRequiredIndicator={false}
          required
        />
        <div className="lg:col-span-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] leading-tight" aria-live="polite" aria-label="Password requirements">
          {passwordRequirements.map(({ label, met }) => (
            <span key={label} className={`inline-flex items-center gap-1 whitespace-nowrap ${met ? 'text-emerald-700' : 'text-slate-500'}`}>
              <span aria-hidden="true" className="font-bold">{met ? '✓' : '–'}</span>{label}
            </span>
          ))}
        </div>
      </div>

      <div>
        <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            name="termsConsent"
            checked={formData.termsConsent}
            onChange={handleChange}
            className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
          />
          <span>
            I agree to the LumarQI Build360 <a href="#" onClick={(e) => e.preventDefault()} className="text-blue-600 font-semibold hover:underline">Terms of Service</a> and <a href="#" onClick={(e) => e.preventDefault()} className="text-blue-600 font-semibold hover:underline">Privacy Policy</a>.
          </span>
        </label>
        {formErrors.termsConsent && (
          <span className="mt-1 block text-xs text-red-600" role="alert">
            {formErrors.termsConsent}
          </span>
        )}
      </div>

      <Button type="submit" variant="primary" loading={isLoading} fullWidth size="medium" className="auth-login-control !h-11 !text-sm !font-semibold">
        Create account
      </Button>
      <p className="-mt-2 text-center text-xs text-slate-500">We’ll send a verification code to your email.</p>

      {!providerInterest && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
          Joining as an architect, contractor, supplier, interior designer, or quality inspector?{' '}
          <a
            href="mailto:support@lumarqi.com?subject=Partner%20credential%20verification%20onboarding"
            className="font-semibold text-blue-700 hover:underline"
          >
            Register as a partner →
          </a>
        </div>
      )}

      <div className="text-center text-xs text-slate-500">
        <p>
          Already have an account?{' '}
          <button type="button" className="text-blue-600 font-semibold hover:underline cursor-pointer" onClick={onSwitchToLogin}>
            Sign in
          </button>
        </p>
      </div>
    </form>
  );
}

import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';
import { AuthErrorBanner } from './AuthErrorBanner';
import { useToast } from '../context/ToastContext';

export function RegisterForm({ onSwitchToLogin, onRegistrationSuccess }) {
  const { register, verifyAccount, resendOtp, isLoading, clearError } = useAuth();
  const { addToast } = useToast();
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
  const [showPasswordRules, setShowPasswordRules] = useState(false);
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
          onRegistrationSuccess(
            data.email || formData.email.trim(),
            Boolean(data.requiresPasswordSetup),
            Number(data.resendCooldownSeconds) || 0,
          );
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
    <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-3" noValidate>
      <AuthErrorBanner message={registrationError} onDismiss={() => { setRegistrationError(''); clearError(); }} />

      {providerInterest && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900" role="status">
          Professional accounts are provisioned by an authorized LumarQI administrator. This public form creates customer accounts only.
        </div>
      )}

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => addToast({ type: 'info', message: 'SSO coming soon — use email or Mobile OTP.' })}
          className="auth-login-control flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
        >
          <svg aria-hidden="true" className="h-4 w-4 shrink-0" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/></svg>
          Sign up with Google
        </button>
        <button
          type="button"
          onClick={() => addToast({ type: 'info', message: 'SSO coming soon — use email or Mobile OTP.' })}
          className="auth-login-control flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
        >
          <svg aria-hidden="true" className="h-4 w-4 shrink-0" viewBox="0 0 23 23"><path fill="#f3f3f3" d="M0 0h23v23H0z"/><path fill="#f35325" d="M1 1h10v10H1z"/><path fill="#81bc06" d="M12 1h10v10H12z"/><path fill="#05a6f0" d="M1 12h10v10H1z"/><path fill="#ffba08" d="M12 12h10v10H12z"/></svg>
          Sign up with Microsoft
        </button>
      </div>

      <div className="relative flex items-center py-0.5" aria-hidden="true">
        <div className="flex-grow border-t border-slate-200" />
        <span className="mx-3 flex-shrink text-[11px] font-semibold uppercase tracking-wider text-slate-500">Or sign up with email</span>
        <div className="flex-grow border-t border-slate-200" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4 gap-y-3">
        <InputField
          id="register-name"
          name="name"
          label="Full name"
          placeholder="Ravi Kumar"
          value={formData.name}
          onChange={handleChange}
          error={formErrors.name}
          inputClassName="!h-11"
          showRequiredIndicator={false}
          required
        />

        <InputField
          id="register-email"
          name="email"
          label="Email address"
          type="email"
          placeholder="name@company.com"
          value={formData.email}
          onChange={handleChange}
          error={formErrors.email}
          inputClassName="!h-11"
          showRequiredIndicator={false}
          required
        />

        <div className="lg:col-span-2">
          <InputField
            id="register-phone"
            name="phone"
            label="Mobile number"
            type="tel"
            placeholder="98765 43210"
            value={formData.phone}
            onChange={handleChange}
            error={formErrors.phone}
            inputClassName="!h-11"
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
            inputClassName="!h-11"
            onFocus={() => setShowPasswordRules(true)}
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
          inputClassName="!h-11"
          showRequiredIndicator={false}
          required
        />
        {showPasswordRules && (
          <div className="lg:col-span-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px] leading-tight text-slate-600" aria-live="polite" aria-label="Password requirements">
            {passwordRequirements.map(({ label, met }) => (
              <span key={label} className={`inline-flex items-center gap-2 ${met ? 'text-emerald-700' : 'text-slate-600'}`}>
                <span aria-hidden="true" className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full ${met ? 'bg-emerald-600 text-white' : 'border border-slate-400 bg-slate-200 text-slate-500'}`}>
                  {met ? <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none"><path d="m2.2 6.1 2.4 2.3 5.2-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg> : '•'}
                </span>
                {label}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-1">
        <label className="flex items-center gap-2.5 text-xs leading-5 text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            name="termsConsent"
            checked={formData.termsConsent}
            onChange={handleChange}
            className="h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
          />
          <span>
            I agree to the LumarQI Build360 <a href="#" onClick={(e) => e.preventDefault()} className="text-blue-600 font-semibold hover:underline">Terms of Service</a> and <a href="#" onClick={(e) => e.preventDefault()} className="text-blue-600 font-semibold hover:underline">Privacy Policy</a>.
          </span>
        </label>
        {formErrors.termsConsent && (
          <span className="mt-1 block text-xs font-medium text-red-600" role="alert">
            {formErrors.termsConsent}
          </span>
        )}
      </div>

      <Button type="submit" variant="primary" loading={isLoading} fullWidth size="medium" className="auth-login-control mt-2 !h-11 !text-sm !font-semibold">
        Create account
      </Button>
      <p className="mt-[-4px] text-center text-xs text-slate-500">We’ll send a verification code to your email.</p>

      <div className="text-center text-xs text-slate-500">
        <p>
          Already have an account?{' '}
          <button type="button" className="text-blue-600 font-semibold hover:underline cursor-pointer" onClick={onSwitchToLogin}>
            Sign in
          </button>
        </p>
        {!providerInterest && (
          <p className="mt-1 text-[11px] text-slate-500">
            Joining as a construction professional?{' '}
            <a href="mailto:support@lumarqi.com?subject=Partner%20credential%20verification%20onboarding" className="font-medium text-blue-700 hover:underline">
              Register as a partner
            </a>
          </p>
        )}
      </div>
    </form>
  );
}

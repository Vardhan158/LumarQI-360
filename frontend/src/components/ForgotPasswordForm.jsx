import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';
import { AuthErrorBanner } from './AuthErrorBanner';
import { PasswordRequirements } from './PasswordRequirements';
import { SixDigitCodeInput } from './SixDigitCodeInput';

function maskEmail(email) {
  const [localPart, domain] = email.trim().split('@');
  if (!localPart || !domain) return email;
  const mask = String.fromCharCode(0x2022).repeat(Math.min(Math.max(localPart.length - 1, 3), 5));
  return `${localPart.slice(0, 1)}${mask}@${domain}`;
}

export function ForgotPasswordForm({ onBackToLogin, onPasswordUpdated }) {
  const { forgotPassword, resetPassword, isLoading, clearError } = useAuth();
  const [step, setStep] = useState('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState(Array(6).fill(''));
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [requestError, setRequestError] = useState('');
  const [resetError, setResetError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [isRequesting, setIsRequesting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendNotice, setResendNotice] = useState('');
  const requestInFlight = useRef(false);
  const resetInFlight = useRef(false);
  const resendInFlight = useRef(false);

  useEffect(() => () => clearError(), [clearError]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setTimeout(() => setCooldown((remaining) => Math.max(0, remaining - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const handleRequestSubmit = async (event) => {
    event.preventDefault();
    if (requestInFlight.current) return;
    if (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setFormErrors({ email: 'Enter a valid email address.' });
      return;
    }
    requestInFlight.current = true;
    setIsRequesting(true);
    setRequestError('');
    try {
      await forgotPassword(email.trim());
      setStep('reset');
      setCooldown(45);
      setResendNotice('');
      setFormErrors({});
    } catch (error) {
      setRequestError(error.message || 'Could not request a reset code.');
    } finally {
      requestInFlight.current = false;
      setIsRequesting(false);
    }
  };

  const handleResend = async () => {
    if (resendInFlight.current || cooldown > 0) return;
    resendInFlight.current = true;
    setIsResending(true);
    setResetError('');
    setResendNotice('');
    try {
      await forgotPassword(email.trim());
      setCooldown(45);
      setResendNotice('New code sent.');
      setCode(Array(6).fill(''));
    } catch (error) {
      setResetError(error.message || 'Could not resend code.');
    } finally {
      resendInFlight.current = false;
      setIsResending(false);
    }
  };

  const handleResetSubmit = async (event) => {
    event.preventDefault();
    if (resetInFlight.current) return;
    const errors = {};
    if (!code.every(Boolean)) errors.code = 'Enter the 6-digit reset code.';
    const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!newPassword) errors.newPassword = 'New password is required.';
    else if (!strongPasswordRegex.test(newPassword)) errors.newPassword = 'Password does not meet the requirements.';
    if (newPassword !== confirmPassword) errors.confirmPassword = 'Passwords do not match.';
    setFormErrors(errors);
    if (Object.keys(errors).length) return;

    resetInFlight.current = true;
    setResetError('');
    try {
      await resetPassword(email.trim(), code.join(''), newPassword);
      setStep('success');
      window.setTimeout(() => onPasswordUpdated?.(), 900);
    } catch (error) {
      setResetError(error.message || 'Could not reset the password.');
    } finally {
      resetInFlight.current = false;
    }
  };

  if (step === 'success') {
    return (
      <div className="space-y-4 text-center" role="status">
        <p className="text-sm font-medium text-emerald-700">Password updated, please sign in.</p>
        <Button variant="primary" onClick={onPasswordUpdated} icon={<ArrowLeft size={14} aria-hidden="true" />} fullWidth size="medium" className="auth-login-control !h-11 !text-sm !font-semibold">
          Back to sign in
        </Button>
      </div>
    );
  }

  if (step === 'reset') {
    return (
      <form onSubmit={handleResetSubmit} className="flex flex-col gap-4" noValidate>
        <p className="text-xs text-slate-600" role="status">
          If an account exists for <strong className="font-semibold text-slate-800">{maskEmail(email)}</strong>, we&apos;ve sent a reset code.
        </p>
        {resendNotice && <p className="text-xs font-medium text-emerald-700" role="status">{resendNotice}</p>}
        <AuthErrorBanner message={resetError} onDismiss={() => { setResetError(''); clearError(); }} />

        <SixDigitCodeInput
          value={code}
          onChange={(nextCode) => {
            setCode(nextCode);
            if (formErrors.code) setFormErrors((previous) => ({ ...previous, code: '' }));
            if (resetError) setResetError('');
          }}
          label="Enter the 6-digit code"
        />
        {formErrors.code && <p className="text-xs font-medium text-red-600" role="alert">{formErrors.code}</p>}

        <InputField
          id="reset-new-password"
          name="newPassword"
          label="New password"
          type="password"
          placeholder="Create a new password"
          value={newPassword}
          onChange={(event) => {
            setNewPassword(event.target.value);
            if (formErrors.newPassword) setFormErrors((previous) => ({ ...previous, newPassword: '' }));
            if (resetError) setResetError('');
          }}
          error={formErrors.newPassword}
          inputClassName="!h-11"
          showRequiredIndicator={false}
          autoComplete="new-password"
          required
        />
        <PasswordRequirements password={newPassword} />

        <InputField
          id="reset-confirm-password"
          name="confirmPassword"
          label="Confirm password"
          type="password"
          placeholder="Re-enter new password"
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value);
            if (formErrors.confirmPassword) setFormErrors((previous) => ({ ...previous, confirmPassword: '' }));
            if (resetError) setResetError('');
          }}
          error={formErrors.confirmPassword}
          inputClassName="!h-11"
          showRequiredIndicator={false}
          autoComplete="new-password"
          required
        />

        <Button type="submit" variant="primary" loading={isLoading} fullWidth size="medium" className="auth-login-control !h-11 !text-sm !font-semibold">
          Update password
        </Button>

        <div className="flex items-center justify-between gap-3 text-xs">
          <button type="button" className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800" onClick={onBackToLogin}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to sign in</span>
          </button>
          <button
            type="button"
            disabled={cooldown > 0 || isLoading || isResending}
            className={`font-semibold ${cooldown > 0 || isResending ? 'cursor-not-allowed text-slate-400' : 'cursor-pointer text-blue-600 hover:underline'}`}
            onClick={handleResend}
          >
            {cooldown > 0 ? `Resend code in 0:${String(cooldown).padStart(2, '0')}` : isResending ? 'Sending code...' : 'Resend code'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleRequestSubmit} className="flex flex-col gap-4" noValidate>
      <AuthErrorBanner message={requestError} onDismiss={() => { setRequestError(''); clearError(); }} />
      <InputField
        id="forgot-email"
        name="email"
        label="Email address"
        type="email"
        placeholder="Enter your email"
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          if (formErrors.email) setFormErrors((previous) => ({ ...previous, email: '' }));
          if (requestError) setRequestError('');
        }}
        error={formErrors.email}
        inputClassName="!h-11"
        showRequiredIndicator={false}
        autoComplete="email"
        required
      />
      <Button type="submit" variant="primary" loading={isLoading || isRequesting} loadingText="Sending code..." fullWidth size="medium" className="auth-login-control !h-11 !text-sm !font-semibold">
        Send reset code
      </Button>
      <div className="text-center">
        <button type="button" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800" onClick={onBackToLogin}>
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Back to sign in</span>
        </button>
      </div>
    </form>
  );
}

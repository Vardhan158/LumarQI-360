import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';
import { AuthErrorBanner } from './AuthErrorBanner';
import { CheckCircle2, ArrowRight, Info, ArrowLeft } from 'lucide-react';
import { authService } from '../services/authService';

export function VerifyOtpForm({ onBackToLogin, initialEmail = '', initialRequiresPasswordSetup, initialResendCooldown }) {
  const { verifyAccount, resendOtp, isLoading, clearError } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(initialEmail);
  const [otpCode, setOtpCode] = useState(Array(6).fill(''));
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [cooldown, setCooldown] = useState(initialResendCooldown ?? 0);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [verificationError, setVerificationError] = useState('');
  const [verificationErrorType, setVerificationErrorType] = useState(null);
  const [requiresPasswordSetup, setRequiresPasswordSetup] = useState(Boolean(initialRequiresPasswordSetup));
  const [requirementsKnown, setRequirementsKnown] = useState(typeof initialRequiresPasswordSetup === 'boolean');
  const [checkingRequirements, setCheckingRequirements] = useState(false);
  const verificationInFlight = useRef(false);
  const resendInFlight = useRef(false);
  const otpInputRefs = useRef([]);
  const emailParts = email.trim().split('@');
  const maskedEmail = emailParts.length === 2
    ? `${emailParts[0].slice(0, 1)}${'•'.repeat(Math.min(Math.max(emailParts[0].length - 1, 4), 5))}@${emailParts[1]}`
    : email;

  useEffect(() => () => clearError(), [clearError]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setTimeout(() => setCooldown((remaining) => Math.max(0, remaining - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (typeof initialRequiresPasswordSetup === 'boolean') return undefined;
    setRequirementsKnown(false);
    setRequiresPasswordSetup(false);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return undefined;
    let active = true;
    const timer = window.setTimeout(async () => {
      setCheckingRequirements(true);
      try {
        const result = await authService.getVerificationRequirements(email.trim());
        if (active) {
          setRequiresPasswordSetup(Boolean(result.requiresPasswordSetup));
          setCooldown(Number(result.resendCooldownSeconds) || 0);
          setRequirementsKnown(true);
        }
      } catch {
        if (active) setRequirementsKnown(false);
      } finally {
        if (active) setCheckingRequirements(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [email, initialRequiresPasswordSetup]);

  const handleSubmit = async (e, submittedCode = otpCode.join('')) => {
    e.preventDefault();
    if (verificationInFlight.current || !email.trim() || !/^\d{6}$/.test(submittedCode)) return;
    verificationInFlight.current = true;
    setIsVerifying(true);
    setVerificationError('');
    try {
      if (requiresPasswordSetup && newPassword !== confirmPassword) {
        setVerificationError('Passwords do not match.');
        setVerificationErrorType('verify');
        return;
      }
      await verifyAccount(email.trim(), submittedCode.trim(), requiresPasswordSetup ? newPassword : undefined);
      setIsVerified(true);
      setSuccessMsg('Account verified successfully. Redirecting to your dashboard...');
      setTimeout(() => {
        navigate('/dashboard', { replace: true });
      }, 1000);
    } catch (err) {
      setVerificationError(err.message || 'Verification failed');
      setVerificationErrorType('verify');
    } finally {
      verificationInFlight.current = false;
      setIsVerifying(false);
    }
  };

  const acceptOtp = (value, startAt = 0) => {
    const digits = value.replace(/\D/g, '');
    if (!digits) return;
    const nextDigits = digits.length > 1 && startAt === 0 ? Array(6).fill('') : [...otpCode];
    const insertion = digits.slice(0, 6 - startAt);
    insertion.split('').forEach((digit, offset) => {
      nextDigits[startAt + offset] = digit;
    });
    const nextCode = nextDigits.join('');
    setOtpCode(nextDigits);
    setVerificationError('');
    if (nextDigits.every(Boolean)) {
      otpInputRefs.current[5]?.blur();
      void handleSubmit({ preventDefault() {} }, nextCode);
    } else {
      otpInputRefs.current[Math.min(startAt + insertion.length, 5)]?.focus();
    }
  };

  const handleOtpChange = (index, value) => {
    const digits = value.replace(/\D/g, '');
    if (!digits) {
      const nextDigits = [...otpCode];
      nextDigits[index] = '';
      setOtpCode(nextDigits);
      return;
    }
    acceptOtp(digits, digits.length > 1 ? 0 : index);
  };

  const handleOtpPaste = (event) => {
    const pastedCode = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pastedCode) return;
    event.preventDefault();
    acceptOtp(pastedCode, 0);
  };

  const handleResend = async () => {
    if (resendInFlight.current || !email.trim() || cooldown > 0) return;
    resendInFlight.current = true;
    setIsResending(true);
    setVerificationError('');
    try {
      await resendOtp(email.trim());
      setCooldown(45);
      setSuccessMsg('New code sent.');
    } catch (err) {
      setVerificationError(err.message || 'Resend OTP failed');
      setVerificationErrorType('resend');
    } finally {
      resendInFlight.current = false;
      setIsResending(false);
    }
  };

  if (isVerified) {
    return (
      <div className="space-y-4 text-center">
        <div className="p-5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold rounded-xl space-y-3">
          <CheckCircle2 size={36} className="mx-auto text-emerald-600" />
          <p>{successMsg}</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/dashboard', { replace: true })}
          className="w-full py-3.5 px-4 bg-blue-700 hover:bg-blue-800 text-white font-extrabold text-sm rounded-xl shadow-md transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Proceed to Dashboard</span>
          <ArrowRight size={18} />
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {successMsg && (
        <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 text-xs rounded-lg font-medium flex items-center gap-2">
          <Info size={16} className="shrink-0 text-blue-600" />
          <span>{successMsg}</span>
        </div>
      )}
      <AuthErrorBanner message={verificationError} onDismiss={() => { setVerificationError(''); clearError(); }} />

      {initialEmail ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <p className="font-medium">We sent a 6-digit code to <span className="font-semibold text-slate-900">{maskedEmail}</span>.</p>
          <p className="mt-1 text-slate-600">
            Wrong email?{' '}
            <a href="mailto:support@lumarqi.com?subject=Account%20verification%20email%20correction" className="font-medium text-blue-700 hover:underline">Contact support</a>
          </p>
        </div>
      ) : (
        <>
          <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
            <p>Enter the invited or registered email address and the 6-digit OTP code received in your inbox.</p>
            <p>The code expires 10 minutes after it is sent. If the email is incorrect, contact support for help recovering your account.</p>
          </div>
          <InputField
            id="verify-email"
            name="email"
            label="Email address"
            type="email"
            placeholder="Enter your registered email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            showRequiredIndicator={false}
            required
          />
        </>
      )}

      {requiresPasswordSetup && (
        <>
          <InputField
            id="verify-new-password"
            name="newPassword"
            label="Create password"
            type="password"
            placeholder="At least 8 characters with upper, lower, number & symbol"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            helperText="Set a password to activate your invited account."
            autoComplete="new-password"
            showRequiredIndicator={false}
            required
          />
          <InputField
            id="verify-confirm-password"
            name="confirmPassword"
            label="Confirm password"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            showRequiredIndicator={false}
            required
          />
        </>
      )}

      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold text-slate-700">Verification code</legend>
        <div className="flex items-center justify-between gap-2" role="group" aria-label="6-digit verification code">
          {Array.from({ length: 6 }, (_, index) => (
            <input
              key={index}
              ref={(element) => { otpInputRefs.current[index] = element; }}
              aria-label={`Verification code digit ${index + 1}`}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              pattern="[0-9]*"
              maxLength={index === 0 ? 6 : 1}
              value={otpCode[index]}
              onChange={(event) => handleOtpChange(index, event.target.value)}
              onPaste={handleOtpPaste}
              onKeyDown={(event) => {
                if (event.key === 'Backspace' && !otpCode[index] && index > 0) {
                  otpInputRefs.current[index - 1]?.focus();
                } else if (event.key === 'ArrowLeft' && index > 0) {
                  otpInputRefs.current[index - 1]?.focus();
                } else if (event.key === 'ArrowRight' && index < 5) {
                  otpInputRefs.current[index + 1]?.focus();
                }
              }}
              className="h-11 w-10 rounded-lg border border-slate-300 bg-white text-center text-lg font-semibold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:w-12"
            />
          ))}
        </div>
      </fieldset>

      <Button type="submit" variant="primary" loading={isVerifying || isLoading || checkingRequirements} disabled={!otpCode.every(Boolean) || !requirementsKnown} fullWidth size="medium" className="auth-login-control !h-11 !text-sm !font-semibold">
        Verify account
      </Button>

      <div className="flex justify-between items-center text-xs">
        <button
          type="button"
          className="text-slate-500 hover:text-slate-800 cursor-pointer inline-flex items-center gap-1"
          onClick={onBackToLogin}
        >
          <ArrowLeft size={14} />
          <span>Back to sign in</span>
        </button>

        <button
          type="button"
          disabled={!email.trim() || !requirementsKnown || cooldown > 0 || isLoading || isResending}
          className={`font-semibold cursor-pointer ${
            !email.trim() || cooldown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-blue-600 hover:underline'
          }`}
          onClick={handleResend}
        >
          {cooldown > 0 ? `Resend code in 0:${String(cooldown).padStart(2, '0')}` : isResending ? 'Sending code...' : 'Resend code'}
        </button>
      </div>
    </form>
  );
}

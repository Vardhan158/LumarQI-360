import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';
import { AuthErrorBanner } from './AuthErrorBanner';

export function VerifyOtpForm({ onBackToLogin, initialEmail = '' }) {
  const { verifyAccount, resendOtp, isLoading, clearError } = useAuth();
  const [email, setEmail] = useState(initialEmail);
  const [otpCode, setOtpCode] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [verificationError, setVerificationError] = useState('');
  const [verificationErrorType, setVerificationErrorType] = useState(null);
  const verificationInFlight = useRef(false);
  const resendInFlight = useRef(false);

  useEffect(() => () => clearError(), [clearError]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setTimeout(() => setCooldown((remaining) => Math.max(0, remaining - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (verificationInFlight.current || !email.trim() || !/^\d{6}$/.test(otpCode)) return;
    verificationInFlight.current = true;
    setIsVerifying(true);
    setVerificationError('');
    try {
      await verifyAccount(email.trim(), otpCode.trim());
      setIsVerified(true);
      setSuccessMsg('Account verified and activated successfully! You will be redirected to the dashboard momentarily.');
      // Automatically redirect to the protected dashboard path upon successful account activation
      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 1500);
    } catch (err) {
      setVerificationError(err.message || 'Verification failed');
      setVerificationErrorType('verify');
    } finally {
      verificationInFlight.current = false;
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (resendInFlight.current || !email.trim() || cooldown > 0) return;
    resendInFlight.current = true;
    setIsResending(true);
    setVerificationError('');
    try {
      await resendOtp(email.trim());
      setCooldown(60);
      setSuccessMsg('A new verification OTP has been dispatched to your email.');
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
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold rounded-xl space-y-2">
          <div className="text-2xl">âœ…</div>
          <p>{successMsg}</p>
        </div>
        <Button variant="primary" onClick={() => window.location.href = '/dashboard'} fullWidth size="large">
          Proceed to Dashboard â†’
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {successMsg && (
        <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 text-xs rounded-lg font-medium">
          â„¹ï¸ {successMsg}
        </div>
      )}
      <AuthErrorBanner message={verificationError} onDismiss={() => { setVerificationError(''); clearError(); }} />

      <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
        <p>Enter the email address used during registration and the 6-digit OTP code received in your inbox.</p>
        <p>The code expires 10 minutes after it is sent. The registered email cannot be changed here; if it is incorrect, contact support for help recovering your account.</p>
      </div>

      <InputField
        id="verify-email"
        name="email"
        label="Email Address"
        type="email"
        placeholder="Enter your registered email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
        readOnly
        required
      />

      <InputField
        id="verify-otp"
        name="otpCode"
        label="6-Digit Verification OTP"
        placeholder="Enter 6-digit OTP"
        value={otpCode}
        onChange={(e) => {
          setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
          if (verificationErrorType === 'verify') setVerificationError('');
        }}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        pattern="[0-9]{6}"
        required
      />

      <Button type="submit" variant="primary" loading={isVerifying || isLoading} disabled={otpCode.length !== 6} fullWidth size="large">
        Verify & Activate Account
      </Button>

      <div className="flex justify-between items-center text-xs">
        <button
          type="button"
          className="text-slate-500 hover:text-slate-800 cursor-pointer"
          onClick={onBackToLogin}
        >
          â† Back to Sign In
        </button>

        <button
          type="button"
          disabled={!email.trim() || cooldown > 0 || isLoading || isResending}
          className={`font-semibold cursor-pointer ${
            !email.trim() || cooldown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-blue-600 hover:underline'
          }`}
          onClick={handleResend}
        >
          {cooldown > 0 ? `Resend OTP in ${cooldown}s` : isResending ? 'Sending OTPâ€¦' : 'Resend OTP'}
        </button>
      </div>
    </form>
  );
}

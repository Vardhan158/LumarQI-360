import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';

export function VerifyOtpForm({ onBackToLogin, initialEmail = '' }) {
  const { verifyAccount, resendOtp, isLoading, error, clearError } = useAuth();
  const [email, setEmail] = useState(initialEmail);
  const [otpCode, setOtpCode] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !otpCode) return;
    if (error) clearError();
    try {
      await verifyAccount(email.trim(), otpCode.trim());
      setIsVerified(true);
      setSuccessMsg('Account verified and activated successfully! You will be redirected to the dashboard momentarily.');
      // Automatically redirect to the protected dashboard path upon successful account activation
      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 1500);
    } catch {
      // Handled in AuthContext
    }
  };

  const handleResend = async () => {
    if (!email.trim() || cooldown > 0) return;
    try {
      await resendOtp(email.trim());
      setCooldown(60);
      setSuccessMsg('A new verification OTP has been dispatched to your email.');
    } catch {
      // Handled in AuthContext
    }
  };

  if (isVerified) {
    return (
      <div className="space-y-4 text-center">
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold rounded-xl space-y-2">
          <div className="text-2xl">✅</div>
          <p>{successMsg}</p>
        </div>
        <Button variant="primary" onClick={() => window.location.href = '/dashboard'} fullWidth size="large">
          Proceed to Dashboard →
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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
        <p>Enter the email address used during registration and the 6-digit OTP code received in your inbox.</p>
      </div>

      <InputField
        id="verify-email"
        name="email"
        label="Email Address"
        type="email"
        placeholder="Enter your registered email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />

      <InputField
        id="verify-otp"
        name="otpCode"
        label="6-Digit Verification OTP"
        placeholder="Enter 6-digit OTP"
        value={otpCode}
        onChange={(e) => setOtpCode(e.target.value)}
        required
      />

      <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
        Verify & Activate Account
      </Button>

      <div className="flex justify-between items-center text-xs pt-2">
        <button
          type="button"
          className="text-slate-500 hover:text-slate-800 cursor-pointer"
          onClick={onBackToLogin}
        >
          ← Back to Sign In
        </button>

        <button
          type="button"
          disabled={!email.trim() || cooldown > 0 || isLoading}
          className={`font-semibold cursor-pointer ${
            !email.trim() || cooldown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-blue-600 hover:underline'
          }`}
          onClick={handleResend}
        >
          {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
        </button>
      </div>
    </form>
  );
}

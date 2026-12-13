import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';

export function ForgotPasswordForm({ onBackToLogin }) {
  const { forgotPassword, resetPassword, isLoading, error, clearError } = useAuth();
  const [step, setStep] = useState('request'); // 'request' | 'reset' | 'success'
  const [identifier, setIdentifier] = useState('');
  const [channel, setChannel] = useState('email');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setFormErrors({ identifier: 'Please enter your registered email or mobile number' });
      return;
    }
    try {
      const res = await forgotPassword(identifier.trim(), channel);
      if (res?.verification?.devOtp) {
        setDevOtp(res.verification.devOtp);
      }
      setStep('reset');
      setSuccessMsg(
        res?.message ||
          'If an account exists with this email or mobile number, a password reset OTP has been sent.'
      );
    } catch {
      // Error handled in AuthContext
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!otpCode || otpCode.trim().length < 6) {
      errors.otpCode = '6-digit OTP code is required';
    }
    const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!newPassword) {
      errors.newPassword = 'New password is required';
    } else if (!strongPasswordRegex.test(newPassword)) {
      errors.newPassword = 'Password must be at least 8 characters and include 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character';
    }
    if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      await resetPassword({
        identifier: identifier.trim(),
        channel,
        otp: otpCode.trim(),
        newPassword,
        confirmPassword,
      });
      setStep('success');
      setSuccessMsg('Password has been reset successfully! You may now sign in with your new password.');
    } catch {
      // Error handled in AuthContext
    }
  };

  if (step === 'success') {
    return (
      <div className="space-y-4 text-center">
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold rounded-xl space-y-2">
          <div className="text-2xl">✅</div>
          <p>{successMsg}</p>
        </div>
        <Button variant="primary" onClick={onBackToLogin} fullWidth size="large">
          Proceed to Sign In →
        </Button>
      </div>
    );
  }

  if (step === 'reset') {
    return (
      <form onSubmit={handleResetSubmit} className="space-y-[20px]">
        {successMsg && (
          <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 text-xs rounded-lg font-medium">
            ℹ️ {successMsg}
          </div>
        )}
        {devOtp && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg font-medium">
            🛠️ <strong>Local Dev Recovery OTP:</strong> <code>{devOtp}</code>
          </div>
        )}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
            <span>⚠️ {error}</span>
          </div>
        )}

        <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
          Enter the 6-digit OTP sent to <strong>{identifier}</strong> along with your new password.
        </div>

        <InputField
          id="reset-otp"
          name="otpCode"
          label="6-Digit Reset OTP"
          placeholder="Enter 6-digit OTP code"
          value={otpCode}
          onChange={(e) => {
            setOtpCode(e.target.value);
            if (formErrors.otpCode) setFormErrors((prev) => ({ ...prev, otpCode: '' }));
            if (error) clearError();
          }}
          error={formErrors.otpCode}
          required
        />

        <InputField
          id="reset-new-password"
          name="newPassword"
          label="New Password"
          type="password"
          placeholder="Min 8 chars (1 upper, 1 lower, 1 number, 1 symbol)"
          value={newPassword}
          onChange={(e) => {
            setNewPassword(e.target.value);
            if (formErrors.newPassword) setFormErrors((prev) => ({ ...prev, newPassword: '' }));
            if (error) clearError();
          }}
          error={formErrors.newPassword}
          required
        />

        <InputField
          id="reset-confirm-password"
          name="confirmPassword"
          label="Confirm New Password"
          type="password"
          placeholder="Re-enter new password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (formErrors.confirmPassword) setFormErrors((prev) => ({ ...prev, confirmPassword: '' }));
            if (error) clearError();
          }}
          error={formErrors.confirmPassword}
          required
        />

        <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
          Reset Password & Update Account
        </Button>

        <div className="text-center pt-2">
          <button
            type="button"
            className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            onClick={onBackToLogin}
          >
            ← Cancel and Return to Sign In
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleRequestSubmit} className="space-y-[20px]">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
          <span>⚠️ {error}</span>
        </div>
      )}

      <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
        Enter your registered email address or mobile number below. We will send a 6-digit password recovery OTP.
      </div>

      <InputField
        id="forgot-identifier"
        name="identifier"
        label="Registered Email or Mobile Number"
        type="text"
        placeholder="Enter email or +919876543210"
        value={identifier}
        onChange={(e) => {
          setIdentifier(e.target.value);
          if (formErrors.identifier) setFormErrors((prev) => ({ ...prev, identifier: '' }));
          if (error) clearError();
        }}
        error={formErrors.identifier}
        required
      />

      <InputField
        id="forgot-channel"
        name="channel"
        label="Recovery OTP Channel"
        type="select"
        value={channel}
        onChange={(e) => setChannel(e.target.value)}
        options={[
          { value: 'email', label: 'Send OTP to Email' },
          { value: 'mobile', label: 'Send OTP to Mobile SMS' },
        ]}
      />

      <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
        Send Password Reset OTP
      </Button>

      <div className="text-center pt-2">
        <button
          type="button"
          className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
          onClick={onBackToLogin}
        >
          ← Return to Sign In
        </button>
      </div>
    </form>
  );
}

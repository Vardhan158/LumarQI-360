import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';
import { AuthErrorBanner } from './AuthErrorBanner';

export function ForgotPasswordForm({ onBackToLogin }) {
  const { forgotPassword, resetPassword, isLoading, clearError } = useAuth();
  const [step, setStep] = useState('request'); // 'request' | 'reset' | 'success'
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');
  const [requestError, setRequestError] = useState('');
  const [resetError, setResetError] = useState('');
  const requestInFlight = useRef(false);
  const resetInFlight = useRef(false);
  const forgotError = requestError;

  useEffect(() => () => clearError(), [clearError]);

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (requestInFlight.current) return;
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      setFormErrors({ email: 'Please enter a valid email address' });
      return;
    }
    requestInFlight.current = true;
    setRequestError('');
    try {
      await forgotPassword(email);
      setStep('reset');
      setSuccessMsg('If an account exists with this email address, a password reset code has been sent.');
    } catch (err) {
      setRequestError(err.message || 'Forgot password request failed');
    } finally {
      requestInFlight.current = false;
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (resetInFlight.current) return;
    const errors = {};
    if (!otpCode || otpCode.length < 6) {
      errors.otpCode = 'Enter the 6-digit reset code';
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

    resetInFlight.current = true;
    setResetError('');
    try {
      await resetPassword(email, otpCode, newPassword);
      setStep('success');
      setSuccessMsg('Password reset successfully. You can now sign in with your new password.');
    } catch (err) {
      setResetError(err.message || 'Password reset failed');
    } finally {
      resetInFlight.current = false;
    }
  };

  if (step === 'success') {
    return (
      <div className="space-y-4 text-center">
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold rounded-xl space-y-2">
          <div className="text-2xl" aria-hidden="true">✓</div>
          <p>{successMsg}</p>
        </div>
        <Button variant="primary" onClick={onBackToLogin} fullWidth size="medium" className="auth-login-control !h-11 !text-sm !font-semibold">
          Return to sign in
        </Button>
      </div>
    );
  }

  if (step === 'reset') {
    return (
      <form onSubmit={handleResetSubmit} className="space-y-[20px]">
        {successMsg && (
          <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 text-xs rounded-lg font-medium">
            ℹ {successMsg}
          </div>
        )}
        <AuthErrorBanner message={resetError} onDismiss={() => { setResetError(''); clearError(); }} />

        <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
          Enter the 6-digit code sent to <strong>{email}</strong> and choose a new password.
        </div>

        <InputField
          id="reset-otp"
          name="otpCode"
          label="Reset code"
          placeholder="Enter the 6-digit code"
          value={otpCode}
          onChange={(e) => {
            setOtpCode(e.target.value);
            if (formErrors.otpCode) setFormErrors((prev) => ({ ...prev, otpCode: '' }));
            if (resetError) setResetError('');
          }}
          error={formErrors.otpCode}
          inputClassName="!h-11"
          showRequiredIndicator={false}
          required
        />

        <InputField
          id="reset-new-password"
          name="newPassword"
          label="New password"
          type="password"
          placeholder="Create a new password"
          value={newPassword}
          onChange={(e) => {
            setNewPassword(e.target.value);
            if (formErrors.newPassword) setFormErrors((prev) => ({ ...prev, newPassword: '' }));
            if (resetError) setResetError('');
          }}
          error={formErrors.newPassword}
          inputClassName="!h-11"
          showRequiredIndicator={false}
          required
        />

        <InputField
          id="reset-confirm-password"
          name="confirmPassword"
          label="Confirm password"
          type="password"
          placeholder="Re-enter new password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (formErrors.confirmPassword) setFormErrors((prev) => ({ ...prev, confirmPassword: '' }));
            if (resetError) setResetError('');
          }}
          error={formErrors.confirmPassword}
          inputClassName="!h-11"
          showRequiredIndicator={false}
          required
        />

        <Button type="submit" variant="primary" loading={isLoading} fullWidth size="medium" className="auth-login-control !h-11 !text-sm !font-semibold">
          Reset password
        </Button>

        <div className="text-center">
          <button
            type="button"
            className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            onClick={onBackToLogin}
          >
            ← Cancel and return to sign in
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleRequestSubmit} className="space-y-[20px]">
      <AuthErrorBanner message={forgotError} onDismiss={() => { setRequestError(''); clearError(); }} />

      <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
        Enter your email address and we’ll send a 6-digit password reset code.
      </div>

      <InputField
        id="forgot-email"
        name="email"
        label="Email address"
        type="email"
        placeholder="Enter your registered email"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (formErrors.email) setFormErrors((prev) => ({ ...prev, email: '' }));
          if (forgotError) setRequestError('');
        }}
        error={formErrors.email}
        inputClassName="!h-11"
        showRequiredIndicator={false}
        required
      />

      <Button type="submit" variant="primary" loading={isLoading} fullWidth size="medium" className="auth-login-control !h-11 !text-sm !font-semibold">
        Send reset code
      </Button>

      <div className="text-center">
        <button
          type="button"
          className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
          onClick={onBackToLogin}
        >
          ← Return to sign in
        </button>
      </div>
    </form>
  );
}

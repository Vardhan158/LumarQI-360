import { useState } from 'react';
import { authService } from '../services/authService';
import { Button } from './Button';
import { InputField } from './InputField';

export function ForgotPasswordForm({ onBackToLogin }) {
  const [step, setStep] = useState('request');
  const [identifier, setIdentifier] = useState('');
  const [channel, setChannel] = useState('email');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!identifier.trim()) {
      setError('Please enter your registered email or mobile number');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.forgotPassword(identifier.trim(), channel);
      setSuccessMessage(res.message);
      if (res.verification?.devOtp) {
        setDevOtp(res.verification.devOtp);
      }
      setStep('reset');
    } catch (err) {
      setError(err.message || 'Could not request password reset');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Please enter the 6-digit recovery OTP');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.resetPassword({
        identifier: identifier.trim(),
        channel,
        otp: otp.trim(),
        newPassword,
        confirmPassword,
      });
      setSuccessMessage(res.message);
      setStep('done');
    } catch (err) {
      setError(err.message || 'Could not reset password');
    } finally {
      setLoading(false);
    }
  };

  if (step === 'done') {
    return (
      <div className="auth-form">
        <div className="alert alert-success">
          <span>✅ {successMessage}</span>
        </div>
        <Button type="button" variant="primary" fullWidth size="large" onClick={onBackToLogin}>
          Return to Sign In
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={step === 'request' ? handleRequestReset : handleResetPassword}
      className="auth-form"
      noValidate
    >
      {error && (
        <div className="alert alert-danger" role="alert">
          <span>⚠️ {error}</span>
        </div>
      )}

      {successMessage && (
        <div className="alert alert-success" role="status">
          <span>✅ {successMessage}</span>
        </div>
      )}

      {devOtp && (
        <div className="alert alert-info">
          <span>
            🛠️ <strong>Local Dev Recovery OTP:</strong> <code>{devOtp}</code>
          </span>
        </div>
      )}

      {step === 'request' ? (
        <>
          <InputField
            id="forgot-identifier"
            name="identifier"
            label="Email or Mobile Number"
            placeholder="architect@studio.com or +919876543210"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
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

          <Button type="submit" variant="primary" loading={loading} fullWidth size="large">
            Send Recovery OTP
          </Button>
        </>
      ) : (
        <>
          <InputField
            id="reset-otp"
            name="otp"
            label="6-Digit Recovery OTP"
            placeholder="Enter 6-digit OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            required
          />

          <InputField
            id="reset-new-password"
            name="newPassword"
            label="New Password"
            type="password"
            placeholder="Min 8 chars, upper, lower, digit, symbol"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />

          <InputField
            id="reset-confirm-password"
            name="confirmPassword"
            label="Confirm New Password"
            type="password"
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          <Button type="submit" variant="primary" loading={loading} fullWidth size="large">
            Reset Password &amp; Revoke Old Sessions
          </Button>
        </>
      )}

      <div className="form-footer">
        <button type="button" className="text-link-btn" onClick={onBackToLogin}>
          Back to Sign In
        </button>
      </div>
    </form>
  );
}

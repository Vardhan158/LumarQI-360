import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Button } from './Button';
import { InputField } from './InputField';

export function OtpVerificationForm({ onBackToLogin }) {
  const { pendingVerification, verifyOtp, resendOtp, isLoading, error, clearError } = useAuth();
  const [channel, setChannel] = useState(pendingVerification?.channel || 'email');
  const [otp, setOtp] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [formError, setFormError] = useState('');

  const handleVerify = async (e) => {
    e.preventDefault();
    setFormError('');
    setStatusMessage('');

    if (!/^\d{6}$/.test(otp.trim())) {
      setFormError('Please enter the 6-digit numeric OTP code');
      return;
    }

    try {
      await verifyOtp({
        email: channel === 'email' ? pendingVerification?.email : undefined,
        mobileNumber: channel === 'mobile' ? pendingVerification?.mobileNumber : undefined,
        channel,
        otp: otp.trim(),
      });
    } catch {
      // Handled in AuthContext
    }
  };

  const handleResend = async () => {
    setFormError('');
    setStatusMessage('');
    clearError();
    try {
      const res = await resendOtp({
        email: channel === 'email' ? pendingVerification?.email : undefined,
        mobileNumber: channel === 'mobile' ? pendingVerification?.mobileNumber : undefined,
        channel,
        purpose: 'registration_verify',
      });
      setStatusMessage(
        `A fresh OTP was sent to ${res.verification?.maskedTarget || channel}.`
      );
    } catch (err) {
      setFormError(err.message || 'Could not resend OTP');
    }
  };

  const canSwitchToMobile = Boolean(pendingVerification?.mobileNumber);
  const canSwitchToEmail = Boolean(pendingVerification?.email);

  return (
    <form onSubmit={handleVerify} className="auth-form" noValidate>
      {error && (
        <div className="alert alert-danger" role="alert">
          <span>⚠️ {error}</span>
        </div>
      )}

      {formError && (
        <div className="alert alert-danger" role="alert">
          <span>⚠️ {formError}</span>
        </div>
      )}

      {statusMessage && (
        <div className="alert alert-success" role="status">
          <span>✅ {statusMessage}</span>
        </div>
      )}

      <div className="alert alert-info">
        <span>
          Verify your <strong>{channel === 'email' ? 'Email' : 'Mobile'}</strong> OTP sent to{' '}
          <code>
            {pendingVerification?.maskedTarget ||
              (channel === 'email'
                ? pendingVerification?.email
                : pendingVerification?.mobileNumber)}
          </code>
          .
        </span>
      </div>

      {pendingVerification?.devOtp && (
        <div className="alert alert-success">
          <span>
            🛠️ <strong>Local Dev OTP:</strong> <code>{pendingVerification.devOtp}</code>
          </span>
        </div>
      )}

      {canSwitchToEmail && canSwitchToMobile && (
        <InputField
          id="otp-channel"
          name="channel"
          label="Verification Channel"
          type="select"
          value={channel}
          onChange={(e) => {
            setChannel(e.target.value);
            clearError();
          }}
          options={[
            { value: 'email', label: `Email (${pendingVerification.email})` },
            { value: 'mobile', label: `Mobile (${pendingVerification.mobileNumber})` },
          ]}
        />
      )}

      <InputField
        id="verify-otp-code"
        name="otp"
        label="6-Digit OTP Code"
        placeholder="Enter 6-digit OTP"
        value={otp}
        onChange={(e) => {
          setOtp(e.target.value);
          setFormError('');
          if (error) clearError();
        }}
        required
      />

      <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
        Verify &amp; Activate Architect Account
      </Button>

      <div className="form-footer" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <button type="button" className="text-link-btn" onClick={handleResend}>
          Resend OTP
        </button>
        <button type="button" className="text-link-btn" onClick={onBackToLogin}>
          Back to Sign In
        </button>
      </div>
    </form>
  );
}

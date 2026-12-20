import { useLocation } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { VerifyOtpForm } from '../components/VerifyOtpForm';

export function VerifyOtpPage({ onBackToLogin, initialEmail = '' }) {
  const location = useLocation();
  const emailToUse = location.state?.email || initialEmail || new URLSearchParams(location.search).get('email') || '';
  const passwordSetupRequirement = typeof location.state?.requiresPasswordSetup === 'boolean'
    ? location.state.requiresPasswordSetup
    : undefined;
  const initialResendCooldown = typeof location.state?.resendCooldownSeconds === 'number'
    ? location.state.resendCooldownSeconds
    : undefined;

  return (
    <AuthLayout
      title="Verify your account"
      subtitle="Enter your 6-digit verification code to activate your account"
      typographyClassName="auth-page-type"
    >
      <VerifyOtpForm
        onBackToLogin={onBackToLogin}
        initialEmail={emailToUse}
        initialRequiresPasswordSetup={passwordSetupRequirement}
        initialResendCooldown={initialResendCooldown}
      />
    </AuthLayout>
  );
}

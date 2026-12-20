import { useLocation } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { VerifyOtpForm } from '../components/VerifyOtpForm';

export function VerifyOtpPage({ onBackToLogin, initialEmail = '' }) {
  const location = useLocation();
  const emailToUse = location.state?.email || initialEmail || new URLSearchParams(location.search).get('email') || '';
  const passwordSetupRequirement = typeof location.state?.requiresPasswordSetup === 'boolean'
    ? location.state.requiresPasswordSetup
    : undefined;

  return (
    <AuthLayout
      title="Account Verification"
      subtitle="Enter your 6-digit verification code to activate your account"
    >
      <VerifyOtpForm
        onBackToLogin={onBackToLogin}
        initialEmail={emailToUse}
        initialRequiresPasswordSetup={passwordSetupRequirement}
      />
    </AuthLayout>
  );
}

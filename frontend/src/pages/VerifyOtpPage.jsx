import { AuthLayout } from '../components/AuthLayout';
import { VerifyOtpForm } from '../components/VerifyOtpForm';

export function VerifyOtpPage({ onBackToLogin, initialEmail }) {
  return (
    <AuthLayout
      title="Account Verification"
      subtitle="Enter your 6-digit verification code to activate your account"
    >
      <VerifyOtpForm
        onBackToLogin={onBackToLogin}
        initialEmail={initialEmail}
      />
    </AuthLayout>
  );
}

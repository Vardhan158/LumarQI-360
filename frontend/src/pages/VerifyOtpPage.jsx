import { useLocation } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { OtpVerificationForm } from '../components/OtpVerificationForm';
import { VerifyOtpForm } from '../components/VerifyOtpForm';
import { useAuth } from '../context/AuthContext';

export function VerifyOtpPage({ onBackToLogin, initialEmail = '' }) {
  const location = useLocation();
  const { pendingVerification } = useAuth();
  const emailToUse = location.state?.email || initialEmail;

  return (
    <AuthLayout
      title="Account Verification"
      subtitle="Enter your 6-digit verification code to activate your account"
    >
      {pendingVerification ? (
        <OtpVerificationForm onBackToLogin={onBackToLogin} />
      ) : (
        <VerifyOtpForm
          onBackToLogin={onBackToLogin}
          initialEmail={emailToUse}
        />
      )}
    </AuthLayout>
  );
}

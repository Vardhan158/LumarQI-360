import { AuthLayout } from '../components/AuthLayout';
import { ForgotPasswordForm } from '../components/ForgotPasswordForm';

export function ForgotPasswordPage({ onBackToLogin }) {
  return (
    <AuthLayout
      title="Password Recovery"
      subtitle="Securely reset your enterprise credentials via encrypted email OTP"
    >
      <ForgotPasswordForm
        onBackToLogin={onBackToLogin}
      />
    </AuthLayout>
  );
}

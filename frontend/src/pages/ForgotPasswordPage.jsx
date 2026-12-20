import { AuthLayout } from '../components/AuthLayout';
import { ForgotPasswordForm } from '../components/ForgotPasswordForm';

export function ForgotPasswordPage({ onBackToLogin, onPasswordUpdated }) {
  return (
    <AuthLayout
      title="Password recovery"
      subtitle="Reset your password using a code sent to your email."
      typographyClassName="auth-page-type"
      centerForm
    >
      <ForgotPasswordForm
        onBackToLogin={onBackToLogin}
        onPasswordUpdated={onPasswordUpdated}
      />
    </AuthLayout>
  );
}

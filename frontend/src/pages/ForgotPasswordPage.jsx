import { AuthLayout } from '../components/AuthLayout';
import { ForgotPasswordForm } from '../components/ForgotPasswordForm';

export function ForgotPasswordPage({ onBackToLogin, onPasswordUpdated }) {
  return (
    <AuthLayout
      title="Password recovery"
      subtitle="Enter your email and we'll send you a code to reset your password."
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

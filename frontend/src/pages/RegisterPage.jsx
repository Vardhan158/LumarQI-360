import { AuthLayout } from '../components/AuthLayout';
import { RegisterForm } from '../components/RegisterForm';

export function RegisterPage({ onSwitchToLogin, onRegistrationSuccess }) {
  return (
    <AuthLayout
      title="Create Account"
      subtitle="Create a Property Owner account to manage your construction project."
      typographyClassName="auth-page-type"
    >
      <RegisterForm
        onSwitchToLogin={onSwitchToLogin}
        onRegistrationSuccess={onRegistrationSuccess}
      />
    </AuthLayout>
  );
}

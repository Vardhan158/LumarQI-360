import { AuthLayout } from '../components/AuthLayout';
import { RegisterForm } from '../components/RegisterForm';

export function RegisterPage({ onSwitchToLogin, onRegistrationSuccess }) {
  return (
    <AuthLayout
      title="Create account"
      subtitle="Create a property owner account to manage your construction project."
      typographyClassName="auth-page-type"
      registerMode
    >
      <RegisterForm
        onSwitchToLogin={onSwitchToLogin}
        onRegistrationSuccess={onRegistrationSuccess}
      />
    </AuthLayout>
  );
}

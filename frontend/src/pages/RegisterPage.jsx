import { AuthLayout } from '../components/AuthLayout';
import { RegisterForm } from '../components/RegisterForm';

export function RegisterPage({ onSwitchToLogin, onRegistrationSuccess }) {
  return (
    <AuthLayout
      title="Create Account"
      subtitle="Create an account to manage your construction project and work with your project team."
    >
      <RegisterForm
        onSwitchToLogin={onSwitchToLogin}
        onRegistrationSuccess={onRegistrationSuccess}
      />
    </AuthLayout>
  );
}

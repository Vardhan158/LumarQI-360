import { AuthLayout } from '../components/AuthLayout';
import { RegisterForm } from '../components/RegisterForm';

export function RegisterPage({ onSwitchToLogin, onRegistrationSuccess }) {
  return (
    <AuthLayout
      title="Create Account"
      subtitle="Create your secure enterprise or property owner account to access real-time construction analytics"
    >
      <RegisterForm
        onSwitchToLogin={onSwitchToLogin}
        onRegistrationSuccess={onRegistrationSuccess}
      />
    </AuthLayout>
  );
}

import { AuthLayout } from '../components/AuthLayout';
import { RegisterForm } from '../components/RegisterForm';

export function RegisterPage({ onSwitchToLogin, onRegistrationSuccess, onRequiresOtp }) {
  return (
    <AuthLayout
      title="Create Account"
      subtitle="Create your secure enterprise, architect studio, or property owner account"
    >
      <RegisterForm
        onSwitchToLogin={onSwitchToLogin}
        onRegistrationSuccess={onRegistrationSuccess}
        onRequiresOtp={onRequiresOtp || (() => onRegistrationSuccess?.(''))}
      />
    </AuthLayout>
  );
}

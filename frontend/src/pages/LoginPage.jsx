import { AuthLayout } from '../components/AuthLayout';
import { LoginForm } from '../components/LoginForm';

export function LoginPage({ onSwitchToRegister, onForgotPassword, onVerifyOtp }) {
  return (
    <AuthLayout
      title="Welcome Back"
      subtitle="Sign in to manage your construction projects."
      cardClassName="login-card-enter"
    >
      <LoginForm
        onSwitchToRegister={onSwitchToRegister}
        onForgotPassword={onForgotPassword}
        onVerifyOtp={onVerifyOtp}
      />
    </AuthLayout>
  );
}

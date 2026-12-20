import { AuthLayout } from '../components/AuthLayout';
import { LoginForm } from '../components/LoginForm';

export function LoginPage({ onSwitchToRegister, onForgotPassword, onVerifyOtp }) {
  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to manage your construction projects."
      cardClassName="login-card-enter"
      typographyClassName="auth-enterprise-type"
    >
      <LoginForm
        onSwitchToRegister={onSwitchToRegister}
        onForgotPassword={onForgotPassword}
        onVerifyOtp={onVerifyOtp}
      />
    </AuthLayout>
  );
}

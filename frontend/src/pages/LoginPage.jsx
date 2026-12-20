import { AuthLayout } from '../components/AuthLayout';
import { LoginForm } from '../components/LoginForm';

export function LoginPage({ onSwitchToRegister, onForgotPassword, onVerifyOtp, notice }) {
  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to manage your construction projects."
      cardClassName="login-card-enter"
      typographyClassName="auth-page-type"
    >
      <LoginForm
        onSwitchToRegister={onSwitchToRegister}
        onForgotPassword={onForgotPassword}
        onVerifyOtp={onVerifyOtp}
        notice={notice}
      />
    </AuthLayout>
  );
}

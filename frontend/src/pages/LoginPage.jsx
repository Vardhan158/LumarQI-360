import { AuthLayout } from '../components/AuthLayout';
import { LoginForm } from '../components/LoginForm';

export function LoginPage({ onSwitchToRegister, onForgotPassword, onVerifyOtp }) {
  const headerAction = (
    <button
      type="button"
      onClick={onVerifyOtp}
      className="text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl transition-colors cursor-pointer shrink-0"
    >
      Have OTP? Verify
    </button>
  );

  return (
    <AuthLayout
      title="Welcome Back"
      subtitle="Sign in to manage your construction projects."
      headerAction={headerAction}
    >
      <LoginForm
        onSwitchToRegister={onSwitchToRegister}
        onForgotPassword={onForgotPassword}
      />
    </AuthLayout>
  );
}

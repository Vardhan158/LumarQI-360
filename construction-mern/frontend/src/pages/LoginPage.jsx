import { useState } from 'react';
import { ForgotPasswordForm } from '../components/ForgotPasswordForm';
import { LoginForm } from '../components/LoginForm';
import { OtpVerificationForm } from '../components/OtpVerificationForm';
import { RegisterForm } from '../components/RegisterForm';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { pendingVerification, setPendingVerification, clearError } = useAuth();
  const [view, setView] = useState(pendingVerification ? 'verify-otp' : 'login');

  const switchView = (nextView) => {
    clearError();
    if (nextView !== 'verify-otp') {
      setPendingVerification(null);
    }
    setView(nextView);
  };

  const titles = {
    login: {
      heading: 'Welcome Back',
      sub: 'Sign in to access your Build360 account',
    },
    register: {
      heading: 'Architect Registration',
      sub: 'Onboard with full name, email, mobile & OTP verification',
    },
    'verify-otp': {
      heading: 'Verify OTP',
      sub: 'Complete email or mobile verification to activate your account',
    },
    'forgot-password': {
      heading: 'Account Recovery',
      sub: 'Recover access via verified email or mobile OTP',
    },
  };

  const activeTitle = titles[view] || titles.login;

  return (
    <div className="simple-login-container">
      <div className="simple-login-card">
        <div className="brand-header">
          <div className="brand-icon-large">🏗️</div>
          <h2>{activeTitle.heading}</h2>
          <p>{activeTitle.sub}</p>
        </div>

        {view === 'register' && (
          <RegisterForm
            onSwitchToLogin={() => switchView('login')}
            onRequiresOtp={() => setView('verify-otp')}
          />
        )}

        {view === 'verify-otp' && (
          <OtpVerificationForm onBackToLogin={() => switchView('login')} />
        )}

        {view === 'forgot-password' && (
          <ForgotPasswordForm onBackToLogin={() => switchView('login')} />
        )}

        {view === 'login' && (
          <LoginForm
            onSwitchToRegister={() => switchView('register')}
            onSwitchToForgot={() => switchView('forgot-password')}
            onNeedsVerification={() => setView('verify-otp')}
          />
        )}
      </div>
    </div>
  );
}

import { useState } from 'react';
import { LoginForm } from '../components/LoginForm';
import { RegisterForm } from '../components/RegisterForm';

export function LoginPage() {
  const [isRegister, setIsRegister] = useState(false);

  return (
    <div className="simple-login-container">
      <div className="simple-login-card">
        <div className="brand-header">
          <div className="brand-icon-large">🏗️</div>
          <h2>{isRegister ? 'Create Account' : 'Welcome Back'}</h2>
          <p>{isRegister ? 'Sign up to get started' : 'Sign in to access your account'}</p>
        </div>

        {isRegister ? (
          <RegisterForm onSwitchToLogin={() => setIsRegister(false)} />
        ) : (
          <LoginForm onSwitchToRegister={() => setIsRegister(true)} />
        )}
      </div>
    </div>
  );
}

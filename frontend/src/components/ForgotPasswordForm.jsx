import { useState } from 'react';
import { InputField } from './InputField';
import { Button } from './Button';

export function ForgotPasswordForm({ onBackToLogin }) {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email) return;
    setSubmitted(true);
  };

  return (
    <div className="space-y-4">
      {submitted ? (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs space-y-2">
          <p className="font-bold">Password reset instructions sent!</p>
          <p>If an account exists for {email}, you will receive a password reset link shortly.</p>
          <Button variant="outline" size="small" onClick={onBackToLogin} className="mt-2">
            Return to Sign In
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <InputField
            id="forgot-email"
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your registered email"
            required
          />
          <Button type="submit" variant="primary" fullWidth size="large">
            Send Reset Instructions
          </Button>
          <div className="text-center text-xs">
            <button type="button" onClick={onBackToLogin} className="text-blue-600 font-semibold hover:underline">
              ← Back to Sign In
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

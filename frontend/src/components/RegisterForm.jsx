import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { InputField } from './InputField';
import { Button } from './Button';

export function RegisterForm({ onSwitchToLogin, onRegistrationSuccess }) {
  const { register, verifyAccount, resendOtp, isLoading, error, clearError } = useAuth();
  const [step, setStep] = useState('register'); // 'register' | 'verification' | 'success'
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    termsConsent: false,
  });
  const [verificationCode, setVerificationCode] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const val = type === 'checkbox' ? checked : value;
    setFormData((prev) => ({ ...prev, [name]: val }));
    if (formErrors[name]) setFormErrors((prev) => ({ ...prev, [name]: '' }));
    if (error) clearError();
  };

  const validatePhone = (rawPhone) => {
    if (!rawPhone || !rawPhone.trim()) return 'Mobile number is required';
    const stripped = rawPhone.replace(/[\s\-\(\)\.]/g, '');
    if (!stripped) return 'Mobile number cannot contain only spaces or symbols';
    if (!/^\+?[0-9]+$/.test(stripped)) return 'Mobile number contains invalid characters';
    const digits = stripped.replace(/\+/g, '');
    if (digits.length < 10) return 'Mobile number contains insufficient digits (minimum 10 digits)';
    if (digits.length > 15) return 'Mobile number contains excessive digits (maximum 15 digits)';
    if (!/^\+?[1-9]\d{9,14}$/.test(stripped)) return 'Invalid phone number format for supported service regions';
    return null;
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) {
      errors.name = 'Full name is required';
    }
    if (!formData.email.trim()) {
      errors.email = 'Email address is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      errors.email = 'Invalid email address';
    }
    const phoneErr = validatePhone(formData.phone);
    if (phoneErr) {
      errors.phone = phoneErr;
    }
    const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (!strongPasswordRegex.test(formData.password)) {
      errors.password = 'Password must be at least 8 characters and include 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character';
    }
    if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }
    if (!formData.termsConsent) {
      errors.termsConsent = 'You must accept the Terms of Service and Privacy Policy';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    try {
      const data = await register(
        formData.name,
        formData.email,
        formData.phone,
        formData.password,
        'client'
      );
      if (data?.requireVerification) {
        setStep('verification');
        setCooldown(60);
        setSuccessMsg(`A 6-digit verification OTP has been sent to ${formData.email}.`);
        if (onRegistrationSuccess) {
          onRegistrationSuccess(data.email || formData.email.trim());
        }
      } else if (data?.user) {
        setStep('success');
        setSuccessMsg('Account created and activated successfully!');
      }
    } catch {
      // Handled in AuthContext
    }
  };

  const handleVerificationSubmit = async (e) => {
    e.preventDefault();
    if (!verificationCode) return;
    try {
      await verifyAccount(formData.email, verificationCode);
      setStep('success');
      setSuccessMsg('Account verified successfully! You may now sign in.');
    } catch {
      // Handled in AuthContext
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0) return;
    try {
      await resendOtp(formData.email);
      setCooldown(60);
      setSuccessMsg('A new verification OTP has been dispatched to your contact details.');
    } catch {
      // Handled in AuthContext
    }
  };

  if (step === 'verification') {
    return (
      <form onSubmit={handleVerificationSubmit} className="flex flex-col" style={{ gap: '20px' }}>
        {successMsg && (
          <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 text-xs rounded-lg font-medium">
            ℹ️ {successMsg}
          </div>
        )}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
            <span>⚠️ {error}</span>
          </div>
        )}

        <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
          <p>Verification OTP was dispatched to <strong>{formData.email}</strong> / <strong>{formData.phone}</strong>.</p>
          <p className="text-[11px] text-slate-500">Enter the 6-digit OTP delivered by SMS/Email provider.</p>
        </div>

        <InputField
          id="verification-code"
          name="verificationCode"
          label="6-Digit Verification OTP"
          placeholder="Enter 6-digit OTP code"
          value={verificationCode}
          onChange={(e) => setVerificationCode(e.target.value)}
          required
        />

        <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
          Verify & Activate Account
        </Button>

        <div className="flex justify-between items-center text-xs pt-2">
          <button
            type="button"
            className="text-slate-500 hover:text-slate-800 cursor-pointer"
            onClick={() => setStep('register')}
          >
            ← Back to Registration
          </button>

          <button
            type="button"
            disabled={cooldown > 0 || isLoading}
            className={`font-semibold cursor-pointer ${
              cooldown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-blue-600 hover:underline'
            }`}
            onClick={handleResendOtp}
          >
            {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
          </button>
        </div>
      </form>
    );
  }

  if (step === 'success') {
    return (
      <div className="space-y-4 text-center">
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold rounded-xl space-y-2">
          <div className="text-2xl">✅</div>
          <p>{successMsg}</p>
        </div>
        <Button variant="primary" onClick={onSwitchToLogin} fullWidth size="large">
          Proceed to Sign In →
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleRegisterSubmit} className="flex flex-col" style={{ gap: '20px' }} noValidate>
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
          <span>⚠️ {error}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">Account Role</label>
        <div className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 flex items-center justify-between">
          <span>Customer / Property Owner</span>
          <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded uppercase">Read-Only</span>
        </div>
      </div>

      <InputField
        id="register-name"
        name="name"
        label="Full Name"
        placeholder="Enter your name"
        value={formData.name}
        onChange={handleChange}
        error={formErrors.name}
        required
      />

      <InputField
        id="register-email"
        name="email"
        label="Email Address"
        type="email"
        placeholder="Enter your email"
        value={formData.email}
        onChange={handleChange}
        error={formErrors.email}
        required
      />

      <InputField
        id="register-phone"
        name="phone"
        label="Mobile Number"
        type="tel"
        placeholder="Enter 10-digit mobile number"
        value={formData.phone}
        onChange={handleChange}
        error={formErrors.phone}
        required
      />

      <InputField
        id="register-password"
        name="password"
        label="Password"
        type="password"
        placeholder="Enter your password"
        value={formData.password}
        onChange={handleChange}
        error={formErrors.password}
        helperText="Must be at least 8 chars with uppercase, lowercase, number & special character"
        required
      />

      <InputField
        id="register-confirm-password"
        name="confirmPassword"
        label="Confirm Password"
        type="password"
        placeholder="Re-enter your password"
        value={formData.confirmPassword}
        onChange={handleChange}
        error={formErrors.confirmPassword}
        required
      />

      <div>
        <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            name="termsConsent"
            checked={formData.termsConsent}
            onChange={handleChange}
            className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
          />
          <span>
            I agree to the LumarQI Build360 <a href="#" onClick={(e) => e.preventDefault()} className="text-blue-600 font-semibold hover:underline">Terms of Service</a> and <a href="#" onClick={(e) => e.preventDefault()} className="text-blue-600 font-semibold hover:underline">Privacy Policy</a>.
          </span>
        </label>
        {formErrors.termsConsent && (
          <span className="mt-1 block text-xs text-red-600" role="alert">
            {formErrors.termsConsent}
          </span>
        )}
      </div>

      <Button type="submit" variant="primary" loading={isLoading} fullWidth size="large">
        Create Account & Send Verification Code
      </Button>

      <div className="text-center text-xs text-slate-500 pt-2">
        <p>
          Already have an account?{' '}
          <button type="button" className="text-blue-600 font-semibold hover:underline cursor-pointer" onClick={onSwitchToLogin}>
            Sign In
          </button>
        </p>
      </div>
    </form>
  );
}

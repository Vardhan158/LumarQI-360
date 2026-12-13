import { useState, useEffect } from 'react';
import { Card } from '../Card';
import { InputField } from '../InputField';
import { Button } from '../Button';
import { useAuth } from '../../context/AuthContext';

export function ProfileView() {
  const { user, updateProfile, isLoading, error, clearError } = useAuth();

  const [formData, setFormData] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    ownerClassification: user?.ownerClassification || 'Individual Owner',
    alternatePhone: user?.alternatePhone || '',
    preferredLanguage: user?.preferredLanguage || 'English',
  });

  const [formErrors, setFormErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        phone: user.phone || '',
        ownerClassification: user.ownerClassification || 'Individual Owner',
        alternatePhone: user.alternatePhone || '',
        preferredLanguage: user.preferredLanguage || 'English',
      });
    }
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors((prev) => ({ ...prev, [name]: '' }));
    if (error) clearError();
    if (successMsg) setSuccessMsg('');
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
    } else if (formData.name.trim().length < 2) {
      errors.name = 'Full name must be at least 2 characters';
    }

    const phoneErr = validatePhone(formData.phone);
    if (phoneErr) {
      errors.phone = phoneErr;
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      await updateProfile(formData.name, formData.phone);
      setSuccessMsg('Profile details updated successfully and persisted to database.');
    } catch {
      // Error handled in AuthContext
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
        <h2 className="text-xl font-extrabold text-slate-900">👤 Customer Profile & Account Management</h2>
        <p className="text-sm text-slate-500 mt-1">
          Manage your personal credentials, contact verification, and view authorized customer boundaries.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card title="Update Personal Information">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {successMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg font-medium flex items-center gap-2">
                <span>✅ {successMsg}</span>
              </div>
            )}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                <span>⚠️ {error}</span>
              </div>
            )}

            <InputField
              id="profile-name"
              name="name"
              label="Full Name"
              placeholder="Enter full name"
              value={formData.name}
              onChange={handleChange}
              error={formErrors.name}
              required
            />

            <InputField
              id="profile-phone"
              name="phone"
              label="Registered Mobile Number"
              type="tel"
              placeholder="Enter mobile number"
              value={formData.phone}
              onChange={handleChange}
              error={formErrors.phone}
              helperText={formData.phone !== user?.phone ? "⚠️ Modifying verified mobile number will trigger OTP re-verification." : undefined}
              required
            />

            <InputField
              id="profile-classification"
              name="ownerClassification"
              label="Owner Classification"
              type="select"
              options={[
                { value: 'Individual Owner', label: 'Individual Owner' },
                { value: 'Joint Ownership', label: 'Joint Ownership' },
                { value: 'Corporate Entity', label: 'Corporate Entity / Firm' },
                { value: 'Trust / Non-Profit', label: 'Trust / Non-Profit' },
              ]}
              value={formData.ownerClassification}
              onChange={handleChange}
              required
            />

            <InputField
              id="profile-alternate-phone"
              name="alternatePhone"
              label="Alternate Contact Number (Optional)"
              type="tel"
              placeholder="Enter alternate contact number"
              value={formData.alternatePhone}
              onChange={handleChange}
            />

            <InputField
              id="profile-language"
              name="preferredLanguage"
              label="Preferred Communication Language (Optional)"
              type="select"
              options={[
                { value: 'English', label: 'English' },
                { value: 'Hindi', label: 'Hindi' },
                { value: 'Kannada', label: 'Kannada' },
                { value: 'Tamil', label: 'Tamil' },
                { value: 'Telugu', label: 'Telugu' },
                { value: 'Marathi', label: 'Marathi' },
                { value: 'Bengali', label: 'Bengali' },
              ]}
              value={formData.preferredLanguage}
              onChange={handleChange}
            />

            <Button type="submit" variant="primary" loading={isLoading} fullWidth>
              Save Profile Changes
            </Button>
          </form>
        </Card>

        <Card title="Security & Read-Only Account Attributes">
          <div className="divide-y divide-slate-100 text-sm">
            <div className="flex justify-between py-3">
              <span className="text-slate-500 font-medium">Email Address (Read-Only):</span>
              <span className="font-semibold text-slate-900">{user?.email}</span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-slate-500 font-medium">Account Role:</span>
              <span className="px-2.5 py-0.5 bg-blue-100 text-blue-800 rounded text-xs font-bold capitalize">
                {user?.role} (R01 Customer / Property Owner)
              </span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-slate-500 font-medium">Account Status:</span>
              <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded text-xs font-bold uppercase">
                {user?.status || (user?.isVerified ? 'ACTIVE' : 'PENDING')}
              </span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-slate-500 font-medium">Verification Status:</span>
              <span className="text-xs font-bold text-emerald-600">
                {user?.isVerified ? '✓ Verified Customer' : '⚠️ Pending Verification'}
              </span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-slate-500 font-medium">Customer ID:</span>
              <code className="text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-700">{user?.id}</code>
            </div>
          </div>

          <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 space-y-1">
            <p className="font-bold text-slate-800">🔒 Security Policy Notice:</p>
            <p>Customers are prohibited from self-modifying account roles, security status, or verification permissions.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}

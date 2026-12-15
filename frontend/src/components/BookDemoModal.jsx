import { useState } from 'react';
import { Button } from './Button';
import { InputField } from './InputField';
import { Calendar, Building2, User, Mail, Phone, Clock, CheckCircle2, X, HardHat } from 'lucide-react';

export function BookDemoModal({ isOpen, onClose }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    companyName: '',
    projectCategory: 'Residential Villa',
    estimatedBudget: '50L - 1Cr',
    preferredDate: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setSubmitted(true);
    }, 600);
  };

  const handleReset = () => {
    setSubmitted(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="max-w-lg w-full bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-200 text-slate-800 space-y-5 max-h-[90vh] overflow-y-auto relative">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X size={20} />
        </button>

        {!submitted ? (
          <>
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
                <HardHat size={14} className="text-amber-500" />
                <span>Enterprise Guided Consultation</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Schedule an Enterprise Demo
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Connect with an enterprise construction consultant for a personalized walkthrough of project scope lock, BOQ cost tracking, and QA/QC inspection workflows.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <InputField
                label="Full Name"
                placeholder="Enter your name"
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <InputField
                  label="Work Email"
                  type="email"
                  placeholder="name@company.com"
                  value={formData.email}
                  onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                  required
                />
                <InputField
                  label="Phone Number"
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={formData.phone}
                  onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                  required
                />
              </div>

              <InputField
                label="Company / Developer Name"
                placeholder="e.g. Zenith Developers / Private Project"
                value={formData.companyName}
                onChange={(e) => setFormData((prev) => ({ ...prev, companyName: e.target.value }))}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Project Category</label>
                  <select
                    value={formData.projectCategory}
                    onChange={(e) => setFormData((prev) => ({ ...prev, projectCategory: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs text-slate-900 bg-white focus:border-blue-600 focus:outline-none"
                  >
                    <option value="Residential Villa">Residential Villa (G+1/G+2)</option>
                    <option value="Commercial Complex">Commercial Complex</option>
                    <option value="Multi-Unit Housing">Multi-Unit Housing</option>
                    <option value="Architecture Studio">Architecture Studio</option>
                    <option value="General Contracting Firm">General Contracting Firm</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Preferred Demo Date</label>
                  <input
                    type="date"
                    value={formData.preferredDate}
                    onChange={(e) => setFormData((prev) => ({ ...prev, preferredDate: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs text-slate-900 bg-white focus:border-blue-600 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
                <Button variant="outline" size="small" onClick={onClose} type="button">
                  Cancel
                </Button>
                <Button variant="primary" size="medium" loading={submitting} type="submit" className="font-bold px-6">
                  Confirm Demo Booking
                </Button>
              </div>
            </form>
          </>
        ) : (
          <div className="py-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 size={28} />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xl font-bold text-slate-900">Demo Request Submitted!</h3>
              <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                Thank you, <strong>{formData.name}</strong>. An enterprise construction consultant will contact you via email ({formData.email}) within 2 business hours.
              </p>
            </div>
            <div className="pt-2">
              <Button variant="primary" size="small" onClick={handleReset} className="px-6 font-bold">
                Done
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

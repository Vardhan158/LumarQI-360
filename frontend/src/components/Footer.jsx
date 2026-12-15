import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from './Button';
import { Building2, ShieldCheck, FileText, Headset, MapPin, Mail, Phone, X } from 'lucide-react';

export function Footer({ variant = 'dark' }) {
  const [activeModal, setActiveModal] = useState(null);

  const isDark = variant === 'dark';

  return (
    <>
      <footer className={`w-full pt-12 pb-8 border-t mt-auto relative z-10 ${
        isDark
          ? 'bg-slate-950 border-slate-800 text-slate-300'
          : 'bg-white border-slate-200 text-slate-700'
      } text-xs font-medium`}>
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-8">

          {/* Top Multi-Column Footer Layout */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-8 pb-8 border-b border-slate-800/80">

            {/* Column 1: Platform Brand */}
            <div className="space-y-3 sm:col-span-2 md:col-span-1">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center font-bold shadow-md shadow-blue-600/20">
                  <Building2 size={16} />
                </div>
                <span className={`font-black text-sm sm:text-base leading-none flex items-center gap-1.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  <span>LumarQ<span className="tracking-normal">I</span></span>
                  <span className="text-blue-500 font-black">Build360</span>
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-300 max-w-xs font-normal">
                Turnkey residential & commercial construction operating system. Real-time blueprint CAD versioning, statutory permitting, and independent QA/QC quality inspections.
              </p>
            </div>

            {/* Column 2: Platform Features */}
            <div className="space-y-2.5">
              <h4 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Platform Navigation
              </h4>
              <ul className="space-y-2 text-xs">
                <li><Link to="/" className="hover:text-blue-400 transition-colors text-slate-300">Turnkey Process & Stages</Link></li>
                <li><Link to="/" className="hover:text-blue-400 transition-colors text-slate-300">Construction Team Roles</Link></li>
                <li><Link to="/" className="hover:text-blue-400 transition-colors text-slate-300">Quality & Compliance Controls</Link></li>
                <li><Link to="/login" className="hover:text-blue-400 transition-colors text-slate-300">Customer Portal Login</Link></li>
              </ul>
            </div>

            {/* Column 3: Legal & Privacy */}
            <div className="space-y-2.5">
              <h4 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Legal & Privacy Policies
              </h4>
              <ul className="space-y-2 text-xs">
                <li>
                  <button type="button" onClick={() => setActiveModal('privacy')} className="hover:text-blue-400 transition-colors cursor-pointer text-left text-slate-300">
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setActiveModal('terms')} className="hover:text-blue-400 transition-colors cursor-pointer text-left text-slate-300">
                    Terms of Service
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setActiveModal('security')} className="hover:text-blue-400 transition-colors cursor-pointer text-left text-slate-300">
                    Data Security & Audit Rules
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 4: Support & Governance */}
            <div className="space-y-2.5">
              <h4 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Support & Governance
              </h4>
              <ul className="space-y-2 text-xs">
                <li>
                  <Link to="/login" className="hover:text-blue-400 transition-colors flex items-center gap-1.5 text-slate-300">
                    <Headset size={14} className="text-blue-400 shrink-0" />
                    <span>Customer Support Hub</span>
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-blue-400 transition-colors flex items-center gap-1.5 text-slate-300">
                    <ShieldCheck size={14} className="text-blue-400 shrink-0" />
                    <span>Dispute & Warranty Claims</span>
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 5: Registered Corporate Address & Office */}
            <div className="space-y-2.5">
              <h4 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Corporate HQ &amp; Support Desk
              </h4>
              <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <div className="flex items-start gap-2">
                  <MapPin size={14} className="text-blue-400 shrink-0 mt-0.5" />
                  <span>
                    LumarQI Technologies Inc.<br />
                    5th Floor, Enterprise Innovation Tower,<br />
                    Financial District, Gachibowli,<br />
                    Hyderabad, TS 500032, India
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Phone size={14} className="text-blue-400 shrink-0" />
                  <span>+91 (040) 6890 3600 (Enterprise Desk)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail size={14} className="text-blue-400 shrink-0" />
                  <span>enterprise@lumarqi.com</span>
                </div>
              </div>
            </div>

          </div>

          {/* Bottom Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <Building2 size={15} className="text-blue-500" />
              <span className="font-medium text-slate-300">LumarQI Build360 Enterprise Construction Platform</span>
            </div>
            <div className="text-slate-400">
              © 2026 LumarQI Technologies Inc. • All Rights Reserved
            </div>
          </div>

        </div>
      </footer>

      {/* Legal & Privacy Policy Modals */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="max-w-2xl w-full bg-white rounded-2xl p-6 sm:p-8 shadow-2xl border border-slate-200 text-slate-800 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <FileText size={18} className="text-blue-600" />
                <span>
                  {activeModal === 'privacy' && 'Privacy Policy'}
                  {activeModal === 'terms' && 'Terms of Service'}
                  {activeModal === 'security' && 'Data Security & Audit Controls'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-3 leading-relaxed">
              {activeModal === 'privacy' && (
                <>
                  <p><strong>1. Information Collection:</strong> We collect identity details, contact information, property land titles, and technical requirements solely for facilitating construction project management and statutory compliance.</p>
                  <p><strong>2. Data Isolation & Privacy:</strong> Project documents and financial transaction logs are isolated by project ID and protected via project-scoped access control lists (ACLs). Unrelated users cannot view your property records.</p>
                  <p><strong>3. Document Security:</strong> Uploaded title deeds and CAD blueprints are stored in encrypted storage with access restricted strictly to authorized project members.</p>
                </>
              )}

              {activeModal === 'terms' && (
                <>
                  <p><strong>1. User Agreement:</strong> By accessing LumarQI Build360, property owners, architects, contractors, and inspectors agree to adhere to platform governance rules and statutory verification gates.</p>
                  <p><strong>2. Milestone Payments & Approval:</strong> Payments released through milestone billing are non-reversible once authorized by the project owner following verified QA/QC site inspection sign-offs.</p>
                  <p><strong>3. Statutory Compliance:</strong> Building permits, municipal NOC clearances, and safety certificates are recorded for municipal work-hold compliance.</p>
                </>
              )}

              {activeModal === 'security' && (
                <>
                  <p><strong>1. Cryptographic Security:</strong> Password credentials are salted using bcrypt (factor 12). Authentication sessions use HttpOnly, SameSite, short-lived JWT access tokens.</p>
                  <p><strong>2. Immutable Audit Trail:</strong> Critical business events (scope approvals, variation orders, inspection sign-offs, and payments) generate append-only audit records that cannot be altered or deleted.</p>
                  <p><strong>3. Rate Limiting & CSRF:</strong> Authentication endpoints enforce strict rate limiting (max 120 requests/min) and double-submit cookie CSRF validation.</p>
                </>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <Button variant="primary" size="small" onClick={() => setActiveModal(null)}>
                Close Policy Window
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const PASSWORD_REQUIREMENTS = [
  { label: 'At least 8 characters', met: (password) => password.length >= 8 },
  { label: 'Uppercase letter', met: (password) => /[A-Z]/.test(password) },
  { label: 'Lowercase letter', met: (password) => /[a-z]/.test(password) },
  { label: 'Number + symbol', met: (password) => /\d/.test(password) && /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]/.test(password) },
];

export function PasswordRequirements({ password }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px] leading-tight text-slate-600" aria-live="polite" aria-label="Password requirements">
      {PASSWORD_REQUIREMENTS.map(({ label, met: check }) => {
        const met = check(password);
        return (
          <span key={label} className={`inline-flex items-center gap-2 ${met ? 'text-emerald-700' : 'text-slate-600'}`}>
            <span aria-hidden="true" className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full ${met ? 'bg-emerald-600 text-white' : 'border border-slate-400 bg-slate-200 text-slate-500'}`}>
              {met ? <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none"><path d="m2.2 6.1 2.4 2.3 5.2-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}
            </span>
            {label}
          </span>
        );
      })}
    </div>
  );
}

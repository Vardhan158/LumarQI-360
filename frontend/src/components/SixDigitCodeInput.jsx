import { useRef } from 'react';

export function SixDigitCodeInput({ value, onChange, onComplete, label = 'Enter the 6-digit code' }) {
  const inputRefs = useRef([]);
  const digits = Array.isArray(value) && value.length === 6 ? value : Array(6).fill('');

  const acceptCode = (rawValue, startAt = 0) => {
    const pastedDigits = rawValue.replace(/\D/g, '');
    if (!pastedDigits) return;
    const nextDigits = pastedDigits.length > 1 && startAt === 0 ? Array(6).fill('') : [...digits];
    const insertion = pastedDigits.slice(0, 6 - startAt);
    insertion.split('').forEach((digit, offset) => { nextDigits[startAt + offset] = digit; });
    onChange(nextDigits);
    if (nextDigits.every(Boolean)) {
      inputRefs.current[5]?.blur();
      onComplete?.(nextDigits.join(''));
    } else {
      inputRefs.current[Math.min(startAt + insertion.length, 5)]?.focus();
    }
  };

  const handlePaste = (event) => {
    const pastedDigits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pastedDigits) return;
    event.preventDefault();
    acceptCode(pastedDigits);
  };

  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-semibold text-slate-700">{label}</legend>
      <div className="flex items-center justify-between gap-2" role="group" aria-label="6-digit code">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => { inputRefs.current[index] = element; }}
            aria-label={`Code digit ${index + 1}`}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            pattern="[0-9]*"
            maxLength={index === 0 ? 6 : 1}
            value={digit}
            onChange={(event) => {
              const incoming = event.target.value.replace(/\D/g, '');
              if (!incoming) {
                const nextDigits = [...digits];
                nextDigits[index] = '';
                onChange(nextDigits);
                return;
              }
              acceptCode(incoming, incoming.length > 1 ? 0 : index);
            }}
            onPaste={handlePaste}
            onKeyDown={(event) => {
              if (event.key === 'Backspace' && !digits[index] && index > 0) inputRefs.current[index - 1]?.focus();
              else if (event.key === 'ArrowLeft' && index > 0) inputRefs.current[index - 1]?.focus();
              else if (event.key === 'ArrowRight' && index < 5) inputRefs.current[index + 1]?.focus();
            }}
            className="h-11 w-10 rounded-lg border border-slate-300 bg-white text-center text-lg font-semibold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:w-12"
          />
        ))}
      </div>
      <p className="text-[11px] text-slate-500">The code expires in 10 minutes.</p>
    </fieldset>
  );
}

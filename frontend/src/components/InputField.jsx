import { useState } from 'react';
import './AuthInput.css';

export function InputField({
  id,
  name,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  error,
  required = false,
  disabled = false,
  options = [],
  icon,
  helperText,
  multiple = false,
  accept,
  inputMode,
  autoComplete,
  maxLength,
  pattern,
  readOnly = false,
  reserveMessageSpace = false,
  focusRingClassName = 'focus:ring-blue-500',
  inputClassName = '',
  showRequiredIndicator = true,
  optional = false,
  labelAction,
  onFocus,
  onBlur,
  iconContainerClassName = 'absolute left-4 text-slate-400 z-10',
  iconPaddingLeft = 48,
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;

  return (
    <div className="flex flex-col" style={{ gap: '8px' }}>
      {label && (
        <div className={`text-xs sm:text-sm font-bold text-slate-700 tracking-tight ${labelAction ? 'flex items-center justify-between gap-3' : ''}`}>
          <label htmlFor={id || name}>
            {label}{optional ? <span className="ml-1 font-normal text-slate-500">(optional)</span> : required && showRequiredIndicator && <span className="text-red-500">*</span>}
          </label>
          {labelAction}
        </div>
      )}

      <div className="relative flex items-center">
        {icon && <span className={iconContainerClassName}>{icon}</span>}

        {type === 'select' ? (
          <select
            id={id || name}
            name={name}
            value={value}
            onChange={onChange}
            disabled={disabled}
            className={`w-full h-12 bg-slate-50/80 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 ${focusRingClassName} focus:border-blue-500 transition-all disabled:opacity-50 ${error ? 'border-red-500 bg-red-50/50' : ''}`}
            style={{ paddingLeft: '20px', paddingRight: '40px' }}
            required={required}
            aria-describedby={reserveMessageSpace ? `${id || name}-message` : undefined}
          >
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : type === 'textarea' ? (
          <textarea
            id={id || name}
            name={name}
            value={value}
            onChange={onChange}
            onFocus={onFocus}
            onBlur={onBlur}
            placeholder={placeholder}
            disabled={disabled}
            required={required}
            aria-describedby={reserveMessageSpace ? `${id || name}-message` : undefined}
            rows={3}
            className={`w-full bg-slate-50/80 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all disabled:opacity-50 ${error ? 'border-red-500 bg-red-50/50' : ''}`}
            style={{ paddingLeft: '20px', paddingRight: '20px', paddingTop: '12px', paddingBottom: '12px' }}
          />
        ) : (
          <input
            id={id || name}
            name={name}
            type={inputType}
            value={value}
            onChange={onChange}
            onFocus={onFocus}
            onBlur={onBlur}
            placeholder={placeholder}
            disabled={disabled}
            required={required}
            multiple={multiple}
            accept={accept}
            inputMode={inputMode}
            autoComplete={autoComplete}
            maxLength={maxLength}
            pattern={pattern}
            readOnly={readOnly}
            aria-describedby={reserveMessageSpace ? `${id || name}-message` : undefined}
            className={`auth-text-input w-full h-12 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all disabled:opacity-50 ${inputClassName} ${error ? 'border-red-500 bg-red-50/50' : ''}`}
            style={{
              paddingLeft: icon ? `${iconPaddingLeft}px` : '20px',
              paddingRight: isPassword ? '48px' : '20px',
            }}
          />
        )}

        {isPassword && (
          <button
            type="button"
            className="absolute right-4 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer p-1"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.542-7a10.05 10.05 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"></path>
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path>
              </svg>
            )}
          </button>
        )}
      </div>

      {reserveMessageSpace ? (
        <div id={`${id || name}-message`} className="h-10 overflow-y-auto" aria-live="polite">
          {error ? <p className="text-xs text-red-600 font-medium pl-1">{error}</p> : helperText ? <p className="text-xs text-slate-500 pl-1">{helperText}</p> : null}
        </div>
      ) : (
        <>
          {error && <p className="text-xs text-red-600 font-medium pl-1">{error}</p>}
          {!error && helperText && <p className="text-xs text-slate-500 pl-1">{helperText}</p>}
        </>
      )}
    </div>
  );
}

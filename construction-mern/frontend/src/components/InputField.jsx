import { useState } from 'react';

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
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;

  return (
    <div className={`input-group ${error ? 'has-error' : ''}`}>
      {label && (
        <label htmlFor={id || name} className="input-label">
          {label} {required && <span className="required-asterisk">*</span>}
        </label>
      )}

      <div className="input-wrapper">
        {icon && <span className="input-icon-prefix">{icon}</span>}

        {type === 'select' ? (
          <select
            id={id || name}
            name={name}
            value={value}
            onChange={onChange}
            disabled={disabled}
            className="input-control select-control"
            required={required}
          >
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            id={id || name}
            name={name}
            type={inputType}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            disabled={disabled}
            required={required}
            className={`input-control ${icon ? 'has-prefix' : ''} ${isPassword ? 'has-suffix' : ''}`}
          />
        )}

        {isPassword && (
          <button
            type="button"
            className="password-toggle-btn"
            onClick={() => setShowPassword(!showPassword)}
            tabIndex={-1}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? '🙈' : '👁️'}
          </button>
        )}
      </div>

      {error && <p className="input-error-text">{error}</p>}
      {!error && helperText && <p className="input-helper-text">{helperText}</p>}
    </div>
  );
}

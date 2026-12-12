export function Button({
  children,
  type = 'button',
  onClick,
  variant = 'primary',
  size = 'medium',
  loading = false,
  disabled = false,
  fullWidth = false,
  icon,
  className = '',
}) {
  const baseClasses = 'inline-flex items-center justify-center font-bold tracking-tight transition-all duration-150 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const variantClasses = {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 active:bg-blue-800',
    secondary: 'bg-slate-900 hover:bg-slate-950 text-white active:bg-black',
    outline: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100',
    danger: 'bg-red-600 hover:bg-red-700 text-white shadow-md shadow-red-600/20',
  }[variant] || 'bg-blue-600 text-white';

  const sizeClasses = {
    small: 'h-9 px-3 text-xs gap-1.5 rounded-lg',
    medium: 'h-11 px-5 text-sm gap-2 rounded-xl',
    large: 'h-12 px-6 text-base gap-2.5 rounded-xl',
  }[size] || 'h-11 px-5 text-sm gap-2 rounded-xl';

  const widthClass = fullWidth ? 'w-full' : '';

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${baseClasses} ${variantClasses} ${sizeClasses} ${widthClass} ${className}`}
    >
      {loading ? (
        <span className="flex items-center gap-2">
          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
          <span>Processing...</span>
        </span>
      ) : (
        <>
          {icon && <span>{icon}</span>}
          <span>{children}</span>
        </>
      )}
    </button>
  );
}

export function Card({ children, className = '', title, subtitle, headerAction }) {
  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col ${className}`}>
      {(title || subtitle || headerAction) && (
        <div className="flex flex-wrap items-center justify-between border-b border-slate-100 shrink-0" style={{ padding: '20px', gap: '16px' }}>
          <div>
            {title && <h3 className="text-base font-bold text-slate-900">{title}</h3>}
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          {headerAction && <div>{headerAction}</div>}
        </div>
      )}
      <div className="flex-1" style={{ padding: '20px' }}>{children}</div>
    </div>
  );
}

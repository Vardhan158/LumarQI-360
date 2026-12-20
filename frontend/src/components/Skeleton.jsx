export function Skeleton({ className = '', style = {} }) {
  return (
    <div
      className={`animate-pulse bg-slate-200/80 rounded ${className}`}
      style={{ borderRadius: '6px', ...style }}
    />
  );
}

export function TableSkeleton({ rows = 5, cols = 8 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <tr key={rIdx} className="animate-pulse">
          {Array.from({ length: cols }).map((_, cIdx) => (
            <td key={cIdx} className="px-4 py-3.5">
              <div className="h-4 bg-slate-200/80 rounded w-3/4" style={{ borderRadius: '4px' }} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

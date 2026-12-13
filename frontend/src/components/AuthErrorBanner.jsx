export function AuthErrorBanner({ message, onDismiss }) {
  if (!message) return null;

  return (
    <div
      className="relative flex max-h-20 items-start gap-2 overflow-y-auto rounded-xl border border-red-200 bg-red-50 p-3 pr-20 text-xs text-red-700"
      role="alert"
      aria-live="assertive"
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="absolute right-2 top-2 rounded px-1.5 py-1 font-semibold text-red-800 hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-600"
        aria-label="Dismiss error message"
      >
        Dismiss
      </button>
    </div>
  );
}

import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((current) => current.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(({ type = 'info', message, duration }) => {
    if (!message) return;
    const trimmedMsg = String(message).trim();
    if (!trimmedMsg) return;

    const id = Math.random().toString(36).substring(2, 9);
    const defaultDuration = type === 'error' ? 8000 : 5000;
    const finalDuration = duration != null ? duration : defaultDuration;

    setToasts((current) => {
      // Prevent consecutive duplicate messages
      if (current.some((t) => t.message === trimmedMsg && t.type === type)) {
        return current;
      }
      return [...current, { id, type, message: trimmedMsg, duration: finalDuration, createdAt: Date.now() }];
    });
  }, []);

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

function ToastContainer({ toasts, onRemove }) {
  if (toasts.length === 0) return null;

  return (
    <div aria-live="polite" className="fixed top-20 right-4 sm:right-6 z-50 flex flex-col gap-3 max-w-md w-full pointer-events-none font-sans">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onRemove={onRemove} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onRemove }) {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    const intervalTime = 50;
    const decrement = (intervalTime / toast.duration) * 100;
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev <= 0) {
          clearInterval(timer);
          return 0;
        }
        return prev - decrement;
      });
    }, intervalTime);

    const dismissTimer = setTimeout(() => {
      onRemove(toast.id);
    }, toast.duration);

    return () => {
      clearInterval(timer);
      clearTimeout(dismissTimer);
    };
  }, [toast, onRemove]);

  const styles = {
    success: {
      bg: 'bg-white border-emerald-200 text-slate-900',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
      bar: 'bg-emerald-500',
    },
    error: {
      bg: 'bg-white border-rose-200 text-slate-900',
      icon: <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />,
      bar: 'bg-rose-500',
    },
    warning: {
      bg: 'bg-white border-amber-200 text-slate-900',
      icon: <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />,
      bar: 'bg-amber-500',
    },
    info: {
      bg: 'bg-white border-blue-200 text-slate-900',
      icon: <Info className="w-5 h-5 text-blue-600 shrink-0" />,
      bar: 'bg-blue-500',
    },
  };

  const currentStyle = styles[toast.type] || styles.info;

  return (
    <div className={`pointer-events-auto relative overflow-hidden rounded-2xl border ${currentStyle.bg} shadow-xl transition-all duration-300`}>
      <div className="p-4 flex items-start gap-3">
        {currentStyle.icon}
        <div className="flex-1 text-xs font-semibold leading-relaxed pr-6">
          {toast.message}
        </div>
        <button
          type="button"
          onClick={() => onRemove(toast.id)}
          className="absolute top-3 right-3 p-1 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
          aria-label="Close notification"
        >
          <X size={14} />
        </button>
      </div>
      <div className="w-full bg-slate-100 h-1">
        <div
          className={`h-full ${currentStyle.bar} transition-all duration-50`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

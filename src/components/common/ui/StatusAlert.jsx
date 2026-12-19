import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const VARIANT_STYLES = {
  success: {
    container: 'bg-emerald-50 border-emerald-200 text-[#006C49]',
    Icon: CheckCircle2,
  },
  error: {
    container: 'bg-rose-50 border-rose-200 text-rose-800',
    Icon: AlertCircle,
  },
  warning: {
    container: 'bg-amber-50 border-amber-200 text-amber-900',
    Icon: AlertTriangle,
  },
  info: {
    container: 'bg-indigo-50 border-indigo-200 text-indigo-900',
    Icon: Info,
  },
};

/**
 * Unified inline feedback banner for success, error, warning, and info messages.
 */
export function StatusAlert({
  variant = 'info',
  message,
  onDismiss,
  className = '',
  children,
}) {
  if (!message && !children) return null;
  const style = VARIANT_STYLES[variant] || VARIANT_STYLES.info;
  const Icon = style.Icon;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`px-4 py-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2.5 ${style.container} ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <Icon className="w-4 h-4 shrink-0" />
        <span className="leading-snug">{message || children}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="დახურვა"
          className="p-1 rounded-lg hover:bg-black/5 transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export default StatusAlert;

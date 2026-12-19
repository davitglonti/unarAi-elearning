import React, { useEffect, useState, useCallback } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { DIALOG_EVENTS } from './dialogService';

const TOAST_STYLES = {
  success: {
    box: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
  },
  warning: {
    box: 'bg-amber-50 border-amber-200 text-amber-900',
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
  },
  error: {
    box: 'bg-red-50 border-red-200 text-red-900',
    icon: XCircle,
    iconColor: 'text-red-600',
  },
  info: {
    box: 'bg-white border-[#E2E8F0] text-[#0B0719]',
    icon: Info,
    iconColor: 'text-[#7C3AED]',
  },
};

export function DialogHost() {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const handleToast = (event) => {
      const detail = event?.detail;
      if (!detail?.message) return;
      setToasts((prev) => [...prev.slice(-3), detail]);
      const delay = Math.max(2000, Number(detail.durationMs || 4000));
      setTimeout(() => dismissToast(detail.id), delay);
    };

    const handleConfirm = (event) => {
      const detail = event?.detail;
      if (!detail?.resolve) return;
      setConfirmState(detail);
    };

    window.addEventListener(DIALOG_EVENTS.TOAST_EVENT, handleToast);
    window.addEventListener(DIALOG_EVENTS.CONFIRM_EVENT, handleConfirm);
    return () => {
      window.removeEventListener(DIALOG_EVENTS.TOAST_EVENT, handleToast);
      window.removeEventListener(DIALOG_EVENTS.CONFIRM_EVENT, handleConfirm);
    };
  }, [dismissToast]);

  const closeConfirm = (result) => {
    if (confirmState?.resolve) {
      confirmState.resolve(result);
    }
    setConfirmState(null);
  };

  useEffect(() => {
    if (!confirmState) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeConfirm(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <>
      {/* Toast stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-[120] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
        >
          {toasts.map((toast) => {
            const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
            const Icon = style.icon;
            return (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto p-3.5 rounded-2xl border shadow-lg flex items-start gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-bottom-2 ${style.box}`}
              >
                <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${style.iconColor}`} />
                <span className="flex-1 leading-relaxed">{toast.message}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="დახურვა"
                  className="p-0.5 rounded-md opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation modal */}
      {confirmState && (
        <div
          className="fixed inset-0 z-[130] bg-[#0B0719]/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => closeConfirm(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="unarai-confirm-title"
            className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                confirmState.danger
                  ? 'bg-red-50 text-red-600 border border-red-200'
                  : 'bg-[#F4F4F6] text-[#7C3AED] border border-[#E2E8F0]'
              }`}>
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <h3 id="unarai-confirm-title" className="text-base font-bold text-[#0B0719]">
                  {confirmState.title}
                </h3>
                <p className="text-xs text-[#464555] leading-relaxed">
                  {confirmState.message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => closeConfirm(false)}
                className="px-4 py-2 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E9] text-[#0B0719] text-xs font-semibold transition-colors cursor-pointer"
              >
                {confirmState.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => closeConfirm(true)}
                className={`px-4 py-2 rounded-xl text-white text-xs font-bold transition-colors cursor-pointer shadow-sm ${
                  confirmState.danger
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#7C3AED] hover:bg-[#6D28D9]'
                }`}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default DialogHost;

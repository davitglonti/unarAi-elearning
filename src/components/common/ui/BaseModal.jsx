import React, { useEffect } from 'react';
import { X } from 'lucide-react';

/**
 * Shared accessible modal shell with Escape-to-close, body scroll lock,
 * backdrop click dismissal, and consistent UnarAi header/footer chrome.
 */
export function BaseModal({
  isOpen = true,
  onClose,
  title,
  subtitle,
  icon: Icon,
  maxWidth = 'max-w-2xl',
  zIndexClass = 'z-50',
  closeOnBackdrop = true,
  headerActions = null,
  footer = null,
  bodyClassName = 'p-5 overflow-y-auto flex-1',
  children,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className={`fixed inset-0 ${zIndexClass} bg-[#0B0719]/60 backdrop-blur-xs flex items-center justify-center p-4`}
      onClick={closeOnBackdrop && onClose ? onClose : undefined}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] bg-white rounded-3xl shadow-2xl border border-[#E2E8F0] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || onClose) && (
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              {Icon && (
                <div className="w-9 h-9 rounded-xl bg-violet-100 text-[#6C2BFF] flex items-center justify-center shrink-0">
                  <Icon className="w-4.5 h-4.5" />
                </div>
              )}
              <div className="min-w-0">
                {title && (
                  <h3 className="font-extrabold text-sm sm:text-base text-[#0B0719] truncate">
                    {title}
                  </h3>
                )}
                {subtitle && (
                  <p className="text-[11px] text-[#464555] truncate">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {headerActions}
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="დახურვა"
                  className="p-2 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E9] text-[#464555] hover:text-[#0B0719] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        <div className={bodyClassName}>{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#FAFAFB] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export default BaseModal;

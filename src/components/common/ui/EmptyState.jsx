import React from 'react';

/**
 * Consistent empty-state card with icon, title, description, and optional primary action.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
  children,
}) {
  return (
    <div
      className={`rounded-2xl bg-white border border-[#E2E8F0] p-8 sm:p-12 text-center flex flex-col items-center justify-center gap-3 ${className}`}
    >
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-violet-50 border border-violet-100 text-[#6C2BFF] flex items-center justify-center">
          <Icon className="w-6 h-6" />
        </div>
      )}
      {title && <h3 className="font-extrabold text-base text-[#0B0719]">{title}</h3>}
      {description && (
        <p className="text-xs sm:text-sm text-[#464555] max-w-md leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 px-5 py-2.5 rounded-xl bg-[#6C2BFF] hover:bg-[#5B21E6] text-white text-xs font-extrabold transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
      {children}
    </div>
  );
}

export default EmptyState;

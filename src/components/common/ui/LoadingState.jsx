import React from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Consistent centered loading indicator for pages, tabs, and modal panels.
 */
export function LoadingState({ label = 'იტვირთება...', compact = false, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center gap-2.5 ${
        compact ? 'py-8' : 'py-16'
      } ${className}`}
    >
      <Loader2 className="w-6 h-6 text-[#6C2BFF] animate-spin" />
      {label && <p className="text-xs font-semibold text-[#464555]">{label}</p>}
    </div>
  );
}

export default LoadingState;

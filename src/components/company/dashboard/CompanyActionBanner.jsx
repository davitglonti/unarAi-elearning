import React from 'react';
import { CheckCircle2, AlertCircle, Check, Copy, X } from 'lucide-react';

export default function CompanyActionBanner({
  actionBanner,
  copiedLink,
  onCopyInviteUrl,
  onDismiss,
}) {
  if (!actionBanner) return null;

  return (
    <div
      className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-semibold ${
        actionBanner.type === 'success'
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : 'bg-rose-50 border-rose-200 text-rose-800'
      }`}
    >
      <div className="flex items-center gap-2.5">
        {actionBanner.type === 'success' ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        ) : (
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
        )}
        <span>{actionBanner.text}</span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {actionBanner.inviteUrl && (
          <button
            type="button"
            onClick={() => onCopyInviteUrl(actionBanner.inviteUrl)}
            className="px-3 py-1.5 rounded-full bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'დაკოპირდა' : 'მოწვევის ბმულის კოპირება'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
          aria-label="დახურვა"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

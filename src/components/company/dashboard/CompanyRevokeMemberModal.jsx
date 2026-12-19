import React from 'react';
import { XCircle, RefreshCw, Trash2 } from 'lucide-react';

export default function CompanyRevokeMemberModal({
  revokeTarget,
  rowActionId,
  onClose,
  onConfirm,
}) {
  if (!revokeTarget) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 border border-[#E2E8F0] shadow-2xl space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <XCircle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-poppins font-bold text-lg text-unar-navy">
              თანამშრომლის წვდომის გაუქმება
            </h3>
            <p className="text-xs text-unar-gray leading-relaxed">
              დარწმუნებული ხართ, რომ გსურთ გააუქმოთ{' '}
              <strong className="text-unar-navy">{revokeTarget.email}</strong>-ის კორპორატიული წვდომა?
              {revokeTarget.status === 'Active'
                ? ' თანამშრომელი დაკარგავს წვდომას ორგანიზაციის კურსებზე და ადგილი გათავისუფლდება.'
                : ' გაგზავნილი მოწვევის ბმული გაუქმდება და ადგილი გათავისუფლდება.'}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={rowActionId === revokeTarget.id}
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-unar-navy text-xs font-bold transition-colors cursor-pointer"
          >
            გაუქმება
          </button>
          <button
            type="button"
            disabled={rowActionId === revokeTarget.id}
            onClick={onConfirm}
            className="px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {rowActionId === revokeTarget.id ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>მუშავდება...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>დადასტურება და გაუქმება</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

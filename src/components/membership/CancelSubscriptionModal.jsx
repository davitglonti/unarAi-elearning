import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default function CancelSubscriptionModal({ onClose, onConfirm, isCancelling }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-md bg-white rounded-[28px] p-8 shadow-2xl border border-[#E2E8F0] space-y-6">
        <div className="w-14 h-14 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" />
        </div>

        <div className="text-center space-y-2">
          <h3 className="font-poppins font-bold text-xl text-unar-navy">
            გააუქმოთ Pro გამოწერა?
          </h3>
          <p className="text-xs text-unar-gray leading-relaxed">
            გაუქმების შემთხვევაში დაკარგავთ შეუზღუდავ წვდომას 42+ კურსზე, პირდაპირ ონლაინ ჩართვებზე და სერტიფიკატებზე.
          </p>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-full text-xs font-bold bg-gray-100 text-unar-navy hover:bg-gray-200 transition-colors"
          >
            პაკეტის შენარჩუნება
          </button>
          <button
            onClick={onConfirm}
            disabled={isCancelling}
            className="flex-1 py-3 rounded-full text-xs font-bold bg-red-600 text-white hover:bg-red-700 shadow-sm transition-colors"
          >
            {isCancelling ? 'უქმდება...' : 'დიახ, გაუქმება'}
          </button>
        </div>
      </div>
    </div>
  );
}

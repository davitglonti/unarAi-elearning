import React from 'react';
import { CheckCircle2 } from 'lucide-react';

export default function CheckoutSuccessState({ subscriptionSuccess }) {
  return (
    <div className="py-8 text-center space-y-5 animate-in zoom-in-95">
      <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
        <CheckCircle2 className="w-10 h-10 animate-bounce" />
      </div>
      <div className="space-y-1">
        <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold uppercase tracking-wider">
          გადახდა დამოწმებულია ✓
        </span>
        <h3 className="font-poppins font-black text-2xl sm:text-3xl text-unar-navy">
          Pro All-Access გააქტიურებულია! 🎉
        </h3>
        <p className="text-unar-gray text-xs sm:text-sm max-w-md mx-auto pt-1">
          {subscriptionSuccess.message || 'გილოცავთ! თქვენ მიიღეთ ულიმიტო წვდომა ყველა კურსზე, ვიდეო ლექციაზე და ოფიციალურ სერტიფიკატებზე.'}
        </p>
        {subscriptionSuccess.referralBonusMessage && (
          <div className="mt-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#006C49] max-w-md mx-auto">
            {subscriptionSuccess.referralBonusMessage}
          </div>
        )}
      </div>

      {subscriptionSuccess.order && (
        <div className="p-4 bg-[#F4F4F6] rounded-2xl border border-[#E2E8F0] text-xs text-left max-w-md mx-auto space-y-2">
          <div className="flex justify-between text-unar-gray font-medium">
            <span>შეკვეთის # ID:</span>
            <span className="font-mono font-bold text-unar-navy">{subscriptionSuccess.order.id}</span>
          </div>
          <div className="flex justify-between text-unar-gray font-medium">
            <span>გადახდილი თანხა:</span>
            <span className="font-bold text-emerald-600">₾{subscriptionSuccess.order.totalAmount?.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-unar-gray font-medium">
            <span>სტატუსი:</span>
            <span className="font-bold text-emerald-600">გადახდილი და დადასტურებული</span>
          </div>
        </div>
      )}

      <div className="pt-2">
        <div className="inline-flex items-center gap-2 text-xs text-unar-teal font-semibold">
          <div className="w-4 h-4 border-2 border-unar-teal border-t-transparent rounded-full animate-spin" />
          <span>გადამისამართება სტუდენტის მართვის პანელზე...</span>
        </div>
      </div>
    </div>
  );
}

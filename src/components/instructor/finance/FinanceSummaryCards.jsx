import React from 'react';
import {
  DollarSign,
  Percent,
  Building,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Zap,
} from 'lucide-react';

export function FinanceSummaryCards({
  totalRevenue,
  instructorShare,
  platformFee,
  clearedInstructorShare,
  bufferedInstructorShare,
  earlyReleasedOrdersCount,
  refundedOrdersCount,
  referralShare,
  referralPlatformShare,
  payoutScheduleDays,
  minPayoutThreshold,
  refundBufferDays,
  subPoolShare,
  watchEarnings,
}) {
  return (
    <>
      {/* 4 Financial Breakdown Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        
        {/* Gross Revenue */}
        <div className="bg-white p-6 rounded-[24px] border border-[#E2E8F0] shadow-sm relative overflow-hidden">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-4">
            <DollarSign className="w-6 h-6" />
          </div>
          <p className="text-xs font-semibold text-unar-gray uppercase tracking-wider">საერთო გაყიდვები (100%)</p>
          <h3 className="font-poppins font-black text-2xl text-unar-navy mt-1">
            ₾{totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h3>
          <p className="text-[11px] text-purple-600 font-medium mt-1">
            კურსების გაყიდვების მთლიანი შემოსავალი
          </p>
        </div>

        {/* Instructor Share (80%) */}
        <div className="bg-gradient-to-br from-emerald-500 to-teal-600 p-6 rounded-[24px] text-white shadow-md shadow-emerald-500/20 relative overflow-hidden">
          <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-xs text-white flex items-center justify-center mb-4 border border-white/20">
            <Percent className="w-6 h-6" />
          </div>
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-white/80 uppercase tracking-wider">თქვენი წილი ({referralShare}%)</p>
            <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold">წმინდა წილი</span>
          </div>
          <h3 className="font-poppins font-black text-2xl sm:text-3xl text-white mt-1">
            ₾{instructorShare.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h3>
          <p className="text-[11px] text-emerald-100 font-medium mt-1">
            ინსტრუქტორის კუთვნილი თანხა (რეფერალური წილი)
          </p>
        </div>

        {/* Platform Share */}
        <div className="bg-white p-6 rounded-[24px] border border-[#E2E8F0] shadow-sm relative overflow-hidden">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <Building className="w-6 h-6" />
          </div>
          <p className="text-xs font-semibold text-unar-gray uppercase tracking-wider">პლატფორმის საკომისიო ({referralPlatformShare}%)</p>
          <h3 className="font-poppins font-black text-2xl text-unar-navy mt-1">
            ₾{platformFee.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h3>
          <p className="text-[11px] text-blue-600 font-medium mt-1">
            Bunny CDN, DRM დაცვა, სერვერები და ბანკი
          </p>
        </div>

        {/* Payout Schedule */}
        <div className="bg-white p-6 rounded-[24px] border border-[#E2E8F0] shadow-sm relative overflow-hidden">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
            <Calendar className="w-6 h-6" />
          </div>
          <p className="text-xs font-semibold text-unar-gray uppercase tracking-wider">ჩარიცხვის გრაფიკი</p>
          <h3 className="font-poppins font-black text-2xl text-amber-600 mt-1">
            {payoutScheduleDays} რიცხვი
          </h3>
          <p className="text-[11px] text-unar-gray font-medium mt-1">
            ყოველთვიურად • მინიმალური ზღვარი ₾{minPayoutThreshold}
          </p>
        </div>

      </div>

      {/* 14-Day Refund Protection Buffer & Early Release Panel */}
      <div className="bg-white rounded-[28px] p-6 sm:p-7 border border-[#E2E8F0] shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F4F4F6] text-unar-teal flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-poppins font-bold text-base sm:text-lg text-unar-navy">
                {refundBufferDays}-დღიანი უსაფრთხოების ბუფერი და ვადაზე ადრე გახსნილი ბალანსი
              </h4>
              <p className="text-xs text-unar-gray">
                სტუდენტის რეალური მოხმარების საფუძველზე განბლოკილი და ბუფერში მყოფი წილი ({referralShare}% ტარიფით)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold border border-slate-200">
              {refundBufferDays} დღე • 20% ზღვარი
            </span>
            {refundedOrdersCount > 0 && (
              <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] font-bold border border-rose-200">
                დაბრუნებული შეკვეთები: {refundedOrdersCount}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Cleared Balance */}
          <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-800">ხელმისაწვდომი (ბუფერი გახსნილია):</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>
            <p className="font-poppins font-black text-2xl text-emerald-700">
              ₾{clearedInstructorShare.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-[11px] text-emerald-700/80">
              დასრულებული ბუფერით ან ვადაზე ადრე გახსნილი შეკვეთებიდან
            </p>
          </div>

          {/* Buffered Balance */}
          <div className="p-5 rounded-2xl bg-amber-50/60 border border-amber-200/80 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-800">{refundBufferDays}-დღიან ბუფერში (მოლოდინში):</span>
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            </div>
            <p className="font-poppins font-black text-2xl text-amber-700">
              ₾{bufferedInstructorShare.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-[11px] text-amber-700/80">
              თანხა ავტომატურად გაიხსნება ვადის გასვლის ან 20%+ მოხმარების შემდეგ
            </p>
          </div>

          {/* Early Released Count */}
          <div className="p-5 rounded-2xl bg-indigo-50/60 border border-indigo-200/80 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-900">ვადაზე ადრე გათავისუფლებული შეკვეთები:</span>
              <Zap className="w-4 h-4 text-indigo-600 shrink-0" />
            </div>
            <div className="flex items-baseline gap-3">
              <p className="font-poppins font-black text-2xl text-indigo-700">
                {earlyReleasedOrdersCount}
              </p>
              <span className="text-[11px] font-semibold text-slate-500">
                (დაბრუნებული: {refundedOrdersCount})
              </span>
            </div>
            <p className="text-[11px] text-indigo-800/90 leading-snug">
              სტუდენტმა უკვე გაიარა ≥20%, ჩამოტვირთა მასალა ან ჩააბარა ტესტი — {refundBufferDays} დღის ლოდინი მოიხსნა!
            </p>
          </div>
        </div>
      </div>

      {/* Watch-Time Pro-Rata Subscription Pool Card */}
      {watchEarnings && (
        <div className="bg-gradient-to-r from-indigo-900 to-[#1e1b4b] rounded-[24px] p-6 sm:p-7 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6 border border-indigo-700/50">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 text-[10px] font-bold uppercase tracking-wider">
                User-Centric სააბონენტო განაწილება
              </span>
              <span className="text-xs text-amber-300 font-bold">
                ⭐ {subPoolShare}% ფონდი
              </span>
            </div>
            <h4 className="font-poppins font-bold text-lg text-white">
              სააბონენტო ყურების დრო და დამატებითი შემოსავალი
            </h4>
            <p className="text-xs text-indigo-200 leading-relaxed">
              გამომწერების მიერ თქვენი კურსების ყურების საერთო დროა <strong className="text-white">⏱️ {Number(watchEarnings?.totalInstructorWatchHours ?? watchEarnings?.TotalInstructorWatchHours ?? 0).toFixed(1)} სთ</strong> (პლატფორმის სააბონენტო აუზის <strong className="text-emerald-300">{Number(watchEarnings?.percentageOfPlatformPool ?? watchEarnings?.PercentageOfPlatformPool ?? 0).toFixed(1)}%</strong>).
            </p>
          </div>
          <div className="text-left md:text-right shrink-0 bg-white/10 p-4 rounded-2xl border border-white/10 backdrop-blur-xs">
            <span className="text-[11px] font-semibold text-indigo-200 uppercase tracking-wider block">სავარაუდო სააბონენტო შემოსავალი</span>
            <span className="font-poppins font-black text-2xl text-emerald-300">
              ₾{Number(watchEarnings?.estimatedSubscriptionEarnings ?? watchEarnings?.EstimatedSubscriptionEarnings ?? 0).toFixed(2)}
            </span>
            <span className="block text-[10px] text-indigo-300 mt-0.5">ჩაირიცხება ყოველთვიურ ფონდთან ერთად</span>
          </div>
        </div>
      )}
    </>
  );
}

export default FinanceSummaryCards;

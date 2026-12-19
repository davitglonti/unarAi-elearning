import React from 'react';
import {
  ShieldCheck,
  BookOpen,
  Sparkles,
  Bot,
  CreditCard,
  Check,
  ArrowRight,
  Download,
} from 'lucide-react';

export default function ActiveSubscriptionView({
  currentUser,
  formattedExpiryDate,
  aiSection,
  aiCurrency,
  aiMonthlyAddon,
  aiAnnualMonthlyAddon,
  aiStandalonePlan,
  annualBilling,
  setActivePage,
  handleSelectPlan,
  setShowCancelModal,
  setViewOtherPlans,
}) {
  return (
    <div className="space-y-10 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-4 border-b border-[#E2E8F0]">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            გამოწერა და გადახდების ცენტრი
          </div>
          <h1 className="font-poppins font-bold text-3xl sm:text-4xl text-unar-navy">
            წევრობა და გადახდები
          </h1>
          <p className="font-poppins text-unar-gray text-base">
            მართეთ თქვენი აქტიური Pro სრული წვდომის პაკეტი, გადახდის მეთოდები და ინვოისები.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setActivePage('dashboard');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-6 py-3.5 rounded-full font-bold text-sm bg-unar-teal text-white hover:bg-unar-teal-dark shadow-md flex items-center gap-2"
          >
            <BookOpen className="w-4 h-4" />
            <span>ჩემი სწავლება</span>
          </button>
        </div>
      </div>

      {/* Active Subscription Hero Card */}
      <div className="bg-gradient-to-r from-unar-navy via-[#252b4a] to-unar-teal rounded-[32px] p-8 sm:p-10 text-white shadow-2xl relative overflow-hidden">
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left side details */}
          <div className="lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="px-3.5 py-1 rounded-full bg-amber-400 text-unar-navy font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow">
                <Sparkles className="w-3.5 h-3.5 fill-unar-navy" />
                აქტიური პაკეტი
              </span>
              {currentUser?.hasAiSubscription && (
                <span className="px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 font-bold text-xs inline-flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5" />
                  AI ასისტენტი აქტიურია
                </span>
              )}
              <span className="text-white/80 text-xs font-medium">
                განახლდება: {formattedExpiryDate}
              </span>
            </div>

            <h2 className="font-poppins font-bold text-3xl sm:text-4xl text-white">
              სტუდენტური Pro სრული წვდომის პაკეტი
            </h2>

            <p className="text-white/85 text-sm sm:text-base max-w-2xl leading-relaxed">
              თქვენ გაქვთ სრული, შეუზღუდავი წვდომა 42+ კურსზე, ვიდეო ლექციებზე, პროექტების საწყის ფაილებზე და ვერიფიცირებულ სერტიფიკატებზე.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3">
              <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15">
                <p className="text-xs text-white/70">მიმდინარე ფასი</p>
                <p className="font-poppins font-bold text-xl text-white">₾49.00 / თვეში</p>
              </div>

              <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15">
                <p className="text-xs text-white/70">გადახდის მეთოდი</p>
                <p className="font-poppins font-bold text-base text-white flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-unar-cyan" />
                  <span>•••• 4242</span>
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15">
                <p className="text-xs text-white/70">კურსების სტატუსი</p>
                <p className="font-poppins font-bold text-base text-emerald-300 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  <span>100% გახსნილია</span>
                </p>
              </div>
            </div>
          </div>

          {/* Right side quick actions */}
          <div className="lg:col-span-4 flex flex-col gap-3 sm:items-end">
            <button
              onClick={() => {
                setActivePage('dashboard');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="w-full sm:w-auto px-8 py-4 rounded-full font-bold text-sm bg-white text-unar-navy hover:bg-gray-100 transition-all shadow-lg flex items-center justify-center gap-2 group"
            >
              <span>გახსნილი კურსების ნახვა</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>

            {!currentUser?.hasAiSubscription && aiSection?.isEnabled !== false && (
              <button
                onClick={() => handleSelectPlan(aiStandalonePlan)}
                className="w-full sm:w-auto px-6 py-3 rounded-full font-bold text-xs bg-amber-400 hover:bg-amber-300 text-unar-navy transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                <span>
                  AI-ს დამატება (+{aiCurrency}
                  {annualBilling ? aiAnnualMonthlyAddon : aiMonthlyAddon}/თვე)
                </span>
              </button>
            )}

            <button
              onClick={() => setShowCancelModal(true)}
              className="w-full sm:w-auto px-6 py-2.5 rounded-full text-xs font-semibold text-white/70 hover:text-red-300 hover:bg-white/10 transition-colors"
            >
              გამოწერის გაუქმება
            </button>
          </div>
        </div>

        {/* Ambient visual background glow */}
        <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-unar-teal/30 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Invoices and Billing History */}
      <div className="bg-white rounded-[28px] border border-[#E2E8F0] p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-poppins font-bold text-xl text-unar-navy">გადახდების ისტორია და ინვოისები</h3>
            <p className="text-xs text-unar-gray">ჩამოტვირთეთ ქვითრები და ნახეთ ტრანზაქციების სტატუსი.</p>
          </div>
          <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
            ანგარიში აქტიურია
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-unar-gray">
            <thead className="bg-[#F4F4F6] text-xs font-semibold uppercase text-unar-navy">
              <tr>
                <th className="px-6 py-3.5">ინვოისი</th>
                <th className="px-6 py-3.5">გადახდის თარიღი</th>
                <th className="px-6 py-3.5">პაკეტის აღწერა</th>
                <th className="px-6 py-3.5">თანხა</th>
                <th className="px-6 py-3.5">სტატუსი</th>
                <th className="px-6 py-3.5 text-right">ქვითარი</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              <tr className="hover:bg-[#F4F4F6]/50">
                <td className="px-6 py-4 font-semibold text-unar-navy">#INV-2026-0941</td>
                <td className="px-6 py-4 text-xs">დღეს</td>
                <td className="px-6 py-4 text-xs font-medium text-unar-navy">სტუდენტური Pro სრული წვდომის წევრობა</td>
                <td className="px-6 py-4 font-bold text-unar-navy">₾49.00</td>
                <td className="px-6 py-4">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                    გადახდილია
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <button className="text-xs font-semibold text-unar-teal hover:underline flex items-center gap-1 ml-auto">
                    <Download className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Switch to Enterprise or Compare Plans Banner */}
      <div className="p-6 rounded-[24px] bg-slate-100/80 border border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-left">
          <h4 className="font-poppins font-bold text-base text-unar-navy">გჭირდებათ გუნდური ან კამპუსის პაკეტი?</h4>
          <p className="text-xs text-unar-gray">
            გადადით ორგანიზაციულ პაკეტზე შეუზღუდავი სტუდენტური ადგილების, LMS ინტეგრაციისა და SLA მხარდაჭერისთვის.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => {
              setActivePage('corporate-inquiry');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-5 py-2.5 rounded-full text-xs font-bold bg-unar-navy text-white hover:bg-slate-800 shadow-md flex items-center gap-1.5 transition-all"
          >
            <span>კორპორატიული შეთავაზების მიღება</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setViewOtherPlans(true)}
            className="px-4 py-2.5 rounded-full text-xs font-bold bg-white text-unar-navy border border-gray-300 hover:bg-[#F4F4F6] shadow-sm"
          >
            სხვა პაკეტების შედარება
          </button>
        </div>
      </div>
    </div>
  );
}

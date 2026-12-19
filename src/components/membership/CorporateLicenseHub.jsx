import React from 'react';
import { ShieldCheck, Bot, BookOpen, Sparkles, ArrowRight } from 'lucide-react';

export default function CorporateLicenseHub({
  currentUser,
  aiSection,
  aiStandalonePlan,
  setActivePage,
  handleSelectPlan,
  setViewOtherPlans,
}) {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="bg-gradient-to-r from-unar-navy via-[#252b4a] to-indigo-700 rounded-[32px] p-6 sm:p-12 text-white shadow-2xl relative overflow-hidden">
        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-indigo-400/20 text-indigo-100 border border-indigo-300/30 text-xs font-black uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-unar-teal shrink-0" />
              <span>კორპორატიული B2B ლიცენზია აქტიურია</span>
            </div>
            {currentUser?.hasAiSubscription && (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-400/20 text-emerald-100 border border-emerald-300/40 text-xs font-bold">
                <Bot className="w-3.5 h-3.5" />
                <span>AI სტუდია აქტიურია</span>
              </div>
            )}
          </div>
          <h1 className="font-poppins font-bold text-2xl sm:text-4xl text-white leading-tight">
            თქვენი სასწავლო გამოწერა გააქტიურებულია კომპანიის მიერ
          </h1>
          <p className="text-white/85 text-sm sm:text-base leading-relaxed">
            ორგანიზაციამ <strong className="text-white">{currentUser.activeOrganizationName || 'თქვენი კომპანია'}</strong> მოგანიჭათ კორპორატიული სასწავლო ადგილი. დამატებითი ინდივიდუალური კურს-გამოწერის შეძენა საჭირო არ არის.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => {
                setActivePage('dashboard');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-6 py-3.5 rounded-full font-bold text-sm bg-unar-teal text-white hover:bg-unar-teal-dark shadow-md flex items-center gap-2 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>ჩემი სწავლება</span>
            </button>
            {!currentUser?.hasAiSubscription && aiSection?.isEnabled !== false && (
              <button
                type="button"
                onClick={() => handleSelectPlan(aiStandalonePlan)}
                className="px-6 py-3.5 rounded-full font-extrabold text-sm bg-amber-400 hover:bg-amber-300 text-unar-navy shadow-lg flex items-center gap-2 cursor-pointer transition-all"
              >
                <Bot className="w-4 h-4 shrink-0" />
                <span>AI სტუდიის ცალკე შეძენა ({aiStandalonePlan.price}/თვე)</span>
              </button>
            )}
            <button
              onClick={() => setViewOtherPlans(true)}
              className="px-5 py-3.5 rounded-full font-semibold text-xs bg-white/10 text-white hover:bg-white/20 border border-white/20 transition-all cursor-pointer"
            >
              ინდივიდუალური ტარიფების ნახვა
            </button>
          </div>
        </div>
      </div>

      {!currentUser?.hasAiSubscription && aiSection?.isEnabled !== false && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#7C3AED]/25 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F4F6] text-[#7C3AED] text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Add-on კორპორატიული წევრებისთვის</span>
            </span>
            <h2 className="font-poppins font-bold text-xl sm:text-2xl text-[#0B0719]">
              გაააქტიურე პერსონალური AI მენტორი ცალკე
            </h2>
            <p className="text-xs sm:text-sm text-[#464555] leading-relaxed">
              თუ კომპანიის B2B პაკეტში AI ფუნქციები არ შედის, შეგიძლია ცალკე გაიაქტიურო სასწავლო სტუდია: ვიდეოს ანალიზი, ქეშირებული კონსპექტები, პროექტზე მორგებული დავალებები და 24/7 AI მენტორის ჩატი.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end gap-3 shrink-0">
            <div className="flex items-baseline gap-1.5">
              <span className="font-poppins font-black text-3xl text-[#0B0719]">{aiStandalonePlan.price}</span>
              <span className="text-xs text-[#464555] font-medium">/ თვეში</span>
            </div>
            <button
              type="button"
              onClick={() => handleSelectPlan(aiStandalonePlan)}
              className="px-6 py-3 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] hover:brightness-110 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-md cursor-pointer transition-all whitespace-nowrap"
            >
              <Bot className="w-4 h-4 shrink-0" />
              <span>AI პაკეტის გააქტიურება</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

import React from 'react';
import { Star, Bot, Check, ArrowRight, Sparkles, ShieldCheck } from 'lucide-react';

export default function PricingPlansSection({
  headerContent,
  viewOtherPlans,
  setViewOtherPlans,
  annualBilling,
  setAnnualBilling,
  plans,
  proAiPlan,
  proWithAi,
  setProWithAi,
  aiSection,
  aiStandalonePlan,
  currentUser,
  handleSelectPlan,
}) {
  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-3">
        {viewOtherPlans && (
          <button
            onClick={() => setViewOtherPlans(false)}
            className="mb-2 text-xs font-bold text-unar-teal hover:underline flex items-center gap-1 mx-auto"
          >
            ← ჩემი გამოწერის მართვაზე დაბრუნება
          </button>
        )}

        <span className="px-4 py-1.5 rounded-full bg-unar-teal-light text-unar-teal font-semibold text-xs tracking-wider uppercase">
          {headerContent.badgeText || 'შეუზღუდავი სწავლების პაკეტი'}
        </span>
        <h1 className="font-poppins font-bold text-3xl sm:text-5xl text-unar-navy leading-tight">
          {headerContent.title || 'მარტივი, სრული წვდომის წევრობა'}
        </h1>
        <p className="text-unar-gray text-base sm:text-lg">
          {headerContent.subtitle || 'გამოიწერეთ ერთხელ და გახსენით ყველა კურსი, ვიდეო გაკვეთილი და სერტიფიკატი მთელ UnarAi პლატფორმაზე.'}
        </p>

        {/* Billing Switch (1-to-1 Stitch Pill Switcher) */}
        <div className="mt-4 inline-flex flex-wrap sm:flex-nowrap justify-center items-center gap-1.5 sm:gap-2 p-1.5 max-w-full bg-white rounded-2xl sm:rounded-full shadow-sm border border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setAnnualBilling(false)}
            className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-[13px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
              !annualBilling ? 'bg-[#6D28D9] text-white shadow-sm' : 'text-[#464555]'
            }`}
          >
            {headerContent.monthlyBillingText || 'თვიური'}
          </button>
          <button
            type="button"
            onClick={() => setAnnualBilling(true)}
            className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-[13px] font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              annualBilling ? 'bg-[#6D28D9] text-white shadow-sm' : 'text-[#464555]'
            }`}
          >
            <span>{headerContent.annualBillingText || 'წლიური'}</span>
            {headerContent.discountBadge && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#006C49] text-white font-bold whitespace-nowrap">
                {headerContent.discountBadge}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch mb-20">
        {plans.map((plan, index) => {
          const isProCard = plan.planId?.toLowerCase() === 'pro';
          const canToggleAi = isProCard && Boolean(proAiPlan) && aiSection?.isEnabled !== false;
          const activeProAi = canToggleAi && proWithAi;
          const effectivePlan = activeProAi ? proAiPlan : plan;
          const proMonthlyDelta = canToggleAi
            ? Math.max(
                0,
                annualBilling
                  ? Number(proAiPlan.annualMonthlyPrice ?? proAiPlan.monthlyPrice ?? 0) -
                      Number(plan.annualMonthlyPrice ?? plan.monthlyPrice ?? 0)
                  : Number(proAiPlan.monthlyPrice ?? 0) - Number(plan.monthlyPrice ?? 0)
              )
            : 0;

          return (
            <div
              key={index}
              className={`bg-white rounded-3xl p-8 flex flex-col justify-between transition-all duration-300 relative ${
                effectivePlan.isPopular || plan.isPopular
                  ? 'shadow-xl ring-2 ring-[#6D28D9] z-10'
                  : 'border border-[#E2E8F0] shadow-sm hover:shadow-lg'
              }`}
            >
              {(effectivePlan.isPopular || plan.isPopular) && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-[#0B0719] text-white text-[11px] sm:text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-wider shadow-md flex items-center gap-1.5 whitespace-nowrap">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                  <span>{activeProAi ? 'Pro + AI კომბო' : 'ყველაზე პოპულარული'}</span>
                </div>
              )}

              <div className="space-y-6">
                <div>
                  <h3 className="font-poppins font-bold text-xl text-unar-navy mb-2">
                    {activeProAi ? proAiPlan.name : plan.name}
                  </h3>
                  <p className="text-unar-gray text-xs leading-relaxed">
                    {activeProAi ? proAiPlan.desc : plan.desc}
                  </p>
                </div>

                <div className="border-t border-b border-[#E2E8F0] py-5 space-y-3">
                  {plan.isCorporate ? (
                    <div className="py-1">
                      <span className="font-poppins font-black text-3xl sm:text-4xl text-unar-navy tracking-tight block">
                        მოთხოვნით
                      </span>
                      <span className="text-zinc-500 text-xs font-semibold mt-1 inline-flex items-center gap-1">
                        ინდივიდუალური ტარიფი • გუნდზე მორგებული
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="font-poppins font-black text-4xl sm:text-5xl text-unar-navy transition-all">
                          {effectivePlan.price}
                        </span>
                        <span className="text-unar-gray text-xs font-medium">{effectivePlan.period}</span>
                      </div>

                      {canToggleAi && (
                        <button
                          type="button"
                          onClick={() => setProWithAi((prev) => !prev)}
                          aria-pressed={proWithAi}
                          className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs font-bold transition-all flex items-center justify-between gap-2 cursor-pointer ${
                            proWithAi
                              ? 'bg-[#0B0719] text-white border-[#0B0719] shadow-md'
                              : 'bg-[#F4F4F6]/80 hover:bg-[#EEEEF2] text-[#0B0719] border-zinc-200'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <Bot className={`w-4 h-4 ${proWithAi ? 'text-violet-300' : 'text-[#6C2BFF]'}`} />
                            <span>AI სტუდიით</span>
                            {proMonthlyDelta > 0 && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                  proWithAi
                                    ? 'bg-white/15 text-white'
                                    : 'bg-white text-[#6C2BFF] border border-zinc-200'
                                }`}
                              >
                                +{plan.currency || '₾'}{proMonthlyDelta}/თვე
                              </span>
                            )}
                          </span>
                          <span
                            className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                              proWithAi ? 'bg-[#6C2BFF] justify-end' : 'bg-zinc-300 justify-start'
                            }`}
                          >
                            <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                          </span>
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Features list */}
                <div className="space-y-3">
                  <p className="font-poppins font-semibold text-xs text-unar-navy uppercase tracking-wider">
                    პაკეტში შედის:
                  </p>
                  <ul className="space-y-3">
                    {effectivePlan.features.map((feature, fIdx) => (
                      <li key={fIdx} className="flex items-start gap-3 text-xs text-unar-gray">
                        <Check className="w-4 h-4 text-unar-mint shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-8">
                <button
                  onClick={() => handleSelectPlan(effectivePlan)}
                  className={`w-full px-5 py-3.5 sm:py-4 rounded-full font-bold text-xs sm:text-sm leading-snug text-center transition-all duration-200 flex items-center justify-center gap-2 group cursor-pointer ${effectivePlan.buttonStyle}`}
                >
                  <span>{effectivePlan.buttonText}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Standalone AI Add-on Banner (useful for B2B or individual-course learners) */}
      {!currentUser?.hasAiSubscription && aiSection?.isEnabled !== false && (
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-[#F4F4F6] via-white to-[#F4F4F6] border border-[#7C3AED]/25 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F4F6] text-[#7C3AED] text-[11px] font-bold uppercase tracking-wider">
              <Bot className="w-3.5 h-3.5" />
              <span>დამოუკიდებელი AI პაკეტი (Add-on)</span>
            </span>
            <h3 className="font-poppins font-bold text-xl text-[#0B0719]">
              გაააქტიურე მხოლოდ AI სასწავლო სტუდია
            </h3>
            <p className="text-xs sm:text-sm text-[#464555] leading-relaxed">
              კორპორატიული ან ცალკეული კურსების მფლობელებისთვის: იხსნება მხოლოდ AI სტუდია (ვიდეო-ანალიზი, კონსპექტი, პერსონალური დავალებები და მენტორის ჩატი) სრული კატალოგის ყიდვის გარეშე.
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
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>AI პაკეტის ყიდვა</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      )}

      {headerContent.guaranteeText && (
        <div className="text-center text-xs text-unar-gray flex items-center justify-center gap-2 mt-2 mb-8">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{headerContent.guaranteeText}</span>
        </div>
      )}
    </div>
  );
}

import React from 'react';
import { Sparkles, CheckCircle, Briefcase } from 'lucide-react';

export function LandingPricingDuoSection({
  proPricing,
  onNavigateMembership,
  onNavigateCorporate,
}) {
  return (
    <section className="w-full py-16 lg:py-20 bg-[#F4F4F6]" id="pricing">
      <div className="max-w-[1640px] mx-auto px-6 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Clean Premium Pro Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-[#6C2BFF] shadow-lg flex flex-col justify-between gap-6 relative overflow-hidden">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F4F6] text-[#6C2BFF] text-[11px] font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  UnarAi Pro
                </span>
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#00C896]/15 text-[#006C49] border border-[#00C896]/35 text-[11px] font-extrabold">
                  ყველაზე პოპულარული
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B0719] leading-tight">
                სრული წვდომა ყველა კურსსა და AI სტუდიაზე
              </h2>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl font-extrabold text-[#6C2BFF]">
                  {proPricing.formattedStarting}
                </span>
                <span className="text-sm text-[#464555]">/ თვეში</span>
              </div>
            </div>

            <div className="space-y-2.5 text-sm text-[#0B0719]">
              {[
                'კატალოგის ყველა პრემიუმ კურსი, ბილიკი და სერტიფიკატი',
                '24/7 AI მენტორი, კონსპექტები და ფლეშბარათები',
                'გამოწერის გაუქმება ნებისმიერ დროს 1 კლიკით',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#00C896] shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onNavigateMembership}
                className="w-full py-3.5 rounded-xl bg-[#6C2BFF] hover:bg-[#5B1DF0] text-white text-[13px] font-bold shadow-md transition-colors cursor-pointer"
              >
                UnarAi Pro პაკეტების ნახვა →
              </button>
            </div>
          </div>

          {/* B2B Corporate Card */}
          <div className="bg-[#0B0719] text-white rounded-3xl p-6 sm:p-8 border border-white/10 shadow-xl flex flex-col justify-between gap-6 relative overflow-hidden" id="b2b">
            <div className="absolute -top-20 -right-20 w-64 h-64 bg-[#6C2BFF]/20 rounded-full blur-3xl pointer-events-none" />
            <div className="space-y-3 relative z-10">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
                <Briefcase className="w-3.5 h-3.5" />
                UnarAi Business (B2B)
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                გააძლიერე შენი გუნდი კორპორატიული ლიცენზიებით
              </h2>
              <p className="text-sm text-zinc-300 leading-relaxed">
                ცენტრალიზებული სასწავლო სივრცე კომპანიებისთვის — ადგილების მართვა, HR პროგრეს-რეპორტები და ინვოისით ანგარიშსწორება.
              </p>
            </div>

            <div className="space-y-2.5 text-sm text-zinc-100 relative z-10">
              {[
                'მოქნილი Seats და გუნდის წევრების როტაცია',
                'HR ანალიტიკა და დასრულების სტატისტიკა',
                'ინდივიდუალური B2B პირობები და დემო',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2.5">
                  <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            <div className="pt-2 relative z-10 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onNavigateCorporate}
                className="flex-1 py-3.5 px-5 rounded-xl bg-white hover:bg-zinc-100 text-[#0B0719] text-[13px] font-bold shadow-md transition-colors cursor-pointer"
              >
                მოითხოვე B2B შეთავაზება
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

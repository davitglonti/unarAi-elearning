import React from 'react';
import { Mic, FileText, ShieldCheck, Briefcase, ArrowRight, Sparkles } from 'lucide-react';

const STEPS = [
  {
    icon: Mic,
    title: 'ცოცხალი AI ხმოვანი გასაუბრება',
    desc: '5–10 წუთიანი ტექნიკური დიალოგი ქართულად ან ინგლისურად — კურსის მასალასა და შენს პრაქტიკულ გამოცდილებაზე.',
  },
  {
    icon: ShieldCheck,
    title: 'Readiness Scorecard & UnarPass',
    desc: '0–100 ობიექტური შეფასება 3 კრიტერიუმით, სუსტი თემების გაკვეთილებზე მიბმა და დამსაქმებლისთვის ვერიფიცირებული ბმული.',
  },
  {
    icon: FileText,
    title: 'AI CV ანალიზი & ვაკანსიები',
    desc: 'ატვირთე PDF CV — AI ავტომატურად ამოიკითხავს უნარებს, შეუსაბამებს პარტნიორი კომპანიების ვაკანსიებს და დაგეხმარება დასაქმებაში.',
  },
];

export default function LandingUnarHireSection({ isLoggedIn, onOpenHire, onOpenAuth }) {
  return (
    <section
      id="unarhire-showcase"
      className="w-full py-16 lg:py-24 bg-[#0B0719] text-white relative overflow-hidden"
    >
      <div className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-violet-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-1/4 w-96 h-96 rounded-full bg-emerald-500/15 blur-3xl" />

      <div className="relative max-w-[1640px] mx-auto px-6 lg:px-12 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-200 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-violet-300" />
              UnarHire · კარიერული AI სტუდია
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
              სწავლიდან რეალურ დასაქმებამდე —{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-300 via-fuchsia-300 to-emerald-300">
                UnarHire AI ინტერვიუთი
              </span>
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              დაასრულე კურსი, ატვირთე შენი CV, გაიარე ცოცხალი ხმოვანი ტექნიკური გასაუბრება AI ინტერვიუერთან და მიიღე ვერიფიცირებული UnarPass პროფილი პარტნიორი კომპანიებისთვის.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={isLoggedIn ? onOpenHire : onOpenAuth}
              className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold text-sm flex items-center gap-2 shadow-xl shadow-violet-900/40 transition cursor-pointer"
            >
              <Briefcase className="w-4 h-4" />
              {isLoggedIn ? 'გახსენი UnarHire სტუდია' : 'შექმენი UnarPass უფასოდ'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="rounded-3xl bg-white/[0.04] border border-white/10 p-6 space-y-3 hover:border-violet-400/40 transition"
              >
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-2xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-violet-300" />
                  </div>
                  <span className="text-xs font-mono font-bold text-white/35">0{idx + 1}</span>
                </div>
                <h3 className="text-lg font-extrabold text-white">{step.title}</h3>
                <p className="text-sm text-slate-300/90 leading-relaxed">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

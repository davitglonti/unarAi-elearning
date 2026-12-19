import React, { useState } from 'react';
import { UnarFox } from '../UnarFox';

export function LandingFinalCtaSection({
  effectiveUser,
  isLoggedIn,
  isInstructor,
  isAdmin,
  hasPro,
  hasB2B,
  isPremiumStudent,
  openAuthModal,
  setActivePage,
  onOpenCourses,
}) {
  const [emailInput, setEmailInput] = useState('');

  return (
    <section className="w-full py-16 lg:py-24 bg-white border-t border-[#E2E8F0]/70">
      <div className="max-w-[1640px] mx-auto px-6 lg:px-12">
        {!isLoggedIn ? (
          <div className="bg-[#0B0719] text-white rounded-3xl p-10 lg:p-16 shadow-2xl border border-white/10 relative overflow-hidden text-center flex flex-col items-center gap-6">
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[260px] bg-[#6C2BFF]/20 rounded-full blur-3xl pointer-events-none" />
            <UnarFox
              variant="welcome"
              size={136}
              className="relative z-10 max-sm:!w-[96px] max-sm:!h-[96px]"
            />
            <span className="relative z-10 px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] text-emerald-300 uppercase tracking-wider font-semibold">
              კარიერული წინსვლა იწყება აქ
            </span>
            <h2 className="relative z-10 text-3xl sm:text-5xl font-bold text-white max-w-3xl leading-tight">
              მზად ხარ დაიწყო შენი კარიერული ტრანსფორმაცია?
            </h2>
            <p className="relative z-10 text-base sm:text-lg text-zinc-300 max-w-2xl">
              გაიარე რეგისტრაცია 30 წამში და გამოსცადე UnarAi-ს პრაქტიკული კურსები და AI სასწავლო სტუდია.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                openAuthModal('register');
              }}
              className="relative z-10 w-full max-w-md bg-white rounded-xl p-1.5 shadow-lg flex flex-col sm:flex-row items-center gap-2 mt-2"
            >
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="შეიყვანე ელ-ფოსტის მისამართი..."
                className="w-full px-4 py-3 bg-transparent border-0 outline-none text-sm text-[#0B0719] placeholder:text-[#777587]"
              />
              <button
                type="submit"
                className="w-full sm:w-auto px-6 py-3 rounded-lg bg-[#6C2BFF] text-white text-[13px] font-semibold hover:bg-[#5B1DF0] whitespace-nowrap transition-colors shadow-sm cursor-pointer"
              >
                რეგისტრაცია
              </button>
            </form>
            <span className="relative z-10 text-xs text-zinc-400">
              ✓ უფასო შესავალი გაკვეთილები • საბანკო ბარათი არ არის საჭირო
            </span>
          </div>
        ) : (
          <div className="bg-[#0B0719] text-white rounded-3xl p-10 lg:p-16 shadow-2xl border border-white/10 relative overflow-hidden text-center flex flex-col items-center gap-6">
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[260px] bg-[#6C2BFF]/20 rounded-full blur-3xl pointer-events-none" />
            <span className="relative z-10 px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] text-emerald-300 uppercase tracking-wider font-semibold">
              {isInstructor
                ? 'ლექტორის სამუშაო სივრცე'
                : isAdmin
                ? 'ადმინისტრატორის პანელი'
                : hasB2B
                ? `${effectiveUser.activeOrganizationName || 'B2B'} • კორპორატიული წვდომა`
                : hasPro
                ? 'UnarAi Pro • აქტიური გამოწერა'
                : 'გახსენი ყველა პრემიუმ კურსი და AI სტუდია შეუზღუდავად'}
            </span>
            <h2 className="relative z-10 text-3xl sm:text-5xl font-bold text-white max-w-3xl leading-tight">
              {isInstructor
                ? 'მართეთ თქვენი კურსები და სტუდენტების პროგრესი'
                : isAdmin
                ? 'მართეთ პლატფორმა და ანალიტიკა ერთ სივრცეში'
                : isPremiumStudent
                ? 'განაგრძე სწავლა — ყველა კურსი უკვე გახსნილია'
                : 'გადადი Pro წვდომაზე და აიღე სერტიფიკატები'}
            </h2>
            <p className="relative z-10 text-base sm:text-lg text-zinc-300 max-w-2xl">
              {isInstructor
                ? 'შექმენით ახალი ლექციები, ატვირთეთ ვიდეოები და უპასუხეთ სტუდენტების კითხვებს სტუდიიდან.'
                : isAdmin
                ? 'გამოაქვეყნეთ კურსები, აკონტროლეთ B2B ორგანიზაციები და პლატფორმის ფინანსები.'
                : isPremiumStudent
                ? 'გადადი შენს კაბინეტში დაწყებული ლექციების გასაგრძელებლად ან შეარჩიე ახალი კურსი კატალოგიდან.'
                : 'მიიღე შეუზღუდავი წვდომა ყველა პრაქტიკულ კურსზე, AI სასწავლო ასისტენტზე და სერტიფიკატებზე.'}
            </p>
            <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  setActivePage(
                    isInstructor ? 'instructor-dashboard' : isAdmin ? 'admin-dashboard' : 'dashboard'
                  )
                }
                className="px-7 py-3.5 rounded-xl bg-white text-[#0B0719] hover:bg-zinc-100 text-[13px] font-bold shadow-lg transition-colors cursor-pointer"
              >
                {isInstructor
                  ? 'ლექტორის სტუდია'
                  : isAdmin
                  ? 'ადმინ-პანელი'
                  : 'ჩემს სწავლაზე გადასვლა'}
              </button>
              {!isPremiumStudent && !isInstructor && !isAdmin ? (
                <button
                  type="button"
                  onClick={() => setActivePage('membership')}
                  className="px-7 py-3.5 rounded-xl bg-[#6C2BFF] hover:bg-[#5B1DF0] text-white text-[13px] font-bold shadow-lg transition-colors cursor-pointer"
                >
                  Pro პაკეტზე გადასვლა
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenCourses}
                  className="px-7 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-[13px] font-bold transition-colors cursor-pointer"
                >
                  კურსების კატალოგი
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

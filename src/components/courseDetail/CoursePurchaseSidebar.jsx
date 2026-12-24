import React from 'react';
import {
  Play, CheckCircle, Clock, BookOpen, Award, ShieldCheck,
  ArrowRight, Sparkles, ArrowLeft, Edit3, Zap,
} from 'lucide-react';
import { UnarFox } from '../UnarFox';
import { formatGelPrice } from './courseDetailHelpers';

export default function CoursePurchaseSidebar({
  courseData,
  previewThumbnail,
  onHeroVideoClick,
  isAuthor,
  isAdmin,
  isEnrolled,
  isSubscribed,
  hasOrgAccess,
  isStartedInMyCourses,
  startingCourse,
  enrollError,
  onStartClassroom,
  currentUser,
  numericPrice,
  numericOldPrice,
  discountPct,
  onBuyNow,
  proPricing,
  totalLessonsCount,
  formattedDuration,
  setActivePage,
}) {
  return (
    <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E4E4E7] shadow-[0_20px_50px_-15px_rgba(11,7,25,0.10)] space-y-5">
        {/* Desktop Video Preview Thumbnail */}
        <div
          onClick={onHeroVideoClick}
          className="hidden lg:block relative rounded-2xl overflow-hidden bg-[#0B0719] group cursor-pointer aspect-video ring-1 ring-black/5"
        >
          <img
            src={previewThumbnail}
            alt={courseData.title || 'Course Preview'}
            className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0719]/80 via-black/15 to-transparent flex items-center justify-center group-hover:bg-black/30 transition-colors">
            <div className="w-14 h-14 rounded-full bg-white/95 hover:bg-[#6C2BFF] text-[#0B0719] hover:text-white flex items-center justify-center shadow-xl ring-4 ring-white/25 group-hover:scale-110 transition-all">
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </div>
          </div>
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-white text-[11px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#A855F7]" />
            შესავალი ვიდეო
          </span>
        </div>

        {isAuthor ? (
          <div className="space-y-3.5">
            <div className="p-4 bg-purple-50 rounded-2xl border border-purple-200 space-y-1.5">
              <div className="flex items-center gap-2 text-purple-900 text-xs font-bold uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
                <span>ინსტრუქტორის და ავტორის წვდომა</span>
              </div>
              <p className="text-xs text-purple-800 leading-relaxed font-medium">
                თქვენ ხართ ამ კურსის ავტორი. სრული წვდომა ყველა ლექციასა და რესურსზე მუდმივად გახსნილია.
              </p>
            </div>

            <button
              onClick={() => onStartClassroom()}
              className="w-full py-3.5 sm:py-4 rounded-full bg-unar-teal hover:bg-unar-teal-dark text-white font-bold text-sm sm:text-base transition-all shadow-lg shadow-unar-teal/20 flex items-center justify-center gap-2 group cursor-pointer"
            >
              <Play className="w-5 h-5 fill-white group-hover:scale-110 transition-transform" />
              <span>სასწავლო ოთახის გახსნა</span>
            </button>

            <button
              onClick={() => setActivePage('edit-course', courseData)}
              className="w-full py-3 rounded-full bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Edit3 className="w-4 h-4 text-purple-700" />
              <span>კურსის რედაქტირება</span>
            </button>

            <button
              onClick={() => setActivePage('instructor-dashboard')}
              className="w-full py-3 rounded-full bg-gray-100 hover:bg-gray-200 text-unar-navy font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>ინსტრუქტორის სტუდიაში დაბრუნება</span>
            </button>
          </div>
        ) : isAdmin ? (
          <div className="space-y-3.5">
            <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200 space-y-1.5">
              <div className="flex items-center gap-2 text-blue-900 text-xs font-bold uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                <span>ადმინისტრატორის წვდომა</span>
              </div>
              <p className="text-xs text-blue-800 leading-relaxed font-medium">
                სრული წვდომა მოდერაციისთვის: შეგიძლიათ შეამოწმოთ ყველა მოდული, ვიდეო და ტესტი.
              </p>
            </div>

            <button
              onClick={() => onStartClassroom()}
              className="w-full py-3.5 sm:py-4 rounded-full bg-unar-teal hover:bg-unar-teal-dark text-white font-bold text-sm sm:text-base transition-all shadow-lg shadow-unar-teal/20 flex items-center justify-center gap-2 group cursor-pointer"
            >
              <Play className="w-5 h-5 fill-white group-hover:scale-110 transition-transform" />
              <span>სასწავლო ფლეიერის გახსნა</span>
            </button>

            <button
              onClick={() => setActivePage('admin-dashboard')}
              className="w-full py-3 rounded-full bg-gray-100 hover:bg-gray-200 text-unar-navy font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>ადმინ პანელში დაბრუნება</span>
            </button>
          </div>
        ) : isEnrolled ? (
          <div className="space-y-3.5">
            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-1.5">
              <div className="flex items-center gap-2 text-emerald-900 text-xs font-bold uppercase tracking-wider">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {isSubscribed
                    ? 'Pro გამოწერა აქტიურია'
                    : hasOrgAccess && !isStartedInMyCourses
                      ? 'კორპორატიული B2B წვდომა'
                      : isStartedInMyCourses
                        ? 'კურსი თქვენს პროგრამაშია'
                        : 'წვდომა გახსნილია'}
                </span>
              </div>
              <p className="text-xs text-emerald-800 leading-relaxed font-medium">
                {isSubscribed
                  ? `ხელმისაწვდომია თქვენი ${currentUser?.subscriptionPlan || 'Pro'} გამოწერით.`
                  : hasOrgAccess
                    ? `ხელმისაწვდომია ${currentUser?.activeOrganizationName || 'კორპორატიული'} პაკეტით.`
                    : 'თქვენ გაქვთ სრული წვდომა ამ კურსზე.'}
              </p>
            </div>

            <button
              disabled={startingCourse}
              onClick={() => onStartClassroom()}
              className="w-full py-3.5 sm:py-4 rounded-full bg-unar-teal hover:bg-unar-teal-dark text-white font-bold text-sm sm:text-base transition-all shadow-lg shadow-unar-teal/20 flex items-center justify-center gap-2 group disabled:opacity-60 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-white group-hover:scale-110 transition-transform" />
              <span>
                {startingCourse
                  ? 'იხსნება...'
                  : isStartedInMyCourses
                    ? 'სწავლის გაგრძელება'
                    : 'სწავლის დაწყება'}
              </span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {numericPrice <= 0 ? (
              <div className="space-y-3.5">
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-poppins font-extrabold text-3xl text-[#006C49] tracking-tight">
                      უფასო
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-white text-[#006C49] border border-emerald-200 text-[10px] font-extrabold uppercase tracking-wider">
                      სრული წვდომა
                    </span>
                  </div>
                  <p className="text-xs text-emerald-900 leading-relaxed font-medium">
                    {currentUser
                      ? 'ყველა რეგისტრირებული მომხმარებლისთვის უფასოა. დაიწყეთ სწავლა ერთი კლიკით.'
                      : 'კურსი სრულად უფასოა — სანახავად გაიარეთ ავტორიზაცია ან რეგისტრაცია.'}
                  </p>
                </div>

                {enrollError && (
                  <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    {enrollError}
                  </p>
                )}

                <button
                  disabled={startingCourse}
                  onClick={onBuyNow}
                  className="w-full py-3.5 sm:py-4 rounded-2xl bg-[#006C49] hover:bg-[#00553A] text-white font-bold text-sm sm:text-base transition-all shadow-lg shadow-emerald-900/15 hover:-translate-y-0.5 flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <span>
                    {startingCourse
                      ? 'იხსნება...'
                      : currentUser
                        ? 'უფასოდ დაწყება'
                        : 'შესვლა და უფასოდ დაწყება'}
                  </span>
                  <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>
            ) : (
              <>
                {/* Option 1: Buy Course Individually (Consistent GEL currency) */}
                <div className="space-y-3.5">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline gap-2.5 sm:gap-3">
                      <span className="font-poppins font-extrabold text-3xl sm:text-4xl text-[#0B0719] tracking-tight whitespace-nowrap">
                        {formatGelPrice(numericPrice)}
                      </span>
                      {discountPct > 0 && (
                        <>
                          <span className="text-base sm:text-lg text-zinc-400 line-through whitespace-nowrap">
                            {formatGelPrice(numericOldPrice)}
                          </span>
                          <span className="text-[11px] font-extrabold text-[#006C49] bg-emerald-50 border border-emerald-200/70 px-2.5 py-1 rounded-full whitespace-nowrap">
                            -{discountPct}% ფასდაკლება
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-[#52525B] font-medium">
                      მომენტალური გახსნა • სამუდამო წვდომა კურსზე
                    </p>
                  </div>

                  <button
                    onClick={onBuyNow}
                    className="w-full py-3.5 sm:py-4 rounded-2xl bg-gradient-to-r from-[#6C2BFF] to-[#7C3AED] hover:from-[#5218E5] hover:to-[#6C2BFF] text-white font-bold text-sm sm:text-base transition-all shadow-[0_12px_26px_-6px_rgba(108,43,255,0.45)] hover:shadow-[0_14px_30px_-6px_rgba(108,43,255,0.58)] hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>კურსის შეძენა</span>
                    <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                </div>

                {/* Divider */}
                <div className="relative flex items-center justify-center py-0.5">
                  <div className="border-t border-[#E4E4E7] w-full" />
                  <span className="bg-white px-3 text-[11px] text-zinc-400 uppercase font-bold tracking-widest">
                    ან
                  </span>
                  <div className="border-t border-[#E4E4E7] w-full" />
                </div>

                {/* Option 2: All-Access Membership Subscription (UnarAi Pro VIP Card) */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B0719] via-[#150E32] to-[#231252] p-4 sm:p-5 text-white border border-[#6C2BFF]/40 shadow-[0_16px_32px_-12px_rgba(11,7,25,0.55)] space-y-3.5 group">
                  {/* Ambient Violet Glow */}
                  <div className="pointer-events-none -top-10 -right-10 absolute w-36 h-36 rounded-full bg-[#6C2BFF]/35 blur-2xl group-hover:bg-[#A855F7]/40 transition-colors" />

                  <div className="relative flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gradient-to-r from-[#6C2BFF] to-[#A855F7] text-[10px] font-black uppercase tracking-wider text-white shadow-sm">
                        <Sparkles className="w-3 h-3" />
                        PRO
                      </span>
                      <span className="text-xs font-extrabold tracking-wide uppercase text-white">
                        UnarAi Pro გამოწერა
                      </span>
                    </div>
                    <span className="text-[11px] font-extrabold text-white bg-white/12 backdrop-blur-sm px-2.5 py-1 rounded-full border border-white/15 whitespace-nowrap">
                      {proPricing.formattedPerMonth}
                    </span>
                  </div>

                  <div className="relative flex items-center gap-3">
                    <UnarFox
                      variant="mentor"
                      size={112}
                      className="shrink-0 -ml-2 max-sm:!w-[84px] max-sm:!h-[84px]"
                    />
                    <p className="text-xs text-[#D4CEE6] leading-relaxed">
                      გახსენით <span className="font-bold text-white">ულიმიტო წვდომა</span> ყველა კურსზე, AI სტუდიასა და ოფიციალურ სერტიფიკატებზე.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActivePage('membership');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="relative w-full py-3 rounded-xl bg-white hover:bg-[#F3EEFF] text-[#0B0719] font-extrabold text-xs sm:text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Zap className="w-4 h-4 text-[#6C2BFF] fill-[#6C2BFF]" />
                    <span>გამოწერით დაწყება (ყველა კურსი)</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Course Value Props Checklist (Aligned with real 14-day refund policy) */}
        <div className="space-y-3 pt-4 border-t border-[#E4E4E7] text-xs sm:text-sm text-[#3F3F46]">
          <div className="font-bold text-[#0B0719] text-xs uppercase tracking-wider">კურსი მოიცავს</div>
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-lg bg-[#F4F4F6] border border-[#E4E4E7] flex items-center justify-center shrink-0">
                <Clock className="w-3.5 h-3.5 text-[#3F3F46]" />
              </span>
              <span className="font-medium">
                {totalLessonsCount > 0
                  ? `${totalLessonsCount} ვიდეო ლექცია (${formattedDuration})`
                  : 'ვიდეო ლექციები სრული წვდომით'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-lg bg-[#F4F4F6] border border-[#E4E4E7] flex items-center justify-center shrink-0">
                <BookOpen className="w-3.5 h-3.5 text-[#3F3F46]" />
              </span>
              <span className="font-medium">ჩამოსატვირთი სასწავლო მასალები</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-lg bg-[#F4F4F6] border border-[#E4E4E7] flex items-center justify-center shrink-0">
                <Award className="w-3.5 h-3.5 text-[#3F3F46]" />
              </span>
              <span className="font-medium">დასრულების ოფიციალური სერტიფიკატი</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200/70 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-[#006C49]" />
              </span>
              <span className="font-medium text-[#0B0719]">
                {numericPrice <= 0
                  ? 'უფასო წვდომა ყველა რეგისტრირებულისთვის'
                  : 'თანხის დაბრუნების 14-დღიანი გარანტია'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

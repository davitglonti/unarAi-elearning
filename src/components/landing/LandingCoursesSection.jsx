import React from 'react';
import { Sparkles, Star, ArrowRight } from 'lucide-react';
import { COURSE_CATEGORIES, FALLBACK_COURSES, getCleanThumb } from './landingData';

export function LandingCoursesSection({
  activeCategory,
  onSelectCategory,
  displayedCourses,
  showPricingSection,
  hasB2B,
  hasPro,
  proPricing,
  onOpenCourse,
  onOpenCourses,
  onNavigateMembership,
}) {
  const coursesToRender = (displayedCourses.length > 0 ? displayedCourses : FALLBACK_COURSES).slice(
    0,
    showPricingSection ? 5 : 6
  );

  return (
    <section className="w-full py-16 lg:py-24 bg-[#F4F4F6]" id="courses">
      <div className="max-w-[1640px] mx-auto px-6 lg:px-12 flex flex-col gap-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-[#6D28D9] uppercase font-bold tracking-widest">
                პრაქტიკული განათლება
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[11px] font-bold text-[#0B0719]">
                <Sparkles className="w-3 h-3 text-[#6D28D9]" />
                <span>Unar AI მენტორით</span>
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold text-[#0B0719] mt-1">
              პოპულარული კურსები &amp; სერტიფიკატები
            </h2>
            <p className="text-base text-[#464555] mt-2 max-w-xl">
              ისწავლე ინდუსტრიის ტოპ ექსპერტებთან ერთად. ყველა კურსი მოიცავს პრაქტიკულ პროექტებს, AI მხარდაჭერასა და სერტიფიკატს.
            </p>
          </div>

          <div className="w-full lg:w-auto flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EEEEF2] rounded-xl">
            {COURSE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`px-4 py-2 rounded-lg text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeCategory === cat
                    ? 'bg-white text-[#6D28D9] shadow-sm'
                    : 'text-[#464555] hover:text-[#0B0719]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Course Cards Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {coursesToRender.map((course, idx) => {
            const isFreeCourse = Number(course.price || 0) === 0;
            const rawBadge = isFreeCourse ? 'უფასო' : String(course.badge || course.categoryName || 'პოპულარული').trim();
            const cleanBadge = rawBadge.toLowerCase().includes('ui/ux')
              ? 'UI/UX დიზაინი'
              : rawBadge;
            const cleanDescription =
              course.description && String(course.description).trim().length > 10
                ? course.description
                : 'პრაქტიკაზე დაფუძნებული ვიდეო კურსი ჩაშენებული AI მენტორით, ტესტებითა და ვერიფიცირებული სერტიფიკატით.';

            return (
              <div
                key={course.id || idx}
                onClick={() => onOpenCourse(course)}
                className="unar-course-card bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-[#7C3AED]/50 transition-all duration-300 flex flex-col group border border-[#E2E8F0] cursor-pointer"
              >
                <div className="relative h-48 w-full overflow-hidden bg-[#EEEEF2]">
                  <img
                    src={getCleanThumb(course.thumbnailUrl, idx)}
                    alt={course.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 flex gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-[#006C49] text-white text-[11px] font-semibold shadow-sm">
                      {cleanBadge}
                    </span>
                  </div>
                  <div className="absolute bottom-3 right-3 bg-white/90 px-2 py-1 rounded text-[#0B0719] text-[11px] flex items-center gap-1 font-semibold">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    <span>{course.rating || '4.9'}</span>
                  </div>
                </div>

                <div className="p-6 flex flex-col flex-1 justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-[#EEEEF2] text-[#464555] font-semibold">
                        {course.level || 'ყველა დონე'}
                      </span>
                      <span className="text-[#777587]">• {course.duration || 'პრაქტიკული კურსი'}</span>
                    </div>
                    <h3 className="text-lg font-bold text-[#0B0719] group-hover:text-[#6D28D9] transition-colors line-clamp-2">
                      {course.title}
                    </h3>
                    <p className="text-sm text-[#464555] mt-2 line-clamp-2">{cleanDescription}</p>
                  </div>

                  <div>
                    <div className="flex items-center gap-3 pt-3">
                      <div className="w-9 h-9 rounded-full bg-[#F1F0F5] text-[#6D28D9] flex items-center justify-center font-bold text-xs shrink-0">
                        {(course.instructorName || 'UnarAi')
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((w) => w.charAt(0).toUpperCase())
                          .join('')}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13px] text-[#0B0719] font-semibold truncate">
                          {course.instructorName || 'UnarAi მენტორი'}
                        </span>
                        <span className="text-[11px] text-[#777587] truncate">
                          {course.instructorRole || 'Senior Instructor'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-[#E2E8F0] flex items-center justify-between">
                      <div>
                        <span className="text-[11px] text-[#006C49] font-semibold block">
                          {isFreeCourse
                            ? 'ყველა რეგისტრირებულისთვის'
                            : (hasB2B ? 'B2B წვდომით უფასო' : hasPro ? 'PRO წვდომით უფასო' : 'გამოწერით უფასო')}
                        </span>
                        <span className={`text-lg font-bold ${isFreeCourse ? 'text-[#006C49]' : 'text-[#0B0719]'}`}>
                          {isFreeCourse ? 'უფასო' : `${course.price} ₾`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenCourse(course);
                        }}
                        className="px-4 py-2 rounded-lg bg-[#F4F4F6] group-hover:bg-[#6D28D9] group-hover:text-white hover:bg-[#6D28D9] hover:text-white text-[#6D28D9] text-[13px] font-semibold transition-all duration-300 cursor-pointer"
                      >
                        დეტალურად
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Course 6: UNARAI UNLIMITED PASS Promo Card (hidden for B2B, Pro, Instructor, Admin) */}
          {showPricingSection && (
            <div className="bg-[#0B0719] rounded-2xl p-6 text-white flex flex-col justify-between shadow-xl border border-white/10 relative overflow-hidden">
              <div className="absolute -right-10 -top-10 w-44 h-44 bg-[#6C2BFF]/25 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -left-8 -bottom-8 w-36 h-36 bg-emerald-500/15 rounded-full blur-2xl pointer-events-none" />
              <div className="relative z-10">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] text-violet-200 font-semibold">
                  <Sparkles className="w-3 h-3 text-violet-300" />
                  UNARAI PRO PASS
                </span>
                <h3 className="text-2xl sm:text-3xl font-bold mt-4 leading-tight text-white">
                  მიიღე წვდომა ყველა პრემიუმ კურსზე ერთი გამოწერით
                </h3>
                <p className="text-sm text-zinc-300 mt-3 leading-relaxed">
                  სრული კატალოგი, ყოველთვიური ახალი კურსები, ვერიფიცირებული სერტიფიკატები და AI სასწავლო სტუდია შეუზღუდავად.
                </p>
              </div>
              <div className="mt-8 flex flex-col gap-3 relative z-10">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-white">{proPricing.formattedStarting}</span>
                  <span className="text-sm text-zinc-400">/ თვეში</span>
                </div>
                <button
                  type="button"
                  onClick={onNavigateMembership}
                  className="w-full py-3.5 rounded-xl bg-white text-[#0B0719] text-[13px] font-bold text-center hover:bg-zinc-100 transition-colors shadow-md cursor-pointer"
                >
                  გამოიწერე UnarAi PRO
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-center mt-2">
          <button
            type="button"
            onClick={onOpenCourses}
            className="px-8 py-3.5 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200 text-[#0B0719] text-[13px] font-semibold transition-colors flex items-center gap-2 shadow-2xs cursor-pointer"
          >
            <span>კატალოგის სრულად ნახვა</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

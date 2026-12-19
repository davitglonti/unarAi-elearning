import React from 'react';
import {
  Star, Play, Clock, BookOpen, ArrowRight,
  User, Sparkles, Share2, Check, Heart,
} from 'lucide-react';

export default function CourseHeroSection({
  courseData,
  levelLabel,
  isAuthor,
  isEnrolled,
  isWishlisted,
  onToggleWishlist,
  copiedShare,
  onShareCourse,
  previewThumbnail,
  onHeroVideoClick,
  liveCourseLessonStats,
  ratingSseStatus,
  formattedDuration,
  totalLessonsCount,
  instructorAvatarSrc,
  setActivePage,
}) {
  return (
    <div className="bg-[#F4F4F6] rounded-2xl p-5 sm:p-8 border border-[#E2E8F0] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {courseData.isPopular && (
            <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
              ბესტსელერი
            </span>
          )}
          <span className="px-3 py-1 rounded-full bg-[#6CF8BB] text-[#00714D] text-[11px] font-bold">
            {levelLabel}
          </span>
          <span className="px-3 py-1 rounded-full bg-white text-[#464555] border border-[#E2E8F0] text-[11px] font-semibold">
            {courseData.category}
          </span>
          {isAuthor && (
            <span className="px-3 py-1 rounded-full bg-[#F1F0F5] text-[#6D28D9] font-bold text-[11px] inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              <span>ავტორი</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleWishlist}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer ${
              isWishlisted
                ? 'bg-rose-50 border-rose-300 text-rose-600'
                : 'bg-white border-[#E2E8F0] text-[#464555] hover:text-rose-600 hover:border-rose-300'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span>{isWishlisted ? 'შენახულია' : 'შენახვა'}</span>
          </button>

          <button
            type="button"
            onClick={onShareCourse}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E2E8F0] text-[11px] font-semibold text-[#464555] hover:text-[#6D28D9] hover:border-[#7C3AED]/40 transition-colors cursor-pointer"
          >
            {copiedShare ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">ბმული დაკოპირდა</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>გაზიარება</span>
              </>
            )}
          </button>
        </div>
      </div>

      <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#0B0719] leading-tight">
        {courseData.title}
      </h1>

      {/* Mobile-only Video Preview inside Hero so mobile visitors can preview immediately */}
      <div
        onClick={onHeroVideoClick}
        className="lg:hidden relative rounded-xl overflow-hidden bg-[#0B0719] group cursor-pointer aspect-video shadow-md"
      >
        <img
          src={previewThumbnail}
          alt={courseData.title || 'Course Preview'}
          className="w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/25">
          <div className="w-12 h-12 rounded-full bg-[#7C3AED] text-white flex items-center justify-center shadow-lg">
            <Play className="w-5 h-5 fill-white ml-0.5" />
          </div>
        </div>
        <span className="absolute bottom-2.5 left-3 px-2.5 py-1 rounded-md bg-black/70 text-white text-[11px] font-semibold">
          {isEnrolled ? 'სასწავლო ოთახის გახსნა' : 'შესავალი ვიდეო'}
        </span>
      </div>

      <p className="text-[#464555] text-sm sm:text-base leading-relaxed max-w-3xl">
        {courseData.description ||
          'პრაქტიკაზე დაფუძნებული სასწავლო პროგრამა რეალური მაგალითებით, ტესტებითა და ვერიფიცირებული სერტიფიკატით.'}
      </p>

      {/* Key Metrics Row */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1 text-xs sm:text-sm text-[#464555]">
        {Number(courseData.reviews) > 0 ? (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E2E8F0]">
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
            <span className="font-bold text-[#0B0719]">{Number(courseData.rating).toFixed(1)}</span>
            <span>({courseData.reviews} შეფასება)</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-xs font-semibold text-[#27272A] bg-[#F4F4F6]">
            <Sparkles className="w-3.5 h-3.5 text-[#6C2BFF]" />
            <span>ახალი კურსი</span>
          </div>
        )}

        {liveCourseLessonStats.ratingsCount > 0 && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFBEB] border border-[#F59E0B]/30 text-[#B45309] text-xs font-semibold">
            {ratingSseStatus === 'live' && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
            )}
            <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
            <span>
              ლექციები: <strong>{liveCourseLessonStats.averageRating.toFixed(1)}</strong> (
              {liveCourseLessonStats.ratingsCount})
            </span>
          </div>
        )}

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F4F6] border border-[#E4E4E7] text-xs text-[#27272A]">
          <User className="w-3.5 h-3.5 text-[#52525B]" />
          <span>{Number(courseData.students || 0).toLocaleString()} სტუდენტი</span>
        </div>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F4F6] border border-[#E4E4E7] text-xs text-[#27272A]">
          <Clock className="w-3.5 h-3.5 text-[#006C49]" />
          <span>{formattedDuration}</span>
        </div>

        {totalLessonsCount > 0 && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F4F6] border border-[#E4E4E7] text-xs text-[#27272A]">
            <BookOpen className="w-3.5 h-3.5 text-[#52525B]" />
            <span>{totalLessonsCount} ლექცია</span>
          </div>
        )}
      </div>

      {/* Instructor Card (no private email leaked) */}
      <div className="pt-4 mt-1 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          {instructorAvatarSrc ? (
            <img
              src={instructorAvatarSrc}
              alt={courseData.instructor}
              className="w-11 h-11 rounded-full object-cover border border-[#7C3AED]/30 shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-[#7C3AED] text-white flex items-center justify-center font-bold text-sm shrink-0">
              {(courseData.instructor || 'TC').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-[#52525B] uppercase tracking-wider">
                მთავარი ლექტორი
              </span>
              <span className="text-xs text-[#71717A]">• ვერიფიცირებული UnarAi ინსტრუქტორი</span>
            </div>
            <div className="font-bold text-base text-[#0B0719]">
              {courseData.instructor}{' '}
              {isAuthor && <span className="text-[#7C3AED]">(თქვენ)</span>}
            </div>
            <p className="text-xs text-[#464555] leading-relaxed max-w-2xl">
              პრაქტიკოსი მენტორი და კურსის ავტორი. იხილეთ სრული პროფილი კვალიფიკაციისა და სხვა კურსების სანახავად.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            const instPayload = {
              id: courseData.instructorId,
              instructorId: courseData.instructorId,
              fullName: courseData.instructor,
              instructorName: courseData.instructor,
              avatarUrl: courseData.instructorAvatar,
            };
            setActivePage('instructor-profile', instPayload);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="px-4 py-2 rounded-xl bg-white hover:bg-[#7C3AED] text-[#6D28D9] hover:text-white border border-[#E2E8F0] font-semibold text-xs transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer self-start sm:self-center"
        >
          <span>სრული პროფილი</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

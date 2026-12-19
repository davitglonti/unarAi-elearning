import React from 'react';
import { Star, Play, Clock, Lock, Unlock, ChevronDown } from 'lucide-react';
import { getLiveLessonRating } from '../../hooks/useLessonRatingsLive';
import { formatDurationKa } from './courseDetailHelpers';

export default function CourseCurriculumSection({
  sections,
  totalLessonsCount,
  formattedDuration,
  isEnrolled,
  loadingDetails,
  expandedSections,
  onToggleSection,
  liveRatingsByLesson,
  courseData,
  openVideoModal,
  onStartClassroom,
}) {
  return (
    <div className="space-y-4 bg-white p-5 sm:p-8 rounded-2xl border border-[#E2E8F0] shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div>
          <h3 className="font-poppins font-bold text-xl sm:text-2xl text-unar-navy">
            სასწავლო გეგმა
          </h3>
          <p className="text-xs text-unar-gray mt-1">
            {sections.length > 0
              ? `${sections.length} მოდული • ${totalLessonsCount} ლექცია • ${formattedDuration}`
              : 'გაეცანით კურსის სტრუქტურასა და გაკვეთილებს.'}
          </p>
        </div>

        {isEnrolled && (
          <button
            onClick={() => onStartClassroom()}
            className="px-4 py-2.5 rounded-full bg-unar-teal text-white font-bold text-xs hover:bg-unar-teal-dark transition-colors inline-flex items-center justify-center gap-1.5 shadow-sm self-start sm:self-auto cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>დაწყება 1-ლი ლექციიდან</span>
          </button>
        )}
      </div>

      {loadingDetails && sections.length === 0 ? (
        <div className="py-10 text-center text-xs text-unar-gray">იტვირთება სილაბუსი...</div>
      ) : sections.length > 0 ? (
        sections.map((section, sIdx) => {
          const isOpen = expandedSections[sIdx] !== false;
          const sectionMins = (section.lessons || []).reduce(
            (acc, l) => acc + (Number(l.durationMinutes) || 0),
            0
          );
          return (
            <div
              key={section.id || sIdx}
              className="border border-[#E2E8F0] rounded-2xl bg-[#F4F4F6]/60 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => onToggleSection(sIdx)}
                className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-[#F4F4F6] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <h4 className="font-semibold text-unar-navy text-sm sm:text-base leading-snug">
                    {section.title}
                  </h4>
                  <span className="text-[11px] text-unar-gray font-medium">
                    {section.lessons?.length || 0} ლექცია • {formatDurationKa(sectionMins)}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#464555] shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div className="px-4 sm:px-5 pb-4 sm:pb-5 space-y-2">
                  {section.lessons?.map((lesson, lIdx) => {
                    const canPlay = isEnrolled || lesson.isFreePreview;
                    const { averageRating, ratingsCount } = getLiveLessonRating(
                      lesson,
                      liveRatingsByLesson
                    );
                    return (
                      <div
                        key={lesson.id || lIdx}
                        onClick={() => {
                          if (isEnrolled) {
                            onStartClassroom(lesson);
                          } else if (lesson.isFreePreview && lesson.videoUrl && openVideoModal) {
                            openVideoModal({
                              videoUrl: lesson.videoUrl,
                              title: lesson.title,
                              courseTitle: courseData.title,
                              poster: courseData.thumbnailUrl || '/assets/classroom_feature.webp',
                            });
                          } else if (canPlay) {
                            onStartClassroom(lesson);
                          }
                        }}
                        className={`p-3 rounded-xl flex items-center justify-between gap-3 transition-all ${
                          canPlay
                            ? 'bg-white hover:bg-[#F4F4F6]/70 border border-[#E2E8F0] hover:border-unar-teal/40 cursor-pointer shadow-xs group'
                            : 'bg-white/60 border border-[#E2E8F0] text-gray-400 cursor-not-allowed opacity-80'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              canPlay
                                ? 'bg-[#F4F4F6] text-unar-teal group-hover:bg-unar-teal group-hover:text-white transition-colors'
                                : 'bg-gray-100 text-gray-400'
                            }`}
                          >
                            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span
                              className={`text-xs sm:text-sm font-medium block leading-snug line-clamp-2 sm:truncate ${
                                canPlay
                                  ? 'text-unar-navy group-hover:text-unar-teal transition-colors'
                                  : 'text-gray-400'
                              }`}
                            >
                              {lesson.title}
                            </span>
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-unar-gray">
                              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                <Clock className="w-3 h-3 text-gray-400 shrink-0" />
                                <span>{lesson.durationMinutes || 15} წთ</span>
                              </span>
                              {ratingsCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFFBEB] border border-[#F59E0B]/30 text-[#B45309] text-[10px] font-bold whitespace-nowrap">
                                  <Star className="w-2.5 h-2.5 text-[#F59E0B] fill-[#F59E0B]" />
                                  <span>{averageRating.toFixed(1)}</span>
                                  <span className="text-[#92400E]">({ratingsCount})</span>
                                </span>
                              )}
                              {lesson.isFreePreview && !isEnrolled && (
                                <span className="text-unar-teal font-bold bg-[#F4F4F6] px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap">
                                  უფასო ნახვა
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {canPlay ? (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold inline-flex items-center gap-1">
                              <Unlock className="w-3 h-3 text-emerald-600" />
                              <span className="hidden sm:inline">ჩართვა</span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-500 text-[11px] font-medium inline-flex items-center gap-1">
                              <Lock className="w-3 h-3 text-gray-400" />
                              <span className="hidden sm:inline">დაბლოკილია</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })
      ) : (
        <div className="p-6 rounded-2xl bg-[#F4F4F6]/60 border border-[#E2E8F0] text-center text-xs text-[#464555]">
          სილაბუსის მოდულები მალე განახლდება.
        </div>
      )}
    </div>
  );
}
